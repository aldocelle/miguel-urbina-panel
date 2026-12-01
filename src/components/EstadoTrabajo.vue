<script setup>
import { ESTADOS_TRABAJO } from '../api.js';

const props = defineProps({ estado: String });
const TONO = { programado: 'naranjo', en_curso: 'azul', pendiente: 'gris', por_confirmar: 'gris', terminado: 'verde', cancelado: 'rojo' };
</script>

<template>
  <span class="pill" :class="TONO[props.estado] || 'gris'">{{ ESTADOS_TRABAJO[props.estado] || props.estado }}</span>
</template>
