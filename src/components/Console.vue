<script setup lang="ts">
import { computed, ref } from 'vue'
import LaneGuide from './LaneGuide.vue'
import GiftControls from './GiftControls.vue'
import AudioControls from './AudioControls.vue'
import CameraControls from './CameraControls.vue'
import { metals, models, skinFor, tier, titles } from '../../shared/prestige'
import { version } from '../../package.json'
import { courseNames, skies, type Conditions } from '../../shared/courses'
import { powerAt, giftNames } from '../../shared/items'
import { actions, colors, densities, liveBotLimit, maxDrivers } from '../../shared/protocol'
import type { Command } from '../../shared/protocol'
import { connected, drivers, error, full, joined, send, snapshot as race, timer } from '../session'

const alias = ref('Cam')
const message = ref('')
const id = computed(() =>
  drivers.value.findIndex(
    (p) => !p.bot && p.name.toLowerCase() === alias.value.trim().toLowerCase(),
  ),
)
const bots = computed(() => drivers.value.length - joined.value.length)
const live = computed(() => race.value?.density === 'live')
const queued = computed(() =>
  race.value?.waiting.some((n) => n.toLowerCase() === alias.value.trim().toLowerCase()),
)
const active = computed(() => race.value?.stage !== 'podium')
const canJoin = computed(() => (active.value || live.value) && !full.value && !queued.value)
const meWait = computed(() =>
  Math.max(0, Math.ceil((race.value?.meReady[id.value] ?? 0) - (race.value?.elapsed ?? 0) - 1e-6)),
)
const flashWait = computed(() =>
  Math.max(0, Math.ceil((race.value?.lightningReady ?? 0) - (race.value?.elapsed ?? 0) - 1e-6)),
)
const position = computed(() => (race.value?.order.indexOf(id.value) ?? -1) + 1)
const prize = computed(() => {
  const s = race.value
  if (!s || s.stage === 'podium') return
  const rank = s.ranks[id.value],
    medal = s.medals[id.value],
    skin = skinFor(rank, medal)
  if (!skin) return
  return {
    color: metals[tier(rank || medal)],
    model: models[skin],
    badge: rank
      ? 'N° ' + rank + ' · ' + titles[tier(rank)]
      : 'Podium · ' + medal + (medal === 1 ? 'er' : 'e'),
  }
})
const status = computed(() => {
  const s = race.value
  if (!s) return ''
  const power = powerAt(s.items, id.value, s.elapsed)
  if (power) return giftNames[power.kind]
  if (s.specials.supers[id.value] != null) return 'Super turbo'
  if (s.specials.triples[id.value] != null) return 'Triple turbo'
  const a = s.items.active[id.value]
  const labels = {
    ramp: 'En vol',
    pad: 'Boost au sol',
    crush: 'Écrasé',
    invisible: 'Invisible',
    spin: 'Tête-à-queue',
    freeze: 'Immobilisé',
    jump: 'En vol',
    block: 'Parade',
    shield: 'Bouclier',
    magnet: 'Aimant',
    bump: 'Contact',
  }
  if (a)
    for (const kind of Object.keys(labels) as Array<keyof typeof labels>)
      if ((a[kind] ?? 0) > s.elapsed) return labels[kind]
  return ['', 'Turbo', 'Ralenti'][s.motion[id.value]?.[2] ?? 0]
})
const stage = computed(() => {
  if (!connected.value || !race.value) return 'Reconnexion…'
  if (race.value.paused) return 'En pause'
  return { race: 'En course', grid: 'Départ', podium: 'Podium' }[race.value.stage]
})

function chooseLayout(event: Event) {
  send({ type: 'layout', value: (event.target as HTMLSelectElement).value as Conditions['preset'] })
}
function chooseWeather(event: Event) {
  send({
    type: 'weather',
    value: (event.target as HTMLSelectElement).value as Conditions['forecast'],
  })
}

function play(command: Command) {
  send({ type: 'chat', name: alias.value.trim(), command })
}

function submit() {
  const cmd = actions.find((a) => a === message.value.trim().toLowerCase())
  if (!cmd) {
    error.value = 'Commandes disponibles : ' + actions.join(', ')
    return
  }
  play(cmd)
  message.value = ''
}
</script>

