<script setup lang="ts">
import { computed } from 'vue'
import {
  bonusNames,
  bonusProblem,
  bonusRules,
  bonuses,
  timing,
  itemColors,
  rareKinds,
  rareNames,
  rareOdds,
  firstEligible,
} from '../../shared/items'
import { catalog, offers, unavailable } from '../../shared/gifts'
import { iconUrl } from '../game/itemArt'
import { drivers, send, snapshot } from '../session'

const props = defineProps<{ id: number; name: string }>()
const leader = computed(() => drivers.value[snapshot.value?.order[0] ?? -1]?.name)
const rules = computed(() => bonusRules(snapshot.value?.starters ?? 0))
const help = {
  missile: 'Vise le pilote juste devant et peut heurter un mur.',
  bomb: 'Traverse le peloton en ligne droite jusqu’au premier mur.',
  invisible: 'Évite les missiles guidés et les deux types de bombes pendant 8 s.',
}
const trials = computed(() => {
  const s = snapshot.value
  return bonuses.map((kind) => ({
    kind,
    problem:
      !s || s.stage !== 'race'
        ? 'En attente du départ'
        : s.paused
          ? 'Course en pause'
          : bonusProblem(kind, props.id, s.order, s.elapsed, s.items),
  }))
})
function giftForDriver(gift: keyof typeof catalog) {
  const tiktokId = drivers.value[props.id]?.tiktokId
  send({ type: 'gift', gift, name: props.name.trim(), ...(tiktokId ? { tiktokId } : {}) })
}
const options = computed(() => {
  const s = snapshot.value
  return offers.map((gift) => ({
    gift,
    item: catalog[gift],
    problem: s ? unavailable(gift, props.id, s) : 'En attente',
  }))
})
const champions = computed(() => {
  const s = snapshot.value
  if (!s) return []
  return drivers.value
    .map((d, i) => ({ name: d.name, rank: s.ranks[i] }))
    .filter((d) => d.rank <= 3)
    .sort((a, b) => a.rank - b.rank)
})
</script>
<template>
  <div class="gifts">
    <div class="heading">
      <span>Cadeaux simulés</span><small>En tête · {{ leader }}</small>
    </div>
    <div class="options">
      <button
        v-for="{ gift, item, problem } in options"
        :key="gift"
        :data-gift="gift"
        :aria-label="item.name"
        :disabled="!!problem"
        :style="{ '--accent': item.color }"
        :title="problem || item.detail"
        @click="giftForDriver(gift)"
      >
        <span class="glyph">{{ item.symbol }}</span>
        <span
          >{{ item.name }}<small>{{ item.title }} · {{ item.detail }}</small>
          <small
            >{{ item.coins.toLocaleString('fr-FR') }} {{ item.coins === 1 ? 'pièce' : 'pièces' }} ·
            {{ item.price }} €</small
          >
          <small v-if="problem" class="wait">{{ problem }}</small></span
        >
      </button>
    </div>
    <p>
      Géant et Étoile protègent de tout sauf de l’échange royal. Une transformation toutes les
      {{ timing.powerDelay }} s par pilote.
    </p>
    <p>
      Un échange par pilote et par course. Échange, missile, géant et étoile bloqués à 70 % du dernier
      tour.
    </p>
    <p>
      De 2 à 6 tours. Attends 15 s entre deux changements de distance. Tarifs indicatifs, aucun débit.
    </p>
    <details v-if="champions.length">
      <summary>Simuler l’arrivée d’un champion</summary>
      <div class="arrivals">
        <button
          v-for="d in champions"
          :key="d.name"
          :disabled="snapshot?.stage !== 'race' || snapshot.paused"
          @click="send({ type: 'arrival', name: d.name })"
        >
          #{{ d.rank }} {{ d.name }}
        </button>
      </div>
    </details>
    <div class="heading trials">
      <span>Bonus de piste</span
      ><small
        >{{ rules.copies }} de chaque · {{ snapshot?.event === 'chaos' ? 'invisibilité' : 'retour' }}
        {{ rules.respawn }} s</small
      >
    </div>
    <p v-if="snapshot?.event === 'chaos'">
      Chaos · Retour des bombes et missiles en
      {{ (rules.respawn / 3).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) }} s.
    </p>
    <div class="samples">
      <button
        v-for="{ kind, problem } in trials"
        :key="kind"
        :disabled="!!problem"
        :aria-label="bonusNames[kind]"
        :title="problem || help[kind]"
        :style="{ '--accent': itemColors[kind] }"
        @click="send({ type: 'pickup', kind, name: name.trim() })"
      >
        <img :src="iconUrl(kind)" alt="" />
        {{ bonusNames[kind] }}
        <small>{{
          problem ||
          (kind === 'invisible' ? '8 secondes' : kind === 'bomb' ? 'Ligne droite' : 'Pilote devant')
        }}</small>
      </button>
    </div>
    <p>Ramassage automatique en course. Clique pour simuler un ramassage avec le pilote sélectionné.</p>
    <div class="heading trials"><span>Bonus rares gratuits</span><small>1 tirage par tour</small></div>
    <div class="samples rare">
      <div
        v-for="kind in rareKinds"
        :key="kind"
        :style="{ '--accent': itemColors[kind] }"
        :class="{ available: snapshot?.rare?.kind === kind }"
      >
        <img :src="iconUrl(kind)" alt="" />
        {{ rareNames[kind] }}
        <small
          >{{ rareOdds[kind] }} % · {{ firstEligible(kind, drivers.length) + 1 }}ᵉ à
          {{ drivers.length }}ᵉ</small
        >
      </div>
    </div>
    <p v-if="snapshot?.rare && snapshot.stage === 'race'" class="available-text">
      Sur la piste · {{ rareNames[snapshot.rare.kind] }}
    </p>
    <p>
      Sur la piste, Géant et Étoile sont réservés au dernier quart du peloton. La bombe vise le premier
      au moment du ramassage et l’arrête 1,5 s s’il est sans protection.
    </p>
    <details>
      <summary>Objets sur la piste</summary>
      <div v-for="kind in bonuses" :key="kind">
        <img :src="iconUrl(kind)" alt="" />
        <span
          ><b>{{ bonusNames[kind] }}</b
          >{{ help[kind] }}</span
        >
      </div>
      <div>
        <img :src="iconUrl('trap')" alt="" /><span
          ><b>Caisse piège</b>Le kart bondit et ralentit à l’impact.</span
        >
      </div>
      <div>
        <img :src="iconUrl('shield')" alt="" /><span
          ><b>Bouclier · 5 s</b>Bloque une caisse piège, le missile du leader ou la bombe du
          leader.</span
        >
      </div>
      <div>
        <img :src="iconUrl('magnet')" alt="" /><span
          ><b>Aimant · 6 s</b>Attire les turbos des voies voisines.</span
        >
      </div>
    </details>
  </div>
