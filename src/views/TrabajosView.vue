<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, apiError, fechaLarga, hoyISO, TIPOS_TRABAJO, ESTADOS_TRABAJO } from '../api.js';
import { useDatosStore } from '../stores/datos.js';
import Icono from '../components/Icono.vue';
import EstadoTrabajo from '../components/EstadoTrabajo.vue';
import TrabajoModal from '../components/TrabajoModal.vue';

const route = useRoute();
const router = useRouter();
const datos = useDatosStore();

const tipo = ref(route.query.tipo || '');
const estado = ref(route.query.estado || (route.query.activos ? 'activos' : ''));
const q = ref('');
const items = ref([]);
const error = ref('');
const abierto = ref(route.query.id ? { id: route.query.id } : null);

const titulo = computed(() => ({ produccion: 'Producción', instalacion: 'Instalaciones', entrega: 'Entregas' }[tipo.value] || 'Trabajos'));

async function cargar() {
  try {
    const params = { limit: 200, q: q.value || undefined, tipo: tipo.value || undefined };
    if (estado.value === 'activos') params.activos = 1;
    else if (estado.value) params.estado = estado.value;
    if (estado.value === 'terminado') params.dir = 'desc';
    items.value = (await api.get('/trabajos', { params })).data.items;
  } catch (e) { error.value = apiError(e); }
}
onMounted(cargar);
watch([tipo, estado], () => {
  router.replace({ query: { ...(tipo.value ? { tipo: tipo.value } : {}), ...(estado.value ? { estado: estado.value } : {}) } });
  cargar();
});
watch(() => datos.version, cargar);
// Producción ↔ Instalaciones en el menú cambian solo la query: misma vista montada.
watch(() => route.query.tipo, (v) => { tipo.value = v || ''; });
watch(() => route.query.id, (v) => { if (v) abierto.value = { id: v }; });
let t;
watch(q, () => { clearTimeout(t); t = setTimeout(cargar, 250); });

/* Agrupado por día, como una agenda. */
const grupos = computed(() => {
  const g = new Map();
  for (const it of items.value) {
    const k = it.fecha || 'sin';
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(it);
  }
  return [...g.entries()];
});

function cerrar(recargar) {
  abierto.value = null;
  if (route.query.id) router.replace({ query: { ...route.query, id: undefined } });
  if (recargar) cargar();
}
</script>

<template>
  <div class="pagina">
    <div class="pagina-head">
      <div>
        <h1>{{ titulo }}</h1>
        <p>Instalaciones, órdenes de producción y entregas, por día.</p>
      </div>
      <button class="btn btn-primario" @click="abierto = { nuevo: true }"><Icono n="mas" :size="18" /> Nuevo trabajo</button>
    </div>

    <div class="filtros">
      <div class="tabs">
        <button :class="{ activo: !tipo }" @click="tipo = ''">Todos</button>
        <button v-for="(t, k) in TIPOS_TRABAJO" :key="k" :class="{ activo: tipo === k }" @click="tipo = k">{{ t }}</button>
      </div>
      <select v-model="estado" class="select" aria-label="Estado">
        <option value="">Cualquier estado</option>
        <option value="activos">Activos</option>
        <option v-for="(t, k) in ESTADOS_TRABAJO" :key="k" :value="k">{{ t }}</option>
      </select>
      <input v-model="q" class="input" placeholder="Buscar cliente, vehículo…" />
    </div>

    <p v-if="error" class="error">{{ error }}</p>
    <div v-for="[fecha, lista] in grupos" :key="fecha" class="dia">
      <h3 :class="{ hoy: fecha === hoyISO() }">{{ fecha === 'sin' ? 'Sin fecha' : fechaLarga(fecha) }}<span v-if="fecha === hoyISO()"> · Hoy</span></h3>
      <div class="card">
        <div v-for="it in lista" :key="it.id" class="trabajo" @click="abierto = { id: it.id }">
          <span class="hora">{{ it.hora || '—' }}</span>
          <div class="txt">
            <strong>{{ it.titulo }}</strong>
            <small class="muted">{{ [TIPOS_TRABAJO[it.tipo], it.cliente, it.vehiculo, it.lugar].filter(Boolean).join(' · ') }}</small>
          </div>
          <div class="avance" :title="`${it.avance}%`"><i :style="{ width: `${it.avance}%` }"></i></div>
          <EstadoTrabajo :estado="it.estado" />
        </div>
      </div>
    </div>
    <p v-if="!items.length && !error" class="vacio">No hay trabajos con esos filtros.</p>

    <TrabajoModal
      v-if="abierto" :id="abierto.id" :tipo="tipo || 'instalacion'" :fecha="hoyISO()"
      @close="cerrar(false)" @guardado="cerrar(true)"
    />
  </div>
</template>

<style scoped>
.dia { margin-bottom: 18px; }
.dia h3 { font-size: 15px; color: var(--ink-soft); font-weight: 700; margin: 0 0 8px 4px; }
.dia h3.hoy { color: var(--azul); }
.trabajo { display: grid; grid-template-columns: 60px 1fr 120px auto; gap: 14px; align-items: center; padding: 14px 18px; border-bottom: 1px solid var(--line-soft); cursor: pointer; }
.trabajo:last-child { border-bottom: 0; }
.trabajo:hover { background: #f8fafd; }
.hora { font-weight: 700; font-variant-numeric: tabular-nums; }
.txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.txt strong { font-size: 16px; }
.avance { height: 6px; background: var(--gris-tint); border-radius: 3px; overflow: hidden; }
.avance i { display: block; height: 100%; background: linear-gradient(90deg, #22b864, #139a52); }
@media (max-width: 720px) {
  .trabajo { grid-template-columns: 48px 1fr auto; }
  .avance { display: none; }
}
</style>
