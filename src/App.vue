<script setup lang="ts">
import { onUnmounted } from 'vue'
import { audioState, listen, startAudio } from './audio'
import Broadcast from './components/Broadcast.vue'
import Console from './components/Console.vue'

const admin = /^\/admin\/?$/.test(location.pathname)
onUnmounted(startAudio(admin))
if (admin) document.title = 'Régie • KartLive'
</script>

<template>
  <main :class="admin ? 'studio' : 'output'">
    <Broadcast />
    <Console v-if="admin" />
    <div v-else class="open-console">
      <a href="/admin" target="_blank" rel="noopener">Ouvrir la régie ↗</a>
      <button v-if="audioState === 'blocked' || audioState === 'error'" @click="listen()">
        {{ audioState === 'blocked' ? 'Activer le son' : 'Recharger le son' }}
      </button>
    </div>
  </main>
</template>
