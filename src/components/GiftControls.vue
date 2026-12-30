<script setup lang="ts">
import { computed } from 'vue'
import {
  bonusNames,
  bonusProblem,
  bonusRules,
  bonuses,
  gifts,
  giftProblem,
  giftNames,
  timing,
  itemColors,
} from '../../shared/items'
import { laps } from '../../shared/protocol'
import { iconUrl } from '../game/itemArt'
import { drivers, send, snapshot } from '../session'

const props = defineProps<{ id: number; name: string }>()
const effects = {
  swap: 'Prendre la 1ʳᵉ place',
  shell: 'Arrêt du leader · 1,5 s',
  giant: 'Écrase · +50 % · ' + timing.giant + ' s',
  star: 'Invincible · ' + timing.star + ' s',
}
const leader = computed(() => drivers.value[snapshot.value?.order[0] ?? -1]?.name)
const rules = computed(() => bonusRules(drivers.value.length))
const help = {
  missile: 'Vise le pilote juste devant et peut heurter un mur.',
  bomb: 'Traverse le peloton en ligne droite jusqu’au premier mur.',
  invisible: 'Évite tous les missiles et les bombes pendant 8 s.',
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
const options = computed(() => {
  const s = snapshot.value
  return gifts.map((gift) => {
    const problem =
      !s || s.stage !== 'race'
        ? 'En attente du départ'
        : s.paused
          ? 'Course en pause'
          : giftProblem(gift, props.id, s.order[0], laps - s.motion[s.order[0]][0], s.elapsed, s.items)
    return { gift, problem }
  })
})
</script>
<template>
  <div class="gifts">
    <div class="heading">
      <span>Cadeaux simulés</span><small>En tête · {{ leader }}</small>
    </div>
    <div class="options">
      <button
        v-for="{ gift, problem } in options"
        :key="gift"
        :aria-label="giftNames[gift]"
        :disabled="!!problem"
        :style="{ '--accent': itemColors[gift] }"
        :title="problem || effects[gift]"
        @click="send({ type: 'gift', gift, name: name.trim() })"
      >
        <img :src="iconUrl(gift)" alt="" />
        <span
          >{{ giftNames[gift] }}<small>{{ problem || effects[gift] }}</small></span
        >
      </button>
    </div>
    <p>
      Géant et Étoile protègent de tout sauf de l’échange royal. Une transformation toutes les
      {{ timing.powerDelay }} s par pilote.
    </p>
    <p>Un échange par pilote et par course. Cadeaux bloqués à 70 % du dernier tour.</p>
    <div class="heading trials">
      <span>Bonus de piste</span
      ><small>{{ rules.copies }} de chaque · retour {{ rules.respawn }} s</small>
    </div>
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
          ><b>Bouclier · 5 s</b>Bloque une caisse piège ou une carapace.</span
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
.samples button {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 3px;
  padding: 9px 2px;
  font-size: clamp(11px, 3vw, 13px);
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
