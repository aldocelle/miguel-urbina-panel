<script setup>
import { computed, onMounted, ref } from 'vue';
import { api, apiError, conUnidad, formatCant, plural } from '../api.js';
import { useDatosStore } from '../stores/datos.js';
import Icono from '../components/Icono.vue';
import Modal from '../components/Modal.vue';

const datos = useDatosStore();
const items = ref([]);
const error = ref('');
const editando = ref(null);
const sugerido = ref(null);
const busy = ref(false);

async function cargar() {
  try { items.value = (await api.get('/proveedores', { params: { limit: 200 } })).data.items; } catch (e) { error.value = apiError(e); }
}
onMounted(cargar);

function abrir(p) {
  editando.value = p ? { ...p } : { nombre: '', rut: '', contacto_nombre: '', telefono: '', email: '', notas: '' };
}
async function guardar() {
  busy.value = true;
  error.value = '';
  try {
    const { id, activo, n_items, ...cuerpo } = editando.value;
    if (id) await api.patch(`/proveedores/${id}`, cuerpo);
    else await api.post('/proveedores', cuerpo);
    editando.value = null;
    datos.cargar(true);
    cargar();
  } catch (e) { error.value = apiError(e, 'No se pudo guardar.'); } finally { busy.value = false; }
}
async function baja() {
  if (!confirm(`¿Dar de baja a ${editando.value.nombre}?`)) return;
  await api.delete(`/proveedores/${editando.value.id}`);
  editando.value = null;
  cargar();
}

async function verSugerido(p) {
  try { sugerido.value = (await api.get(`/proveedores/${p.id}/pedido-sugerido`)).data; } catch (e) { error.value = apiError(e); }
}

/* El pedido como texto para pegar en WhatsApp. No manda nada solo. */
const texto = computed(() => sugerido.value
  ? `Hola, necesito cotizar/pedir:\n${sugerido.value.items.map((i) => `• ${formatCant(i.cantidad_sugerida)} ${plural(i.unidad)} de ${i.nombre}`).join('\n')}\nGracias.`
  : '');
const linkWsp = computed(() => {
  const tel = (sugerido.value?.telefono || '').replace(/\D/g, '');
  return `https://wa.me/${tel}?text=${encodeURIComponent(texto.value)}`;
});
const copiado = ref(false);
async function copiar() {
  await navigator.clipboard.writeText(texto.value);
  copiado.value = true;
  setTimeout(() => { copiado.value = false; }, 1600);
}
</script>

<template>
  <div class="pagina">
    <div class="pagina-head">
      <div><h1>Proveedores</h1><p>A quién se le compra cada cosa, y qué hay que pedir.</p></div>
      <button class="btn btn-primario" @click="abrir(null)"><Icono n="mas" :size="18" /> Nuevo proveedor</button>
    </div>
    <p v-if="error" class="error">{{ error }}</p>
    <div class="grid">
      <article v-for="p in items" :key="p.id" class="card prov">
        <div class="prov-top">
          <span class="ico"><Icono n="camion" :size="22" /></span>
          <div>
            <strong>{{ p.nombre }}</strong>
            <small class="muted">{{ [p.rut, p.contacto_nombre].filter(Boolean).join(' · ') || '—' }}</small>
          </div>
        </div>
        <div class="muted datos">
          <span v-if="p.telefono">{{ p.telefono }}</span><span v-if="p.email">{{ p.email }}</span>
          <span>{{ p.n_items }} insumos</span>
        </div>
        <div class="acc">
          <button class="btn btn-sm" @click="abrir(p)"><Icono n="editar" :size="15" /> Editar</button>
          <button class="btn btn-sm btn-primario" @click="verSugerido(p)">Pedido sugerido</button>
        </div>
      </article>
    </div>
    <p v-if="!items.length" class="vacio">Sin proveedores todavía.</p>

    <Modal v-if="editando" :titulo="editando.id ? 'Editar proveedor' : 'Nuevo proveedor'" @close="editando = null">
      <div class="campo"><label for="p-n">Nombre *</label><input id="p-n" v-model="editando.nombre" class="input" /></div>
      <div class="fila-2">
        <div class="campo"><label for="p-r">RUT</label><input id="p-r" v-model="editando.rut" class="input" placeholder="76.123.456-7" /></div>
        <div class="campo"><label for="p-c">Contacto</label><input id="p-c" v-model="editando.contacto_nombre" class="input" /></div>
      </div>
      <div class="fila-2">
        <div class="campo"><label for="p-t">Teléfono / WhatsApp</label><input id="p-t" v-model="editando.telefono" class="input" placeholder="+56 9 …" /></div>
        <div class="campo"><label for="p-e">Correo</label><input id="p-e" v-model="editando.email" class="input" /></div>
      </div>
      <div class="campo"><label for="p-no">Notas</label><textarea id="p-no" v-model="editando.notas" class="textarea"></textarea></div>
      <div class="modal-acciones">
        <button v-if="editando.id" class="btn btn-peligro" style="margin-right: auto" @click="baja">Dar de baja</button>
        <button class="btn" @click="editando = null">Cancelar</button>
        <button class="btn btn-primario" :disabled="busy || !editando.nombre.trim()" @click="guardar">Guardar</button>
      </div>
    </Modal>

    <Modal v-if="sugerido" :titulo="`Pedido sugerido · ${sugerido.proveedor}`" @close="sugerido = null">
      <p v-if="!sugerido.items.length" class="vacio">Nada de este proveedor está bajo el mínimo. 👌</p>
      <template v-else>
        <table class="tabla">
          <thead><tr><th>Insumo</th><th class="num">Hay</th><th class="num">Mínimo</th><th class="num">Pedir</th></tr></thead>
          <tbody>
            <tr v-for="i in sugerido.items" :key="i.id">
              <td>{{ i.nombre }}</td><td class="num">{{ formatCant(i.stock_total) }}</td><td class="num">{{ formatCant(i.stock_minimo) }}</td>
              <td class="num"><strong>{{ conUnidad(i.cantidad_sugerida, i.unidad) }}</strong></td>
            </tr>
          </tbody>
        </table>
        <pre class="texto">{{ texto }}</pre>
        <div class="modal-acciones">
          <button class="btn" @click="copiar">{{ copiado ? 'Copiado ✓' : 'Copiar texto' }}</button>
          <a v-if="sugerido.telefono" class="btn btn-primario" :href="linkWsp" target="_blank" rel="noopener"><Icono n="whatsapp" :size="18" /> Abrir WhatsApp</a>
        </div>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
.prov { padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.prov-top { display: flex; gap: 12px; align-items: center; }
.prov-top strong { display: block; font-size: 16px; }
.ico { width: 42px; height: 42px; border-radius: 11px; display: grid; place-items: center; color: #fff; background: linear-gradient(160deg, #2bc3df, #0a93b6); flex: none; }
.datos { display: flex; gap: 12px; flex-wrap: wrap; font-size: 13.5px; }
.acc { display: flex; gap: 8px; }
.texto { white-space: pre-wrap; background: #f6f8fc; border: 1px solid var(--line); border-radius: var(--r-md); padding: 12px; font-family: inherit; font-size: 14px; margin: 0; }
</style>
