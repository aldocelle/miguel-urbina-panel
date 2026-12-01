import { defineStore } from 'pinia';
import { api } from '../api.js';

/* Lo que casi todas las pantallas necesitan y cambia poco: ubicaciones y
   proveedores. Se piden una vez y se refrescan al cambiar algo. También es el
   canal para que el modal «Mover» avise a la pantalla abierta que recargue. */
export const useDatosStore = defineStore('datos', {
  state: () => ({ ubicaciones: [], proveedores: [], cargado: false, version: 0, mover: null }),
  getters: {
    nombreUbicacion: (s) => (id) => s.ubicaciones.find((u) => u.id === id)?.nombre || '—',
  },
  actions: {
    async cargar(forzar = false) {
      if (this.cargado && !forzar) return;
      const [u, p] = await Promise.all([api.get('/ubicaciones'), api.get('/proveedores', { params: { limit: 200 } })]);
      this.ubicaciones = u.data;
      this.proveedores = p.data.items;
      this.cargado = true;
    },
    /* Abre el modal «Mover» (desde el botón flotante o desde una fila). */
    abrirMover(pre = {}) {
      this.mover = pre;
    },
    cambio() {
      this.version++;
    },
  },
});
