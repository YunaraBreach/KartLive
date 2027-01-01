<script setup lang="ts">
import { computed } from 'vue'
import { colors } from '../../shared/protocol'
import { trackFor, world } from '../../shared/courses'
import { bonusNames, giftNames, itemColors, rareNames } from '../../shared/items'
import { shellPoint } from '../game/itemFX'
import { packId } from '../game/camera'
import { drivers, snapshot } from '../session'

import { metals, tier } from '../../shared/prestige'
const shot = computed(() => snapshot.value?.camera.shot)
const driver = computed(() => drivers.value[shot.value?.id ?? -1])
const position = computed(() => (snapshot.value?.order.indexOf(shot.value?.id ?? -1) ?? -1) + 1)
const labels = {
  ...bonusNames,
  ...giftNames,
  ...rareNames,
  steer: 'Changement de voie',
  welcome: 'Retour du champion',
  champion: 'Champion en titre',
  jump: 'Caisse piège',
  lead: 'En tête',
  turbo: 'Turbo',
  finish: 'Sprint final',
  lightning: 'Éclair',
  manual: 'Suivi pilote',
  spot: 'Zoom pilote',
  duel: 'Duel en tête',
  climb: 'Dépassement',
}
const reason = computed(() => {
  const s = shot.value
  if (!s) return ''
  if (s.kind === 'climb' && s.gain > 1) return 'Remontée +' + s.gain
  if (s.fromTrack && s.kind !== 'leaderBomb') return labels[s.kind] + ' de piste'
  return labels[s.kind]
})
const track = computed(() => trackFor(snapshot.value?.course.layout ?? 'city'))
const rare = computed(() => {
  const drop = snapshot.value?.rare
  if (drop) return { ...track.value.locate(drop.at), color: itemColors[drop.kind], name: rareNames[drop.kind] }
})
const dots = computed(() => {
  const state = snapshot.value
  if (!state || (!shot.value && state.camera.mode !== 'auto')) return []
  return state.motion.map(([p], i) => ({ ...track.value.locate(p, 0), id: i }))
})
const secondary = computed(() => {
  const s = snapshot.value
  if (!s) return
  const { swap, shell } = s.items
  if (swap) return dots.value[swap.target]
  const projectile = s.items.shots.find(
    (p) => p.source === shot.value?.id && p.kind === shot.value?.kind && !p.end,
  )
  if (projectile && !shell) return projectile
  if (shell?.outcome === 'flying')
    return shellPoint(shell, s.elapsed, s.motion[shell.target][0], 0, track.value)
})
const dot = computed(() => dots.value[shot.value?.id ?? packId(snapshot.value?.order ?? [])])
</script>

<template>
  <div
    v-if="dot"
    class="shot"
    :data-view="shot?.view ?? 'pack'"
    :style="{
      '--car':
        metals[tier(snapshot?.ranks[shot?.id ?? -1] || snapshot?.medals[shot?.id ?? -1] || 0)] ??
        colors[driver?.color ?? 0],
    }"
  >
    <div v-if="shot && driver" class="strap">
      <div class="scene-title">
        {{ shot.view === 'drone' ? 'Drone' : 'Poursuite' }} <span>/</span> {{ reason }}
      </div>
      <div class="identity">
        <b
          >{{ position }}<small>{{ position === 1 ? 'er' : 'e' }}</small></b
        ><span>{{ driver.name }}</span>
      </div>
    </div>
    <svg
      :viewBox="'0 0 ' + world.width + ' ' + world.height"
      class="map"
      role="img"
      aria-label="Position sur le circuit"
    >
      <path :d="track.path" stroke="#484568" stroke-width="84" fill="none" />
      <path :d="track.path" stroke="#a49bcb" stroke-width="22" fill="none" />
      <path d="M30 505h116" stroke="white" stroke-width="26" />
      <circle v-for="p in dots" :key="p.id" :cx="p.x" :cy="p.y" r="18" fill="#c7bfed" />
      <path v-if="rare"
        :transform="'translate(' + rare.x + ' ' + rare.y + ')'"
        d="M0 -88 27 -26 88 0 27 26 0 88 -27 26 -88 0 -27 -26Z"
        stroke="#140f30" stroke-width="16" :fill="rare.color">
        <title>{{ rare.name }}</title>
      </path>
      <circle
        v-if="secondary"
        :cx="secondary.x"
        :cy="secondary.y"
        r="55"
        :fill="snapshot?.items.swap ? '#ff88bc' : '#379cff'"
        stroke="white"
        stroke-width="14"
      />
      <circle :cx="dot.x" :cy="dot.y" r="75" stroke="#141329" stroke-width="24" fill="var(--car)" />
      <circle :cx="dot.x" :cy="dot.y" r="27" fill="#15112c" />
    </svg>
  </div>
</template>

<style scoped>
.shot {
  position: absolute;
  inset: 0;
  pointer-events: none;
  box-shadow: inset 0 0 10cqw #10082190;
}
.map {
  position: absolute;
  right: 2.4cqw;
  top: 2.5cqw;
  width: 18cqw;
  background: #0d0924db;
  border: 1px solid #ccc9ff55;
  border-radius: 2cqw;
  padding: 0.85cqw;
}
.strap {
  position: absolute;
  top: 3cqw;
  left: 2.5cqw;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  filter: drop-shadow(0 0.6cqw 0.8cqw #0d022560);
}
.scene-title {
  font: 700 3.35cqw 'Barlow Condensed';
  text-transform: uppercase;
  letter-spacing: 0.23cqw;
  background: var(--car);
  color: #110f28;
  padding: 0.6cqw 2cqw;
  border-radius: 0.9cqw 0.9cqw 0.9cqw 0;
}
.scene-title span {
  opacity: 0.55;
  margin: 0 0.6cqw;
}
.identity {
  display: flex;
  align-items: center;
  background: #0f0b25f7;
  border-radius: 0 0 1.1cqw 1.1cqw;
  padding: 1cqw 2.4cqw 1.3cqw;
  gap: 2.2cqw;
  font: italic 900 5cqw 'Exo 2';
}
.identity span {
  max-width: 44cqw;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.identity b {
  color: var(--car);
  font-weight: 900;
}
.identity small {
  font-size: 3cqw;
}
@media (prefers-reduced-motion: no-preference) {
  .strap,
  .map {
    animation: appear 0.24s ease-out;
  }
  @keyframes appear {
    from {
      opacity: 0;
      transform: translateY(-1.5cqw);
    }
  }
}
</style>
