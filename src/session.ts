import type { LinkAction } from '../shared/tiktok'
import type { PhoneAction, PhoneStatus } from '../shared/phone'
import { computed, ref, shallowRef } from 'vue'
import { io, type Socket } from 'socket.io-client'
import { gridFull, type ClientEvents, type Control, type ServerEvents } from '../shared/protocol'
import type { Stats } from '../shared/events'
import { connected, drivers, full, link, snapshot } from './feed'
export { connected, drivers, full, link, snapshot, external } from './feed'

export const profiles = shallowRef<Record<number, Stats & { idle: number }>>({})
export const joined = computed(() => drivers.value.filter((d) => !d.bot))
export const error = ref('')
export const phone = shallowRef<PhoneStatus>({ state: 'off', networks: [] })
export const phoneIssue = ref('')
const socket: Socket<ServerEvents, ClientEvents> = io({
  transports: ['websocket'],
  auth: { admin: /^\/admin\/?$/.test(location.pathname) },
})
socket.on('phone', (status) => {
  phone.value = status
  phoneIssue.value = ''
})

export function share(action: PhoneAction) {
  if (!connected.value) return
  phoneIssue.value = ''
  socket.timeout(4000).emit('phoneAction', action, (timeout, reason) => {
    phoneIssue.value = timeout ? 'Régie sans réponse.' : (reason ?? '')
  })
}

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
  full.value = gridFull(frame, drivers.value, profiles.value)
  snapshot.value = frame
  connected.value = true
})
socket.on('disconnect', () => {
  connected.value = false
  phone.value = { state: 'off', networks: [] }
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
