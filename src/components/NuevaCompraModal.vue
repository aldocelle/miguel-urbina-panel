<script setup>
import { computed, onMounted, ref } from 'vue';
import { api, apiError, CATEGORIAS, conUnidad, formatCLP, hoyISO, LISTA_UNIDADES, plural, turnero } from '../api.js';
import { useDatosStore } from '../stores/datos.js';
import Modal from './Modal.vue';
import Icono from './Icono.vue';

/* Portado de NuevaFacturaCompraModal.vue (Vidas): mismo flujo —leer factura de
   papel, buscar ítems, IVA sugerido, corregir y anular— con lo propio de acá:
   la ubicación a la que entra la mercadería, cantidades decimales y «crear
   insumo» en una línea que todavía no está en el inventario. */
const props = defineProps({ facturaId: { type: String, default: null } });
const emit = defineEmits(['close', 'guardada']);
const datos = useDatosStore();
const editando = computed(() => !!props.facturaId);

const proveedorId = ref('');
const ubicacionId = ref('');
const numero = ref('');
const fechaRecibo = ref(hoyISO());
const fechaEmision = ref(null);
const vencePago = ref('');
const notas = ref('');
const lineas = ref([]);
const cargando = ref(false);
const busy = ref(false);
const error = ref('');

onMounted(async () => {
  await datos.cargar(true).catch(() => {});
  ubicacionId.value = datos.ubicaciones.find((u) => u.tipo === 'bodega')?.id || datos.ubicaciones[0]?.id || '';
  if (!props.facturaId) {
    try { lecturaDisponible.value = !!(await api.get('/pedidos/lectura-disponible')).data.disponible; } catch { /* sin lector */ }
    return;
  }
  cargando.value = true;
  try {
    const { data } = await api.get(`/pedidos/${props.facturaId}`);
    proveedorId.value = data.proveedor_id;
    ubicacionId.value = data.ubicacion_id;
    numero.value = data.numero_factura || '';
    fechaRecibo.value = data.fecha_recibo;
    fechaEmision.value = data.fecha_emision;
    vencePago.value = data.fecha_vencimiento_pago || '';
    notas.value = data.notas || '';
    if (data.iva != null) { ivaManual.value = true; ivaEscrito.value = data.iva; }
    lineas.value = data.lineas.map((l) => ({
      id: l.id, item_id: l.item_id, nombre: l.item_id ? l.item_nombre : l.item_nombre_libre, unidad: l.unidad,
      ubicacion_id: l.ubicacion_id || data.ubicacion_id, cantidad: l.cantidad, costo_unitario: l.costo_unitario,
    }));
  } catch (e) { error.value = apiError(e, 'No se pudo cargar la factura.'); } finally { cargando.value = false; }
});

/* ── Proveedor nuevo sin salir de la factura ── */
const creandoProv = ref(false);
const nuevoProv = ref({ nombre: '', rut: '', telefono: '' });
const errorProv = ref('');
async function crearProveedor() {
  errorProv.value = '';
  try {
    const { data } = await api.post('/proveedores', { nombre: nuevoProv.value.nombre.trim(), rut: nuevoProv.value.rut.trim() || null, telefono: nuevoProv.value.telefono.trim() || null });
    datos.proveedores = [...datos.proveedores, data].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    proveedorId.value = data.id;
    creandoProv.value = false;
  } catch (e) { errorProv.value = apiError(e, 'No se pudo crear el proveedor.'); }
}

/* ── Leer factura de papel (la imagen no se guarda) ── */
const lecturaDisponible = ref(false);
const leyendo = ref(false);
const errorLectura = ref('');
const avisos = ref([]);
const entrada = ref(null);
const camara = ref(null);

function achicar(archivo) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 2000 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? ok(b) : mal(new Error('sin imagen'))), 'image/jpeg', 0.88);
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('imagen')); };
    img.src = url;
  });
}

