<script setup>
import { onMounted, ref } from 'vue';
import { api, apiError, fechaHora, formatCLP, TIPOS_UBICACION } from '../api.js';
import { useAuthStore } from '../stores/auth.js';
import { useDatosStore } from '../stores/datos.js';

const auth = useAuthStore();
const datos = useDatosStore();
const tab = ref(auth.esAdmin ? 'ubicaciones' : 'cuenta');
const error = ref('');
const ok = ref('');

/* ── Ubicaciones ── */
const ubicaciones = ref([]);
const nuevaUb = ref({ nombre: '', tipo: 'bodega' });
async function cargarUb() { ubicaciones.value = (await api.get('/ubicaciones', { params: { todas: 1 } })).data; }
async function crearUb() {
  try {
    await api.post('/ubicaciones', nuevaUb.value);
    nuevaUb.value = { nombre: '', tipo: 'bodega' };
    await cargarUb();
    datos.cargar(true);
  } catch (e) { error.value = apiError(e); }
}
async function editarUb(u, cambios) {
  error.value = '';
  try {
    await api.patch(`/ubicaciones/${u.id}`, cambios);
    await cargarUb();
    datos.cargar(true);
  } catch (e) { error.value = apiError(e); await cargarUb(); }
}

/* ── Usuarios ── */
const usuarios = ref([]);
const nuevoU = ref({ nombre: '', email: '', password: '', rol: 'operador' });
async function cargarU() { usuarios.value = (await api.get('/usuarios')).data; }
async function crearU() {
  error.value = '';
  try {
    await api.post('/usuarios', nuevoU.value);
    nuevoU.value = { nombre: '', email: '', password: '', rol: 'operador' };
    cargarU();
  } catch (e) { error.value = apiError(e); }
}
async function editarU(u, cambios) {
  error.value = '';
  try { await api.patch(`/usuarios/${u.id}`, cambios); } catch (e) { error.value = apiError(e); }
  cargarU();
}

/* ── Auditoría ── */
const logs = ref([]);
async function cargarLogs() { logs.value = (await api.get('/auditoria')).data.items; }

/* ── Mi cuenta ── */
const clave = ref({ actual: '', nueva: '' });
async function cambiarClave() {
  error.value = '';
  ok.value = '';
  try {
    const { data } = await api.post('/auth/clave', clave.value);
    auth.guardarToken(data.access_token);
    clave.value = { actual: '', nueva: '' };
    ok.value = 'Contraseña cambiada. Las otras sesiones abiertas se cerraron.';
  } catch (e) { error.value = apiError(e); }
}

onMounted(() => {
  if (!auth.esAdmin) return;
  cargarUb().catch(() => {});
  cargarU().catch(() => {});
  cargarLogs().catch(() => {});
});
</script>

