<script setup>
import { onMounted, ref } from 'vue';
import { api, apiError, CATEGORIAS, conUnidad, fechaHora, formatCant, LISTA_UNIDADES, plural, TIPOS_MOV } from '../api.js';
import { useDatosStore } from '../stores/datos.js';
import Modal from './Modal.vue';
import Icono from './Icono.vue';

const props = defineProps({ id: { type: String, default: null } });
const emit = defineEmits(['close', 'guardado']);
const datos = useDatosStore();

const f = ref({ nombre: '', codigo: '', categoria: 'vinilo', unidad: 'rollo', stock_minimo: 0, precio_costo: 0, proveedor_id: '', descripcion: '' });
const inicial = ref({});           // ubicacion_id → cantidad (solo al crear)
const detalle = ref(null);
const busy = ref(false);
const error = ref('');

onMounted(async () => {
  await datos.cargar().catch(() => {});
  if (!props.id) return;
  try {
    const { data } = await api.get(`/inventario/${props.id}`);
    detalle.value = data;
    for (const k of Object.keys(f.value)) f.value[k] = data[k] ?? '';
  } catch (e) { error.value = apiError(e, 'No se pudo cargar el insumo.'); }
});

async function guardar() {
  busy.value = true;
  error.value = '';
  try {
    const cuerpo = { ...f.value, proveedor_id: f.value.proveedor_id || null, stock_minimo: Number(f.value.stock_minimo) || 0, precio_costo: Number(f.value.precio_costo) || 0 };
    if (props.id) await api.patch(`/inventario/${props.id}`, cuerpo);
    else {
      cuerpo.stock_inicial = Object.entries(inicial.value).filter(([, c]) => Number(c) > 0).map(([ubicacion_id, cantidad]) => ({ ubicacion_id, cantidad: Number(cantidad) }));
      await api.post('/inventario', cuerpo);
    }
    datos.cambio();
    emit('guardado');
  } catch (e) {
    error.value = apiError(e, 'No se pudo guardar el insumo.');
  } finally { busy.value = false; }
}

async function darDeBaja() {
  if (!confirm(`¿Dar de baja «${f.value.nombre}»? Deja de aparecer en las listas; su historial se conserva.`)) return;
  try {
    await api.delete(`/inventario/${props.id}`);
    emit('guardado');
  } catch (e) { error.value = apiError(e); }
}

const hay = (ub) => detalle.value?.por_ubicacion.find((p) => p.ubicacion_id === ub)?.cantidad || 0;
</script>

