<script setup>
import { onMounted, ref, watch } from 'vue';
import { api, apiError, fechaCorta, formatCLP, hoyISO } from '../api.js';
import { useDatosStore } from '../stores/datos.js';
import Icono from '../components/Icono.vue';
import NuevaCompraModal from '../components/NuevaCompraModal.vue';

const datos = useDatosStore();
const items = ref([]);
const resumen = ref(null);
const proveedorId = ref('');
const estado = ref('');
const error = ref('');
const abierta = ref(null);

async function cargar() {
  try {
    const params = { proveedor_id: proveedorId.value || undefined, estado_pago: estado.value || undefined };
    const [l, r] = await Promise.all([api.get('/pedidos', { params }), api.get('/pedidos/resumen')]);
    items.value = l.data.items;
    resumen.value = r.data;
  } catch (e) { error.value = apiError(e); }
}
onMounted(() => { datos.cargar().catch(() => {}); cargar(); });
watch([proveedorId, estado], cargar);

async function pagar(f) {
  try {
    await api.patch(`/pedidos/${f.id}/pago`, { estado_pago: f.estado_pago === 'pagada' ? 'no_pagada' : 'pagada', fecha_pago: hoyISO() });
    cargar();
  } catch (e) { error.value = apiError(e); }
}
const vencida = (f) => f.estado_pago === 'no_pagada' && f.fecha_vencimiento_pago && f.fecha_vencimiento_pago < hoyISO();
</script>

<template>
  <div class="pagina">
    <div class="pagina-head">
      <div><h1>Compras</h1><p>Facturas de proveedor. Lo que llega suma stock en la ubicación que elijas.</p></div>
      <button class="btn btn-primario" @click="abierta = { nueva: true }"><Icono n="mas" :size="18" /> Nueva compra</button>
    </div>

    <div v-if="resumen" class="resumen">
      <div class="card r"><small>Por pagar</small><strong>{{ formatCLP(resumen.pendientes.total) }}</strong><span class="muted">{{ resumen.pendientes.n }} facturas</span></div>
      <div class="card r" :class="{ alerta: resumen.vencidas.n }"><small>Vencidas</small><strong>{{ formatCLP(resumen.vencidas.total) }}</strong><span class="muted">{{ resumen.vencidas.n }} facturas</span></div>
      <div class="card r"><small>Total comprado</small><strong>{{ formatCLP(resumen.gasto_total) }}</strong><span class="muted">{{ resumen.n_facturas }} facturas, con IVA</span></div>
    </div>

    <div class="filtros">
      <select v-model="proveedorId" class="select" aria-label="Proveedor">
        <option value="">Todos los proveedores</option>
        <option v-for="p in datos.proveedores" :key="p.id" :value="p.id">{{ p.nombre }}</option>
      </select>
      <select v-model="estado" class="select" aria-label="Pago">
        <option value="">Pagadas y por pagar</option><option value="no_pagada">Por pagar</option><option value="pagada">Pagadas</option>
      </select>
    </div>
    <p v-if="error" class="error">{{ error }}</p>
    <div class="card tabla-wrap">
      <table class="tabla">
        <thead><tr><th>Recibida</th><th>Proveedor</th><th>N°</th><th>Entró a</th><th class="num">Neto</th><th class="num">Total</th><th>Pago</th><th></th></tr></thead>
        <tbody>
          <tr v-for="f in items" :key="f.id" class="clic" :class="{ anulada: f.anulada }" @click="!f.anulada && (abierta = { id: f.id })">
            <td>{{ fechaCorta(f.fecha_recibo) }}</td>
            <td><strong>{{ f.proveedor_nombre }}</strong></td>
            <td class="muted">{{ f.numero_factura || 's/n' }}</td>
            <td class="muted">{{ f.ubicacion_nombre }}</td>
            <td class="num">{{ formatCLP(f.total) }}</td>
            <td class="num"><strong>{{ formatCLP(f.total_con_iva) }}</strong></td>
            <td>
              <span v-if="f.anulada" class="pill gris" :title="f.motivo_anulacion">Anulada</span>
              <span v-else-if="f.estado_pago === 'pagada'" class="pill verde">Pagada</span>
              <span v-else class="pill" :class="vencida(f) ? 'rojo' : 'naranjo'">{{ vencida(f) ? 'Vencida' : 'Por pagar' }}</span>
            </td>
            <td class="num">
              <button v-if="!f.anulada" class="btn btn-sm" @click.stop="pagar(f)">{{ f.estado_pago === 'pagada' ? 'Desmarcar' : 'Marcar pagada' }}</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="!items.length" class="vacio">Sin compras registradas.</p>
    </div>
    <NuevaCompraModal v-if="abierta" :factura-id="abierta.id" @close="abierta = null" @guardada="abierta = null; cargar()" />
  </div>
</template>

<style scoped>
.resumen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 16px; }
.r { padding: 14px 18px; display: flex; flex-direction: column; gap: 2px; }
.r small { color: var(--ink-soft); font-weight: 600; }
.r strong { font-size: 24px; }
.r.alerta { background: var(--rojo-tint); border-color: #f4c2bf; }
tr.anulada td { opacity: 0.55; text-decoration: line-through; }
tr.anulada td:nth-child(7) { text-decoration: none; }
@media (max-width: 720px) { .resumen { grid-template-columns: 1fr; } }
</style>
