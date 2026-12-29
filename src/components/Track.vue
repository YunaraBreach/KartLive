<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { mountGame } from '../game/PixelCity'

const container = ref<HTMLDivElement>()
let game: ReturnType<typeof mountGame>
onMounted(() => {
  game = mountGame(container.value!)
})
onUnmounted(() => game?.destroy(true))
</script>

<template>
  <div ref="container" class="track" role="img" aria-label="Circuit Pixel City vu du dessus"></div>
</template>
