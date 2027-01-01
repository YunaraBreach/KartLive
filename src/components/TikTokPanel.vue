<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { adjust, link, linkIssue, external } from '../session'
import { channel } from '../../shared/tiktok'

const handle = ref('')
const labels = {
  simulation: 'Simulation',
  connecting: 'Connexion…',
  live: 'Connecté',
  retry: 'Reconnexion',
  ended: 'Flux arrêté',
  error: 'Indisponible',
  demo: 'Test local',
}
const canConnect = computed(() => !external.value && link.value.mode !== 'connecting')
const running = computed(() => link.value.mode === 'live' || link.value.mode === 'demo')
watch(
  () => link.value.handle,
  (value) => {
    if (value && link.value.mode !== 'demo') handle.value = value
  },
  { immediate: true },
)
function toggle() {
  if (
    link.value.enabled &&
    link.value.pending &&
    !window.confirm('Annuler les bonus en attente et passer en observation ?')
  )
    return
  adjust({ type: 'gifts', enabled: !link.value.enabled })
}
function stop() {
  if (
    link.value.mode === 'live' &&
    !window.confirm(
      'Déconnecter les interactions et annuler les bonus en attente ? La diffusion TikTok continuera.',
    )
  )
    return
  adjust({ type: 'stop' })
}
</script>
<template>
  <section class="connector">
    <header>
      <h2><i></i>TikTok LIVE</h2>
      <b class="badge" :class="link.mode" role="status">{{ labels[link.mode] }}</b>
    </header>
    <template v-if="canConnect">
      <form @submit.prevent="adjust({ type: 'connect', handle })">
        <label
          ><span>@</span
          ><input
            aria-label="Pseudo TikTok du compte en LIVE"
            maxlength="25"
            autocomplete="off"
            spellcheck="false"
            :value="handle"
            @input="handle = ($event.target as HTMLInputElement).value.replace(/^@/, '')"
            placeholder="ton_pseudo"
        /></label>
        <button class="connect" :disabled="!channel(handle)">Connecter</button>
      </form>
      <p v-if="handle && !channel(handle)" class="warn">
        Utilise le pseudo du profil sans espace ni lien.
      </p>
      <p>
        Relie le chat d’un LIVE public déjà démarré. Connexion non officielle via Euler Stream, sans mot
        de passe.
      </p>
      <button class="test" @click="adjust({ type: 'demo' })">
        <span>▶</span> Tester hors ligne <small>3 pilotes · 3 cadeaux fictifs</small>
      </button>
    </template>
    <template v-else>
      <div class="account">
        <strong>{{ link.mode === 'demo' ? 'Répétition hors ligne' : '@' + link.handle }}</strong>
        <button @click="stop">
          {{
            link.mode === 'connecting'
              ? 'Annuler'
              : link.mode === 'demo'
                ? 'Quitter le test'
                : link.mode === 'ended'
                  ? 'Retour simulation'
                  : 'Déconnecter'
          }}
        </button>
      </div>
      <p v-if="link.mode === 'demo'">
        Données fictives, sans réseau ni sauvegarde. Observe la double Rose puis le bouclier.
      </p>
      <div v-if="external" class="counts">
        <div
          v-for="[key, value] in [
            ['Spectateurs', link.viewers ?? '—'],
            ['Messages', link.comments],
            ['Cadeaux', link.received],
            ['Activés', link.applied],
          ]"
          :key="key"
        >
          <strong>{{ value }}</strong
          >{{ key }}
        </div>
      </div>
      <template v-if="running">
        <button class="toggle" role="switch" :aria-checked="link.enabled" @click="toggle">
          Bonus des cadeaux <span>{{ link.enabled ? 'Actifs' : 'Observation' }}</span><i></i>
        </button>
        <p v-if="!link.enabled">
          Le chat pilote la course. Les cadeaux sont consignés sans effet et ne seront pas rejoués.
        </p>
        <p v-else>
          Les cadeaux reconnus inscrivent le pilote. Un bonus indisponible reste en attente jusqu’à 3
          manches. <b>{{ link.pending }} en attente.</b>
        </p>
      </template>
      <details v-if="external" open>
        <summary>Dernières interactions</summary>
        <div class="log" v-if="link.history.length">
          <div v-for="(row, i) in link.history" :key="i" :class="row.kind">
            <b>{{ row.name }}</b> <span>{{ row.text }}</span> <small>{{ row.detail }}</small>
          </div>
        </div>
        <p v-else>En attente du premier commentaire. Essaie <b>!play</b>.</p>
      </details>
    </template>
    <p v-if="linkIssue || link.message" role="status" class="warn">{{ linkIssue || link.message }}</p>
  </section>
