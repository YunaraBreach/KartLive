<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { courseNames } from '../../shared/courses'
import { snapshot } from '../session'
import { mountGame } from '../game/PixelCity'

const container = ref<HTMLDivElement>()
let game: ReturnType<typeof mountGame>
onMounted(() => {
  game = mountGame(container.value!)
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
</template>