</template>
<style scoped>
.glyph {
  font-size: 20px;
}
.wait {
  color: #ffaabe;
}
.arrivals {
  flex-wrap: wrap;
  --accent: #ffdb62;
}
.options [data-gift='lion'] {
  grid-column: 1 / -1;
  display: flex;
  justify-content: center;
  text-align: left;
  gap: 14px;
}
.options [data-gift='lion'] .glyph {
  font-size: 32px;
}
.options button {
  overflow-wrap: anywhere;
  font-size: 14px;
}
.gifts {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #373252;
}
.heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  font-weight: 700;
  gap: 8px;
}
.options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 8px;
}
button {
  color: var(--accent);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 8px;
  text-align: left;
  background: linear-gradient(110deg, color-mix(in srgb, var(--accent) 16%, #130f27), #17142c);
  border-color: color-mix(in srgb, var(--accent) 48%, #17142c);
}
.trials {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #373252;
}
.samples {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin-top: 8px;
}
.samples button,
.rare div {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 3px;
  padding: 9px 2px;
  font-size: clamp(11px, 3vw, 13px);
}
.rare div {
  border: 1px solid #494060;
  border-radius: 9px;
  background: #100e26;
  color: var(--accent);
  font-weight: 700;
}
.rare div.available {
  border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 10%, #100e26);
}
.available-text {
  color: var(--cyan);
}
.samples small {
  margin-top: auto;
  font-size: 11px;
}
button:disabled {
  opacity: 0.7;
  filter: saturate(0.6);
}
button:hover:not(:disabled) {
  border-color: var(--accent);
  background: #342c52;
}
small {
  display: block;
  color: #d4cfe6;
  font-weight: 500;
  font-size: 12px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
button small {
  margin-top: 3px;
}
img {
  image-rendering: pixelated;
  width: 32px;
  height: 32px;
  filter: drop-shadow(0 3px 4px #0e0b2780);
}
p {
  font-size: 12px;
  color: #aba6c5;
  line-height: 1.5;
  margin: 6px 0 0;
}
details {
  margin-top: 7px;
  color: #c6bfe6;
  font-size: 12px;
}
summary {
  cursor: pointer;
  width: max-content;
  font-weight: 700;
  color: var(--cyan);
}
details div {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 10px 0;
}
details b {
  display: block;
  color: white;
}
details img {
  width: 24px;
  height: 24px;
}
@media (max-width: 425px) {
  button {
    display: grid;
    justify-items: center;
    text-align: center;
    padding: 9px 5px;
    gap: 4px;
  }
  small {
    font-size: 11.5px;
  }
}
</style>
