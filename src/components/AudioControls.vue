<script setup lang="ts">
import { computed } from 'vue'
import { audioState, listen, listening } from '../audio'
import { initialMix } from '../../shared/protocol'
import { send, snapshot } from '../session'

const mix = computed(() => snapshot.value?.sound ?? initialMix)
const channels = [
  { id: 'music', name: 'Musique', color: '#55efe5' },
  { id: 'effects', name: 'Bruitages', color: '#c096ff' },
] as const
const monitoring = computed(() => listening.value && audioState.value !== 'blocked')
function change(channel: 'music' | 'effects', event: Event) {
  send({ type: 'volume', channel, value: (event.target as HTMLInputElement).valueAsNumber })
}
</script>
<template>
  <section class="sound">
    <div class="top">
      <h2>Son du live</h2>
      <button
        class="mute"
        :aria-pressed="mix.muted"
        @click="send({ type: 'mute', enabled: !mix.muted })"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3Z" />
          <path v-if="mix.muted" d="m16 9 6 6m-6 0 6-6" />
          <path v-else d="M16 9q3 3 0 6m3-9q6 6 0 12" />
        </svg>
        {{ mix.muted ? 'Rétablir le son' : 'Couper le son' }}
      </button>
    </div>
    <div class="faders" :class="{ muted: mix.muted }">
      <label
        v-for="c in channels"
        :key="c.id"
        :style="{ '--accent': c.color, '--value': mix[c.id] + '%' }"
      >
        {{ c.name }}
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          :aria-label="c.name"
          :aria-valuetext="mix[c.id] + ' %'"
          :value="mix[c.id]"
          @input="change(c.id, $event)"
        />
        <b>{{ mix[c.id] }} %</b>
      </label>
    </div>
    <div class="monitor">
      <button :aria-pressed="monitoring" @click="listen(!monitoring)">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 15v-3a9 9 0 0 1 18 0v3M3 13h4v7H5a2 2 0 0 1-2-2Zm18 0h-4v7h2a2 2 0 0 0 2-2Z" />
        </svg>
        {{ monitoring ? 'Arrêter l’écoute' : 'Écouter ici' }}
      </button>
      <span aria-live="polite">
        {{
          audioState === 'error'
            ? 'Son indisponible. Relance l’écoute.'
            : mix.muted
              ? 'Diffusion en sourdine'
              : monitoring
                ? audioState === 'loading'
                  ? 'Chargement…'
                  : 'Écoute en régie'
                : 'Écoute locale coupée'
        }}
      </span>
    </div>
  </section>
</template>
<style scoped>
.sound {
  background: linear-gradient(115deg, #231c40, #18152e);
  border: 1px solid #514079;
  border-radius: 16px;
  padding: 12px 18px;
}
.top,
.monitor,
button {
  display: flex;
  align-items: center;
  gap: 7px;
  justify-content: space-between;
}
h2 {
  font-size: 18px;
  letter-spacing: -0.4px;
  margin: 0;
}
svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}
button {
  color: #dcd4ed;
  padding: 7px 10px;
  font-size: 12px;
}
.mute {
  padding: 5px 0;
  border: 0;
  background: transparent;
}
.mute[aria-pressed='true'],
.mute:hover {
  color: #ff81a8;
}
.faders {
  margin: 8px 0;
}
.muted {
  opacity: 0.6;
}
label {
  display: grid;
  align-items: center;
  grid-template-columns: 65px minmax(0, 1fr) 44px;
  gap: 8px;
  font-size: 14px;
  color: #e4ddf8;
  padding: 4px 0;
}
b {
  color: var(--accent);
  font-variant-numeric: tabular-nums;
  text-align: right;
  font-size: 13px;
}
input {
  cursor: pointer;
  margin: 0;
  width: 100%;
  height: 22px;
  appearance: none;
  background: linear-gradient(90deg, var(--accent) var(--value), #4a4064 var(--value)) center / 100% 4px
    no-repeat;
  accent-color: var(--accent);
}
input::-webkit-slider-thumb {
  appearance: none;
  width: 14px;
  height: 14px;
  border: 2px solid var(--accent);
  border-radius: 100%;
  background: #fff;
  box-shadow: 0 1px 5px #09091f;
}
input::-moz-range-thumb {
  background: #fff;
  border: 2px solid var(--accent);
  border-radius: 100%;
  width: 10px;
  height: 10px;
}
.monitor {
  border-top: 1px solid #3c3258;
  padding-top: 10px;
}
.monitor button[aria-pressed='true'] {
  border-color: var(--cyan);
  color: var(--cyan);
  background: #14313c;
}
span {
  color: #b4aaca;
  font-size: 12px;
  text-align: right;
}
@media (max-width: 450px) {
  .sound {
    padding: 10px 12px;
  }
}
</style>
