import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from './stores/auth.js';

const routes = [
  { path: '/login', component: () => import('./views/LoginView.vue'), meta: { publica: true } },
  { path: '/', component: () => import('./views/DashboardView.vue') },
  { path: '/trabajos', component: () => import('./views/TrabajosView.vue') },
  { path: '/bodega', component: () => import('./views/BodegaView.vue') },
  { path: '/movimientos', component: () => import('./views/MovimientosView.vue') },
  { path: '/insumos', component: () => import('./views/InsumosView.vue') },
  { path: '/compras', component: () => import('./views/ComprasView.vue') },
  { path: '/proveedores', component: () => import('./views/ProveedoresView.vue') },
  { path: '/tareas', component: () => import('./views/TareasView.vue') },
  { path: '/configuracion', component: () => import('./views/ConfiguracionView.vue') },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({ history: createWebHistory(), routes });

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (to.meta.publica) return true;
  if (!auth.isLoggedIn) return '/login';
  if (!auth.user) await auth.fetchMe();
  return auth.isLoggedIn ? true : '/login';
});

export default router;
