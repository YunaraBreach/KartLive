import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { io as connect, type Socket } from 'socket.io-client'
import { attachRace } from '../server/live'
import { PhoneShare, privateAddress, type PhoneOptions } from '../server/phone'
import { buildPhone, type PhoneFiles } from '../server/phoneAssets'
import { Race } from '../server/race'
import { DailyWins } from '../server/daily'
import { gridFull, type ClientEvents, type ServerEvents } from '../shared/protocol'
import type { PhoneEvents, PhoneFrame, PhoneStatus } from '../shared/phone'

const address = '127.0.0.1'
const start = { type: 'start', address } as const
const local: PhoneOptions = {
  networks: () => [{ name: 'Test', address }],
  port: 0,
  build: async () => new Map([['/screen', { type: 'text/html', body: 'test' }]]),
}
type Admin = Socket<ServerEvents, ClientEvents>
type Phone = Socket<PhoneEvents, ClientEvents>
function waitFor<T>(
  on: (listener: (value: T) => void) => void,
  off: (listener: (value: T) => void) => void,
  match: (value: T) => boolean,
) {
  return new Promise<T>((resolve) => {
    function check(value: T) {
      if (!match(value)) return
      off(check)
      resolve(value)
    }
    on(check)
  })
}
function status(admin: Admin, state: PhoneStatus['state']) {
  return waitFor<PhoneStatus>(
    (fn) => admin.on('phone', fn),
    (fn) => admin.off('phone', fn),
    (s) => s.state === state,
  )
}
function frame(screen: Phone, match: (value: PhoneFrame) => boolean = () => true) {
  return waitFor<PhoneFrame>(
    (fn) => screen.on('screen', fn),
    (fn) => screen.off('screen', fn),
    match,
  )
}

async function setup(t: TestContext, options: PhoneOptions = {}) {
  const board = new DailyWins()
  board.award({ name: 'Eva', bot: false, tiktokId: '987654321987654321', color: 1 })
  const simulation = new Race('live', Math.random, board)
  simulation.control({ type: 'chat', command: '!play', name: 'Eva', tiktokId: '987654321987654321' })
  const http = createServer()
  const io = attachRace(http, simulation, undefined, undefined, { ...local, ...options })
  http.listen(0, address)
  await once(http, 'listening')
  const addr = http.address()
  assert.ok(addr && typeof addr !== 'string')
  const main = 'http://' + address + ':' + addr.port
  const devices: Array<Admin | Phone> = []
  t.after(async () => {
    for (const device of devices) device.close()
    await io.close()
  })
  function open(origin: string, auth: object, from = origin) {
    return connect(origin, {
      transports: ['websocket'],
      extraHeaders: { Origin: from },
      auth,
      reconnection: false,
      forceNew: true,
    })
  }
  const admin: Admin = open(main, { admin: true })
  const output: Admin = open(main, { admin: false })
  devices.push(admin, output)
  const messages: unknown[] = []
  output.on('phone', (s) => messages.push(s))
  const initial = await status(admin, 'off')
  assert.deepEqual(initial.networks, local.networks!())
  async function share() {
    const next = status(admin, 'waiting')
    assert.equal(await admin.emitWithAck('phoneAction', start), null)
    const result = await next
    assert.ok(result.url)
    return new URL(result.url)
  }
  function screen(url: URL, key = url.hash.slice(1), from = url.origin) {
    const device: Phone = open(url.origin, { admin: true, key }, from)
    devices.push(device)
    return device
  }
  return { admin, output, share, screen, messages, simulation }
}

