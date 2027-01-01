import { localLink, type LinkAction, type LinkInfo } from '../shared/tiktok'
import { computed, ref, shallowRef } from 'vue'
import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import type { ClientEvents, Control, Driver, ServerEvents, Snapshot } from '../shared/protocol'
import { idleLimit, type Stats } from '../shared/events'
import { maxDrivers } from '../shared/protocol'

export const profiles = shallowRef<Record<number, Stats & { idle: number }>>({})
export const drivers = shallowRef<Driver[]>([])
export const snapshot = shallowRef<Snapshot>()
export const joined = computed(() => drivers.value.filter((d) => !d.bot))
export const full = computed(() => {
  const race = snapshot.value
  if (!race) return false
  const limit = race.density === 'live' ? maxDrivers : race.density
  const leaving =
    race.stage === 'podium' && race.density === 'live'
      ? Object.values(profiles.value).filter((p) => p.idle >= idleLimit).length
      : 0
  return joined.value.length - leaving + race.waiting.length >= limit
})
export const connected = ref(false)
export const error = ref('')
export const link = shallowRef<LinkInfo>(localLink())
export const external = computed(() => ['live', 'demo', 'retry', 'ended'].includes(link.value.mode))
const socket: Socket<ServerEvents, ClientEvents> = io({
  transports: ['websocket'],
  auth: { admin: /^\/admin\/?$/.test(location.pathname) },
})
socket.on('link', (data) => {
  if (link.value.mode !== data.mode) {
    error.value = ''
    linkIssue.value = ''
  }
  link.value = data
})

export const linkIssue = ref('')
export function adjust(action: LinkAction) {
  if (!connected.value) return
  linkIssue.value = ''
  socket.timeout(2500).emit('linkAction', action, (timeout, reason) => {
    linkIssue.value = timeout ? 'Régie sans réponse.' : (reason ?? '')
  })
}

socket.on('profiles', (rows) => {
  profiles.value = rows
})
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
