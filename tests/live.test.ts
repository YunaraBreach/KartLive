import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { io as connect } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import type { ClientEvents, ServerEvents, Snapshot } from '../shared/protocol'
import { DailyWins } from '../server/daily'
import { Race } from '../server/race'
import { attachRace } from '../server/live'

type Client = Socket<ServerEvents, ClientEvents>

function frame(client: Client, match: (state: Snapshot) => boolean) {
  return new Promise<Snapshot>((resolve) => {
    function check(state: Snapshot) {
      if (!match(state)) return
      client.off('frame', check)
      resolve(state)
    }
    client.on('frame', check)
  })
}

test(
  'diffusion et régie partagent la course, y compris après reconnexion',
  { timeout: 8000 },
  async (t) => {
    const http = createServer()
    const board = new DailyWins()
    board.award({ name: 'Lina', bot: false, color: 1 })
    const io = attachRace(http, new Race(100, Math.random, board))
    http.listen(0, '127.0.0.1')
    await once(http, 'listening')
    const address = http.address()
    assert.ok(address && typeof address !== 'string')
    const url = 'http://127.0.0.1:' + address.port
    function open(origin = url): Client {
      const client = connect(url, {
        transports: ['websocket'],
        extraHeaders: { Origin: origin },
        reconnection: false,
      })
      t.after(() => {
        client.close()
      })
      return client
    }
    t.after(async () => {
      await io.close()
    })

    const output = open()
    const admin = open()
    const [a, b] = await Promise.all([frame(output, () => true), frame(admin, () => true)])
    assert.equal(a.round, b.round)
    assert.deepEqual(a.daily, [{ name: 'Lina', bot: false, wins: 1 }])
    assert.deepEqual(a.daily, b.daily)
    const changed = frame(output, (s) => s.motion.length === 200)
    admin.emit('control', { type: 'density', count: 200 }, () => {})
    const next = await changed
    assert.equal(next.round, a.round + 1)
    const circuit = frame(output, (s) => s.course.preset === 'peak')
    admin.emit('control', { type: 'layout', value: 'peak' }, () => {})
    assert.equal((await circuit).course.layout, 'peak')
    const sky = frame(output, (s) => s.course.forecast === 'rain')
    admin.emit('control', { type: 'weather', value: 'rain' }, () => {})
    const wet = await sky
    assert.equal(wet.course.weather, 'rain')
    assert.equal(wet.round, next.round + 1)
    const followed = frame(output, (s) => s.camera.target === 'Cam')
    admin.emit('control', { type: 'driver', name: 'Cam' }, () => {})
    assert.equal((await followed).camera.mode, 'drone')
    const steady = frame(output, (s) => !s.camera.shake)
    admin.emit('control', { type: 'shake', enabled: false }, () => {})
    await steady
    const names = frame(output, (s) => s.camera.labels === 'all')
    admin.emit('control', { type: 'labels', mode: 'all' }, () => {})
    assert.equal((await names).camera.target, 'Cam')
    const mix = frame(output, (s) => s.sound.muted && s.sound.effects === 17)
    admin.emit('control', { type: 'volume', channel: 'effects', value: 17 }, () => {})
    admin.emit('control', { type: 'mute', enabled: true }, () => {})
    assert.equal((await mix).sound.music, 20)
    output.disconnect()
    const frozen = frame(admin, (s) => s.paused)
    admin.emit('control', { type: 'pause' }, () => {})
    const expected = await frozen
    const restored = await frame(output.connect(), () => true)
    assert.deepEqual(restored, expected)
    assert.deepEqual(restored.daily, a.daily)

    const external = open('https://example.org')
    await new Promise<void>((resolve) => external.once('connect_error', () => resolve()))
    assert.equal(external.connected, false)
  },
)