<template>
  <div class="pagina estrecha">
    <div class="pagina-head"><div><h1>Configuración</h1><p>{{ auth.user?.nombre }} · {{ auth.user?.email }}</p></div></div>
    <div class="tabs" style="margin-bottom: 14px">
      <template v-if="auth.esAdmin">
        <button :class="{ activo: tab === 'ubicaciones' }" @click="tab = 'ubicaciones'">Ubicaciones</button>
        <button :class="{ activo: tab === 'usuarios' }" @click="tab = 'usuarios'">Usuarios</button>
        <button :class="{ activo: tab === 'auditoria' }" @click="tab = 'auditoria'; cargarLogs()">Auditoría</button>
      </template>
      <button :class="{ activo: tab === 'cuenta' }" @click="tab = 'cuenta'">Mi cuenta</button>
    </div>
    <p v-if="error" class="error" style="margin-bottom: 10px">{{ error }}</p>
    <p v-if="ok" class="aviso" style="background: var(--verde-tint); color: var(--verde)">{{ ok }}</p>

    <section v-if="tab === 'ubicaciones'" class="card">
      <div class="card-head"><h2>Dónde puede estar el stock</h2></div>
      <div class="card-body">
        <table class="tabla">
          <thead><tr><th>Nombre</th><th>Tipo</th><th class="num">Insumos</th><th class="num">Valor</th><th></th></tr></thead>
          <tbody>
            <tr v-for="u in ubicaciones" :key="u.id" :class="{ inactiva: !u.activo }">
              <td><input class="input" :value="u.nombre" @change="editarUb(u, { nombre: $event.target.value })" /></td>
              <td>
                <select class="select" :value="u.tipo" @change="editarUb(u, { tipo: $event.target.value })">
                  <option v-for="(t, k) in TIPOS_UBICACION" :key="k" :value="k">{{ t }}</option>
                </select>
              </td>
              <td class="num">{{ u.n_items }}</td>
              <td class="num">{{ formatCLP(u.valor) }}</td>
              <td class="num"><button class="btn btn-sm" @click="editarUb(u, { activo: !u.activo })">{{ u.activo ? 'Desactivar' : 'Activar' }}</button></td>
            </tr>
          </tbody>
        </table>
        <form class="alta" @submit.prevent="crearUb">
          <input v-model="nuevaUb.nombre" class="input" placeholder="Nueva ubicación: Bodega 2, Plotter 3, Camioneta…" />
          <select v-model="nuevaUb.tipo" class="select"><option v-for="(t, k) in TIPOS_UBICACION" :key="k" :value="k">{{ t }}</option></select>
          <button class="btn btn-primario" :disabled="!nuevaUb.nombre.trim()">Agregar</button>
        </form>
      </div>
    </section>

    <section v-if="tab === 'usuarios'" class="card">
      <div class="card-head"><h2>Quién entra al sistema</h2></div>
      <div class="card-body">
        <table class="tabla">
          <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th></th></tr></thead>
          <tbody>
            <tr v-for="u in usuarios" :key="u.id" :class="{ inactiva: !u.activo }">
              <td>{{ u.nombre }}</td><td class="muted">{{ u.email }}</td>
              <td>
                <select class="select" :value="u.rol" :disabled="u.id === auth.user?.id" @change="editarU(u, { rol: $event.target.value })">
                  <option value="admin">Administrador</option><option value="operador">Operador</option>
                </select>
              </td>
              <td class="num"><button v-if="u.id !== auth.user?.id" class="btn btn-sm" @click="editarU(u, { activo: !u.activo })">{{ u.activo ? 'Desactivar' : 'Activar' }}</button></td>
            </tr>
          </tbody>
        </table>
        <form class="alta" @submit.prevent="crearU">
          <input v-model="nuevoU.nombre" class="input" placeholder="Nombre" />
          <input v-model="nuevoU.email" class="input" type="email" placeholder="Correo" />
          <input v-model="nuevoU.password" class="input" type="password" placeholder="Contraseña (mín. 8)" autocomplete="new-password" />
          <select v-model="nuevoU.rol" class="select"><option value="operador">Operador</option><option value="admin">Administrador</option></select>
          <button class="btn btn-primario" :disabled="!nuevoU.nombre || !nuevoU.email || nuevoU.password.length < 8">Crear</button>
        </form>
        <p class="ayuda">Operador: usa bodega, compras, trabajos y tareas. Administrador: además ubicaciones, usuarios y auditoría.</p>
      </div>
    </section>

    <section v-if="tab === 'auditoria'" class="card tabla-wrap">
      <table class="tabla">
        <thead><tr><th>Cuándo</th><th>Quién</th><th>Qué</th><th>Detalle</th></tr></thead>
        <tbody>
          <tr v-for="l in logs" :key="l.id">
            <td class="muted">{{ fechaHora(l.created_at) }}</td><td>{{ l.usuario_nombre }}</td>
            <td>{{ l.accion }} · {{ l.area }}</td>
            <td class="muted det">{{ l.detalle ? JSON.stringify(l.detalle) : '' }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section v-if="tab === 'cuenta'" class="card">
      <div class="card-head"><h2>Cambiar contraseña</h2></div>
      <form class="card-body cuenta" @submit.prevent="cambiarClave">
        <div class="campo"><label for="c-a">Contraseña actual</label><input id="c-a" v-model="clave.actual" class="input" type="password" autocomplete="current-password" /></div>
        <div class="campo"><label for="c-n">Nueva (mín. 8)</label><input id="c-n" v-model="clave.nueva" class="input" type="password" autocomplete="new-password" /></div>
        <button class="btn btn-primario" :disabled="!clave.actual || clave.nueva.length < 8">Cambiar</button>
      </form>
    </section>
  </div>
</template>

<style scoped>
.estrecha { max-width: 1000px; }
.alta { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
.alta .input { flex: 1 1 180px; }
.alta .select { width: auto; }
tr.inactiva td { opacity: 0.5; }
.det { font-size: 12px; max-width: 420px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cuenta { display: flex; flex-direction: column; gap: 12px; max-width: 380px; padding-top: 14px; }
.tabla .input, .tabla .select { padding: 6px 10px; font-size: 14px; }
</style>
