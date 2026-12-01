<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api, apiError, conUnidad, fechaCorta, fechaHora, fechaLarga, TIPOS_MOV, venceEtiqueta } from '../api.js';
import { useAuthStore } from '../stores/auth.js';
import { useDatosStore } from '../stores/datos.js';
import Icono from '../components/Icono.vue';
import EstadoTrabajo from '../components/EstadoTrabajo.vue';

/* La pantalla del mockup: todo lo del día en un solo lugar, con datos reales
   de un único GET /dashboard. */
const auth = useAuthStore();
const datos = useDatosStore();
const router = useRouter();
const d = ref(null);
const error = ref('');

async function cargar() {
  try {
    d.value = (await api.get('/dashboard')).data;
    error.value = '';
  } catch (e) {
    error.value = apiError(e, 'No se pudo cargar el dashboard.');
  }
}
onMounted(cargar);
watch(() => datos.version, cargar);

const nombre = computed(() => (auth.user?.nombre || '').split(' ')[0]);

const kpis = computed(() => {
  const k = d.value?.kpis || {};
  return [
    { v: k.trabajos_activos, t: 'Trabajos Activos', link: 'Ver detalles', a: '/trabajos?activos=1', n: 'maletin', c: 'azul' },
    { v: k.instalaciones_hoy, t: 'Instalaciones Hoy', link: 'Ver agenda', a: '/trabajos?tipo=instalacion', n: 'check', c: 'verde' },
    { v: k.tareas_pendientes, t: 'Pendientes', link: 'Ver tareas', a: '/tareas', n: 'alerta', c: 'naranjo' },
    { v: k.stock_critico, t: 'Stock Crítico', link: 'Ver stock', a: '/insumos?bajo_stock=1', n: 'cubo', c: 'morado' },
    { v: k.avance_semanal, t: 'Avance Semanal', n: 'auto', c: 'teal', pct: true },
  ];
});

const dos = (n) => String(n ?? 0).padStart(2, '0');
const PUNTO = { en_curso: 'azul', pendiente: 'verde', programado: 'naranjo', por_confirmar: 'morado', terminado: 'verde' };
const ICONO_TRABAJO = { instalacion: 'auto', produccion: 'rollo', entrega: 'maletin', otro: 'clipboard' };

async function marcarTarea(t) {
  try {
    await api.patch(`/tareas/${t.id}`, { estado: 'hecha' });
    d.value.tareas = d.value.tareas.filter((x) => x.id !== t.id);
    d.value.kpis.tareas_pendientes--;
  } catch (e) { error.value = apiError(e); }
}

function pillTarea(t) {
  if (t.estado === 'en_proceso') return { texto: 'En proceso', tono: 'azul' };
  return venceEtiqueta(t.vence) || { texto: 'Pendiente', tono: 'verde' };
}

/* El anillo de Producción. */
const R = 58;
const C = 2 * Math.PI * R;
const arco = computed(() => C * (1 - (d.value?.produccion.avance || 0) / 100));
</script>

