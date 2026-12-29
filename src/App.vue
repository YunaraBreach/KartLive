<script setup lang="ts">
import Broadcast from './components/Broadcast.vue'
import Console from './components/Console.vue'

const admin = /^\/admin\/?$/.test(location.pathname)
if (admin) document.title = 'Régie • KartLive'
</script>

<template>
  <main :class="admin ? 'studio' : 'output'">
    <Broadcast />
    <Console v-if="admin" />
    <a v-else href="/admin" class="open-console" target="_blank" rel="noopener">Ouvrir la régie ↗</a>
  </main>
</template>
