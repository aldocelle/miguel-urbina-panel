<script setup>
import { onMounted, ref, watch } from 'vue';
import { api, apiError, conUnidad, fechaHora, TIPOS_MOV } from '../api.js';
import { useDatosStore } from '../stores/datos.js';

/* El kardex: lo que antes estaba en el cuaderno. */
const datos = useDatosStore();
const items = ref([]);
const total = ref(0);
const page = ref(1);
const paginas = ref(1);
const f = ref({ q: '', tipo: '', ubicacion_id: '', desde: '', hasta: '' });
const error = ref('');

async function cargar() {
  try {
    const params = { page: page.value };
    for (const [k, v] of Object.entries(f.value)) if (v) params[k] = v;
    const { data } = await api.get('/movimientos', { params });
    items.value = data.items;
    total.value = data.total;
    paginas.value = data.total_paginas;
  } catch (e) { error.value = apiError(e); }
}
onMounted(() => { datos.cargar().catch(() => {}); cargar(); });
watch(() => [f.value.tipo, f.value.ubicacion_id, f.value.desde, f.value.hasta], () => { page.value = 1; cargar(); });
watch(page, cargar);
watch(() => datos.version, cargar);
let t;
watch(() => f.value.q, () => { clearTimeout(t); t = setTimeout(() => { page.value = 1; cargar(); }, 250); });

const TONO = { traspaso: 'azul', consumo: 'naranjo', entrada: 'verde', compra: 'verde', ajuste: 'morado', compra_correccion: 'gris', compra_anulada: 'rojo' };
</script>

<template>
  <div class="pagina">
    <div class="pagina-head">
      <div><h1>Movimientos</h1><p>Todo lo que entró, se movió o se usó: quién, cuándo y para qué.</p></div>
    </div>
    <div class="filtros">
      <input v-model="f.q" class="input" placeholder="Insumo…" />
      <select v-model="f.tipo" class="select" aria-label="Tipo">
        <option value="">Todos los tipos</option>
        <option value="traspaso">Traspasos</option><option value="consumo">Consumos</option>
        <option value="entrada">Entradas</option><option value="compra">Compras</option><option value="ajuste">Ajustes de conteo</option>
      </select>
      <select v-model="f.ubicacion_id" class="select" aria-label="Ubicación">
        <option value="">Todas las ubicaciones</option>
        <option v-for="u in datos.ubicaciones" :key="u.id" :value="u.id">{{ u.nombre }}</option>
      </select>
      <input v-model="f.desde" class="input" type="date" aria-label="Desde" />
      <input v-model="f.hasta" class="input" type="date" aria-label="Hasta" />
    </div>
    <p v-if="error" class="error">{{ error }}</p>
    <div class="card tabla-wrap">
      <table class="tabla">
        <thead><tr><th>Fecha</th><th>Tipo</th><th>Insumo</th><th class="num">Cantidad</th><th>Desde</th><th>Hacia</th><th>Trabajo / factura</th><th>Quién</th></tr></thead>
        <tbody>
          <tr v-for="m in items" :key="m.id">
            <td class="muted">{{ fechaHora(m.created_at) }}</td>
            <td><span class="pill" :class="TONO[m.tipo]">{{ TIPOS_MOV[m.tipo] }}</span></td>
            <td><strong>{{ m.item_nombre }}</strong><div v-if="m.nota" class="muted" style="font-size: 12.5px">{{ m.nota }}</div></td>
            <td class="num"><strong>{{ conUnidad(m.cantidad, m.unidad) }}</strong></td>
            <td>{{ m.desde_nombre || '—' }}</td>
            <td>{{ m.hacia_nombre || '—' }}</td>
            <td>{{ m.trabajo_titulo || (m.numero_factura ? `Factura ${m.numero_factura}` : m.factura_id ? 'Factura s/n' : '—') }}</td>
            <td class="muted">{{ m.usuario_nombre }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!items.length" class="vacio">Sin movimientos con esos filtros.</p>
    </div>
    <div v-if="paginas > 1" class="pag">
      <button class="btn btn-sm" :disabled="page <= 1" @click="page--">Anterior</button>
      <span class="muted">Página {{ page }} de {{ paginas }} · {{ total }} movimientos</span>
      <button class="btn btn-sm" :disabled="page >= paginas" @click="page++">Siguiente</button>
    </div>
  </div>
</template>

<style scoped>
.pag { display: flex; gap: 12px; align-items: center; justify-content: center; margin-top: 14px; }
</style>
