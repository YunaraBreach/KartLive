import { computed, ref, shallowRef } from 'vue'
import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import type { ClientEvents, Control, Driver, ServerEvents, Snapshot } from '../shared/protocol'
import { maxDrivers } from '../shared/protocol'

export const drivers = shallowRef<Driver[]>([])
export const snapshot = shallowRef<Snapshot>()
export const joined = computed(() => drivers.value.filter((d) => !d.bot))
export const full = computed(() => {
  const race = snapshot.value
  if (!race) return false
  const limit = race.density === 'live' ? maxDrivers : race.density
  return joined.value.length + race.waiting.length >= limit
})
export const connected = ref(false)
export const error = ref('')
const socket: Socket<ServerEvents, ClientEvents> = io({ transports: ['websocket'] })

socket.on('roster', (roster) => {
  drivers.value = roster
})
socket.on('frame', (frame) => {
  snapshot.value = frame
  connected.value = true
})
socket.on('disconnect', () => {
  connected.value = false
})

export function send(input: Control) {
  if (!connected.value) return
  error.value = ''
  socket.timeout(2500).emit('control', input, (timeout, reason) => {
    error.value = timeout ? 'Régie sans réponse.' : (reason ?? '')
  })
}

if (import.meta.hot) import.meta.hot.dispose(() => socket.close())

export function timer(seconds: number) {
  const two = (n: number) => String(Math.floor(n)).padStart(2, '0')
  return two(seconds / 60) + ':' + two(seconds % 60)
}