async function leer(ev) {
  const archivo = ev.target.files?.[0];
  ev.target.value = '';
  if (!archivo) return;
  leyendo.value = true;
  errorLectura.value = '';
  avisos.value = [];
  try {
    let parte = archivo;
    if (archivo.type.startsWith('image/')) { try { parte = await achicar(archivo); } catch { parte = archivo; } }
    const form = new FormData();
    form.append('archivo', parte, archivo.type === 'application/pdf' ? 'factura.pdf' : 'factura.jpg');
    const { data: d } = await api.post('/pedidos/leer-factura', form, { timeout: 90000 });
    if (d.proveedor_id && !proveedorId.value) proveedorId.value = d.proveedor_id;
    if (!d.proveedor_id && d.proveedor_leido && !proveedorId.value) {
      creandoProv.value = true;
      nuevoProv.value = { nombre: d.proveedor_leido, rut: d.proveedor_rut || '', telefono: '' };
    }
    if (!numero.value && d.numero_factura) numero.value = d.numero_factura;
    if (!vencePago.value && d.fecha_vencimiento_pago) vencePago.value = d.fecha_vencimiento_pago;
    for (const l of d.lineas) {
      lineas.value.push({
        item_id: l.item_id, nombre: l.item_id ? l.item_nombre : l.leido, unidad: l.unidad, leido: l.leido,
        dudosa: l.coincidencia === 'parecida', ubicacion_id: ubicacionId.value, cantidad: l.cantidad,
        costo_unitario: l.costo_unitario, crear_item: !l.item_id, categoria: 'insumo',
      });
    }
    if (d.monto_total != null && d.monto_neto != null && d.monto_total >= d.monto_neto) iva.value = d.monto_total - d.monto_neto;
    avisos.value = d.avisos || [];
  } catch (e) {
    errorLectura.value = apiError(e, 'No se pudo leer la factura. Puedes ingresarla a mano.');
  } finally { leyendo.value = false; }
}

function soltar(l) {
  l.item_id = null;
  l.nombre = l.leido;
  l.dudosa = false;
  l.crear_item = true;
}

/* ── Líneas ── */
const q = ref('');
const opciones = ref([]);
const turno = turnero();
let deb;
function buscar() {
  clearTimeout(deb);
  const vigente = turno();
  if (q.value.trim().length < 2) { opciones.value = []; return; }
  deb = setTimeout(async () => {
    try {
      const { data } = await api.get('/inventario', { params: { q: q.value.trim(), limit: 10 } });
      if (vigente()) opciones.value = data.items;
    } catch { if (vigente()) opciones.value = []; }
  }, 250);
}
function agregar(it) {
  lineas.value.push({ item_id: it.id, nombre: it.nombre, unidad: it.unidad, ubicacion_id: ubicacionId.value, cantidad: 1, costo_unitario: it.precio_costo || 0 });
  q.value = '';
  opciones.value = [];
  turno();
}
function lineaManual() {
  lineas.value.push({ item_id: null, nombre: q.value.trim(), unidad: 'rollo', categoria: 'vinilo', ubicacion_id: ubicacionId.value, cantidad: 1, costo_unitario: 0, crear_item: true });
  q.value = '';
  opciones.value = [];
}

const subtotal = (l) => Math.max(0, (Number(l.costo_unitario) || 0) * (Number(l.cantidad) || 0));
const neto = computed(() => Math.round(lineas.value.reduce((n, l) => n + subtotal(l), 0)));

/* IVA: 19 % sugerido; el que vale es el del papel (de Vidas). */
const ivaManual = ref(false);
const ivaEscrito = ref(0);
const iva = computed({
  get: () => (ivaManual.value ? ivaEscrito.value : Math.round(neto.value * 0.19)),
  set: (v) => { ivaManual.value = true; ivaEscrito.value = Math.max(0, Math.round(Number(v) || 0)); },
});
const totalConIva = computed(() => neto.value + (Number(iva.value) || 0));

const valido = computed(() => proveedorId.value && ubicacionId.value && fechaRecibo.value && lineas.value.length
  && lineas.value.every((l) => Number(l.cantidad) > 0 && (l.item_id || (l.nombre || '').trim())));

