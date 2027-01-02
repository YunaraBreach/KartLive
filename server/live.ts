import type { Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'
import { gridFull, tick } from '../shared/protocol.ts'
import type { ClientEvents, ServerEvents } from '../shared/protocol.ts'
import { TikTokLink, type Source } from './tiktok.ts'
import { PhoneShare, type PhoneOptions } from './phone.ts'
import { Race } from './race.ts'
import { openDailyWins } from './dailyFile.ts'

export function attachRace(
  http: HttpServer,
  simulation = new Race('live', Math.random, openDailyWins()),
  source?: Source,
  makeRace?: (handle: string) => Race,
  phoneOptions?: PhoneOptions,
) {
  const io = new Server<ClientEvents, ServerEvents>(http, {
    serveClient: false,
    transports: ['websocket'],
    maxHttpBufferSize: 1024,
    allowRequest(request, accept) {
      // Local game and console only. Refuse WebSocket requests from other sites.
      const { host, origin } = request.headers
      const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? '')
      accept(null, local && origin === 'http://' + host)
    },
  })

  const link = new TikTokLink(
    simulation,
    () => {
      publish()
      broadcast(true)
    },
    source,
    makeRace,
  )
  let lastInfo = ''
  function publish() {
    const next = JSON.stringify(link.info)
    if (lastInfo === next) return
    lastInfo = next
    io.to('admin').emit('link', link.info)
    io.except('admin').emit('link', { ...link.info, history: [] })
  }

  const phone = new PhoneShare(
    (status) => io.to('admin').emit('phone', status),
    () => broadcast(true),
    phoneOptions,
  )
  let roster = simulation.drivers
  let profiles = simulation.profiles()
  let revision = simulation.profileRevision
  function broadcast(sync = false) {
    const race = link.race
    if (roster !== race.drivers) {
      revision = -1
      roster = race.drivers
      io.emit('roster', roster)
    }
    if (revision !== race.profileRevision) {
      revision = race.profileRevision
      profiles = race.profiles()
      io.emit('profiles', profiles)
    }
    const frame = race.snapshot()
    io.emit('frame', frame)
    if (phone.connected) phone.push(frame, roster, gridFull(frame, roster, profiles), link.info, sync)
  }

  io.on('connection', (socket) => {
    const admin = socket.handshake.auth?.admin === true
    if (admin) {
      void socket.join('admin')
      socket.emit('phone', phone.status)
    }
    socket.on('phoneAction', (action, reply) => {
      if (typeof reply === 'function') reply(admin ? phone.action(action) : 'Ouvre la régie.')
    })
    socket.emit('link', admin ? link.info : { ...link.info, history: [] })
    socket.on('linkAction', (input, reply) => {
      if (typeof reply !== 'function') return
      reply(admin ? link.action(input) : 'Ouvre la régie.')
    })
    const race = link.race
    socket.emit('roster', race.drivers)
    socket.emit('profiles', race.profiles())
    socket.emit('frame', race.snapshot())
    socket.on('control', (input, reply) => {
      if (typeof reply !== 'function') return
      const error = link.control(input)
      if (!error) broadcast()
      reply(error)
    })
  })

  // One clock for all tabs and OBS. No browser timer drives the race.
  let previous = performance.now()
  let budget = 0
  let steps = 0
  let lastPoll = 0
  const clock = setInterval(() => {
    const now = performance.now()
    const delta = Math.min(0.25, (now - previous) / 1000)
    previous = now
    if (!io.engine.clientsCount && !phone.connected && !link.isLive) return
    if (now - lastPoll >= 200) {
      lastPoll = now
      link.poll()
      publish()
    }
    if (link.locked) return
    budget += delta
    while (budget >= tick) {
      link.race.step()
      budget -= tick
      if (++steps % 2 === 0) broadcast()
    }
  }, 16)
  http.once('close', () => {
    clearInterval(clock)
    phone.stop()
    link.close()
  })
  return io
}
