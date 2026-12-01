<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { api, apiError, CATEGORIAS, formatCant, formatCLP, plural, TIPOS_UBICACION } from '../api.js';
import { useDatosStore } from '../stores/datos.js';
import Icono from '../components/Icono.vue';

/* El problema de Miguel en una tabla: cada insumo, cuánto hay en CADA lugar.
   Tocar una celda abre «Mover» con ese insumo y ese origen ya elegidos. */
const datos = useDatosStore();
const items = ref([]);
const q = ref('');
const categoria = ref('');
const soloEn = ref('');
const error = ref('');
const cargando = ref(true);

async function cargar() {
  try {
    const { data } = await api.get('/inventario', { params: { limit: 500, exportar: 1, q: q.value || undefined, categoria: categoria.value || undefined, ubicacion_id: soloEn.value || undefined } });
    items.value = data.items;
    error.value = '';
  } catch (e) { error.value = apiError(e); } finally { cargando.value = false; }
}
onMounted(async () => { await datos.cargar().catch(() => {}); cargar(); });
watch([categoria, soloEn], cargar);
watch(() => datos.version, () => { cargar(); datos.cargar(true); });
let t;
watch(q, () => { clearTimeout(t); t = setTimeout(cargar, 250); });

const cols = computed(() => (soloEn.value ? datos.ubicaciones.filter((u) => u.id === soloEn.value) : datos.ubicaciones));
const en = (it, ub) => it.por_ubicacion.find((p) => p.ubicacion_id === ub)?.cantidad || 0;

const ICONO_UB = { bodega: 'bodega', taller: 'scissors', maquina: 'cubo', vehiculo: 'camion', otro: 'pin' };
</script>

<template>
  <div class="pagina">
    <div class="pagina-head">
      <div>
        <h1>Bodega</h1>
        <p>Dónde está cada cosa. Toca una cantidad para moverla.</p>
      </div>
      <div style="display: flex; gap: 10px; flex-wrap: wrap">
        <router-link to="/movimientos" class="btn"><Icono n="historial" :size="18" /> Movimientos</router-link>
        <button class="btn btn-primario" @click="datos.abrirMover({ tipo: 'ajuste' })"><Icono n="conteo" :size="18" /> Registrar conteo</button>
      </div>
    </div>

    <div class="ubicaciones">
      <button class="ub card" :class="{ on: !soloEn }" @click="soloEn = ''">
        <span class="ub-ico todas"><Icono n="bodega" :size="22" /></span>
        <span><strong>Todas</strong><small>{{ datos.ubicaciones.length }} ubicaciones</small></span>
      </button>
      <button v-for="u in datos.ubicaciones" :key="u.id" class="ub card" :class="{ on: soloEn === u.id }" @click="soloEn = soloEn === u.id ? '' : u.id">
        <span class="ub-ico" :class="u.tipo"><Icono :n="ICONO_UB[u.tipo]" :size="22" /></span>
        <span>
          <strong>{{ u.nombre }}</strong>
          <small>{{ TIPOS_UBICACION[u.tipo] }} · {{ u.n_items }} insumos · {{ formatCLP(u.valor) }}</small>
        </span>
      </button>
    </div>

    <div class="filtros">
      <input v-model="q" class="input" placeholder="Buscar insumo…" />
      <select v-model="categoria" class="select" aria-label="Categoría">
        <option value="">Todas las categorías</option>
        <option v-for="(t, k) in CATEGORIAS" :key="k" :value="k">{{ t }}</option>
      </select>
    </div>

    <p v-if="error" class="error">{{ error }}</p>
    <div class="card tabla-wrap">
      <table class="tabla matriz">
        <thead>
          <tr>
            <th>Insumo</th>
            <th v-for="u in cols" :key="u.id" class="num">{{ u.nombre }}</th>
            <th class="num">Total</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="it in items" :key="it.id">
            <td>
              <strong>{{ it.nombre }}</strong>
              <div class="muted peq">{{ CATEGORIAS[it.categoria] }} · {{ plural(it.unidad) }}</div>
            </td>
            <td v-for="u in cols" :key="u.id" class="num">
              <button
                class="celda" :class="{ cero: !en(it, u.id), neg: en(it, u.id) < 0 }"
                :aria-label="`Mover ${it.nombre} desde ${u.nombre}`"
                @click="datos.abrirMover({ item_id: it.id, desde: en(it, u.id) > 0 ? u.id : null, tipo: en(it, u.id) > 0 ? 'traspaso' : 'entrada', hacia: en(it, u.id) > 0 ? null : u.id })"
              >{{ en(it, u.id) ? formatCant(en(it, u.id)) : '·' }}</button>
            </td>
            <td class="num total">
              <span :class="{ negativo: it.stock_total < 0 }">{{ formatCant(it.stock_total) }}</span>
              <span v-if="it.estado_stock !== 'ok'" class="pill" :class="it.estado_stock === 'critico' ? 'rojo' : 'naranjo'">{{ it.estado_stock === 'critico' ? 'Crítico' : 'Bajo' }}</span>
            </td>
            <td class="num">
              <button class="btn btn-sm" @click="datos.abrirMover({ item_id: it.id })"><Icono n="mover" :size="15" /> Mover</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="!cargando && !items.length" class="vacio">No hay insumos con esos filtros.</p>
    </div>
  </div>
</template>

<style scoped>
.ubicaciones { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; margin-bottom: 16px; }
.ub { display: flex; gap: 12px; align-items: center; padding: 12px 14px; text-align: left; color: var(--ink); }
.ub.on { border-color: var(--azul); box-shadow: 0 0 0 2px rgba(29, 108, 242, 0.2); }
.ub strong { display: block; font-size: 15px; }
.ub small { color: var(--ink-soft); font-size: 12.5px; }
.ub-ico { width: 42px; height: 42px; border-radius: 11px; display: grid; place-items: center; color: #fff; flex: none; background: linear-gradient(160deg, #3d8bff, #1557e0); }
.ub-ico.taller { background: linear-gradient(160deg, #ffad3b, #f07c0a); }
.ub-ico.maquina { background: linear-gradient(160deg, #a066ff, #7036e6); }
.ub-ico.vehiculo { background: linear-gradient(160deg, #2bc3df, #0a93b6); }
.ub-ico.todas { background: linear-gradient(160deg, #46526e, #1d2742); }
.peq { font-size: 12.5px; }
.celda {
  min-width: 56px; padding: 7px 10px; border-radius: 8px; border: 1px solid transparent; background: var(--azul-tint);
  color: var(--azul-osc); font-weight: 700; font-variant-numeric: tabular-nums;
}
.celda:hover { border-color: var(--azul); }
.celda.cero { background: none; color: #c3cad8; font-weight: 400; }
.celda.cero:hover { background: var(--gris-tint); color: var(--ink-soft); }
.celda.neg { background: var(--rojo-tint); color: var(--rojo); }
.total { font-weight: 800; font-size: 16px; }
.total .pill { margin-left: 8px; font-size: 12px; padding: 3px 9px; }
</style>