<template>
  <section class="panel">
    <header>
      <div>
        <span class="overline">KARTLIVE &nbsp; / &nbsp; V{{ version }}</span>
        <h1>Régie locale</h1>
      </div>
      <a href="/" target="_blank" rel="noopener">Voir le flux ↗</a>
    </header>
    <fieldset :disabled="!connected || !race">
      <section class="card">
        <div class="row">
          <h2>Course {{ race?.round ?? '—' }}</h2>
          <div class="status" :class="{ waiting: !connected || race?.paused }">{{ stage }}</div>
        </div>
        <div class="row density">
          <span>Grille</span>
          <div class="choices" role="group" aria-label="Grille de départ">
            <button :aria-pressed="live" @click="!live && send({ type: 'density', count: 'live' })">
              Live
            </button>
            <button
              v-for="count in densities"
              :key="count"
              :aria-pressed="race?.density === count"
              @click="race?.density !== count && send({ type: 'density', count })"
            >
              {{ count }}
            </button>
          </div>
        </div>
        <div class="population" aria-live="polite">
          <span>{{ joined.length }} joueur{{ joined.length === 1 ? '' : 's' }}</span>
          <span>{{ bots }} bot{{ bots === 1 ? '' : 's' }}</span>
          <strong>{{ drivers.length }} karts</strong>
        </div>
        <p v-if="live">
          <b>Live simulé</b> · Les {{ liveBotLimit }} premiers joueurs remplacent les bots. Ensuite,
          la grille s’agrandit jusqu’à {{ maxDrivers }} pilotes.
        </p>
        <p v-else>Test à effectif fixe · Les bots occupent toutes les places libres.</p>
        <div class="conditions">
          <label>
            Circuit
            <select id="layout" :value="race?.course.preset" @change="chooseLayout">
              <option value="auto">Aléatoire</option>
              <option v-for="(label, key) in courseNames" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
          </label>
          <label>
            Météo
            <select id="weather" :value="race?.course.forecast" @change="chooseWeather">
              <option value="auto">Aléatoire</option>
              <option v-for="(label, key) in skies" :key="key" :value="key">{{ label }}</option>
            </select>
          </label>
        </div>
        <p>Changer de grille ou de circuit relance la course. La météo s’applique immédiatement.</p>
        <div class="buttons">
          <button @click="send({ type: race?.paused ? 'resume' : 'pause' })">
            {{ race?.paused ? '▶ Reprendre' : 'Ⅱ Pause' }}
          </button>
          <button @click="send({ type: 'restart' })">↻ Relancer</button>
        </div>
      </section>
      <CameraControls />
      <AudioControls />
      <section class="card">
        <div class="row">
          <h2>Simuler le chat</h2>
          <span v-if="full" class="count">Grille complète</span>
          <span v-else-if="race?.waiting.length" class="count"
            >{{ race.waiting.length }} en attente</span
          >
          <span v-else class="count"
            >{{ joined.length }} inscrit{{ joined.length === 1 ? '' : 's' }}</span
          >
        </div>
        <p>Change de pseudo pour ajouter un pilote.</p>
        <form class="row join" @submit.prevent="play(id < 0 ? '!play' : '!me')">
          <label>
            <span>@</span>
            <input
              v-model="alias"
              maxlength="14"
              placeholder="Pseudo"
              aria-label="Pseudo du pilote"
              list="racers"
              autocomplete="off"
              @input="error = ''"
            />
          </label>
          <datalist id="racers">
            <option v-for="driver in joined" :key="driver.name">{{ driver.name }}</option>
          </datalist>
          <button
            class="primary"
            :disabled="!alias.trim() || (id < 0 ? !canJoin : !active || meWait > 0)"
          >
            {{
              queued
                ? 'Inscrit'
                : id < 0
                  ? 'Rejoindre'
                  : meWait
                    ? 'Repérer · ' + meWait + ' s'
                    : 'Repérer'
            }}
          </button>
        </form>
        <div class="row driver" v-if="id >= 0 && race">
          <div class="name" :style="{ color: colors[drivers[id].color] }">
            <span class="marker"></span>{{ drivers[id].name }}
          </div>
          <span class="fx">{{ status }}</span>
          <strong
            >{{ position }} <small>/ {{ drivers.length }}</small></strong
          >
        </div>
        <p v-else-if="queued">Ta place est réservée pour la prochaine course.</p>
        <p v-else-if="full">Grille complète. Sélectionne un pilote déjà inscrit.</p>
        <p v-else-if="live && !active">Rejoins la prochaine grille pendant le podium.</p>
        <p v-else-if="bots">Rejoins la grille pour prendre la place d’un bot.</p>
        <p v-else>Ton kart rejoindra le fond du peloton.</p>
        <p v-if="prize" :style="{ color: prize.color }">{{ prize.badge }} · {{ prize.model }}</p>
        <LaneGuide v-if="id >= 0" :id="id" controls />
        <div class="buttons powers">
          <button :disabled="!active || id < 0" @click="play('!boost')">
            <svg viewBox="0 0 24 24" fill="#ffdd4c"><path d="M12 1h8l-6 8h6L6 24l4-11H4z" /></svg>
            Turbo
          </button>
          <button :disabled="!active || id < 0" @click="play('!rose')">
            <svg viewBox="0 0 24 24">
              <path fill="#50edb0" d="M11 12h2v11h-2zM5 15h4v2h2v3H8v-2H5zm9 1v-2h6v2h-2v2h-4z" />
              <path fill="#ff518a" d="M7 2h10v2h3v6h-3v3H7v-3H4V4h3z" />
              <path fill="#ffb5ce" d="M7 4h3v2h4V4h3v3h-3v2h-4V7H7z" />
            </svg>
            Rose
          </button>
          <button :disabled="!active || id < 0 || flashWait > 0" @click="play('!éclair')">
            <svg viewBox="0 0 24 24">
              <path fill="#9a87fa" d="M3 8h3V5h3V3h6v2h3v3h3v6H3z" />
              <path fill="#68f3ff" d="M11 10h6l-4 5h4L8 24l2-6H7z" />
            </svg>
            Éclair {{ flashWait ? '· ' + flashWait + ' s' : '' }}
          </button>
        </div>
        <form class="row chatline" @submit.prevent="submit">
          <input
            v-model="message"
            aria-label="Commande"
            placeholder="left, right, !play, !me, !boost…"
            maxlength="30"
            @input="error = ''"
          />
          <button
            aria-label="Envoyer"
            :disabled="!active && !(live && message.trim().toLowerCase() === '!play')"
          >
            →
          </button>
        </form>
        <p v-if="error" class="issue" role="alert">{{ error }}</p>
        <p v-else>left et right déplacent le kart d’une voie. Vise les cases colorées.</p>
        <GiftControls :id="id" :name="alias" />
      </section>
    </fieldset>
    <footer>
      <span>Simulation hors TikTok · Aucun paiement</span>
      <span>{{ timer(race?.elapsed ?? 0) }}</span>
    </footer>
  </section>