test('uniquement les plages IPv4 privées et les interfaces proposées par le serveur', () => {
  for (const ip of ['10.0.0.3', '192.168.9.205', '172.16.0.12', '172.31.9.111'])
    assert.equal(privateAddress(ip), true)
  for (const ip of [
    '127.0.0.1',
    '::1',
    '::',
    '0.0.0.0',
    '172.15.0.3',
    '172.32.0.1',
    '169.254.0.2',
    '10.256.0.1',
    'example.org',
    '192.169.0.9',
  ])
    assert.equal(privateAddress(ip), false)
  const phone = new PhoneShare(
    () => {},
    () => {},
    local,
  )
  assert.ok(phone.action('start'))
  phone.action({ type: 'start', address: '0.0.0.0' })
  assert.equal(phone.status.state, 'error')
  assert.equal(phone.status.url, undefined)
  phone.action({ type: 'refresh' })
  assert.equal(phone.status.state, 'off')
})

test('le téléphone reçoit la grille complète sans profils ni noms en attente', () => {
  const race = new Race('live')
  const s = race.snapshot()
  const players = Array.from({ length: 199 }, (_, i) => ({ bot: false, color: 1, name: 'P' + i }))
  s.waiting = ['Lia']
  s.stage = 'podium'
  assert.equal(gridFull(s, players, {}), true)
  assert.equal(gridFull(s, players, { 4: { idle: 3 } }), false)
  race.close()
})

test('arrêt pendant la compilation, sans réouverture tardive', async () => {
  let resolveBuild!: (files: PhoneFiles) => void
  const pending = new Promise<PhoneFiles>((resolve) => {
    resolveBuild = resolve
  })
  const states: string[] = []
  const phone = new PhoneShare(
    (s) => states.push(s.state),
    () => {},
    { ...local, build: () => pending },
  )
  phone.action(start)
  assert.ok(phone.action(start))
  phone.action({ type: 'stop' })
  resolveBuild(new Map())
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(states, ['preparing', 'off'])
})

test(
  'écran compilé isolé, sans régie, sans source ni fichier de configuration',
  { timeout: 30000 },
  async (t) => {
    const { share, admin, output, messages, screen } = await setup(t, { build: buildPhone })
    assert.ok(await output.emitWithAck('phoneAction', start))
    const url = await share()
    assert.equal(url.pathname, '/screen')
    assert.match(url.hash, /^#[a-zA-Z0-9_-]{32}$/)
    const page = await fetch(url)
    assert.equal(page.status, 200)
    assert.equal(page.headers.get('cache-control'), 'no-store')
    assert.match(page.headers.get('permissions-policy')!, /camera=\(\)/)
    const html = await page.text()
    assert.ok(!html.includes(url.hash.slice(1)))
    const js = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1]
    assert.ok(js)
    const script = await (await fetch(url.origin + js)).text()
    assert.match(script, /Plein écran avec son/)
    assert.doesNotMatch(script, /phoneAction|linkAction|Tester hors ligne|Régie locale/)
    for (const path of [
      '/admin',
      '/',
      '/src/main.ts',
      '/assets/%2e%2e/.env',
      '/package.json',
      '/@vite/client',
      '/server/live.ts',
      '/screen?admin=true',
    ]) {
      const response = await fetch(url.origin + path)
      assert.equal(response.status, 404, path)
    }
    assert.equal((await fetch(url, { method: 'POST' })).status, 404)
    assert.equal((await fetch(url.origin + '/audio/pixel-night.mp3', { method: 'HEAD' })).status, 200)
    const wrongOrigin = screen(url, url.hash.slice(1), 'https://example.org')
    await new Promise<void>((ok) => wrongOrigin.once('connect_error', () => ok()))
    const unknown = screen(url, '')
    const received: string[] = []
    unknown.onAny((type) => received.push(type))
    await new Promise<void>((ok) => unknown.once('disconnect', () => ok()))
    assert.ok(!received.includes('screen') && !received.includes('paired'))
    assert.ok(await output.emitWithAck('phoneAction', { type: 'stop' }))
    assert.deepEqual(messages, [])
    const next = status(admin, 'off')
    await admin.emitWithAck('phoneAction', { type: 'stop' })
    await next
    await assert.rejects(fetch(url))
  },
)

