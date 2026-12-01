<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { api, apiError, conUnidad, formatCant, plural, turnero } from '../api.js';
import { useDatosStore } from '../stores/datos.js';
import Modal from './Modal.vue';
import Icono from './Icono.vue';

/* «Mover stock»: lo que reemplaza al cuaderno. Pensado para el celular en el
   taller: elegir qué pasó, qué insumo, de dónde/hacia dónde y cuánto. Las
   ubicaciones se ofrecen como botones con lo que el sistema cree que hay en
   cada una, para no tener que recordarlo. */
const props = defineProps({ pre: { type: Object, default: () => ({}) } });
const emit = defineEmits(['close']);
const datos = useDatosStore();

const TIPOS = [
  { k: 'traspaso', t: 'Traspaso', d: 'De un lugar a otro', n: 'mover' },
  { k: 'consumo', t: 'Consumo', d: 'Se usó en un trabajo', n: 'scissors' },
  { k: 'entrada', t: 'Entrada', d: 'Llegó sin factura', n: 'mas' },
  { k: 'ajuste', t: 'Conteo', d: 'Contaste lo que hay', n: 'conteo' },
];

const tipo = ref(props.pre.tipo || 'traspaso');
const item = ref(null);            // el detalle de /inventario/{id}
const desde = ref(props.pre.desde || null);
const hacia = ref(props.pre.hacia || null);
const ubicacionConteo = ref(props.pre.desde || null);
const cantidad = ref(null);
const trabajoId = ref(props.pre.trabajo_id || '');
const nota = ref('');
const trabajos = ref([]);
const busy = ref(false);
const error = ref('');
const hecho = ref(null);

/* ── Buscar insumo ── */
const q = ref('');
const opciones = ref([]);
const turno = turnero();
let t;
function buscar() {
  clearTimeout(t);
  const vigente = turno();
  t = setTimeout(async () => {
    try {
      const { data } = await api.get('/inventario', { params: { q: q.value.trim(), limit: 8 } });
      if (vigente()) opciones.value = data.items;
    } catch { if (vigente()) opciones.value = []; }
  }, q.value ? 250 : 0);
}
async function elegir(id) {
  const { data } = await api.get(`/inventario/${id}`);
  item.value = data;
  q.value = '';
  opciones.value = [];
  // Si el insumo está en un solo lugar, ese es el origen obvio.
  if (!desde.value && data.por_ubicacion.length === 1) desde.value = data.por_ubicacion[0].ubicacion_id;
}

onMounted(async () => {
  await datos.cargar().catch(() => {});
  if (props.pre.item_id) await elegir(props.pre.item_id);
  else buscar();
  try {
    const { data } = await api.get('/trabajos', { params: { activos: 1, limit: 200 } });
    trabajos.value = data.items;
  } catch { /* el consumo se puede registrar sin trabajo */ }
});

const hay = (ubId) => Number(item.value?.por_ubicacion.find((p) => p.ubicacion_id === ubId)?.cantidad || 0);

const necesitaDesde = computed(() => ['traspaso', 'consumo'].includes(tipo.value));
const necesitaHacia = computed(() => ['traspaso', 'entrada'].includes(tipo.value));
watch(tipo, () => { error.value = ''; if (tipo.value === 'ajuste' && !ubicacionConteo.value) ubicacionConteo.value = desde.value; });
watch(desde, (v) => { if (v && v === hacia.value) hacia.value = null; });

/* Atajos de cantidad: medio, uno, todo lo que hay en el origen. */
const atajos = computed(() => {
  const r = [0.5, 1];
  if (necesitaDesde.value && desde.value && hay(desde.value) > 1) r.push(hay(desde.value));
  return [...new Set(r)];
});

const quedaNegativo = computed(() => necesitaDesde.value && desde.value && cantidad.value > 0 && cantidad.value > hay(desde.value));
const diferenciaConteo = computed(() => (tipo.value === 'ajuste' && ubicacionConteo.value && cantidad.value != null && cantidad.value !== '')
  ? Number(cantidad.value) - hay(ubicacionConteo.value) : null);

const listo = computed(() => {
  if (!item.value) return false;
  if (tipo.value === 'ajuste') return !!ubicacionConteo.value && cantidad.value !== null && cantidad.value !== '' && cantidad.value >= 0;
  if (!(cantidad.value > 0)) return false;
  if (necesitaDesde.value && !desde.value) return false;
  if (necesitaHacia.value && !hacia.value) return false;
  return true;
});

