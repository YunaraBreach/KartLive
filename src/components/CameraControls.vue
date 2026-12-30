<script setup lang="ts">
import { computed } from 'vue'
import { cameraModes, labelModes } from '../../shared/protocol'
import { drivers, send, snapshot } from '../session'

const camera = computed(() => snapshot.value?.camera)
const names = {
  auto: ['Adaptatif', 'Évite les superpositions et privilégie le pilote suivi et les joueurs inscrits'],
  all: ['Tous', 'Affiche les pseudos de tous les karts à l’écran, même s’ils se chevauchent'],
  off: ['Aucun', 'Masque les pseudos sur la piste'],
}
const views = {
  auto: ['Auto', 'Suis le peloton et les moments forts', 'M2 5h20v14H2z M6 2v6m12-6v6M9 10l5 2-5 3z'],
  wide: ['Circuit', 'Garde toute la piste à l’écran', 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6 M8 12h8'],
  drone: [
    'Drone',
    'Suis le pilote du dessus, sans tourner',
    'M4 4l16 16M4 20L20 4 M2 2h5v5H2zm15 0h5v5h-5zM2 17h5v5H2zm15 0h5v5h-5z',
  ],
  chase: ['Poursuite', 'Oriente la piste dans le sens de la marche', 'M4 12l8-8 8 8m-16 8 8-8 8 8'],
}
const selected = computed(() => camera.value?.mode === 'drone' || camera.value?.mode === 'chase')
function pick(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  send({ type: 'driver', name: value || null })
}
</script>

<template>
  <section class="camera">
    <div class="top">
      <h2>Caméra</h2>
      <button
        role="switch"
        class="switch"
        :aria-checked="camera?.shake"
        @click="send({ type: 'shake', enabled: !camera?.shake })"
      >
        Secousses <i></i>
      </button>
    </div>
    <div class="modes" role="group" aria-label="Vue de la caméra">
      <button
        v-for="mode in cameraModes"
        :key="mode"
        :title="views[mode][1]"
        :aria-pressed="camera?.mode === mode"
        @click="send({ type: 'view', mode })"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
        >
          <path :d="views[mode][2]" />
        </svg>
        {{ views[mode][0] }}
      </button>
    </div>
    <div class="target">
      <label for="subject">Suivre</label>
      <select id="subject" :value="selected ? (camera?.target ?? '') : ' '" @change="pick">
        <option disabled value=" ">
          {{ camera?.mode === 'auto' ? 'Moments forts' : 'Vue d’ensemble' }}
        </option>
        <option value="">Tête de course</option>
        <option v-for="(p, i) in drivers" :key="p.name" :value="p.name">
          {{ p.name }}{{ i === snapshot?.champion ? ' · Champion' : '' }}{{ p.bot ? ' · Bot' : '' }}
        </option>
      </select>
    </div>
    <div class="target names" role="group" aria-label="Pseudos">
      <span>Pseudos</span>
      <div>
        <button
          v-for="mode in labelModes"
          :key="mode"
          :aria-pressed="camera?.labels === mode"
          :title="names[mode][1]"
          @click="send({ type: 'labels', mode })"
        >
          {{ names[mode][0] }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.camera {
  background: linear-gradient(115deg, #231c40, #18152e);
  border: 1px solid #514079;
  border-radius: 16px;
  padding: 14px 18px;
}
.top,
.target,
.switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
h2 {
  font-size: 18px;
  letter-spacing: -0.4px;
  margin: 0;
}
.switch {
  border: 0;
  background: transparent;
  color: #cac4e3;
  font-size: 13px;
  padding: 4px 0;
}
.switch i {
  position: relative;
  width: 32px;
  height: 18px;
  border-radius: 18px;
  background: #484366;
}
.switch i:after {
  content: '';
  position: absolute;
  left: 3px;
  top: 3px;
  width: 12px;
  height: 12px;
  background: white;
  border-radius: 50%;
  transition: transform 0.16s;
}
.switch[aria-checked='true'] i {
  background: var(--cyan);
}
.switch[aria-checked='true'] i:after {
  background: #151636;
  transform: translateX(14px);
}
.modes {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 5px;
  margin: 11px 0;
}
.modes button {
  padding: 8px 0;
  font-size: 13px;
  display: grid;
  place-items: center;
  gap: 4px;
}
.modes svg {
  height: 19px;
  color: #b9abd5;
}
.names {
  margin-top: 9px;
}
.names div {
  display: flex;
  width: 75%;
  padding: 3px;
  background: #100f23;
  border-radius: 9px;
}
.names button {
  flex: 1;
  background: transparent;
  padding: 7px 3px;
  font-size: 13px;
  border: 0;
  color: #bdb2df;
  white-space: nowrap;
}
.names button:hover {
  background: #302954;
}
.names button[aria-pressed='true'],
.modes button[aria-pressed='true'] {
  background: #6036bd;
  border-color: #a488f2;
  color: #fff;
}
.modes button[aria-pressed='true'] svg {
  color: #fff;
}
.target {
  font-size: 14px;
  color: #d9d4eb;
}
select {
  font: 500 14px 'Exo 2';
  padding: 7px 8px;
  cursor: pointer;
  background: #100f23;
  border: 1px solid #4a4064;
  min-width: 0;
  width: 75%;
  border-radius: 8px;
  color: #fff;
}
@media (max-width: 450px) {
  .camera {
    padding: 12px;
  }
  .modes button {
    font-size: 12px;
  }
}
</style>
