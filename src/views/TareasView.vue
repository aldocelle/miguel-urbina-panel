<script setup>
import { onMounted, ref } from 'vue';
import { api, apiError, venceEtiqueta } from '../api.js';

const items = ref([]);
const verHechas = ref(false);
const nueva = ref('');
const vence = ref('');
const error = ref('');

async function cargar() {
  try { items.value = (await api.get('/tareas', { params: { hechas: verHechas.value ? 1 : undefined } })).data; } catch (e) { error.value = apiError(e); }
}
onMounted(cargar);

async function crear() {
  if (!nueva.value.trim()) return;
  try {
    await api.post('/tareas', { titulo: nueva.value.trim(), vence: vence.value || null });
    nueva.value = '';
    vence.value = '';
    cargar();
  } catch (e) { error.value = apiError(e); }
}
async function cambiar(t, estado) {
  await api.patch(`/tareas/${t.id}`, { estado });
  cargar();
}
async function borrar(t) {
  await api.delete(`/tareas/${t.id}`);
  cargar();
}
function pill(t) {
  if (t.estado === 'hecha') return { texto: 'Hecha', tono: 'verde' };
  if (t.estado === 'en_proceso') return { texto: 'En proceso', tono: 'azul' };
  return venceEtiqueta(t.vence) || { texto: 'Pendiente', tono: 'verde' };
}
</script>

<template>
  <div class="pagina estrecha">
    <div class="pagina-head"><div><h1>Tareas</h1><p>Lo que no se puede olvidar.</p></div></div>
    <form class="card nueva" @submit.prevent="crear">
      <input v-model="nueva" class="input" placeholder="Nueva tarea: llamar al proveedor, confirmar instalación…" />
      <input v-model="vence" class="input fecha" type="date" aria-label="Vence" />
      <button class="btn btn-primario" :disabled="!nueva.trim()">Agregar</button>
    </form>
    <label class="check"><input v-model="verHechas" type="checkbox" @change="cargar" /> Mostrar las hechas</label>
    <p v-if="error" class="error">{{ error }}</p>
    <div class="card">
      <div v-for="t in items" :key="t.id" class="tarea" :class="{ hecha: t.estado === 'hecha' }">
        <button class="caja" :class="{ on: t.estado === 'hecha' }" :aria-label="t.estado === 'hecha' ? 'Marcar pendiente' : 'Marcar hecha'" @click="cambiar(t, t.estado === 'hecha' ? 'pendiente' : 'hecha')">
          <span v-if="t.estado === 'hecha'">✓</span>
        </button>
        <span class="tt">{{ t.titulo }}</span>
        <button v-if="t.estado === 'pendiente'" class="btn btn-sm" @click="cambiar(t, 'en_proceso')">Empezar</button>
        <span class="pill" :class="pill(t).tono">{{ pill(t).texto }}</span>
        <button class="btn-icono" aria-label="Borrar tarea" @click="borrar(t)">✕</button>
      </div>
      <p v-if="!items.length" class="vacio">Sin tareas.</p>
    </div>
  </div>
</template>

<style scoped>
.estrecha { max-width: 900px; }
.nueva { display: flex; gap: 10px; padding: 12px; margin-bottom: 10px; }
.nueva .fecha { max-width: 170px; }
.check { display: inline-flex; gap: 8px; align-items: center; font-size: 14px; margin: 4px 0 12px; }
.tarea { display: flex; align-items: center; gap: 14px; padding: 14px 18px; border-bottom: 1px solid var(--line-soft); }
.tarea:last-child { border-bottom: 0; }
.tt { flex: 1; font-size: 16px; }
.tarea.hecha .tt { text-decoration: line-through; color: var(--ink-soft); }
.caja { width: 24px; height: 24px; border-radius: 6px; border: 2px solid #b9c2d3; background: #fff; display: grid; place-items: center; color: #fff; font-weight: 800; flex: none; }
.caja.on { background: var(--verde); border-color: var(--verde); }
@media (max-width: 720px) { .nueva { flex-wrap: wrap; } .nueva .fecha { max-width: none; } }
</style>
