<script setup>
import { onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api, apiError, CATEGORIAS, conUnidad, formatCLP } from '../api.js';
import { useDatosStore } from '../stores/datos.js';
import Icono from '../components/Icono.vue';
import InsumoModal from '../components/InsumoModal.vue';

const route = useRoute();
const datos = useDatosStore();
const items = ref([]);
const q = ref('');
const categoria = ref('');
const bajoStock = ref(!!route.query.bajo_stock);
const orden = ref('nombre');
const dir = ref('asc');
const error = ref('');
const abierto = ref(null);

async function cargar() {
  try {
    const { data } = await api.get('/inventario', { params: {
      limit: 500, exportar: 1, q: q.value || undefined, categoria: categoria.value || undefined,
      bajo_stock: bajoStock.value ? 1 : undefined, orden: orden.value, dir: dir.value,
    } });
    items.value = data.items;
  } catch (e) { error.value = apiError(e); }
}
onMounted(cargar);
watch([categoria, bajoStock, orden, dir], cargar);
watch(() => datos.version, cargar);
let t;
watch(q, () => { clearTimeout(t); t = setTimeout(cargar, 250); });

function ordenar(c) {
  if (orden.value === c) dir.value = dir.value === 'asc' ? 'desc' : 'asc';
  else { orden.value = c; dir.value = 'asc'; }
}
const flecha = (c) => (orden.value === c ? (dir.value === 'asc' ? ' ↑' : ' ↓') : '');

/* Excel (CSV con ; y BOM, como en Vidas). */
function exportar() {
  const filas = [['Insumo', 'Categoría', 'Unidad', 'Stock total', 'Mínimo', 'Costo', 'Valor', 'Proveedor']]
    .concat(items.value.map((i) => [i.nombre, CATEGORIAS[i.categoria], i.unidad, String(i.stock_total).replace('.', ','), String(i.stock_minimo).replace('.', ','), i.precio_costo, i.valor, i.proveedor_nombre || '']));
  const csv = '﻿' + filas.map((f) => f.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'insumos.csv';
  a.click();
}
</script>

<template>
  <div class="pagina">
    <div class="pagina-head">
      <div><h1>Insumos</h1><p>El catálogo: vinilos, láminas, insumos y herramientas.</p></div>
      <div style="display: flex; gap: 10px">
        <button class="btn" @click="exportar">Exportar Excel</button>
        <button class="btn btn-primario" @click="abierto = { nuevo: true }"><Icono n="mas" :size="18" /> Nuevo insumo</button>
      </div>
    </div>
    <div class="filtros">
      <input v-model="q" class="input" placeholder="Buscar nombre o código…" />
      <select v-model="categoria" class="select" aria-label="Categoría">
        <option value="">Todas las categorías</option>
        <option v-for="(t, k) in CATEGORIAS" :key="k" :value="k">{{ t }}</option>
      </select>
      <label class="check"><input v-model="bajoStock" type="checkbox" /> Solo bajo el mínimo</label>
    </div>
    <p v-if="error" class="error">{{ error }}</p>
    <div class="card tabla-wrap">
      <table class="tabla">
        <thead>
          <tr>
            <th><button class="th" @click="ordenar('nombre')">Insumo{{ flecha('nombre') }}</button></th>
            <th><button class="th" @click="ordenar('categoria')">Categoría{{ flecha('categoria') }}</button></th>
            <th class="num"><button class="th" @click="ordenar('stock_total')">Stock{{ flecha('stock_total') }}</button></th>
            <th class="num"><button class="th" @click="ordenar('stock_minimo')">Mínimo{{ flecha('stock_minimo') }}</button></th>
            <th class="num"><button class="th" @click="ordenar('precio_costo')">Costo{{ flecha('precio_costo') }}</button></th>
            <th class="num">Valor</th>
            <th>Proveedor</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="i in items" :key="i.id" class="clic" @click="abierto = { id: i.id }">
            <td><strong>{{ i.nombre }}</strong><div v-if="i.codigo" class="muted" style="font-size: 12.5px">{{ i.codigo }}</div></td>
            <td>{{ CATEGORIAS[i.categoria] }}</td>
            <td class="num"><strong :class="{ negativo: i.stock_total < 0 }">{{ conUnidad(i.stock_total, i.unidad) }}</strong></td>
            <td class="num muted">{{ i.stock_minimo }}</td>
            <td class="num">{{ formatCLP(i.precio_costo) }}</td>
            <td class="num">{{ formatCLP(i.valor) }}</td>
            <td class="muted">{{ i.proveedor_nombre || '—' }}</td>
            <td><span class="pill" :class="{ critico: 'rojo', bajo: 'naranjo', ok: 'verde' }[i.estado_stock]">{{ { critico: '¡Crítico!', bajo: 'Bajo', ok: 'OK' }[i.estado_stock] }}</span></td>
          </tr>
        </tbody>
      </table>
      <p v-if="!items.length" class="vacio">No hay insumos con esos filtros.</p>
    </div>
    <InsumoModal v-if="abierto" :id="abierto.id" @close="abierto = null" @guardado="abierto = null; cargar()" />
  </div>
</template>

<style scoped>
.th { background: none; border: 0; padding: 0; font: inherit; color: inherit; text-transform: inherit; letter-spacing: inherit; }
.check { display: inline-flex; gap: 8px; align-items: center; font-size: 14px; }
</style>