async function guardar() {
  busy.value = true;
  error.value = '';
  try {
    const cuerpo = { tipo: tipo.value, item_id: item.value.id, nota: nota.value.trim() || null };
    if (tipo.value === 'ajuste') Object.assign(cuerpo, { ubicacion_id: ubicacionConteo.value, cantidad_contada: cantidad.value });
    else Object.assign(cuerpo, {
      cantidad: cantidad.value,
      desde_ubicacion_id: necesitaDesde.value ? desde.value : null,
      hacia_ubicacion_id: necesitaHacia.value ? hacia.value : null,
      trabajo_id: tipo.value === 'consumo' && trabajoId.value ? trabajoId.value : null,
    });
    const { data } = await api.post('/movimientos', cuerpo);
    hecho.value = data.sin_cambios ? { texto: data.detail } : { texto: resumen(data) };
    datos.cambio();
    datos.cargar(true).catch(() => {});
  } catch (e) {
    error.value = apiError(e, 'No se pudo registrar el movimiento.');
  } finally {
    busy.value = false;
  }
}

function resumen(m) {
  const c = conUnidad(m.cantidad, m.unidad);
  if (m.tipo === 'traspaso') return `${c} de ${m.item_nombre}: ${m.desde_nombre} → ${m.hacia_nombre}`;
  if (m.tipo === 'consumo') return `${c} de ${m.item_nombre} usados${m.trabajo_titulo ? ` en «${m.trabajo_titulo}»` : ''}`;
  if (m.tipo === 'entrada') return `${c} de ${m.item_nombre} entraron a ${m.hacia_nombre}`;
  return `Conteo ajustado: ${m.hacia_nombre ? '+' : '−'}${c} en ${m.hacia_nombre || m.desde_nombre}`;
}

function otro() {
  hecho.value = null;
  cantidad.value = null;
  nota.value = '';
  item.value = null;
  desde.value = null;
  hacia.value = null;
  buscar();
}
</script>

<template>
  <Modal titulo="Mover stock" @close="emit('close')">
    <div v-if="hecho" class="hecho">
      <span class="hecho-ico"><Icono n="check" :size="34" /></span>
      <p><strong>Listo.</strong> {{ hecho.texto }}</p>
      <div class="modal-acciones">
        <button class="btn" @click="otro">Registrar otro</button>
        <button class="btn btn-primario" @click="emit('close')">Cerrar</button>
      </div>
    </div>

    <template v-else>
      <div class="tipos" role="radiogroup" aria-label="Qué pasó">
        <button
          v-for="tp in TIPOS" :key="tp.k" type="button" role="radio" :aria-checked="tipo === tp.k"
          class="tipo" :class="{ on: tipo === tp.k }" @click="tipo = tp.k"
        >
          <Icono :n="tp.n" :size="22" /><strong>{{ tp.t }}</strong><small>{{ tp.d }}</small>
        </button>
      </div>

      <!-- Insumo -->
      <div class="campo">
        <span class="etq">Insumo</span>
        <div v-if="item" class="item-elegido">
          <div>
            <strong>{{ item.nombre }}</strong>
            <span class="muted"> · total {{ conUnidad(item.stock_total, item.unidad) }}</span>
          </div>
          <button class="btn btn-sm" @click="item = null; buscar()">Cambiar</button>
        </div>
        <template v-else>
          <input class="input" v-model="q" placeholder="Buscar: vinilo negro, PPF, cuchillas…" autofocus @input="buscar" />
          <div class="opciones">
            <button v-for="o in opciones" :key="o.id" type="button" class="opcion" @click="elegir(o.id)">
              <span>{{ o.nombre }}</span>
              <span class="muted">{{ conUnidad(o.stock_total, o.unidad) }}</span>
            </button>
            <p v-if="q && !opciones.length" class="ayuda">Sin resultados. Créalo en Insumos.</p>
          </div>
        </template>
      </div>

      <template v-if="item">
        <!-- Desde -->
        <div v-if="necesitaDesde" class="campo">
          <span class="etq">{{ tipo === 'consumo' ? '¿De dónde salió?' : 'Desde' }}</span>
          <div class="chips">
            <button
              v-for="u in datos.ubicaciones" :key="u.id" type="button" class="chip"
              :class="{ on: desde === u.id, vacio: !hay(u.id) }" @click="desde = u.id"
            >{{ u.nombre }} <b>{{ formatCant(hay(u.id)) }}</b></button>
          </div>
        </div>
        <!-- Hacia -->
        <div v-if="necesitaHacia" class="campo">
          <span class="etq">{{ tipo === 'entrada' ? '¿Dónde quedó?' : 'Hacia' }}</span>
          <div class="chips">
            <button
              v-for="u in datos.ubicaciones.filter((x) => x.id !== desde || tipo !== 'traspaso')" :key="u.id" type="button"
              class="chip" :class="{ on: hacia === u.id }" @click="hacia = u.id"
            >{{ u.nombre }} <b>{{ formatCant(hay(u.id)) }}</b></button>
          </div>
        </div>
        <!-- Conteo -->
        <div v-if="tipo === 'ajuste'" class="campo">
          <span class="etq">¿Dónde contaste?</span>
          <div class="chips">
            <button
              v-for="u in datos.ubicaciones" :key="u.id" type="button" class="chip"
              :class="{ on: ubicacionConteo === u.id }" @click="ubicacionConteo = u.id"
            >{{ u.nombre }} <b>{{ formatCant(hay(u.id)) }}</b></button>
          </div>
        </div>

        <div class="campo">
          <label for="mv-cant">{{ tipo === 'ajuste' ? `¿Cuánto hay de verdad? (${plural(item.unidad)})` : `Cantidad (${plural(item.unidad)})` }}</label>
          <div class="cant">
            <input id="mv-cant" v-model.number="cantidad" class="input" type="number" inputmode="decimal" min="0" step="0.01" />
            <template v-if="tipo !== 'ajuste'">
              <button v-for="a in atajos" :key="a" type="button" class="btn btn-sm" @click="cantidad = a">{{ formatCant(a) }}</button>
            </template>
          </div>
          <p v-if="quedaNegativo" class="aviso">
            El sistema tiene {{ conUnidad(hay(desde), item.unidad) }} en {{ datos.nombreUbicacion(desde) }}. Se puede registrar igual,
            pero esa ubicación quedará en negativo hasta que alguien la cuente.
          </p>
          <p v-if="diferenciaConteo !== null" class="ayuda">
            <template v-if="diferenciaConteo === 0">Coincide con el sistema.</template>
            <template v-else>Se registrará un ajuste de <b>{{ diferenciaConteo > 0 ? '+' : '' }}{{ formatCant(diferenciaConteo) }}</b>.</template>
          </p>
        </div>

        <div v-if="tipo === 'consumo'" class="campo">
          <label for="mv-trabajo">¿Para qué trabajo? <span class="muted">(opcional)</span></label>
          <select id="mv-trabajo" v-model="trabajoId" class="select">
            <option value="">Sin trabajo</option>
            <option v-for="tr in trabajos" :key="tr.id" :value="tr.id">{{ tr.titulo }}{{ tr.cliente ? ` · ${tr.cliente}` : '' }}</option>
          </select>
        </div>

        <div class="campo">
          <label for="mv-nota">Nota <span class="muted">(opcional)</span></label>
          <input id="mv-nota" v-model="nota" class="input" maxlength="500" placeholder="Ej.: para el wrap de la tarde" />
        </div>
      </template>

      <p v-if="error" class="error">{{ error }}</p>
      <div class="modal-acciones">
        <button class="btn" @click="emit('close')">Cancelar</button>
        <button class="btn btn-primario" :disabled="!listo || busy" @click="guardar">{{ busy ? 'Guardando…' : 'Registrar' }}</button>
      </div>
    </template>
  </Modal>
