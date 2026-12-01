<script setup>
import { onMounted, ref } from 'vue';
import { api, apiError, conUnidad, ESTADOS_TRABAJO, fechaHora, formatCLP, TIPOS_TRABAJO } from '../api.js';
import { useDatosStore } from '../stores/datos.js';
import Modal from './Modal.vue';
import Icono from './Icono.vue';

const props = defineProps({ id: { type: String, default: null }, tipo: { type: String, default: 'instalacion' }, fecha: String });
const emit = defineEmits(['close', 'guardado']);
const datos = useDatosStore();

const f = ref({ titulo: '', tipo: props.tipo, cliente: '', vehiculo: '', lugar: '', fecha: props.fecha || '', hora: '', estado: 'programado', avance: 0, notas: '' });
const detalle = ref(null);
const busy = ref(false);
const error = ref('');

onMounted(async () => {
  if (!props.id) return;
  try {
    const { data } = await api.get(`/trabajos/${props.id}`);
    detalle.value = data;
    for (const k of Object.keys(f.value)) f.value[k] = data[k] ?? '';
  } catch (e) { error.value = apiError(e, 'No se pudo cargar el trabajo.'); }
});

async function guardar() {
  busy.value = true;
  error.value = '';
  try {
    const cuerpo = { ...f.value, avance: Number(f.value.avance) || 0, fecha: f.value.fecha || null, hora: f.value.hora || null };
    if (props.id) await api.patch(`/trabajos/${props.id}`, cuerpo);
    else await api.post('/trabajos', cuerpo);
    emit('guardado');
  } catch (e) {
    error.value = apiError(e, 'No se pudo guardar el trabajo.');
  } finally { busy.value = false; }
}

async function eliminar() {
  if (!confirm('¿Borrar este trabajo?')) return;
  try {
    await api.delete(`/trabajos/${props.id}`);
    emit('guardado');
  } catch (e) { error.value = apiError(e); }
}

function consumir() {
  datos.abrirMover({ tipo: 'consumo', trabajo_id: props.id });
  emit('close');
}
</script>

<template>
  <Modal :titulo="props.id ? 'Trabajo' : 'Nuevo trabajo'" ancho @close="emit('close')">
    <div class="fila-2">
      <div class="campo"><label for="t-titulo">Trabajo *</label><input id="t-titulo" v-model="f.titulo" class="input" placeholder="Ej.: Instalación Toyota Rav4" /></div>
      <div class="campo">
        <label for="t-tipo">Tipo</label>
        <select id="t-tipo" v-model="f.tipo" class="select"><option v-for="(t, k) in TIPOS_TRABAJO" :key="k" :value="k">{{ t }}</option></select>
      </div>
    </div>
    <div class="fila-3">
      <div class="campo"><label for="t-cli">Cliente</label><input id="t-cli" v-model="f.cliente" class="input" /></div>
      <div class="campo"><label for="t-veh">Vehículo / pieza</label><input id="t-veh" v-model="f.vehiculo" class="input" /></div>
      <div class="campo"><label for="t-lugar">Lugar</label><input id="t-lugar" v-model="f.lugar" class="input" placeholder="Comuna, taller, mesón…" /></div>
    </div>
    <div class="fila-3">
      <div class="campo"><label for="t-fecha">Fecha</label><input id="t-fecha" v-model="f.fecha" class="input" type="date" /></div>
      <div class="campo"><label for="t-hora">Hora</label><input id="t-hora" v-model="f.hora" class="input" type="time" /></div>
      <div class="campo">
        <label for="t-estado">Estado</label>
        <select id="t-estado" v-model="f.estado" class="select"><option v-for="(t, k) in ESTADOS_TRABAJO" :key="k" :value="k">{{ t }}</option></select>
      </div>
    </div>
    <div class="campo">
      <label for="t-avance">Avance: {{ f.avance }}%</label>
      <input id="t-avance" v-model.number="f.avance" type="range" min="0" max="100" step="5" />
    </div>
    <div class="campo"><label for="t-notas">Notas</label><textarea id="t-notas" v-model="f.notas" class="textarea"></textarea></div>

    <div v-if="detalle" class="consumos">
      <div class="cons-head">
        <strong>Material usado</strong>
        <span class="muted">Costo: {{ formatCLP(detalle.costo_material) }}</span>
        <button class="btn btn-sm" @click="consumir"><Icono n="mas" :size="16" /> Registrar consumo</button>
      </div>
      <ul v-if="detalle.consumos.length">
        <li v-for="m in detalle.consumos" :key="m.id">
          <span><b>{{ conUnidad(m.cantidad, m.unidad) }}</b> {{ m.item_nombre }}</span>
          <span class="muted">de {{ m.desde_nombre }} · {{ m.usuario_nombre }} · {{ fechaHora(m.created_at) }}</span>
        </li>
      </ul>
      <p v-else class="ayuda">Todavía no se registra material para este trabajo.</p>
    </div>

    <p v-if="error" class="error">{{ error }}</p>
    <div class="modal-acciones">
      <button v-if="props.id" class="btn btn-peligro" style="margin-right: auto" @click="eliminar">Borrar</button>
      <button class="btn" @click="emit('close')">Cancelar</button>
      <button class="btn btn-primario" :disabled="busy || !f.titulo.trim()" @click="guardar">{{ busy ? 'Guardando…' : 'Guardar' }}</button>
    </div>
  </Modal>
</template>

<style scoped>
.consumos { border: 1px solid var(--line); border-radius: var(--r-md); padding: 12px 14px; background: #fafbfd; }
.cons-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.cons-head .btn { margin-left: auto; }
.consumos ul { list-style: none; margin: 10px 0 0; padding: 0; display: flex; flex-direction: column; gap: 6px; font-size: 14px; }
.consumos li { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
input[type='range'] { accent-color: var(--azul); }
</style>