<template>
  <div class="dash">
    <header class="hero">
      <div class="hero-txt">
        <h1>¡Hola {{ nombre }}!</h1>
        <p>Todo bajo control, en un solo lugar.</p>
      </div>
      <div class="hero-fecha"><Icono n="calendar" :size="22" /> {{ fechaLarga(d?.fecha) }}</div>
      <div class="hero-img" aria-hidden="true"></div>
      <div class="hero-acc">
        <router-link to="/tareas" class="campana" aria-label="Tareas pendientes">
          <Icono n="campana" :size="30" :stroke="1.7" />
          <span v-if="d?.kpis.tareas_pendientes" class="badge">{{ d.kpis.tareas_pendientes }}</span>
        </router-link>
        <router-link to="/configuracion" class="avatar" :title="auth.user?.nombre">{{ nombre.charAt(0) }}</router-link>
      </div>
    </header>

    <p v-if="error" class="error" style="padding: 0 28px">{{ error }}</p>

    <section class="kpis">
      <router-link v-for="k in kpis" :key="k.t" :to="k.a || '/trabajos'" class="kpi" :class="k.c">
        <span class="kpi-ico"><Icono :n="k.n" :size="32" :stroke="2" /></span>
        <div class="kpi-txt">
          <strong>{{ k.pct ? `${k.v ?? 0}%` : dos(k.v) }}</strong>
          <span>{{ k.t }}</span>
          <em v-if="k.link">{{ k.link }} <Icono n="flecha" :size="16" /></em>
          <i v-else class="mini-barras" aria-hidden="true"><b /><b /><b /></i>
        </div>
      </router-link>
    </section>

    <section class="fila">
      <!-- Agenda del día -->
      <article class="card">
        <div class="card-head">
          <h2><Icono n="calendar" :size="30" :stroke="1.8" /> Agenda del Día</h2>
          <router-link to="/trabajos" class="ver-link">Ver calendario <Icono n="flecha" :size="18" /></router-link>
        </div>
        <div class="card-body">
          <ol v-if="d?.agenda.length" class="agenda">
            <li v-for="t in d.agenda" :key="t.id" @click="router.push(`/trabajos?id=${t.id}`)">
              <span class="punto" :class="PUNTO[t.estado] || 'gris'"></span>
              <span class="hora">{{ t.hora || '—' }}</span>
              <span class="mini" :class="t.tipo"><Icono :n="ICONO_TRABAJO[t.tipo]" :size="26" :stroke="1.6" /></span>
              <span class="ag-txt">
                <strong>{{ t.titulo }}</strong>
                <small><Icono n="pin" :size="15" /> {{ t.lugar || t.cliente || '—' }}</small>
              </span>
              <EstadoTrabajo :estado="t.estado" />
            </li>
          </ol>
          <p v-else-if="d" class="vacio">Nada agendado para hoy.</p>
        </div>
      </article>

      <!-- Mis tareas -->
      <article class="card">
        <div class="card-head">
          <h2><Icono n="checkbox" :size="30" :stroke="1.8" /> Mis Tareas</h2>
          <router-link to="/tareas" class="ver-link">Ver todas <Icono n="flecha" :size="18" /></router-link>
        </div>
        <div class="card-body">
          <ul v-if="d?.tareas.length" class="tareas">
            <li v-for="t in d.tareas" :key="t.id">
              <button class="caja" :aria-label="`Marcar «${t.titulo}» como hecha`" @click="marcarTarea(t)"></button>
              <span class="tarea-t">{{ t.titulo }}</span>
              <span class="pill" :class="pillTarea(t).tono">{{ pillTarea(t).texto }}</span>
            </li>
          </ul>
          <p v-else-if="d" class="vacio">Sin tareas pendientes. 🎉</p>
        </div>
      </article>
    </section>

    <section class="fila tres">
      <!-- Producción -->
      <article class="card">
        <div class="card-head">
          <h2><Icono n="scissors" :size="28" :stroke="1.8" /> Producción</h2>
          <router-link to="/trabajos?tipo=produccion" class="ver-link">Ver detalle <Icono n="flecha" :size="18" /></router-link>
        </div>
        <div class="card-body prod">
          <div class="anillo">
            <svg viewBox="0 0 140 140" width="150" height="150" aria-hidden="true">
              <circle cx="70" cy="70" :r="R" fill="none" stroke="#e7ecf4" stroke-width="12" />
              <circle
                cx="70" cy="70" :r="R" fill="none" stroke="url(#gverde)" stroke-width="12" stroke-linecap="round"
                :stroke-dasharray="C" :stroke-dashoffset="arco" transform="rotate(-90 70 70)"
              />
              <defs><linearGradient id="gverde" x1="0" x2="1"><stop offset="0" stop-color="#22b864" /><stop offset="1" stop-color="#139a52" /></linearGradient></defs>
            </svg>
            <strong>{{ d?.produccion.avance ?? 0 }}%</strong>
            <span>Avance actual</span>
          </div>
          <div class="prod-datos">
            <div><strong>{{ d?.produccion.en_proceso ?? 0 }} de {{ d?.produccion.total ?? 0 }}</strong><span>Órdenes en proceso</span></div>
            <div><strong>{{ d?.produccion.en_espera ?? 0 }}</strong><span>En espera</span></div>
          </div>
          <router-link to="/trabajos?tipo=produccion" class="btn btn-primario ancho"><Icono n="play" :size="16" /> Ver producción</router-link>
        </div>
      </article>

      <!-- Stock / Bodega -->
      <article class="card">
        <div class="card-head">
          <h2><Icono n="cubo" :size="28" :stroke="1.8" /> Stock / Bodega</h2>
          <router-link to="/bodega" class="ver-link">Ver inventario <Icono n="flecha" :size="18" /></router-link>
        </div>
        <div class="card-body">
          <ul class="stock">
            <li v-for="s in d?.stock || []" :key="s.id" @click="datos.abrirMover({ item_id: s.id })">
              <span class="rollo" :class="s.categoria"><Icono :n="s.categoria === 'herramienta' || s.categoria === 'insumo' ? 'cubo' : 'rollo'" :size="30" :stroke="1.5" /></span>
              <span class="st-txt"><strong>{{ s.nombre }}</strong><small>Stock: {{ conUnidad(s.stock_total, s.unidad) }}</small></span>
              <span class="pill" :class="s.estado_stock === 'critico' ? 'rojo' : s.estado_stock === 'bajo' ? 'naranjo' : 'verde'">
                {{ s.estado_stock === 'critico' ? '¡Crítico!' : s.estado_stock === 'bajo' ? 'Bajo' : 'OK' }}
              </span>
            </li>
          </ul>
          <p v-if="d && !d.stock.length" class="vacio">Todavía no hay insumos.</p>
        </div>
      </article>

      <!-- Trabajos recientes -->
      <article class="card">
        <div class="card-head">
          <h2><Icono n="bandera" :size="28" :stroke="1.8" /> Trabajos Recientes</h2>
          <router-link to="/trabajos?estado=terminado" class="ver-link">Ver historial <Icono n="flecha" :size="18" /></router-link>
        </div>
        <div class="card-body">
          <ul class="recientes">
            <li v-for="t in d?.recientes || []" :key="t.id" @click="router.push(`/trabajos?id=${t.id}`)">
              <span class="mini instalacion"><Icono n="auto" :size="26" :stroke="1.6" /></span>
              <span class="st-txt">
                <strong>{{ t.titulo }}</strong>
                <small>{{ t.estado === 'terminado' ? `Completado el ${fechaCorta(t.terminado_at || t.fecha)}` : 'En proceso' }}</small>
              </span>
              <span class="pill" :class="t.estado === 'terminado' ? 'verde' : 'azul'">{{ t.estado === 'terminado' ? 'Terminado' : 'En proceso' }}</span>
            </li>
          </ul>
        </div>
      </article>
    </section>

    <!-- Lo que se movió: el cuaderno, ahora a la vista -->
    <section class="fila uno">
      <article class="card">
        <div class="card-head">
          <h2><Icono n="historial" :size="28" :stroke="1.8" /> Últimos movimientos de bodega</h2>
          <router-link to="/movimientos" class="ver-link">Ver todos <Icono n="flecha" :size="18" /></router-link>
        </div>
        <div class="card-body">
          <ul class="movs">
            <li v-for="m in d?.movimientos || []" :key="m.id">
              <span class="pill" :class="{ traspaso: 'azul', consumo: 'naranjo', compra: 'verde', entrada: 'verde', ajuste: 'morado' }[m.tipo] || 'gris'">{{ TIPOS_MOV[m.tipo] }}</span>
              <span><strong>{{ conUnidad(m.cantidad, m.unidad) }}</strong> de {{ m.item_nombre }}</span>
              <span class="muted ruta">{{ m.desde_nombre || '·' }} → {{ m.hacia_nombre || (m.trabajo_titulo ? m.trabajo_titulo : 'consumido') }}</span>
              <span class="muted quien">{{ m.usuario_nombre }} · {{ fechaHora(m.created_at) }}</span>
            </li>
          </ul>
          <p v-if="d && !d.movimientos.length" class="vacio">Aún no hay movimientos.</p>
        </div>
      </article>
    </section>
  </div>