async function guardar() {
  busy.value = true;
  error.value = '';
  try {
    const cuerpo = {
      proveedor_id: proveedorId.value, ubicacion_id: ubicacionId.value, numero_factura: numero.value.trim() || null,
      fecha_recibo: fechaRecibo.value, fecha_emision: fechaEmision.value, fecha_vencimiento_pago: vencePago.value || null,
      iva: Number(iva.value) || 0, notas: notas.value.trim() || null,
      lineas: lineas.value.map((l) => ({
        ...(l.id ? { id: l.id } : {}),
        item_id: l.item_id || null,
        item_nombre_libre: l.item_id ? null : (l.nombre || '').trim(),
        crear_item: !l.item_id && !l.id && !!l.crear_item,
        unidad: l.item_id ? undefined : l.unidad,
        categoria: l.item_id ? undefined : l.categoria,
        ubicacion_id: l.ubicacion_id || ubicacionId.value,
        cantidad: Number(l.cantidad),
        costo_unitario: Number(l.costo_unitario) || 0,
      })),
    };
    const { data } = editando.value ? await api.put(`/pedidos/${props.facturaId}`, cuerpo) : await api.post('/pedidos', cuerpo);
    datos.cambio();
    emit('guardada', data);
  } catch (e) {
    error.value = apiError(e, editando.value ? 'No se pudo guardar la corrección.' : 'No se pudo registrar la factura.');
  } finally { busy.value = false; }
}

/* Anular (no se borra; resta del stock lo que sumó). */
const anulando = ref(false);
const motivo = ref('');
async function anular() {
  busy.value = true;
  error.value = '';
  try {
    const { data } = await api.post(`/pedidos/${props.facturaId}/anular`, { motivo: motivo.value.trim() });
    datos.cambio();
    emit('guardada', data);
  } catch (e) { error.value = apiError(e, 'No se pudo anular.'); } finally { busy.value = false; }
}
</script>