</template>

<style scoped>
.panel {
  width: min(418px, 100%);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
header,
.row,
footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.overline {
  font: 400 9px 'Press Start 2P';
  color: var(--cyan);
}
h1 {
  font: italic 900 34px 'Exo 2';
  letter-spacing: -1.6px;
  margin: 4px 0 0;
}
fieldset {
  display: grid;
  gap: 10px;
  border: none;
  padding: 0;
  margin: 0;
  min-width: 0;
}
.card {
  background: #18162d;
  border: 1px solid #373252;
  border-radius: 18px;
  padding: 14px 18px;
  box-shadow: 0 10px 24px #06051c33;
}
h2 {
  font-size: 18px;
  margin: 0;
  letter-spacing: -0.4px;
}
.status,
.count {
  font-size: 13px;
  font-weight: 700;
  color: #c0b6df;
}
.status {
  color: var(--cyan);
  display: flex;
  align-items: center;
  gap: 8px;
}
.status:before {
  content: '';
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 9px currentColor;
}
.status.waiting {
  color: var(--yellow);
}
.density {
  margin-top: 10px;
  font-size: 14px;
  color: #dfdbf2;
}
.population {
  display: flex;
  gap: 12px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 9px;
  background: #100e26;
  color: #d3caef;
  font: 700 13px 'Exo 2';
  font-variant-numeric: tabular-nums;
}
.population strong {
  margin-left: auto;
  color: var(--cyan);
}
.conditions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 10px;
  font-size: 14px;
  color: #dfdbf2;
}
.conditions select {
  color: #fff;
  border: 1px solid #494060;
  border-radius: 9px;
  background: #100e26;
  padding: 8px;
  margin-top: 5px;
  font: 600 14px 'Exo 2';
  width: 100%;
  cursor: pointer;
}
.choices {
  display: flex;
  gap: 3px;
  background: #0d0e20;
  padding: 4px;
  border-radius: 10px;
}
.choices button {
  padding: 7px 14px;
  border: none;
  background: transparent;
  color: #a7a5cd;
}
.choices button[aria-pressed='true'] {
  background: #6843c8;
  color: white;
  border-radius: 7px;
}
.buttons {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.buttons button {
  flex: 1;
}
.powers button {
  padding: 10px 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
}
svg {
  width: 20px;
  height: 20px;
}
p,
footer {
  font-size: 12px;
  color: #aba6c5;
  line-height: 1.55;
}
p {
  margin: 6px 0 0;
}
.join,
.chatline {
  margin-top: 10px;
}
.join label {
  position: relative;
  flex: 1;
  min-width: 0;
}
.join label span {
  position: absolute;
  left: 12px;
  top: 10px;
  color: #928baa;
}
input {
  display: block;
  width: 100%;
  min-width: 0;
  font: 500 14px 'Exo 2';
  color: #fff;
  background: #100f23;
  border: 1px solid #3c365a;
  padding: 11px 12px;
  border-radius: 9px;
}
.join input {
  padding-left: 33px;
}
input::placeholder {
  color: #9892ad;
}
.primary {
  color: #08172b;
  background: var(--cyan);
  border-color: transparent;
  min-width: 108px;
}
.primary:hover {
  background: #a2fffe;
}
.driver {
  margin-top: 10px;
  font-size: 15px;
  color: #f1eeff;
}
.driver .name {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-wrap: anywhere;
}
.marker {
  display: inline-block;
  width: 7px;
  height: 13px;
  transform: skew(-12deg);
  background: currentColor;
}
.fx {
  color: var(--yellow);
  font-size: 12px;
  margin-left: auto;
}
small {
  color: #a7a0c4;
}
.chatline button {
  font-size: 21px;
  padding: 6px 16px;
}
.issue {
  color: #ff93b9;
}
@media (max-width: 450px) {
  .card {
    padding: 14px;
  }
  .choices button {
    padding: 7px 8px;
  }
  .overline {
    font-size: 8px;
  }
  h1 {
    font-size: 28px;
  }
  .panel {
    gap: 12px;
  }
}
</style>