</template>

<style scoped>
.dash { padding-bottom: 96px; }

/* ── Encabezado ── */
.hero {
  position: relative; display: grid; grid-template-columns: auto auto 1fr auto; align-items: center; gap: 24px;
  min-height: 144px; padding: 0 28px 0 36px; overflow: hidden;
  background: linear-gradient(90deg, #f6f8fc 0%, #eef2f8 45%, #dfe5ef 100%);
  border-bottom: 1px solid var(--line);
}
.hero-txt h1 { font-size: 46px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.05; }
.hero-txt p { margin: 6px 0 0; font-size: 21px; color: var(--ink-2); }
.hero-fecha { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 600; align-self: start; margin-top: 54px; }
.hero-img {
  align-self: stretch; min-width: 260px;
  background: url('/img/hero-auto.png') right center / auto 100% no-repeat;
  -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 22%); mask-image: linear-gradient(90deg, transparent 0, #000 22%);
}
.hero-acc { display: flex; align-items: center; gap: 22px; align-self: start; margin-top: 26px; }
.campana { position: relative; color: #fff; filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.4)); }
.badge {
  position: absolute; top: -8px; right: -10px; min-width: 22px; height: 22px; border-radius: 11px;
  background: #e5303a; color: #fff; font-size: 13px; font-weight: 700; display: grid; place-items: center; padding: 0 5px;
  border: 2px solid #fff;
}
.avatar {
  width: 56px; height: 56px; border-radius: 50%; background: #4a5672; color: #fff;
  display: grid; place-items: center; font-size: 26px; font-weight: 600; border: 2px solid rgba(255, 255, 255, 0.7);
}

/* ── KPIs ── */
.kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 14px; padding: 12px 20px 0; }
.kpi {
  display: flex; gap: 14px; align-items: flex-start; padding: 14px 14px 14px 12px; border-radius: var(--r-lg);
  border: 1px solid var(--line); box-shadow: var(--shadow); color: var(--ink);
  transition: transform 0.15s, box-shadow 0.15s;
}
.kpi:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(16, 32, 77, 0.1); }
.kpi-ico { width: 72px; height: 72px; border-radius: 16px; display: grid; place-items: center; color: #fff; flex: none; }
.kpi-txt { display: flex; flex-direction: column; min-width: 0; }
.kpi-txt strong { font-size: 40px; font-weight: 800; line-height: 1; letter-spacing: -0.02em; margin-top: 6px; }
.kpi-txt span { font-size: 16px; font-weight: 500; margin-top: 6px; }
.kpi-txt em { font-style: normal; font-size: 15px; font-weight: 600; margin-top: 12px; display: inline-flex; align-items: center; gap: 4px; }
.kpi.azul { background: linear-gradient(135deg, #f1f6ff, #e3edff); } .kpi.azul .kpi-ico { background: linear-gradient(160deg, #3d8bff, #1557e0); } .kpi.azul em { color: #1d5fd8; }
.kpi.verde { background: linear-gradient(135deg, #f1fbf4, #e2f6e8); } .kpi.verde .kpi-ico { background: linear-gradient(160deg, #3ccf72, #179c4c); } .kpi.verde em { color: #178a45; }
.kpi.naranjo { background: linear-gradient(135deg, #fff8ee, #ffeed6); } .kpi.naranjo .kpi-ico { background: linear-gradient(160deg, #ffad3b, #f07c0a); } .kpi.naranjo em { color: #cf6d00; }
.kpi.morado { background: linear-gradient(135deg, #f7f2ff, #ece2ff); } .kpi.morado .kpi-ico { background: linear-gradient(160deg, #a066ff, #7036e6); } .kpi.morado em { color: #6a32d6; }
.kpi.teal { background: linear-gradient(135deg, #f0fbfd, #def4f9); } .kpi.teal .kpi-ico { background: linear-gradient(160deg, #2bc3df, #0a93b6); }
.mini-barras { display: flex; gap: 3px; align-items: flex-end; align-self: flex-end; margin-top: 8px; height: 22px; }
.mini-barras b { width: 6px; background: #1f8fcf; border-radius: 1px; }
.mini-barras b:nth-child(1) { height: 9px; } .mini-barras b:nth-child(2) { height: 15px; } .mini-barras b:nth-child(3) { height: 22px; }

/* ── Grilla ── */
.fila { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; padding: 14px 20px 0; }
.fila.tres { grid-template-columns: 1fr 1fr 1.1fr; }
.fila.uno { grid-template-columns: 1fr; }
.card-head h2 { font-size: 22px; }

/* Agenda */
.agenda { list-style: none; margin: 0; padding: 0; position: relative; }
.agenda::before { content: ''; position: absolute; left: 6px; top: 24px; bottom: 24px; width: 2px; background: #dde4ef; }
.agenda li {
  display: grid; grid-template-columns: 14px 54px 92px 1fr auto; align-items: center; gap: 12px;
  padding: 9px 0; border-bottom: 1px solid var(--line-soft); cursor: pointer; position: relative;
}
.agenda li:last-child { border-bottom: 0; }
.punto { width: 14px; height: 14px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 0 1px #dde4ef; z-index: 1; }
.punto.azul { background: #1d6cf2; } .punto.verde { background: #1fb15e; } .punto.naranjo { background: #ff9a1f; } .punto.morado { background: #8240f0; } .punto.gris { background: #a8b1c3; }
.hora { font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; }
.mini {
  width: 92px; height: 56px; border-radius: 8px; display: grid; place-items: center; color: #fff;
  background: linear-gradient(135deg, #2b3550, #11182b);
}
.mini.produccion { background: linear-gradient(135deg, #ff6b6b, #f9c34a 45%, #4fc3f7 75%, #7e57c2); }
.mini.entrega { background: linear-gradient(135deg, #3f4c6b, #1a2238); }
.ag-txt, .st-txt { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.ag-txt strong { font-size: 18px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ag-txt small { display: flex; align-items: center; gap: 4px; color: var(--ink-soft); font-size: 15px; }
.agenda .pill { font-size: 15px; padding: 7px 16px; }

/* Tareas */
.tareas { list-style: none; margin: 0; padding: 0; }
.tareas li { display: flex; align-items: center; gap: 18px; padding: 13px 4px; border-bottom: 1px solid var(--line-soft); }
.tareas li:last-child { border-bottom: 0; }
.caja { width: 24px; height: 24px; border-radius: 6px; border: 2px solid #b9c2d3; background: #fff; flex: none; }
.caja:hover { border-color: var(--verde); background: var(--verde-tint); }
.tarea-t { flex: 1; font-size: 18px; }
.tareas .pill { font-size: 15px; padding: 7px 16px; min-width: 78px; }

/* Producción */
.prod { display: grid; grid-template-columns: auto 1fr; gap: 6px 18px; align-items: center; padding-top: 14px; }
.anillo { position: relative; display: flex; flex-direction: column; align-items: center; }
.anillo strong { position: absolute; top: 52px; font-size: 36px; font-weight: 800; }
.anillo span { font-size: 15px; margin-top: 4px; }
.prod-datos { display: flex; flex-direction: column; border-left: 2px solid var(--line); padding-left: 22px; }
.prod-datos div { display: flex; flex-direction: column; padding: 10px 0; }
.prod-datos div + div { border-top: 1px solid var(--line); }
.prod-datos strong { font-size: 24px; font-weight: 700; }
.prod-datos span { color: var(--ink-2); }
.btn.ancho { grid-column: 1 / -1; margin-top: 10px; padding: 12px; font-size: 16px; }

/* Stock y recientes */
.stock, .recientes { list-style: none; margin: 0; padding: 0; }
.stock li, .recientes li { display: flex; align-items: center; gap: 14px; padding: 10px 0; border-bottom: 1px solid var(--line-soft); cursor: pointer; }
.stock li:last-child, .recientes li:last-child { border-bottom: 0; }
.rollo { width: 78px; height: 52px; display: grid; place-items: center; color: #2a3140; background: linear-gradient(180deg, #f2f4f8, #e3e7ee); border-radius: 8px; flex: none; }
.rollo.lamina { color: #5d6b84; }
.st-txt { flex: 1; }
.st-txt strong { font-size: 17px; font-weight: 600; }
.st-txt small { font-size: 15px; color: var(--ink-2); }
.stock .pill, .recientes .pill { font-size: 15px; padding: 7px 14px; }
.recientes .mini { width: 84px; height: 54px; }

/* Movimientos */
.movs { list-style: none; margin: 0; padding: 0; }
.movs li { display: grid; grid-template-columns: 170px 1.2fr 1fr 1fr; gap: 12px; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--line-soft); font-size: 15px; }
.movs li:last-child { border-bottom: 0; }
.movs .pill { justify-self: start; }
.quien { text-align: right; font-size: 13px; }

@media (max-width: 1280px) {
  .kpis { grid-template-columns: repeat(3, 1fr); }
  .fila.tres { grid-template-columns: 1fr 1fr; }
  .hero-txt h1 { font-size: 38px; }
  .agenda li { grid-template-columns: 14px 50px 1fr auto; }
  .agenda .mini { display: none; }
}
@media (max-width: 960px) {
  .hero { grid-template-columns: 1fr; padding: 18px 16px; min-height: 0; gap: 6px; }
  .hero-img, .hero-acc { display: none; }
  .hero-fecha { margin-top: 0; font-size: 15px; }
  .hero-txt h1 { font-size: 30px; }
  .hero-txt p { font-size: 16px; }
  .kpis { grid-template-columns: repeat(2, 1fr); padding: 12px 12px 0; gap: 10px; }
  .kpi-ico { width: 52px; height: 52px; border-radius: 12px; }
  .kpi-txt strong { font-size: 30px; }
  .kpi-txt span { font-size: 14px; }
  .fila, .fila.tres { grid-template-columns: 1fr; padding: 12px 12px 0; }
  .card-head h2 { font-size: 18px; }
  .tarea-t, .ag-txt strong { font-size: 16px; }
  .movs li { grid-template-columns: 1fr; gap: 2px; }
  .quien { text-align: left; }
}
</style>
