<script setup lang="ts">
import { computed } from 'vue'
import { gridFor, trackFor } from '../../shared/courses'
import { firstEligible, itemColors, rareNames } from '../../shared/items'
import { laneAt, movesTo, upcoming, turnDelay, holdTime } from '../../shared/road'
import { snapshot, send, drivers } from '../session'

const props = defineProps<{ id: number; controls?: boolean }>()
const view = computed(() => {
  const s = snapshot.value
  const motion = s?.motion[props.id]
  if (!s || !motion) return
  const lanes = gridFor(s.starters).lanes
  const current = laneAt(motion[1], lanes)
  const steering = s.steering[props.id]
  const target = steering?.target ?? current
  const length = trackFor(s.course.layout).length
  const next = upcoming(s.road, motion[0], s.laps, length)
  const drop = s.rare
  const gap = drop ? drop.at - motion[0] + Math.ceil(motion[0] - drop.at) : Infinity
  const rare =
    drop &&
    gap < (next?.gap ?? Infinity) &&
    motion[0] + gap < s.laps &&
    s.order.indexOf(props.id) >= firstEligible(drop.kind, s.order.length)
      ? drop
      : null
  const goal = rare ? { lane: laneAt(rare.offset, lanes), span: 1 } : next?.strip
  const delta = goal ? movesTo(goal, target) : 0
  const label = rare
    ? rare.kind === 'leaderBomb'
      ? 'Bombe 1er'
      : rareNames[rare.kind]
    : !next
      ? 'Arrivée'
      : next.strip.kind === 'pad'
        ? 'Boost'
        : 'Rampe'
  const direction =
    delta < 0 ? '← left' : delta > 0 ? 'right →' : target !== current ? 'En cours' : 'Aligné'
  const blocked =
    s.stage !== 'race' || s.paused || (!!steering && steering.until - holdTime + turnDelay > s.elapsed)
  return {
    current,
    target,
    lanes,
    blocked,
    label,
    goal,
    tone: rare ? itemColors[rare.kind] : next?.strip.kind === 'ramp' ? itemColors.ramp : itemColors.pad,
    meters: Math.round((rare ? gap : (next?.gap ?? 0)) * length),
    hint: direction + (Math.abs(delta) > 1 ? ' ×' + Math.abs(delta) : ''),
  }
})
function turn(command: 'left' | 'right') {
  const pilot = drivers.value[props.id]
  if (pilot)
    send({
      type: 'chat',
      command,
      name: pilot.name,
      ...(pilot.tiktokId ? { tiktokId: pilot.tiktokId } : {}),
    })
}
</script>
<template>
  <div v-if="view" class="guide" :class="{ controls }" :style="{ '--tone': view.tone }">
    <div class="info">
      <b
        >{{ view.label }}<template v-if="view.goal"> · {{ view.meters }} m</template></b
      >
      <span v-if="view.goal">{{ view.hint }}</span>
      <span v-else>Dernière ligne</span>
      <em>Voie {{ view.current + 1 }}/{{ view.lanes }}</em>
    </div>
    <div class="line">
      <button
        v-if="controls"
        type="button"
        aria-label="left"
        :disabled="view.blocked || view.target <= 0"
        @click="turn('left')"
      >
        ← left
      </button>
      <div class="lanes" :aria-label="'Voie ' + (view.current + 1)">
        <i
          v-for="i in view.lanes"
          :key="i"
          :class="{
            goal: view.goal && movesTo(view.goal, i - 1) === 0,
            car: i - 1 === view.current,
            pending: i - 1 === view.target && view.target !== view.current,
          }"
        ></i>
      </div>
      <button
        v-if="controls"
        type="button"
        aria-label="right"
        :disabled="view.blocked || view.target >= view.lanes - 1"
        @click="turn('right')"
      >
        right →
      </button>
    </div>
  </div>
</template>
<style scoped>
.guide {
  --track: #383552;
  font: 700 4cqw/1 'Barlow Condensed';
  color: white;
  text-shadow: none;
  background: linear-gradient(112deg, #221a40f5, #0b0c23f5);
  border: 1px solid #635384;
  border-radius: 0.55em;
  padding: 0.55em 0.75em 0.65em;
}
.guide:not(.controls) {
  position: absolute;
  bottom: 3.3cqw;
  width: 75cqw;
  left: 50%;
  transform: translateX(-50%);
  box-shadow: 0 0.6em 1em #05041673;
  pointer-events: none;
}
.controls {
  margin-top: 11px;
  font-size: 15px;
  border-color: #463961;
}
.info,
.line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.45em;
}
.info {
  margin-bottom: 0.55em;
}
.info b {
  color: var(--tone);
  font-weight: 700;
  letter-spacing: 0.045em;
  text-transform: uppercase;
}
.info span {
  font: 900 italic 0.99em/1 'Exo 2';
}
.info em {
  font-style: normal;
  color: #cfc6ed;
}
.lanes {
  display: flex;
  gap: 0.18em;
  flex: 1;
}
.lanes i {
  height: 0.78em;
  flex: 1;
  position: relative;
  background: var(--track);
  border-radius: 0.15em;
}
.lanes .goal {
  background: var(--tone);
  box-shadow: 0 0 0.45em color-mix(in srgb, var(--tone) 42%, transparent);
}
.lanes .pending {
  outline: 2px solid white;
  outline-offset: 1px;
}
.lanes .car:after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 0.55em;
  height: 0.94em;
  border-radius: 0.2em;
  background: #fff;
  border: 0.13em solid #110c26;
  box-shadow:
    0 0 0 0.08em white,
    inset 0 -0.19em #ff4376,
    inset 0 0.15em #55ecff;
}
button {
  color: #f3eeff;
  padding: 0.48em 0.55em;
  font: 900 italic 14px 'Exo 2';
  white-space: nowrap;
  min-width: 4.7em;
}
button:not(:disabled):hover {
  background: #473575;
  border-color: #9c85d5;
}
@media (max-width: 400px) {
  .controls {
    font-size: 14px;
  }
  .controls button {
    font-size: 12px;
    padding: 0.7em 0.3em;
  }
}
</style>
