import axios from 'axios';

/* Mismo cliente que el panel de Vidas: token en localStorage, 401 → login,
   y `apiError()` que muestra el `detail` que redacta el backend. */
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('om_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('om_token');
      if (!location.pathname.startsWith('/login')) location.href = '/login';
    }
    return Promise.reject(err);
  },
);

/* Búsquedas al escribir: la respuesta vieja no pisa a la nueva (de Vidas). */
export function turnero() {
  let n = 0;
  return () => {
    const mio = ++n;
    return () => mio === n;
  };
}

export function apiError(err, fallback) {
  const d = err?.response?.data?.detail;
  if (typeof d === 'string' && d.trim()) return d;
  if (err?.request && !err?.response) return 'No pudimos conectar con el servidor. Revisa tu conexión.';
  return fallback || 'Ocurrió un error. Intenta de nuevo.';
}

export function formatCLP(n) {
  if (n == null) return '—';
  return '$' + Math.round(Number(n)).toLocaleString('es-CL');
}

/* 2.5 → «2,5»; 3 → «3». */
export function formatCant(n) {
  if (n == null) return '—';
  return Number(n).toLocaleString('es-CL', { maximumFractionDigits: 2 });
}

const UNIDADES = {
  rollo: ['rollo', 'rollos'], metro: ['metro', 'metros'], unidad: ['unidad', 'unidades'],
  litro: ['litro', 'litros'], caja: ['caja', 'cajas'], kit: ['kit', 'kits'],
};
export function conUnidad(n, unidad) {
  const [s, p] = UNIDADES[unidad] || [unidad, unidad];
  return `${formatCant(n)} ${Number(n) === 1 ? s : p}`;
}
export const plural = (unidad) => (UNIDADES[unidad] || [unidad, unidad])[1];
export const LISTA_UNIDADES = Object.keys(UNIDADES);
export const CATEGORIAS = { vinilo: 'Vinilo', lamina: 'Lámina', insumo: 'Insumo', herramienta: 'Herramienta' };
export const TIPOS_UBICACION = { bodega: 'Bodega', taller: 'Taller', maquina: 'Máquina', vehiculo: 'Vehículo', otro: 'Otro' };

export const TIPOS_MOV = {
  entrada: 'Entrada', traspaso: 'Traspaso', consumo: 'Consumo', ajuste: 'Ajuste de conteo',
  compra: 'Compra', compra_correccion: 'Corrección de compra', compra_anulada: 'Compra anulada',
};

export const ESTADOS_TRABAJO = {
  programado: 'Programada', en_curso: 'En curso', pendiente: 'Pendiente',
  por_confirmar: 'Por confirmar', terminado: 'Terminado', cancelado: 'Cancelado',
};
export const TIPOS_TRABAJO = { instalacion: 'Instalación', produccion: 'Producción', entrega: 'Entrega', otro: 'Otro' };

export function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function fechaCorta(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}`;
}

export function fechaLarga(iso) {
  const d = iso ? new Date(`${iso.slice(0, 10)}T12:00:00`) : new Date();
  const s = d.toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return s.replace(/\./g, '').replace(/(^\w|\s\w)/g, (c) => c.toUpperCase()).replace(/ De /g, ' ');
}

export function fechaHora(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString('es-CL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/* «Hoy», «Mañana», «Esta semana», «Vencida» para las tareas. */
export function venceEtiqueta(iso) {
  if (!iso) return null;
  const hoy = hoyISO();
  if (iso < hoy) return { texto: 'Atrasada', tono: 'rojo' };
  if (iso === hoy) return { texto: 'Hoy', tono: 'rojo' };
  const d = new Date(`${iso}T12:00:00`);
  const h = new Date(`${hoy}T12:00:00`);
  const dias = Math.round((d - h) / 86400000);
  if (dias === 1) return { texto: 'Mañana', tono: 'naranjo' };
  const finSemana = 7 - ((h.getDay() + 6) % 7) - 1;
  if (dias <= finSemana) return { texto: 'Esta semana', tono: 'naranjo' };
  return { texto: fechaCorta(iso), tono: 'gris' };
}