<template>
  <Modal :titulo="editando ? 'Editar compra' : 'Nueva compra'" ancho @close="emit('close')">
    <p v-if="cargando" class="ayuda">Cargando la factura…</p>
    <p v-if="editando" class="aviso">Puedes cambiar todo. El stock se ajusta solo por la diferencia, y cada ajuste queda en Movimientos.</p>

    <div v-if="lecturaDisponible" class="leer">
      <input ref="entrada" type="file" accept="image/*,application/pdf" hidden @change="leer" />
      <input ref="camara" type="file" accept="image/*" capture="environment" hidden @change="leer" />
      <button class="btn" :disabled="leyendo" @click="camara.click()"><Icono n="camara" :size="18" /> {{ leyendo ? 'Leyendo la factura…' : 'Sacar foto a la factura' }}</button>
      <button class="btn" :disabled="leyendo" @click="entrada.click()">Elegir archivo</button>
      <span class="ayuda">Rellena el formulario y tú lo revisas. La imagen no se guarda.</span>
    </div>
    <p v-if="errorLectura" class="error">{{ errorLectura }}</p>
    <div v-if="avisos.length" class="aviso"><strong>Revisa antes de registrar</strong><ul><li v-for="(a, i) in avisos" :key="i">{{ a }}</li></ul></div>

    <div class="fila-3">
      <div class="campo">
        <label for="c-prov">Proveedor *</label>
        <select id="c-prov" v-model="proveedorId" class="select">
          <option value="" disabled>Elige…</option>
          <option v-for="p in datos.proveedores" :key="p.id" :value="p.id">{{ p.nombre }}</option>
        </select>
        <button v-if="!creandoProv" class="link" @click="creandoProv = true">+ Proveedor nuevo</button>
      </div>
      <div class="campo"><label for="c-num">N° factura</label><input id="c-num" v-model="numero" class="input" /></div>
      <div class="campo">
        <label for="c-ub">Entra a *</label>
        <select id="c-ub" v-model="ubicacionId" class="select"><option v-for="u in datos.ubicaciones" :key="u.id" :value="u.id">{{ u.nombre }}</option></select>
      </div>
    </div>
    <div v-if="creandoProv" class="sub">
      <div class="fila-3">
        <div class="campo"><label for="np-n">Nombre *</label><input id="np-n" v-model="nuevoProv.nombre" class="input" /></div>
        <div class="campo"><label for="np-r">RUT</label><input id="np-r" v-model="nuevoProv.rut" class="input" /></div>
        <div class="campo"><label for="np-t">Teléfono</label><input id="np-t" v-model="nuevoProv.telefono" class="input" /></div>
      </div>
      <p v-if="errorProv" class="error">{{ errorProv }}</p>
      <div class="modal-acciones">
        <button class="btn btn-sm" @click="creandoProv = false">Cancelar</button>
        <button class="btn btn-sm btn-primario" :disabled="!nuevoProv.nombre.trim()" @click="crearProveedor">Crear y usar</button>
      </div>
    </div>
    <div class="fila-2">
      <div class="campo"><label for="c-rec">Fecha de recibo *</label><input id="c-rec" v-model="fechaRecibo" class="input" type="date" /></div>
      <div class="campo"><label for="c-ven">Vence el pago</label><input id="c-ven" v-model="vencePago" class="input" type="date" /></div>
    </div>

    <div class="buscador">
      <input v-model="q" class="input" placeholder="Agregar insumo: escribe al menos 2 letras…" @input="buscar" />
      <div v-if="q.trim().length >= 2" class="flotante">
        <button v-for="o in opciones" :key="o.id" class="op" @click="agregar(o)">
          <strong>{{ o.nombre }}</strong><span class="muted">stock {{ conUnidad(o.stock_total, o.unidad) }} · costo {{ formatCLP(o.precio_costo) }}</span>
        </button>
        <button class="op nuevo" @click="lineaManual"><Icono n="mas" :size="16" /> «{{ q.trim() }}» es un insumo nuevo</button>
      </div>
    </div>

    <p v-if="!lineas.length" class="vacio">Agrega lo que llegó.</p>
    <div v-else class="lineas">
      <div class="linea cab"><span>Insumo</span><span>Cantidad</span><span>Costo unit.</span><span>Entra a</span><span class="num">Subtotal</span><span></span></div>
      <div v-for="(l, i) in lineas" :key="i" class="linea">
        <div class="ln-nombre">
          <div class="ln-fila">
            <input v-model="l.nombre" class="input" :class="{ dudosa: l.dudosa }" :readonly="!!l.item_id" :title="l.leido ? `En la factura dice: ${l.leido}` : ''" />
            <button v-if="l.item_id && l.leido" class="btn-icono" title="No es este insumo" @click="soltar(l)">↩</button>
          </div>
          <div v-if="!l.item_id && !l.id" class="ln-nuevo">
            <label><input v-model="l.crear_item" type="checkbox" /> Crear insumo</label>
            <template v-if="l.crear_item">
              <select v-model="l.categoria" class="select mini"><option v-for="(t, k) in CATEGORIAS" :key="k" :value="k">{{ t }}</option></select>
              <select v-model="l.unidad" class="select mini"><option v-for="u in LISTA_UNIDADES" :key="u" :value="u">{{ plural(u) }}</option></select>
            </template>
            <span v-else class="muted">solo texto (flete, servicio…)</span>
          </div>
        </div>
        <input v-model.number="l.cantidad" class="input num" type="number" min="0" step="0.01" inputmode="decimal" aria-label="Cantidad" />
        <input v-model.number="l.costo_unitario" class="input num" type="number" min="0" step="1" aria-label="Costo unitario" />
        <select v-model="l.ubicacion_id" class="select" :disabled="!l.item_id && !l.crear_item" aria-label="Ubicación">
          <option v-for="u in datos.ubicaciones" :key="u.id" :value="u.id">{{ u.nombre }}</option>
        </select>
        <span class="num"><b>{{ formatCLP(subtotal(l)) }}</b></span>
        <button class="btn-icono" aria-label="Quitar línea" @click="lineas.splice(i, 1)"><Icono n="x" :size="18" /></button>
      </div>
    </div>

    <div v-if="lineas.length" class="totales">
      <div><span>Neto</span><span>{{ formatCLP(neto) }}</span></div>
      <div>
        <label for="c-iva">IVA</label>
        <span class="iva">
          <button class="btn btn-sm" :class="{ on: !ivaManual }" @click="ivaManual = false">19 %</button>
          <button class="btn btn-sm" :class="{ on: ivaManual && iva === 0 }" @click="iva = 0">Exenta</button>
          <input id="c-iva" v-model.number="iva" class="input num" type="number" min="0" step="1" />
        </span>
      </div>
      <div class="gran"><span>Total con IVA</span><strong>{{ formatCLP(totalConIva) }}</strong></div>
    </div>

    <div class="campo"><label for="c-notas">Notas</label><textarea id="c-notas" v-model="notas" class="textarea"></textarea></div>

    <div v-if="anulando" class="sub peligro">
      <label for="c-mot"><strong>Anular esta factura</strong> · ¿por qué?</label>
      <input id="c-mot" v-model="motivo" class="input" placeholder="Ej.: se ingresó dos veces" />
      <span class="ayuda">No se borra: queda como «Anulada» y se resta del stock lo que sumó.</span>
      <div class="modal-acciones">
        <button class="btn btn-sm" @click="anulando = false">No anular</button>
        <button class="btn btn-sm btn-peligro" :disabled="busy || motivo.trim().length < 3" @click="anular">Anular factura</button>
      </div>
    </div>

    <p v-if="error" class="error">{{ error }}</p>
    <div class="modal-acciones">
      <button v-if="editando && !anulando" class="btn btn-peligro" style="margin-right: auto" @click="anulando = true">Anular…</button>
      <button class="btn" @click="emit('close')">Cancelar</button>
      <button class="btn btn-primario" :disabled="busy || cargando || !valido" @click="guardar">{{ busy ? 'Guardando…' : editando ? 'Guardar cambios' : 'Registrar compra' }}</button>
    </div>
  </Modal>
