<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { snapshot } from '../session'
import { snapshotInterval } from '../../shared/protocol'

const canvas = ref<HTMLCanvasElement>()
let frame = 0

// Screen-space precipitation stays vertical while the chase camera turns.
// A fixed pattern and the shared race clock keep both outputs in sync.
onMounted(() => {
  const c = canvas.value!.getContext('2d')!
  c.scale(2, 2)
  let last = -1,
    received = 0
  function draw(now: number) {
    frame = requestAnimationFrame(draw)
    const s = snapshot.value
    if (!s) return
    if (last !== s.elapsed) {
      last = s.elapsed
      received = now
    }
    const t =
      last + (s.paused || s.stage !== 'race' ? 0 : Math.min(snapshotInterval, (now - received) / 1000))
    const { weather } = s.course
    c.clearRect(0, 0, 360, 404)
    if (weather === 'fog') {
      c.fillStyle = '#b9cdf71f'
      c.fillRect(0, 0, 360, 404)
      for (let i = 0; i < 9; i++) {
        const x = ((i * 127 + t * (9 + (i % 3)) * 1.3) % 800) - 220
        const y = i % 2 ? 40 + Math.sin(i + t * 0.42) * 73 : 363 + Math.cos(i + t * 0.39) * 92
        const cloud = c.createRadialGradient(x, y, 0, x, y, 191)
        cloud.addColorStop(0, '#e1e9ff70')
        cloud.addColorStop(0.58, '#b9d1ff38')
        cloud.addColorStop(1, '#b3cffa00')
        c.fillStyle = cloud
        c.fillRect(x - 191, y - 191, 382, 382)
      }
      return
    }
    if (weather === 'rain') {
      c.fillStyle = '#146cff19'
      c.fillRect(0, 0, 360, 404)
      for (let band = 0; band < 3; band++) {
        c.beginPath()
        for (let i = band; i < 230; i += 3) {
          const speed = 285 + band * 121 + (i % 11) * 10
          const x = ((i * 137 + 410 - ((t * speed * 0.32) % 410)) % 410) - 25
          const y = ((i * 211 + t * speed) % 460) - 28
          const size = 5 + band * 4 + (i % 6)
          c.moveTo(x, y)
          c.lineTo(x - 0.32 * size, y + size)
        }
        c.strokeStyle = ['#7abaff49', '#79cdff68', '#bcf4ff96'][band]
        c.lineWidth = 0.55 + 0.16 * band
        c.stroke()
      }
      for (let i = 0; i < 28; i++) {
        const v = t * 2.7 + i * 0.37,
          f = v % 1
        const x = (137 * i + Math.floor(v) * 73) % 360,
          y = (97 * i + Math.floor(v) * 189) % 404
        c.beginPath()
        c.ellipse(x, y, 5 * f, 2 * f, 0, 0, Math.PI * 2)
        c.strokeStyle = 'rgba(158,225,255,' + 0.5 * (1 - f) + ')'
        c.lineWidth = 0.8
        c.stroke()
      }
      return
    }
    const snow = weather === 'snow'
    if (snow) {
      c.fillStyle = '#97ccff16'
      c.fillRect(0, 0, 360, 404)
    }
    for (let i = 0; i < (snow ? 184 : 42); i++) {
      const depth = i % 5
      const x = ((i * 127 + t * (4 + depth * 2)) % 440) - 40 + Math.sin(t * 1.6 + i) * 7
      const y = ((i * 83 + t * (snow ? 22 + depth * 12 + (i % 7) : 9 + (i % 9))) % 484) - 40
      const size = snow ? 1 + depth * 0.45 : 1.6 + Math.sin(t * 3 + i)
      c.fillStyle = snow
        ? ['#c4daff9c', '#e7f2ffc5', '#ffffffee'][i % 3]
        : i % 2
          ? '#ff95bcc9'
          : '#ffcbdccc'
      c.fillRect(x, y, size, snow ? size : 1.2)
      if (snow && !(i % 13)) {
        c.fillRect(x - 1.6, y + 0.5, size + 3.2, 1.25)
        c.fillRect(x + 0.5, y - 1.6, 1.25, size + 3.2)
      }
    }
  }
  frame = requestAnimationFrame(draw)
})
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <canvas ref="canvas" class="weather-layer" width="720" height="808" aria-hidden="true"></canvas>
</template>

<style scoped>
.weather-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
