<script setup lang="ts">
import { computed } from 'vue'
import BotIcon from './BotIcon.vue'
import { drivers } from '../session'
import { avatar, preview } from '../game/garage'
import { metals, models, skinFor, tier, titles } from '../../shared/prestige'
import type { Snapshot } from '../../shared/protocol'

const props = defineProps<{ race: Snapshot }>()
const podium = computed(() =>
  [2, 1, 3].map((place) => {
    const id = props.race.order[place - 1]
    return { place, name: drivers.value[id]?.name, skin: skinFor(props.race.ranks[id], place)! }
  }),
)
const board = computed(() => Array.from({ length: 10 }, (_, i) => props.race.global[i]))
</script>
<template>
  <section class="results">
    <slot />
    <header>
      <span>Course {{ race.raceNumber }}</span
      ><b>ARRIVÉE !</b><span>{{ race.event === 'grandPrix' ? '🏆 ×2' : race.laps + ' tours' }}</span>
    </header>
    <div class="podium">
      <article
        v-for="{ place, name, skin } in podium"
        :key="place"
        :style="{ '--metal': metals[place - 1] }"
        :class="{ winner: place === 1 }"
      >
        <b>★ {{ place }}{{ place === 1 ? 'er' : 'e' }}</b>
        <div class="display"><img :src="preview(skin)" alt="" /></div>
        <strong>{{ name }}</strong><small>{{ models[skin] }}</small>
      </article>
    </div>
    <h2><i></i>Classement général<span>Victoires</span></h2>
    <ol>
      <li
        v-for="(e, i) in board"
        :key="i"
        :class="{ empty: !e }"
        :title="e ? titles[tier(i + 1)] + ' · ' + e.name : undefined"
        :style="{ '--metal': metals[tier(i + 1)] }"
      >
        <b>{{ i + 1 }}</b>
        <template v-if="e">
          <img :src="avatar(e.name)" alt="" />
          <span :title="e.name">{{ e.name }}</span>
          <BotIcon v-if="e.bot" />
          <strong>{{ e.wins }}</strong>
        </template>
        <span v-else>—</span>
      </li>
    </ol>
    <footer>
      Prochaine grille dans <strong>{{ Math.ceil(race.remaining) }} s</strong>
    </footer>
  </section>
</template>
<style scoped>
.results {
  position: absolute;
  inset: 0;
  overflow: hidden;
  padding: 0 3cqw;
  color: white;
  background:
    radial-gradient(ellipse at 50% 12%, #51347ebf, transparent 47%),
    linear-gradient(#110a35e8, #100b2afb 51%);
  font:
    700 4cqw 'Barlow Condensed',
    sans-serif;
  display: grid;
  grid-template-rows: 14cqw 32cqw 11cqw 46cqw 9cqw;
}
header,
h2,
footer {
  margin: 0;
  display: flex;
  align-items: center;
  text-transform: uppercase;
  position: relative;
}
header {
  justify-content: space-between;
  font-size: 3.6cqw;
  color: #cbbdea;
  letter-spacing: 0.13cqw;
}
header span {
  width: 21cqw;
}
header span:last-child {
  text-align: right;
}
header b {
  font: 400 4.7cqw 'Press Start 2P';
  color: var(--yellow);
  text-shadow: 0 0.9cqw #a3415d;
}
.podium {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: end;
  gap: 1.45cqw;
  position: relative;
}
article {
  border-radius: 1.6cqw;
  padding-bottom: 1.4cqw;
  background: linear-gradient(to bottom, color-mix(in srgb, var(--metal) 22%, #16112e), #191333);
  border-bottom: 0.85cqw solid var(--metal);
  text-align: center;
  position: relative;
}
article b {
  position: absolute;
  top: -2.3cqw;
  left: 50%;
  transform: translateX(-50%) skewX(-10deg);
  color: #110c21;
  font: 900 italic 3.8cqw 'Exo 2';
  padding: 0 2cqw 0.35cqw;
  background: var(--metal);
  white-space: nowrap;
  box-shadow: 0 0.55cqw #110c2180;
}
.display {
  height: 15.5cqw;
  display: grid;
  place-items: center;
  overflow: hidden;
}
.display img {
  margin-top: 1cqw;
  width: 38cqw;
  position: absolute;
  transform: rotate(-13deg);
  filter: drop-shadow(0 1.1cqw 0 #090717a6);
}
.winner .display {
  height: 19cqw;
}
.winner img {
  width: 45cqw;
}
article strong,
li span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: block;
}
article strong {
  font: 900 italic 4.5cqw/1.1 'Exo 2';
  padding: 0 1cqw;
}
small {
  display: block;
  color: var(--metal);
  font-size: 3.5cqw;
  line-height: 1.25;
}
h2 {
  font: 900 italic 4.8cqw 'Exo 2';
  letter-spacing: 0.03cqw;
}
h2 i {
  background: var(--cyan);
  width: 1.35cqw;
  height: 4cqw;
  transform: skew(-15deg);
  margin-right: 2.1cqw;
}
h2 span {
  margin-left: auto;
  font: 700 3.1cqw 'Barlow Condensed';
  letter-spacing: 0.2cqw;
  color: #c3b9df;
}
ol {
  position: relative;
  padding: 0;
  margin: 0;
  list-style: none;
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: repeat(5, 1fr);
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9cqw 2cqw;
}
li {
  display: flex;
  align-items: center;
  gap: 1.35cqw;
  border-radius: 1cqw;
  background: #251d43;
  border-left: 0.63cqw solid var(--metal);
  padding-right: 1.8cqw;
  font-size: 4.15cqw;
  line-height: 1;
}
li:first-child {
  background: linear-gradient(100deg, #6a402b, #312339);
}
li b {
  color: var(--metal);
  font: 900 italic 3.65cqw 'Exo 2';
  width: 5.7cqw;
  flex: none;
  text-align: right;
}
li img {
  width: 6.25cqw;
  image-rendering: pixelated;
  border-radius: 0.75cqw;
}
li svg {
  flex: none;
  width: 3.3cqw;
  height: 2.8cqw;
  color: #b6add7;
}
li strong {
  margin-left: auto;
  color: var(--yellow);
  font-variant-numeric: tabular-nums;
}
.empty {
  opacity: 0.45;
}
footer {
  justify-content: center;
  gap: 1.4cqw;
  color: #b9b1d6;
  font-size: 3.6cqw;
  letter-spacing: 0.12cqw;
}
footer strong {
  color: var(--cyan);
}
@media (prefers-reduced-motion: no-preference) {
  article {
    animation: rise 0.35s ease-out both;
  }
  @keyframes rise {
    from {
      transform: translateY(4cqw);
      opacity: 0.2;
    }
  }
}
</style>