<template>
  <Modal :titulo="props.id ? f.nombre || 'Insumo' : 'Nuevo insumo'" ancho @close="emit('close')">
    <div v-if="detalle" class="reparto">
      <div v-for="u in datos.ubicaciones" :key="u.id" class="rep" :class="{ cero: !hay(u.id) }">
        <small>{{ u.nombre }}</small><strong>{{ formatCant(hay(u.id)) }}</strong>
      </div>
      <div class="rep total"><small>Total</small><strong>{{ conUnidad(detalle.stock_total, detalle.unidad) }}</strong></div>
      <button class="btn btn-primario" @click="datos.abrirMover({ item_id: props.id }); emit('close')"><Icono n="mover" :size="16" /> Mover</button>
    </div>

    <div class="fila-2">
      <div class="campo"><label for="i-nombre">Nombre *</label><input id="i-nombre" v-model="f.nombre" class="input" placeholder="Ej.: Vinilo Negro Mate" /></div>
      <div class="campo"><label for="i-cod">Código</label><input id="i-cod" v-model="f.codigo" class="input" placeholder="Opcional (SKU del proveedor)" /></div>
    </div>
    <div class="fila-3">
      <div class="campo">
        <label for="i-cat">Categoría</label>
        <select id="i-cat" v-model="f.categoria" class="select"><option v-for="(t, k) in CATEGORIAS" :key="k" :value="k">{{ t }}</option></select>
      </div>
      <div class="campo">
        <label for="i-uni">Se cuenta en</label>
        <select id="i-uni" v-model="f.unidad" class="select"><option v-for="u in LISTA_UNIDADES" :key="u" :value="u">{{ plural(u) }}</option></select>
      </div>
      <div class="campo">
        <label for="i-prov">Proveedor habitual</label>
        <select id="i-prov" v-model="f.proveedor_id" class="select">
          <option value="">—</option>
          <option v-for="p in datos.proveedores" :key="p.id" :value="p.id">{{ p.nombre }}</option>
        </select>
      </div>
    </div>
    <div class="fila-2">
      <div class="campo">
        <label for="i-min">Stock mínimo (total)</label>
        <input id="i-min" v-model.number="f.stock_minimo" class="input" type="number" min="0" step="0.5" />
        <span class="ayuda">Bajo este número sale como «Crítico» y entra al pedido sugerido.</span>
      </div>
      <div class="campo"><label for="i-costo">Costo unitario (neto)</label><input id="i-costo" v-model.number="f.precio_costo" class="input" type="number" min="0" step="1" /></div>
    </div>

    <div v-if="!props.id" class="campo">
      <span class="etq">¿Cuánto hay hoy y dónde? <span class="muted">(opcional)</span></span>
      <div class="inicial">
        <label v-for="u in datos.ubicaciones" :key="u.id">
          <span>{{ u.nombre }}</span>
          <input v-model="inicial[u.id]" class="input" type="number" min="0" step="0.5" inputmode="decimal" placeholder="0" />
        </label>
      </div>
    </div>

    <div v-if="detalle?.movimientos.length" class="historial">
      <strong>Últimos movimientos</strong>
      <ul>
        <li v-for="m in detalle.movimientos.slice(0, 12)" :key="m.id">
          <span class="muted">{{ fechaHora(m.created_at) }}</span>
          <span>{{ TIPOS_MOV[m.tipo] }} · <b>{{ formatCant(m.cantidad) }}</b></span>
          <span class="muted">{{ m.desde_nombre || '·' }} → {{ m.hacia_nombre || (m.trabajo_titulo || 'usado') }}</span>
          <span class="muted">{{ m.usuario_nombre }}</span>
        </li>
      </ul>
    </div>

    <p v-if="error" class="error">{{ error }}</p>
    <div class="modal-acciones">
      <button v-if="props.id" class="btn btn-peligro" style="margin-right: auto" @click="darDeBaja">Dar de baja</button>
      <button class="btn" @click="emit('close')">Cancelar</button>
      <button class="btn btn-primario" :disabled="busy || !f.nombre.trim()" @click="guardar">{{ busy ? 'Guardando…' : 'Guardar' }}</button>
    </div>
  </Modal>
</template>

<style scoped>
.reparto { display: flex; flex-wrap: wrap; gap: 8px; align-items: stretch; }
.rep { display: flex; flex-direction: column; padding: 8px 12px; border-radius: var(--r-md); background: var(--azul-tint); min-width: 92px; }
.rep small { font-size: 12px; color: var(--ink-soft); }
.rep strong { font-size: 18px; color: var(--azul-osc); }
.rep.cero { background: var(--gris-tint); } .rep.cero strong { color: #b3bccc; }
.rep.total { background: #0f1a33; } .rep.total small { color: #9fb0d6; } .rep.total strong { color: #fff; }
.reparto .btn { margin-left: auto; align-self: center; }
.inicial { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.inicial label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--ink-2); }
.historial { border-top: 1px solid var(--line); padding-top: 10px; }
.historial ul { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 6px; font-size: 13.5px; }
.historial li { display: grid; grid-template-columns: 110px 1fr 1.3fr 100px; gap: 8px; }
@media (max-width: 720px) { .historial li { grid-template-columns: 1fr 1fr; } }
</style>
