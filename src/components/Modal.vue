<script setup>
import { onMounted, onBeforeUnmount } from 'vue';
import Icono from './Icono.vue';

const props = defineProps({ titulo: String, ancho: Boolean });
const emit = defineEmits(['close']);

function tecla(e) { if (e.key === 'Escape') emit('close'); }
onMounted(() => document.addEventListener('keydown', tecla));
onBeforeUnmount(() => document.removeEventListener('keydown', tecla));
</script>

<template>
  <Teleport to="body">
    <div class="modal-fondo" @mousedown.self="emit('close')">
      <div class="modal" :class="{ ancho: props.ancho }" role="dialog" aria-modal="true" :aria-label="props.titulo">
        <div class="modal-head">
          <h2>{{ props.titulo }}</h2>
          <button class="btn-icono" aria-label="Cerrar" @click="emit('close')"><Icono n="x" /></button>
        </div>
        <div class="modal-body"><slot /></div>
      </div>
    </div>
  </Teleport>
</template>
