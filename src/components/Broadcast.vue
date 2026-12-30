<script setup lang="ts">
import { computed } from 'vue'
import { courseNames, skies } from '../../shared/courses'
import { holdTime } from '../../shared/road'
import { colors, laps } from '../../shared/protocol'
import { snapshot as race, drivers, connected } from '../session'
import { carPreview } from '../game/champion'
import Track from './Track.vue'
import DailyLeaders from './DailyLeaders.vue'
import ItemBanner from './ItemBanner.vue'
import ShotOverlay from './ShotOverlay.vue'

const top = computed(
  () =>
    race.value?.order
      .slice(0, 3)
      .map((i) => drivers.value[i])
      .filter(Boolean) ?? [],
)
const turn = computed(() => {
  const s = race.value,
    id = s?.camera.shot?.id
  if (!s || id == null || s.stage !== 'race') return
  const input = s.steering[id]
  if (input && s.elapsed < input.until - holdTime + 1.6) return input
})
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
        <span v-if="race" class="weather">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.1"
            aria-hidden="true"
          >
            <g v-if="race.course.weather === 'clear'" stroke="#ffda59">
              <circle cx="12" cy="12" r="5" fill="#ffda59" />
              <path d="M12 0v4m0 16v4M0 12h4m16 0h4M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3" />
            </g>
            <path
              v-else-if="race.course.weather === 'rain'"
              d="M5 14a4 4 0 0 1 0-8A6 6 0 0 1 17 6a4 4 0 0 1 1 8ZM7 17l-2 5m8-5-2 5m8-5-2 5"
            />
            <path
              v-else-if="race.course.weather === 'snow'"
              d="M12 0v24M2 6l20 12M2 18 22 6M8 3l4 4 4-4M8 21l4-4 4 4M2 11l5-2-1-5M18 4l-1 5 5 2M2 13l5 2-1 5m12 0-1-5 5-2"
            />
            <path v-else d="M4 5h17M1 10h14m2 0h6M4 15h18M1 20h15" />
          </svg>
          {{ skies[race.course.weather] }}
        </span>
        <span class="demo"><i></i> SIMULATION</span>
      </div>
      <div class="scoreline">
        <div class="city-title">
          {{ race ? courseNames[race.course.layout].toUpperCase() : 'KARTLIVE' }}
        </div>
        <div class="lap">
          TOUR <b>{{ lap }}/{{ laps }}</b>
        </div>
        <div class="field-size">{{ drivers.length }} KARTS</div>
      </div>
      <div class="playfield">
        <Track />
        <template v-if="connected && race?.stage === 'race' && !race.paused">
          <ShotOverlay />
          <ItemBanner />
        </template>
        <div v-if="!connected" class="cover">Connexion…</div>
        <div v-else-if="race?.paused" class="cover">Pause</div>
        <div v-else-if="race?.stage === 'grid'" class="cover starting">
          <div class="tree">
            <small>COURSE {{ race.round }}</small>
            <div class="lamps">
              <i v-for="i of 3" :key="i" :class="{ lit: race.remaining <= 4 - i }"></i>
            </div>
          </div>
          <strong :key="Math.ceil(race.remaining)">{{ Math.ceil(race.remaining) }}</strong>
          <aside v-if="race.champion !== null" class="prize">
            <img :src="carPreview()" alt="" />
            <div>
              <b>{{ drivers[race.champion]?.name }}</b><span>Au volant de l’Aurore GT</span>
            </div>
          </aside>
        </div>
        <div v-else-if="race?.stage === 'podium'" class="cover podium">
          <small>COURSE {{ race.round }}</small>
          <div class="confetti">
            <i
              v-for="n of 44"
              :key="n"
              :style="{
                left: ((n * 47) % 100) + '%',
                background: colors[n % colors.length],
                animationDelay: -n * 0.19 + 's',
                animationDuration: 2.1 + (n % 13) * 0.17 + 's',
              }"
            ></i>
          </div>
          <strong>ARRIVÉE !</strong>
          <div v-for="(pilot, i) in top" :key="i" :style="{ color: colors[pilot.color] }">
            {{ i + 1 }}. {{ pilot.name }}
          </div>
          <aside class="prize">
            <img :src="carPreview()" alt="Berline blanche et or, toit panoramique" />
            <div>
              <b>Aurore GT</b> <span>Pour {{ top[0]?.name }} à la prochaine course</span>
            </div>
          </aside>
          <small>Départ dans {{ Math.ceil(race.remaining) }} s</small>
        </div>
        <svg v-else-if="race?.lightning" class="lightning" viewBox="0 0 360 404">
          <path
            d="M97 -2l33 43-7 11 43 37-29 -4 40 51-23-8 43 76-14-58 14 6-29-47 20 7-34-40 7-14-39-60"
            fill="#dcfeff"
          />
          <path
            d="M143 81L90 99l5 8-53 40m127-32 58-12-7-8 55-17"
            stroke="#adfaff"
            fill="none"
            stroke-width="2"
          />
        </svg>
        <div v-else-if="race?.stage === 'race' && race.elapsed < 0.75" class="go">GO !</div>
      </div>
      <div class="footer">
        <div class="leaders">
          <div v-for="(pilot, i) in top" :key="i" class="leader">
            <b>0{{ i + 1 }}</b>
            <i :style="{ background: colors[pilot.color] }"></i>
            <span :key="pilot.name">{{ pilot.name }}</span>
          </div>
        </div>
        <div class="cta">
          <i class="flag"></i>
          <span v-if="turn"
            ><strong>{{ turn.command === 'left' ? '← left' : 'right →' }}</strong> · Voie visée
            {{ turn.target + 1 }}</span
          >
          <span v-else-if="race?.stage === 'race' && race.elapsed % 10 >= 4"
            >Change de voie · <strong>left</strong> / <strong>right</strong></span
          >
          <span v-else>Tape <strong>!play</strong> pour courir</span>
          <i class="flag"></i>
        </div>
        <div v-if="race" class="feed-bottom">
          <div class="ticker">
            <div class="ticker-label">Fil de course</div>
            <div v-for="event in race.activity.slice(0, 2)" :key="event.id" class="news">
              <b :style="{ color: colors[event.color] }">{{ event.sender }}</b>
              <span>{{ event.message }}</span>
            </div>
          </div>
          <DailyLeaders :entries="race.daily" :winner="race.stage === 'podium' ? top[0] : undefined" />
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
.weather {
  display: flex;
  align-items: center;
  gap: 1.4cqw;
  color: #e7e3ff;
  font: 700 3.4cqw/1 'Barlow Condensed';
  text-transform: uppercase;
  letter-spacing: 0.2cqw;
}
.weather svg {
  width: 4.7cqw;
  height: 4.7cqw;
  color: #8ce4ff;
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
.playfield {
  position: relative;
  width: 100%;
  aspect-ratio: 360/404;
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
  background: #07021c45;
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
.podium > div:not(.confetti) {
  margin: 2cqw 0;
  font: 900 italic 6cqw 'Exo 2';
}
.prize {
  display: flex;
  align-items: center;
  text-align: left;
  justify-content: center;
  position: relative;
  gap: 2.5cqw;
  width: 78cqw;
  min-height: 20cqw;
  margin: 2.5cqw auto;
  padding: 2cqw 3cqw;
  background: linear-gradient(112deg, #583916, #271926 46%, #171329);
  box-shadow:
    inset 0 0 3cqw #ffa73429,
    0 1.2cqw 3cqw #07071880;
  border: 0.35cqw solid #ffdc72;
  border-radius: 2cqw;
  text-shadow: none;
  font: 700 4cqw/1 'Barlow Condensed';
}
.prize img {
  width: 43cqw;
  margin: -3.5cqw -8cqw;
  transform: rotate(-12deg);
  filter: drop-shadow(0 0.6cqw 1cqw #ffb02e80);
}
.prize div {
  min-width: 0;
}
.prize b {
  display: block;
  color: #ffe494;
  font: 900 italic 5.7cqw/1.1 'Exo 2';
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.prize span {
  display: block;
  color: #ffefcf;
  margin-top: 0.85cqw;
  overflow-wrap: anywhere;
}
.podium small:last-child {
  margin-top: 1cqw;
}
@media (prefers-reduced-motion: no-preference) {
  .prize img {
    animation: prizeIntro 0.7s ease-out both;
  }
  @keyframes prizeIntro {
    from {
      opacity: 0;
      transform: translateX(-11cqw) rotate(-12deg);
    }
  }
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
.feed-bottom {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 44cqw;
  gap: 2cqw;
  margin: 1.55cqw 0 0;
}
.ticker {
  padding-left: 1cqw;
}
.ticker-label {
  font-size: 3.2cqw;
  line-height: 4cqw;
  color: #bab1db;
  text-transform: uppercase;
}
.news {
  margin-top: 0.55cqw;
  font: 500 3.55cqw/3.65cqw 'Barlow Condensed';
  color: #ddd9f5;
}
.news b,
.news span {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.news b {
  font: 700 3.28cqw/3.72cqw 'Exo 2';
}

.tree {
  background: #110d2a;
  border: 0.5cqw solid #77639f;
  border-radius: 2cqw;
  box-shadow: 0 1.4cqw 0 #070613;
}
.tree small {
  display: block;
  padding: 1.6cqw 3cqw;
  border-radius: 2cqw;
}
.lamps {
  display: flex;
  justify-content: center;
  gap: 2.4cqw;
  padding: 0 4cqw 2.8cqw;
}
.lamps i {
  width: 5.8cqw;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #34233e;
  box-shadow: inset 0 0.6cqw #060415;
}
.lamps i.lit {
  background: #ff3259;
  box-shadow:
    inset 0 -0.8cqw #c51c56,
    0 0 4cqw #ff3849;
}
.go {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--cyan);
  font: 400 14cqw 'Press Start 2P';
  text-shadow: 0 2cqw #19102d;
  pointer-events: none;
}
.lightning {
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 0 6px #74fcff);
}
.confetti {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.confetti i {
  position: absolute;
  width: 1.3cqw;
  height: 2.1cqw;
}
.cover {
  overflow: hidden;
}
@media (prefers-reduced-motion: no-preference) {
  .confetti i {
    animation: drift linear infinite;
  }
  @keyframes drift {
    from {
      transform: translate(-3cqw, -3cqw) rotate(0);
    }
    to {
      transform: translate(5cqw, 118cqw) rotate(560deg);
    }
  }
  .starting strong,
  .podium strong,
  .go {
    animation: pop 0.25s ease-out;
  }
  @keyframes pop {
    from {
      transform: scale(1.35);
      opacity: 0;
    }
  }
  .lightning {
    animation: pulse 0.45s ease-out both;
  }
  @keyframes pulse {
    from {
      opacity: 0.9;
    }
    to {
      opacity: 0;
    }
  }
  .news {
    animation: news 0.3s ease-out;
  }
  @keyframes news {
    from {
      opacity: 0.2;
      transform: translateX(-1.6cqw);
    }
  }
  .leader span {
    animation: swap 0.22s ease-out;
  }
  @keyframes swap {
    from {
      transform: translateY(1.3cqw);
      color: var(--cyan);
    }
  }
}
</style>
