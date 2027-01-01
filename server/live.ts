import type { Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'
import { tick } from '../shared/protocol.ts'
import type { ClientEvents, ServerEvents } from '../shared/protocol.ts'
import { Race } from './race.ts'
import { openDailyWins } from './dailyFile.ts'

export function attachRace(http: HttpServer, race = new Race('live', Math.random, openDailyWins())) {
  const io = new Server<ClientEvents, ServerEvents>(http, {
    serveClient: false,
    transports: ['websocket'],
    maxHttpBufferSize: 1024,
    allowRequest(request, accept) {
      // Local simulator only. Refuse WebSocket requests from other sites.
      const { host, origin } = request.headers
      const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? '')
      accept(null, local && origin === 'http://' + host)
    },
  })

  let roster = race.drivers
  let revision = race.profileRevision
  function broadcast() {
    if (roster !== race.drivers) {
      roster = race.drivers
      io.emit('roster', roster)
    }
    if (revision !== race.profileRevision) {
      revision = race.profileRevision
      io.emit('profiles', race.profiles())
    }
    io.emit('frame', race.snapshot())
  }

  io.on('connection', (socket) => {
    socket.emit('roster', race.drivers)
    socket.emit('profiles', race.profiles())
    socket.emit('frame', race.snapshot())
    socket.on('control', (input, reply) => {
      if (typeof reply !== 'function') return
      const error = race.control(input)
      if (!error) broadcast()
      reply(error)
    })
  })

  // One clock for all tabs and OBS. No browser timer drives the race.
  let previous = performance.now()
  let budget = 0
  let steps = 0
  const clock = setInterval(() => {
    const now = performance.now()
    const delta = Math.min(0.25, (now - previous) / 1000)
    previous = now
    if (!io.engine.clientsCount) return
    budget += delta
    while (budget >= tick) {
      race.step()
      budget -= tick
      if (++steps % 2 === 0) broadcast()
    }
  }, 16)
  http.once('close', () => {
    clearInterval(clock)
    race.close()
  })
  return io
}