test(
  'un seul scan, lecture seule et reconnexion synchronisée sans fuite de données',
  { timeout: 10000 },
  async (t) => {
    const { admin, share, screen, simulation, messages } = await setup(t)
    const url = await share()
    const connected = status(admin, 'connected')
    const phone = screen(url)
    const paired = new Promise<string>((ok) => phone.once('paired', ok))
    const [first, session, info] = await Promise.all([frame(phone), paired, connected])
    assert.notEqual(session, url.hash.slice(1))
    assert.equal(info.url, undefined)
    assert.equal(first.roster?.length, 30)
    assert.ok(first.roster?.some((d) => d.name === 'Eva'))
    assert.equal(first.race.daily[0].name, 'Eva')
    assert.equal(first.race.global[0].name, 'Eva')
    assert.deepEqual(first.race.activity, [])
    assert.deepEqual(first.race.waiting, [])
    assert.doesNotMatch(JSON.stringify(first), /tiktokId|987654321987654321|history|handle|profiles/)
    assert.ok(simulation.drivers.some((d) => d.tiktokId))
    const replay = screen(url)
    let leaked = false
    replay.on('screen', () => {
      leaked = true
    })
    await new Promise<void>((ok) => replay.once('disconnect', () => ok()))
    assert.equal(leaked, false)
    phone.emit('control', { type: 'pause' }, () => {})
    phone.emit('phoneAction', { type: 'stop' }, () => {})
    phone.emit('linkAction', { type: 'demo' }, () => {})
    const later = await frame(
      phone,
      (f) => f.race.remaining !== first.race.remaining || f.race.elapsed > first.race.elapsed,
    )
    assert.equal(later.mode, 'simulation')
    assert.equal(later.race.paused, false)
    const interrupted = status(admin, 'reconnecting')
    phone.disconnect()
    await interrupted
    await admin.emitWithAck('control', { type: 'density', count: 200 })
    await admin.emitWithAck('control', { type: 'pause' })
    const resumed = screen(url, session)
    const frozen = await frame(resumed)
    assert.ok(frozen.race.paused)
    assert.equal(frozen.roster?.length, 200)
    assert.equal(frozen.race.round, simulation.snapshot().round)
    const demo = frame(resumed, (f) => f.mode === 'demo' && !!f.roster)
    await admin.emitWithAck('linkAction', { type: 'demo' })
    const show = await demo
    assert.ok(show.enabled)
    assert.equal(show.roster?.length, 30)
    assert.doesNotMatch(JSON.stringify(show), /tiktokId|history|kart_demo/)
    const quiet = frame(resumed, (f) => !f.enabled)
    await admin.emitWithAck('linkAction', { type: 'gifts', enabled: false })
    await quiet
    assert.deepEqual(messages, [])
    const stopped = new Promise<void>((ok) => resumed.once('disconnect', () => ok()))
    await admin.emitWithAck('phoneAction', { type: 'stop' })
    await stopped
    assert.equal(resumed.connected, false)
    assert.notEqual((await share()).hash, url.hash)
  },
)

test('un QR non scanné expire et le port est libéré', { timeout: 8000 }, async (t) => {
  const { admin, share } = await setup(t, { timeout: 150 })
  const error = status(admin, 'error')
  const url = await share()
  const state = await error
  assert.match(state.message!, /Délai/)
  assert.equal(state.url, undefined)
  await assert.rejects(fetch(url))
})

test('un port déjà occupé ne coupe pas la course', { timeout: 8000 }, async (t) => {
  const busy = createServer()
  busy.listen(0, address)
  await once(busy, 'listening')
  t.after(() => {
    busy.close()
  })
  const bound = busy.address()
  assert.ok(bound && typeof bound !== 'string')
  const { admin } = await setup(t, { port: bound.port })
  const error = status(admin, 'error')
  await admin.emitWithAck('phoneAction', start)
  assert.match((await error).message!, /occupé/)
  assert.equal(await admin.emitWithAck('control', { type: 'pause' }), null)
})