</template>

<style scoped>
.connector {
  min-width: 0;
  background: linear-gradient(112deg, #211c3e, #15152e);
  border: 1px solid #474064;
  border-radius: 18px;
  padding: 14px 18px;
  box-shadow: 0 10px 24px #06051c33;
}
header,
h2,
form,
.account,
.toggle,
.test {
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: space-between;
}
h2 {
  font-size: 18px;
  letter-spacing: -0.4px;
  margin: 0;
}
h2 i {
  width: 7px;
  height: 15px;
  background: var(--pink);
  border-radius: 3px;
  box-shadow: 3px -3px var(--cyan);
  margin-right: 3px;
  transform: skew(-10deg);
}
.badge {
  font-size: 12px;
  background: #100e26;
  border-radius: 12px;
  padding: 4px 11px;
  color: #b9b2dc;
}
.live,
.demo,
b {
  color: var(--cyan);
}
.error,
.retry,
.warn {
  color: var(--yellow);
}
p {
  font-size: 12px;
  margin: 8px 0 0;
  color: #bdb9d4;
  line-height: 1.55;
}
form,
.test,
.account,
.toggle,
details,
.counts {
  margin-top: 12px;
}
label {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  background: #100f23;
  border: 1px solid #48416f;
  color: #aba1d3;
  border-radius: 9px;
  padding-left: 12px;
}
input {
  background: transparent;
  color: white;
  font: 600 14px 'Exo 2';
  padding: 11px 6px;
  border: none;
  width: 100%;
  min-width: 0;
}
.connect {
  background: var(--cyan);
  color: #110e21;
  border-color: transparent;
}
.connect:hover:not(:disabled) {
  background: #b3fff5;
}
.test,
.toggle {
  width: 100%;
  padding: 10px;
  font-size: 13px;
  flex-wrap: wrap;
}
.test span,
.toggle span {
  color: var(--cyan);
}
small {
  font-size: 11px;
  color: #cbc4ec;
}
.test small,
.toggle span {
  margin-left: auto;
}
.account strong {
  font-size: 14px;
  overflow-wrap: anywhere;
}
.account button {
  font-size: 12px;
  padding: 8px 10px;
}
.counts {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  background: #100e26;
  border-radius: 10px;
  padding: 9px 0;
  font-size: 11px;
  color: #bcb6d8;
  text-align: center;
}
.counts strong {
  display: block;
  color: white;
  font-size: 17px;
}
.toggle i {
  display: flex;
  align-items: center;
  width: 30px;
  background: #090921;
  padding: 3px;
  border-radius: 16px;
}
.toggle i:before {
  content: '';
  border-radius: 50%;
  width: 13px;
  height: 13px;
  background: #9892b5;
}
.toggle[aria-checked='true'] i:before {
  margin-left: auto;
  background: var(--cyan);
}
summary {
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.log {
  font-size: 12px;
  max-height: 142px;
  overflow: auto;
  overscroll-behavior: contain;
  margin-top: 8px;
}
.log div {
  line-height: 1.5;
  padding: 4px 0;
  overflow-wrap: anywhere;
  border-top: 1px solid #363252;
}
.log b {
  color: #c0aaff;
  margin-right: 4px;
}
.log small {
  margin-left: 5px;
  color: var(--cyan);
}
.log .gift b {
  color: #ff93b9;
}
.log .warning small {
  color: var(--yellow);
}
</style>