</template>

<style scoped>
.leer { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.aviso ul { margin: 6px 0 0; padding-left: 18px; }
.link { background: none; border: 0; padding: 0; color: var(--azul); font-weight: 600; font-size: 13px; align-self: flex-start; }
.sub { display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--r-md); background: #fafbfd; }
.sub.peligro { border-color: #f4c2bf; background: var(--rojo-tint); }
.buscador { position: relative; }
.flotante { position: absolute; left: 0; right: 0; top: calc(100% + 4px); z-index: 5; background: #fff; border: 1px solid var(--line); border-radius: var(--r-md); box-shadow: var(--shadow-lg); padding: 6px; display: flex; flex-direction: column; gap: 4px; max-height: 260px; overflow-y: auto; }
.op { display: flex; justify-content: space-between; gap: 10px; padding: 9px 10px; border: 0; background: none; border-radius: 8px; text-align: left; }
.op:hover { background: var(--azul-tint); }
.op.nuevo { color: var(--azul); font-weight: 600; justify-content: flex-start; align-items: center; gap: 6px; }
.lineas { display: flex; flex-direction: column; gap: 8px; }
.linea { display: grid; grid-template-columns: 2fr 90px 110px 150px 100px 32px; gap: 8px; align-items: start; }
.linea.cab { font-size: 12px; font-weight: 600; color: var(--ink-soft); }
.linea .input, .linea .select { padding: 8px 10px; font-size: 14px; }
.linea > .num { padding-top: 9px; }
.ln-fila { display: flex; gap: 4px; }
.input.dudosa { border-color: var(--naranjo); background: var(--naranjo-tint); }
.input[readonly] { background: #f6f8fc; }
.ln-nuevo { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin-top: 6px; font-size: 13px; }
.select.mini { width: auto; padding: 4px 8px; font-size: 13px; }
.totales { display: flex; flex-direction: column; gap: 8px; }
.totales > div { display: flex; justify-content: space-between; align-items: center; padding: 0 6px; }
.iva { display: flex; gap: 6px; align-items: center; }
.iva .input { width: 130px; }
.iva .on { border-color: var(--azul); color: var(--azul); }
.gran { background: var(--azul-tint); color: var(--azul-osc); padding: 12px 14px !important; border-radius: var(--r-md); font-size: 17px; }
@media (max-width: 720px) {
  .linea.cab { display: none; }
  .linea { grid-template-columns: 1fr 1fr; padding-bottom: 10px; border-bottom: 1px solid var(--line-soft); }
  .ln-nombre { grid-column: 1 / -1; }
}
</style>
