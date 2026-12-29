<script setup lang="ts">
import { computed } from 'vue'
import { colors, laps } from '../../shared/protocol'
import { snapshot as race, drivers, timer, connected } from '../session'
import Track from './Track.vue'

const top = computed(
  () =>
    race.value?.order
      .slice(0, 3)
      .map((i) => drivers.value[i])
      .filter(Boolean) ?? [],
)
const lap = computed(() => {
  const s = race.value
  return s ? Math.max(1, Math.min(laps, 1 + Math.floor(s.motion[s.order[0]][0]))) : 1
})
</script>

<template>
  <div class="stream">
    <section class="feed">
      <div class="mast">
        <div class="wordmark"><i class="flag"></i>KART<em>LIVE</em></div>
        <span class="demo"><i></i> SIMULATION</span>
      </div>
      <div class="scoreline">
        <div class="city-title">PIXEL CITY</div>
        <div class="lap">
          TOUR <b>{{ lap }}/{{ laps }}</b>
        </div>
        <div class="field-size">{{ drivers.length }} KARTS</div>
      </div>
      <div class="playfield">
        <Track />
        <div v-if="!connected" class="cover">Connexion…</div>
        <div v-else-if="race?.paused" class="cover">Pause</div>
        <div v-else-if="race?.stage === 'grid'" class="cover starting">
          <small>COURSE {{ race.round }}</small>
          <strong>{{ Math.ceil(race.remaining) }}</strong>
        </div>
        <div v-else-if="race?.stage === 'podium'" class="cover podium">
          <small>COURSE {{ race.round }}</small>
          <strong>ARRIVÉE !</strong>
          <div v-for="(pilot, i) in top" :key="i" :style="{ color: colors[pilot.color] }">
            {{ i + 1 }}. {{ pilot.name }}
          </div>
          <small>Départ dans {{ Math.ceil(race.remaining) }} s</small>
        </div>
        <div v-else-if="race?.lightning" class="lightning"></div>
      </div>
      <div class="footer">
        <div class="leaders">
          <div v-for="(pilot, i) in top" :key="i" class="leader">
            <b>0{{ i + 1 }}</b>
            <i :style="{ background: colors[pilot.color] }"></i>
            <span>{{ pilot.name }}</span>
          </div>
        </div>
        <div class="cta">
          <i class="flag"></i>
          <span>Tape <strong>!play</strong> pour courir</span>
          <i class="flag"></i>
        </div>
        <div class="ticker" v-if="race">
          <div class="ticker-label">
            <span>FIL DE COURSE</span
            ><span>N° {{ race.round }} &nbsp; / &nbsp; {{ timer(race.elapsed) }}</span>
          </div>
          <div v-for="event in race.activity.slice(0, 2)" :key="event.id" class="news">
            <b :style="{ color: colors[event.color] }">{{ event.sender }}</b>
            {{ event.message }}
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.stream {
  container-type: inline-size;
  aspect-ratio: 9/16;
  background: #100e26;
  overflow: hidden;
  position: relative;
}
.feed {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: linear-gradient(115deg, #161338 5%, #0d0b22 85%);
  color: white;
  font-size: 3.5cqw;
}
.mast,
.scoreline,
.leaders,
.ticker-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.mast {
  height: 11cqw;
  padding: 0 4cqw;
  background: #0e0b21;
}
.wordmark {
  font: italic 900 6.2cqw/1 'Exo 2';
  letter-spacing: -0.3cqw;
  display: flex;
  align-items: center;
}
.wordmark em {
  color: var(--pink);
}
.flag {
  width: 7cqw;
  height: 4.7cqw;
  transform: skew(-15deg);
  background: repeating-conic-gradient(currentColor 0 25%, transparent 0 50%) 0 0/3.5cqw 3.2cqw;
  display: inline-block;
}
.wordmark .flag {
  margin-right: 1.9cqw;
  color: var(--cyan);
}
.demo,
.ticker-label {
  font: 700 3.1cqw/1 'Barlow Condensed';
  letter-spacing: 0.28cqw;
  color: #b9b3d4;
}
.demo {
  display: flex;
  gap: 1.5cqw;
  align-items: center;
}
.demo i {
  width: 1.5cqw;
  height: 1.5cqw;
  border-radius: 20px;
  background: var(--cyan);
  box-shadow: 0 0 2cqw #4efce0;
}
.scoreline {
  padding: 0 4cqw;
  height: 11cqw;
  border-top: 1px solid #624587;
  border-bottom: 1px solid #b05aff;
  background:
    repeating-linear-gradient(120deg, #ffffff06 0 1.5cqw, transparent 1.5cqw 3cqw),
    linear-gradient(95deg, #522570, #211d4d);
  font: 700 4.1cqw/1 'Barlow Condensed';
}
.city-title {
  font: 400 3.6cqw 'Press Start 2P';
  text-shadow: 0 0.6cqw #b63a86;
  transform: skew(-9deg);
}
.lap b {
  color: var(--cyan);
  font-size: 4.6cqw;
}
.field-size {
  background: #16112b;
  padding: 1cqw 2cqw;
  border-radius: 1cqw;
  color: #e3dafb;
}
.playfield,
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
.cover,
.lightning {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  text-align: center;
  background: #0c0924bc;
  font: 400 4cqw 'Press Start 2P';
}
.cover.starting {
  background: none;
  text-shadow: 0 1cqw 0 #200831;
}
.cover small {
  background: #100d29;
  padding: 3cqw;
  font: 700 4cqw 'Barlow Condensed';
  letter-spacing: 0.25cqw;
}
.cover strong {
  margin: 4cqw 0;
  color: var(--yellow);
  font-size: 8cqw;
}
.starting strong {
  font-size: 16cqw;
}
.podium div {
  margin: 2cqw 0;
  font: 900 italic 6cqw 'Exo 2';
}
.podium small:last-child {
  margin-top: 4cqw;
}
.lightning {
  background: linear-gradient(130deg, #a4e8ff48, transparent 65%);
  box-shadow: inset 0 0 12cqw #68adff;
}
.footer {
  flex: 1;
  background: linear-gradient(#181437, #0e0b23);
  border-top: 1px solid #65499c;
  padding: 0 3cqw;
}
.leaders {
  height: 10.4cqw;
  gap: 1.6cqw;
}
.leader {
  display: flex;
  align-items: center;
  gap: 1.6cqw;
  flex: 1;
  min-width: 0;
  font: 700 4.2cqw 'Barlow Condensed';
}
.leader b {
  font: italic 900 4cqw 'Exo 2';
  color: #b5bcdb;
}
.leader:first-child b {
  color: var(--yellow);
}
.leader:last-child b {
  color: #ffa783;
}
.leader i {
  width: 1.9cqw;
  height: 2.9cqw;
  transform: skew(-10deg);
  flex-shrink: 0;
}
.leader span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4cqw;
  height: 10cqw;
  background: var(--yellow);
  color: #171023;
  box-shadow: inset 0 -0.8cqw #eb9939;
  border-radius: 1.6cqw;
  font: italic 900 4.6cqw 'Exo 2';
}
.cta strong {
  font-weight: 900;
  color: #891445;
}
.cta .flag {
  opacity: 0.55;
}
.ticker {
  padding: 3cqw 1cqw 0;
}
.ticker-label {
  margin-bottom: 1.25cqw;
  font-size: 3.2cqw;
  color: #9e94bf;
}
.news {
  font-size: 3.55cqw;
  line-height: 5.5cqw;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.news b {
  margin-right: 1.3cqw;
}
</style>
