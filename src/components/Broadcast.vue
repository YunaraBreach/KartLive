<script setup lang="ts">
import { computed } from 'vue'
import { events } from '../../shared/events'
import { courseNames, skies } from '../../shared/courses'
import { holdTime } from '../../shared/road'
import { colors, laps } from '../../shared/protocol'
import { snapshot as race, drivers, connected, full, link, external } from '../session'
import { preview } from '../game/garage'
import { models, skinFor } from '../../shared/prestige'
import Results from './Results.vue'
import RaceEvent from './RaceEvent.vue'
const defending = computed(() => {
  const s = race.value
  return skinFor(s?.ranks[s.champion ?? -1] ?? 0, 1)!
})
import Track from './Track.vue'
import DailyLeaders from './DailyLeaders.vue'
import GiftGuide from './GiftGuide.vue'
import ItemBanner from './ItemBanner.vue'
import ShotOverlay from './ShotOverlay.vue'

const interrupted = computed(() => ['retry', 'ended'].includes(link.value.mode))
const special = computed(() => (race.value?.event ? events[race.value.event] : null))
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
  return s ? Math.max(1, Math.min(s.laps, 1 + Math.floor(s.motion[s.order[0]][0]))) : 1
})
</script>

<template>
  <div class="stream">
    <section class="feed">
      <div class="mast">
        <div class="wordmark"><i class="flag"></i>KART<em>LIVE</em></div>
        <span v-if="special" class="event-chip" :style="{ color: special.color }"
          >{{ special.icon }} {{ special.name }}</span
        >
        <span v-else-if="race" class="weather">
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
        <span class="demo" :class="{ active: link.mode === 'live' }"
          ><i></i
          >{{
            link.mode === 'live'
              ? 'TIKTOK LIVE'
              : interrupted
                ? 'HORS LIGNE'
                : link.mode === 'demo'
                  ? 'TEST LOCAL'
                  : 'SIMULATION'
          }}</span
        >
      </div>
      <div class="scoreline">
        <div class="city-title">
          {{ race ? courseNames[race.course.layout].toUpperCase() : 'KARTLIVE' }}
        </div>
        <div class="lap">
          TOUR <b>{{ lap }}/{{ race?.laps ?? laps }}</b>
        </div>
        <div class="field-size">{{ drivers.length }} KARTS</div>
      </div>
      <div class="playfield">
        <Track />
        <template v-if="connected && race?.stage === 'race' && !race.paused">
          <RaceEvent :race="race" /><ShotOverlay />
          <ItemBanner />
        </template>
        <div v-if="!connected" class="cover">Connexion…</div>
        <div v-else-if="interrupted" class="cover">
          {{ link.mode === 'retry' ? 'Reconnexion…' : 'Flux arrêté' }}
        </div>
        <div v-else-if="race?.paused" class="cover">Pause</div>
        <div v-else-if="race?.stage === 'grid'" class="cover starting">
          <div v-if="special" class="special" :style="{ color: special.color }">
            <b>{{ special.icon }} {{ special.name }}</b>
            <span>{{ special.effect }}</span>
          </div>
          <div class="tree">
            <small>COURSE {{ race.raceNumber }}</small>
            <div class="lamps">
              <i v-for="i of 3" :key="i" :class="{ lit: race.remaining <= 4 - i }"></i>
            </div>
          </div>
          <strong :key="Math.ceil(race.remaining)">{{ Math.ceil(race.remaining) }}</strong>
          <aside v-if="race.champion !== null" class="prize">
            <img :src="preview(defending)" alt="" />
            <div>
              <b>{{ drivers[race.champion]?.name }}</b><span>{{ models[defending] }}</span>
            </div>
          </aside>
        </div>
        <Results v-else-if="race?.stage === 'podium'" :race="race">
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
        </Results>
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
        <div v-if="race" class="feed-bottom">
          <section v-if="external && (!link.enabled || interrupted)" class="instructions">
            <h2>{{ interrupted ? 'Commandes en pause' : 'Joue dans le chat' }}</h2>
            <div
              v-for="[cmd, hint] in [
                ['!play', 'Rejoins la grille'],
                ['left / right', 'Change de voie'],
                ['!boost', 'Accélère'],
                ['!me', 'Repère ton kart'],
                ['!éclair', 'Ralentis tes rivaux'],
              ]"
              :key="cmd"
            >
              <b>{{ cmd }}</b
              >{{ hint }}
            </div>
            <small>Aucun bonus cadeau actif</small>
          </section>
          <GiftGuide v-else :live="external" />
          <div class="standings">
            <DailyLeaders :entries="race.daily" :winner="race.stage === 'podium' ? top[0] : undefined" />
            <div class="cta">
              <strong v-if="interrupted">En pause</strong>
              <template v-else-if="turn">
                <strong>{{ turn.command === 'left' ? '← left' : 'right →' }}</strong>
                <span>Voie visée {{ turn.target + 1 }}</span>
              </template>
              <template v-else-if="race.stage === 'race' && race.elapsed % 10 >= 4">
                <span>Change de voie</span>
                <strong>left / right</strong>
              </template>
              <span v-else-if="full">Grille complète</span>
              <template v-else>
                <strong>!play</strong>
                <span>{{
                  race.stage === 'podium' && race.density === 'live' ? 'Prochaine course' : 'pour courir'
                }}</span>
              </template>
            </div>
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
.leaders {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.mast {
  height: 9.4cqw;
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
.demo {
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
.active i {
  background: var(--pink);
  box-shadow: 0 0 2cqw #ff519d;
}
.instructions {
  font: 600 3.65cqw/1.26 'Barlow Condensed';
  padding: 0 1.4cqw 0 0.6cqw;
}
.instructions h2 {
  margin: 0 0 1.5cqw;
  font: italic 900 4.3cqw 'Exo 2';
  text-transform: uppercase;
}
.instructions div {
  display: grid;
  grid-template-columns: 24cqw 1fr;
}
.instructions b {
  color: var(--cyan);
}
.instructions small {
  color: #c6c1ee;
  display: block;
  margin-top: 1.55cqw;
}
.scoreline {
  padding: 0 4cqw;
  height: 8.65cqw;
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
.event-chip {
  font: 700 4cqw/1 'Barlow Condensed';
  text-transform: uppercase;
  letter-spacing: 0.11cqw;
}
.special {
  background: #0b0b26f0;
  border: solid 0.45cqw currentColor;
  box-shadow: 0 0.9cqw 0 #120627;
  border-radius: 2cqw;
  width: 78cqw;
  padding: 2cqw;
  margin: 0 auto 2cqw;
  text-shadow: none;
  text-transform: uppercase;
  font: 900 italic 6cqw/1 'Exo 2';
}
.special span {
  display: block;
  color: white;
  margin-top: 1cqw;
  font: 700 4cqw/1 'Barlow Condensed';
  letter-spacing: 0.14cqw;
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
  padding: 0 2.6cqw;
}
.leaders {
  height: 8.1cqw;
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
.feed-bottom {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 30.6cqw;
  gap: 1.5cqw;
  border-top: 0.3cqw solid #504379;
  padding-top: 0.85cqw;
}
.standings {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
  padding-left: 1.5cqw;
  border-left: 0.3cqw solid #504379;
}
.cta {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 11.6cqw;
  padding-bottom: 0.55cqw;
  background: linear-gradient(110deg, #ffdb39, #fff17d);
  color: #171023;
  box-shadow: inset 0 -0.75cqw #eb9939;
  border-radius: 1.4cqw;
  font: italic 900 3.4cqw/1.1 'Exo 2';
}
.cta strong {
  font-size: 4.5cqw;
  font-weight: 900;
  color: #891445;
}
.cta span {
  font: 700 3.55cqw/1 'Barlow Condensed';
  text-transform: uppercase;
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