</template>

<style scoped>
.tipos { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.tipo {
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px;
  border: 1.5px solid var(--line); border-radius: var(--r-md); background: #fff; text-align: left; color: var(--ink-2);
}
.tipo small { color: var(--ink-soft); font-size: 12px; line-height: 1.2; }
.tipo.on { border-color: var(--azul); background: var(--azul-tint); color: var(--azul); }
.item-elegido { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: var(--r-md); background: #f6f8fc; border: 1px solid var(--line); }
.opciones { display: flex; flex-direction: column; gap: 4px; max-height: 230px; overflow-y: auto; }
.opcion { display: flex; justify-content: space-between; gap: 10px; padding: 10px 12px; border: 1px solid var(--line); border-radius: var(--r-sm); background: #fff; text-align: left; }
.opcion:hover { border-color: var(--azul); background: var(--azul-tint); }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
  display: inline-flex; gap: 8px; align-items: center; padding: 9px 14px; border-radius: 999px;
  border: 1.5px solid var(--line); background: #fff; font-weight: 500; color: var(--ink);
}
.chip b { font-weight: 700; color: var(--ink-soft); font-variant-numeric: tabular-nums; }
.chip.vacio b { opacity: 0.5; }
.chip.on { border-color: var(--azul); background: var(--azul); color: #fff; }
.chip.on b { color: #dbe8ff; }
.cant { display: flex; gap: 8px; align-items: center; }
.cant .input { max-width: 160px; font-size: 18px; font-weight: 600; }
.hecho { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 10px 0; }
.hecho-ico { color: var(--verde); background: var(--verde-tint); border-radius: 50%; padding: 12px; display: inline-flex; }
.hecho p { margin: 0; font-size: 16px; }
@media (max-width: 720px) {
  .tipos { grid-template-columns: repeat(2, 1fr); }
}
</style>
