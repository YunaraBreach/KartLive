<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { courseNames } from '../../shared/courses'
import { snapshot } from '../session'
import WeatherLayer from './WeatherLayer.vue'
import { mountGame } from '../game/PixelCity'

const container = ref<HTMLDivElement>()
const eventLayer = ref<HTMLCanvasElement>()
const names = ref<HTMLCanvasElement>()
let game: ReturnType<typeof mountGame>
onMounted(() => {
  game = mountGame(container.value!, names.value!, eventLayer.value!)
})
onUnmounted(() => game?.destroy(true))
</script>

<template>
  <div
    ref="container"
    class="track"
    role="img"
    :aria-label="
      snapshot ? 'Course sur le circuit ' + courseNames[snapshot.course.layout] : 'Course de karts'
    "
  ></div>
  <WeatherLayer v-if="snapshot" />
  <canvas ref="eventLayer" class="nameplates" width="720" height="808" aria-hidden="true"></canvas>
  <canvas ref="names" class="nameplates" width="1080" height="1212" aria-hidden="true"></canvas>
</template>
<style scoped>
.track {
  position: relative;
  width: 100%;
  aspect-ratio: 360/404;
}
.track :deep(canvas) {
  width: 100% !important;
  height: 100% !important;
  display: block;
  image-rendering: pixelated;
}
.nameplates {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
