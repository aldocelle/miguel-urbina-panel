<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { apiError } from '../api.js';
import { useAuthStore } from '../stores/auth.js';

const auth = useAuthStore();
const router = useRouter();
const email = ref('');
const password = ref('');
const error = ref('');
const busy = ref(false);

async function entrar() {
  busy.value = true;
  error.value = '';
  try {
    await auth.login(email.value.trim(), password.value);
    router.push('/');
  } catch (e) {
    error.value = apiError(e, 'No se pudo entrar.');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <main class="login">
    <section class="marca">
      <img src="/img/logo-om.png" alt="" width="190" />
      <h1>Operations<br />Manager</h1>
      <p>Organización que impulsa tu trabajo</p>
    </section>
    <form class="card caja" @submit.prevent="entrar">
      <h2>Entrar</h2>
      <div class="campo">
        <label for="l-email">Correo</label>
        <input id="l-email" v-model="email" class="input" type="email" autocomplete="username" required autofocus />
      </div>
      <div class="campo">
        <label for="l-pass">Contraseña</label>
        <input id="l-pass" v-model="password" class="input" type="password" autocomplete="current-password" required />
      </div>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="btn btn-primario" :disabled="busy">{{ busy ? 'Entrando…' : 'Entrar' }}</button>
    </form>
  </main>
</template>

<style scoped>
.login {
  min-height: 100vh; display: grid; grid-template-columns: 1fr 1fr; align-items: center; gap: 40px; padding: 40px 8vw;
  background: radial-gradient(1200px 600px at 0% 0%, #1b2b5e 0%, transparent 60%), linear-gradient(160deg, var(--navy-800), var(--navy-900));
}
.marca { color: #fff; }
.marca h1 { font-size: 54px; line-height: 1.02; font-weight: 800; margin-top: 18px; }
.marca p { font-size: 20px; color: #b9c6e4; margin-top: 14px; }
.caja { padding: 32px; display: flex; flex-direction: column; gap: 16px; max-width: 420px; width: 100%; justify-self: center; }
.caja h2 { font-size: 26px; font-weight: 800; }
.caja .btn { padding: 13px; font-size: 16px; }
@media (max-width: 860px) {
  .login { grid-template-columns: 1fr; padding: 28px 18px; align-content: center; }
  .marca h1 { font-size: 36px; }
  .marca img { width: 120px; }
}
</style>
