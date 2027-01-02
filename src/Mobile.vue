<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { io, type Socket } from 'socket.io-client'
import type { PhoneEvents } from '../shared/phone'
import { connected, drivers, full, link, snapshot } from './feed'
import { listen, startAudio } from './audio'
import Broadcast from './components/Broadcast.vue'

const begun = ref(false)
const ended = ref(false)
const retrying = ref(false)
const storage = 'kartlive-screen'
const dispose = startAudio(true)
let soundEnabled = false
let key = location.hash.slice(1)
// Remove the invitation from the address bar before showing any race.
if (key) history.replaceState(null, '', location.pathname)
try {
  if (key) sessionStorage.removeItem(storage)
  else key = sessionStorage.getItem(storage) ?? ''
} catch {
  // A browser may disable storage. In-memory reconnects still work.
}
const socket: Socket<PhoneEvents, {}> = io({
  autoConnect: false,
  transports: ['websocket'],
  auth: (next) => next({ key }),
  reconnectionDelayMax: 3500,
  timeout: 6000,
})
let timeout: number | undefined
function finish() {
  if (ended.value) return
  dispose()
  ended.value = true
  connected.value = false
  snapshot.value = undefined
  drivers.value = []
  key = ''
  clearTimeout(timeout)
  socket.disconnect()
  try {
    sessionStorage.removeItem(storage)
  } catch {
    /* storage disabled */
  }
  release()
}
function disconnected() {
  connected.value = false
  retrying.value = true
  if (!ended.value && !timeout) timeout = window.setTimeout(finish, 300000)
}
socket.on('paired', (value) => {
  key = value
  try {
    sessionStorage.setItem(storage, value)
  } catch {
    /* storage disabled */
  }
})
socket.on('screen', (frame) => {
  clearTimeout(timeout)
  timeout = undefined
  retrying.value = false
  if (frame.roster) drivers.value = frame.roster
  if (link.value.mode !== frame.mode || link.value.enabled !== frame.enabled)
    link.value = { ...link.value, mode: frame.mode, enabled: frame.enabled }
  full.value = frame.full
  snapshot.value = frame.race
  connected.value = true
})
socket.on('stopped', finish)
socket.on('connect_error', disconnected)
socket.on('disconnect', (reason) => {
  if (reason === 'io server disconnect') finish()
  else if (!ended.value) disconnected()
})

let lock: WakeLockSentinel | undefined
function release() {
  void lock?.release().catch(() => {})
  lock = undefined
}
async function awake() {
  if (!navigator.wakeLock || document.hidden || ended.value || !begun.value || (lock && !lock.released))
    return
  try {
    lock = await navigator.wakeLock.request('screen')
    if (document.hidden || ended.value) release()
  } catch {
    /* The phone may reserve power or require a secure context. */
  }
}
function enter(sound: boolean) {
  if (ended.value || !connected.value) return
  begun.value = true
  if (!document.fullscreenElement && document.fullscreenEnabled)
    void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
  soundEnabled = sound
  listen(sound)
  void awake()
}
function resume() {
  if (document.hidden || ended.value) return
  if (!socket.active) socket.connect()
  if (soundEnabled) listen()
  void awake()
}
function hide() {
  socket.disconnect()
  release()
}
if (/^[a-zA-Z0-9_-]{32}$/.test(key)) socket.connect()
else finish()
window.addEventListener('pageshow', resume)
window.addEventListener('pagehide', hide)
document.addEventListener('visibilitychange', resume)
onBeforeUnmount(() => {
  window.removeEventListener('pageshow', resume)
  window.removeEventListener('pagehide', hide)
  document.removeEventListener('visibilitychange', resume)
  socket.removeAllListeners()
  finish()
})
</script>
<template>
  <main class="output mobile" @click="begun && enter(soundEnabled)">
    <Broadcast v-if="!ended && (connected || begun)" />
    <div v-if="!begun || ended" class="curtain">
      <section>
        <div class="brand"><img src="/icon.svg" alt="" /> KART<em>LIVE</em></div>
        <div class="status" role="status" :class="{ ready: connected }">
          <i></i
          >{{
            ended
              ? 'Partage terminé'
              : connected
                ? 'Téléphone connecté'
                : retrying
                  ? 'Reconnexion…'
                  : 'Connexion…'
          }}
        </div>
        <template v-if="ended">
          <h1>Écran déconnecté</h1>
          <p>Pour revenir en piste, scanne un nouveau QR code depuis la régie.</p>
        </template>
        <template v-else>
          <h1>En piste !</h1>
          <p>
            Garde le téléphone en portrait et allonge le délai de mise en veille. La régie reste sur ton
            ordinateur.
          </p>
          <button :disabled="!connected" @click.stop="enter(true)">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
              aria-hidden="true"
            >
              <path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6" /></svg
            >Plein écran avec son
          </button>
          <button class="silent" :disabled="!connected" @click.stop="enter(false)">
            Continuer sans son
          </button>
          <small v-if="retrying">Vérifie le Wi-Fi et le partage sur l’ordinateur.</small>
          <small v-else>Touche la piste pour rétablir le plein écran.</small>
        </template>
      </section>
    </div>
  </main>
</template>
<style scoped>
.mobile {
  height: 100dvh;
  overflow: hidden;
  touch-action: manipulation;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  background: #090816;
}
.curtain {
  position: fixed;
  inset: 0;
  display: grid;
  padding: 18px;
  overflow: auto;
  background: linear-gradient(160deg, #150d2a88, #080717ee);
}
section {
  position: relative;
  margin: auto;
  padding: 25px 22px 21px;
  width: min(365px, 100%);
  border: 1px solid #6c548e;
  border-radius: 22px;
  background: linear-gradient(135deg, #251d43, #120e27 68%);
  box-shadow: 0 20px 60px #060411ab;
}
.brand {
  display: flex;
  align-items: center;
  letter-spacing: -1px;
  font: italic 900 25px 'Exo 2';
}
.brand img {
  width: 35px;
  margin-right: 8px;
}
em {
  color: var(--pink);
}
.status {
  display: flex;
  gap: 7px;
  align-items: center;
  font: 700 15px 'Barlow Condensed';
  text-transform: uppercase;
  letter-spacing: 1.6px;
  color: var(--yellow);
  margin: 24px 0 4px;
}
i {
  width: 7px;
  height: 7px;
  background: currentColor;
  border-radius: 50%;
  box-shadow: 0 0 10px currentColor;
}
.ready {
  color: var(--cyan);
}
h1 {
  font: italic 900 clamp(21px, 7vw, 27px) 'Exo 2';
  margin: 0;
  letter-spacing: -0.7px;
}
p {
  color: #d5cdec;
  font-size: 15px;
  line-height: 1.42;
  margin: 9px 0 18px;
}
button {
  width: 100%;
  min-height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  font-size: 16px;
}
button:first-of-type {
  background: var(--cyan);
  color: #110c28;
  border: none;
  box-shadow: inset 0 -3px #23c7b6;
}
svg {
  width: 19px;
}
.silent {
  margin-top: 10px;
}
small {
  display: block;
  font-size: 12px;
  text-align: center;
  color: #c3b9dd;
  margin-top: 16px;
}
</style>
