<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from './stores/auth.js';
import { useDatosStore } from './stores/datos.js';
import Icono from './components/Icono.vue';
import MoverModal from './components/MoverModal.vue';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const datos = useDatosStore();
const menuAbierto = ref(false);

const conLayout = computed(() => !route.meta.publica);

/* El menú del mockup, apuntado a los módulos reales. */
const menu = [
  { a: '/', n: 'home', t: 'Dashboard' },
  { a: '/trabajos?tipo=produccion', n: 'scissors', t: 'Producción' },
  { a: '/trabajos?tipo=instalacion', n: 'calendar', t: 'Instalaciones' },
  { a: '/bodega', n: 'bodega', t: 'Bodega' },
  { a: '/insumos', n: 'cubo', t: 'Insumos' },
  { a: '/movimientos', n: 'mover', t: 'Movimientos' },
  { a: '/compras', n: 'factura', t: 'Compras' },
  { a: '/proveedores', n: 'camion', t: 'Proveedores' },
  { a: '/tareas', n: 'checkbox', t: 'Tareas' },
];

function activo(item) {
  const [path, qs] = item.a.split('?');
  if (path !== route.path) return false;
  if (!qs) return true;
  const [k, v] = qs.split('=');
  return route.query[k] === v;
}

watch(() => route.fullPath, () => { menuAbierto.value = false; });
watch(() => auth.isLoggedIn, (v) => { if (v) datos.cargar().catch(() => {}); }, { immediate: true });

function salir() {
  auth.logout();
  router.push('/login');
}
</script>

<template>
  <router-view v-if="!conLayout" />
  <div v-else class="app" :class="{ 'menu-abierto': menuAbierto }">
    <aside class="lateral" aria-label="Menú principal">
      <router-link to="/" class="marca">
        <img src="/img/logo-om.png" alt="" width="132" height="54" />
        <span>Operations<br />Manager</span>
      </router-link>

      <nav class="nav">
        <router-link v-for="m in menu" :key="m.a" :to="m.a" class="nav-item" :class="{ activo: activo(m) }">
          <Icono :n="m.n" :size="24" :stroke="1.8" />
          <span>{{ m.t }}</span>
        </router-link>
      </nav>

      <div class="nav nav-pie">
        <router-link to="/configuracion" class="nav-item" :class="{ activo: route.path === '/configuracion' }">
          <Icono n="ajustes" :size="24" :stroke="1.8" /><span>Configuración</span>
        </router-link>
        <button class="nav-item" @click="salir"><Icono n="salir" :size="24" :stroke="1.8" /><span>Cerrar sesión</span></button>
      </div>

      <div class="lema" aria-hidden="true">
        <p>Organización<br />que impulsa<br />tu trabajo</p>
        <img src="/img/sidebar-auto.png" alt="" />
      </div>
    </aside>

    <div class="velo" @click="menuAbierto = false"></div>

    <div class="principal">
      <header class="barra-movil">
        <button class="btn-icono claro" aria-label="Abrir menú" @click="menuAbierto = true"><Icono n="menu" :size="24" /></button>
        <img src="/img/logo-om.png" alt="Operations Manager" height="30" />
        <span class="avatar">{{ (auth.user?.nombre || '?').charAt(0) }}</span>
      </header>
      <router-view :key="route.path" />
    </div>

    <button class="fab" aria-label="Registrar un movimiento de stock" @click="datos.abrirMover()">
      <Icono n="mover" :size="22" /><span>Mover stock</span>
    </button>
    <MoverModal v-if="datos.mover" :pre="datos.mover" @close="datos.mover = null" />
  </div>
</template>

<style scoped>
.app { display: flex; min-height: 100vh; }
.lateral {
  position: sticky; top: 0; height: 100vh; width: 236px; flex: none;
  background: linear-gradient(180deg, var(--navy-800) 0%, var(--navy-900) 100%);
  color: #fff; display: flex; flex-direction: column; overflow: hidden; z-index: 50;
}
.marca { display: flex; flex-direction: column; gap: 4px; padding: 30px 26px 26px; color: #fff; }
.marca img { width: 132px; height: auto; object-fit: contain; object-position: left; }
.marca span { font-size: 24px; font-weight: 700; line-height: 1.08; letter-spacing: -0.01em; }

.nav { display: flex; flex-direction: column; }
.nav-item {
  display: flex; align-items: center; gap: 16px; padding: 13px 26px; color: #dfe6f5;
  font-size: 16px; font-weight: 500; background: none; border: 0; text-align: left; width: 100%;
  border-left: 3px solid transparent; transition: background 0.15s;
}
.nav-item:hover { background: rgba(255, 255, 255, 0.05); color: #fff; }
.nav-item.activo {
  background: linear-gradient(90deg, #1d6cf2 0%, #1a5ad0 100%); color: #fff; font-weight: 600;
  border-left-color: #6ea6ff;
}
.nav-pie { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--navy-line); margin-inline: 22px; }
.nav-pie .nav-item { padding-inline: 4px; }

.lema { margin-top: auto; position: relative; padding: 0 0 0 0; min-height: 150px; }
.lema p {
  position: relative; z-index: 1; margin: 0 0 -24px 26px; font-family: 'Brush Script MT', 'Segoe Script', cursive;
  font-size: 24px; line-height: 1.1; transform: rotate(-8deg); color: #fff; opacity: 0.95;
}
.lema img { width: 100%; display: block; opacity: 0.9; }

.principal { flex: 1; min-width: 0; }
.velo { display: none; }
.barra-movil { display: none; }

.fab {
  position: fixed; right: 24px; bottom: 24px; z-index: 60;
  display: inline-flex; align-items: center; gap: 10px; padding: 14px 20px;
  border-radius: 999px; border: 0; color: #fff; font-weight: 700; font-size: 15px;
  background: linear-gradient(180deg, #2a78f6, #1557d1);
  box-shadow: 0 10px 28px rgba(21, 87, 209, 0.4);
}
.fab:hover { transform: translateY(-1px); }

@media (max-height: 820px) { .lema { display: none; } }
@media (max-width: 960px) {
  .lateral { position: fixed; left: 0; top: 0; transform: translateX(-100%); transition: transform 0.2s; box-shadow: var(--shadow-lg); overflow-y: auto; }
  .menu-abierto .lateral { transform: none; }
  .menu-abierto .velo { display: block; position: fixed; inset: 0; background: rgba(11, 21, 48, 0.4); z-index: 40; }
  .barra-movil {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    position: sticky; top: 0; z-index: 30; padding: 10px 14px; background: var(--navy-800); color: #fff;
  }
  .btn-icono.claro { color: #fff; }
  .btn-icono.claro:hover { background: rgba(255, 255, 255, 0.1); }
  .avatar { width: 34px; height: 34px; border-radius: 50%; background: #2b3a66; display: grid; place-items: center; font-weight: 700; }
  .fab { right: 16px; bottom: calc(16px + env(safe-area-inset-bottom)); }
}
</style>
