import { defineStore } from 'pinia';
import { api } from '../api.js';

export const useAuthStore = defineStore('auth', {
  state: () => ({ token: localStorage.getItem('om_token'), user: null }),
  getters: {
    isLoggedIn: (s) => !!s.token,
    esAdmin: (s) => s.user?.rol === 'admin',
  },
  actions: {
    async login(email, password) {
      const { data } = await api.post('/auth/login', { email, password });
      this.guardarToken(data.access_token);
      await this.fetchMe();
    },
    guardarToken(t) {
      this.token = t;
      localStorage.setItem('om_token', t);
    },
    async fetchMe() {
      if (!this.token) return;
      try {
        this.user = (await api.get('/auth/me')).data;
      } catch {
        this.logout();
      }
    },
    logout() {
      this.token = null;
      this.user = null;
      localStorage.removeItem('om_token');
    },
  },
});
