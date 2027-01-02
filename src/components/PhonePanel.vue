<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import qrcode from 'qrcode-generator'
import { phone, phoneIssue, share } from '../session'

const address = ref('')
const copy = ref<'idle' | 'copied' | 'manual'>('idle')
const off = computed(() => ['off', 'error'].includes(phone.value.state))
const qr = computed(() => {
  if (!phone.value.url) return ''
  const code = qrcode(0, 'M')
  code.addData(phone.value.url)
  code.make()
  return code.createDataURL(5)
})
watch(
  phone,
  (value) => {
    copy.value = 'idle'
    if (value.address) address.value = value.address
    else if (!value.networks.some((n) => n.address === address.value))
      address.value = value.networks[0]?.address ?? ''
  },
  { immediate: true },
)
async function copyLink() {
  const url = phone.value.url
  if (!url) return
  try {
    await navigator.clipboard.writeText(url)
    if (url === phone.value.url) copy.value = 'copied'
  } catch {
    if (url === phone.value.url) copy.value = 'manual'
  }
}
</script>

<template>
  <section class="phone" aria-labelledby="phone-title">
    <div class="row">
      <svg
        class="icon"
        viewBox="0 0 24 30"
        stroke="currentColor"
        fill="none"
        stroke-width="1.9"
        aria-hidden="true"
      >
        <rect x="4" y="2" width="16" height="26" rx="3.5" />
        <path d="M10 24h4M8 11V8h3m5 3V8h-3M8 15v3h3m5-3v3h-3" stroke-linecap="round" />
      </svg>
      <div class="label">
        <h2 id="phone-title">Écran mobile</h2>
        <span role="status" :class="{ on: phone.state === 'connected' }">
          <template v-if="off">Wi-Fi privé · Lecture seule</template>
          <template v-else-if="phone.state === 'preparing'">Préparation de la course…</template>
          <template v-else-if="phone.state === 'waiting'">En attente du téléphone</template>
          <template v-else-if="phone.state === 'reconnecting'">Téléphone déconnecté</template>
          <template v-else>● Téléphone connecté</template>
        </span>
      </div>
      <button v-if="off && address" class="start" @click="share({ type: 'start', address })">
        Afficher le QR code
      </button>
      <button
        v-else-if="!off"
        class="stop"
        aria-label="Arrêter le partage mobile"
        @click="share({ type: 'stop' })"
      >
        Arrêter
      </button>
      <button v-else @click="share({ type: 'refresh' })">Actualiser</button>
    </div>
    <p v-if="phoneIssue || phone.message" role="alert">{{ phoneIssue || phone.message }}</p>
    <template v-if="off">
      <p v-if="!address">
        Aucune adresse Wi-Fi ou Ethernet privée détectée. Vérifie le réseau, puis actualise.
      </p>
      <div v-else-if="phone.networks.length > 1 || phone.state === 'error'" class="row network">
        <select v-model="address" aria-label="Réseau de l’ordinateur">
          <option v-for="n in phone.networks" :key="n.address" :value="n.address">
            {{ n.name }} · {{ n.address }}
          </option>
        </select>
        <button @click="share({ type: 'refresh' })">Actualiser</button>
      </div>
    </template>
    <template v-else-if="qr">
      <div class="pair">
        <img :src="qr" alt="QR code privé pour afficher la course sur le téléphone" />
        <div>
          <strong>Scanne avec ton téléphone</strong>
          <p>Sur le même réseau, ouvre la course dans Chrome ou Safari.</p>
          <span>Usage unique · 5 min</span>
          <button class="copy" @click="copyLink">
            {{ copy === 'copied' ? 'Lien copié ✓' : 'Copier le lien' }}
          </button>
        </div>
      </div>
      <input
        v-if="copy === 'manual'"
        readonly
        :value="phone.url"
        aria-label="Lien privé"
        @focus="($event.target as HTMLInputElement).select()"
      />
      <p>Garde ce code privé. Ouvre la course avant de lancer la capture TikTok.</p>
      <details>
        <summary>Le téléphone ne se connecte pas ?</summary>
        <p>
          Vérifie que ton ordinateur et le téléphone partagent le même réseau privé. Évite le Wi-Fi
          invité et le VPN. Autorise Node.js sur le réseau privé pour le port TCP 5174. Si besoin, arrête
          le partage et choisis un autre réseau.
        </p>
      </details>
    </template>
    <p v-else-if="phone.state === 'connected'">
      Ouvre la course en plein écran sur le téléphone. Pour diffuser, choisis <b>Jeu mobile</b> dans
      TikTok.
    </p>
    <p v-else-if="phone.state === 'reconnecting'">
      Rouvre le même onglet dans les 5 minutes. Pour changer de téléphone, arrête le partage et génère un
      autre code.
    </p>
  </section>
</template>

<style scoped>
.phone {
  background: linear-gradient(110deg, #1d203b, #15152c 86%);
  border: 1px solid #384364;
  border-radius: 17px;
  padding: 14px 16px;
  min-width: 0;
  color: #f9f8ff;
}
.row {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}
.icon {
  width: 25px;
  color: var(--cyan);
}
.label {
  flex: 1 0 auto;
}
h2 {
  font-size: 18px;
  letter-spacing: -0.4px;
  margin: 0;
}
span,
p,
details {
  color: #c1bbdd;
  font-size: 13px;
  line-height: 1.4;
}
p {
  margin: 10px 0 0;
}
p[role='alert'] {
  color: var(--yellow);
}
.on,
summary {
  color: var(--cyan);
}
summary {
  cursor: pointer;
  margin-top: 9px;
}
button,
select,
input {
  padding: 9px 11px;
  font-size: 13px;
}
.start {
  background: var(--cyan);
  color: #111328;
  border: 0;
  box-shadow: inset 0 -3px #22c5ba;
}
.start:hover {
  background: #a1fff5;
}
.stop {
  color: #ffa1c7;
}
.network {
  margin-top: 11px;
}
select,
input {
  background: #0f1126;
  border: 1px solid #494765;
  border-radius: 8px;
  min-width: 0;
  flex: 1;
  font-family: inherit;
}
input {
  width: 100%;
  margin-top: 12px;
}
.pair {
  display: flex;
  flex-wrap: wrap;
  gap: 15px;
  padding-top: 14px;
  align-items: center;
  justify-content: center;
}
.pair div {
  flex: 1 1 135px;
}
.pair img {
  width: min(164px, 100%);
  border-radius: 10px;
  image-rendering: pixelated;
}
.pair strong {
  font-size: 15px;
  line-height: 1.15;
}
.pair p {
  margin: 5px 0 7px;
}
.pair span {
  color: var(--yellow);
  font-weight: 700;
}
.copy {
  display: block;
  margin-top: 10px;
  width: 100%;
}
</style>
