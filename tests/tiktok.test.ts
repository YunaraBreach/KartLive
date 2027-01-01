import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setImmediate as settle } from 'node:timers/promises'
import { io as connect, type Socket } from 'socket.io-client'
import {
  TikTokLiveConnection,
  WebcastEvent,
  UserOfflineError,
  deserializeMessage,
} from 'tiktok-live-connector'
import { TikTokLink, type Source } from '../server/tiktok'
import {
  giftIds,
  Interactions,
  Receipts,
  type Chat,
  type Events,
  type Gift,
} from '../server/tiktokEvents'
import { openDailyWins, openTikTokWins } from '../server/dailyFile'
import { Race } from '../server/race'
import { attachRace } from '../server/live'
import { localLink, channel, type LinkInfo } from '../shared/tiktok'
import type { ClientEvents, ServerEvents } from '../shared/protocol'
import { catalog, offers } from '../shared/gifts'

const user = { id: '7833333333333333331', displayId: 'cam.y' }
const user2 = { id: '7833333333333333332', displayId: 'Cam.Y' }
const roomId = '7855555555555555555'
function chat(content: string, msgId = '1', person = user): Chat {
  return { user: person, common: { roomId, msgId }, content }
}
function gift(name: string, changes: Partial<Gift> = {}): Gift {
  return {
    common: { roomId, msgId: '777' },
    gift: { type: 0, name },
    giftId: '101',
    user,
    repeatCount: 1,
    repeatEnd: 0,
    ...changes,
  }
}
function step(race: Race, n = 210) {
  for (let i = 0; i < n; i++) race.step()
}
function setup() {
  let seed = 670
  const race = new Race('live', () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const info = { ...localLink(), enabled: true }
  const input = new Interactions(
    race,
    info,
    { id: roomId, owner: '70', gifts: [{ id: 400, name: 'Perfume', type: 0 }] },
    new Receipts(),
    giftIds('shield=451'),
  )
  return { race, info, input }
}
function fake() {
  const sources: Events[] = []
  let next = roomId
  const source: Source = (_, events) => {
    sources.push(events)
    return { connect: async () => ({ id: next }), close: async () => {} }
  }
  const link = new TikTokLink(
    new Race('live'),
    () => {},
    source,
    () => new Race('live'),
  )
  return {
    link,
    sources,
    changeRoom: () => {
      next = '700'
    },
  }
}
const start = { type: 'connect', handle: '@Kart_Live' } as const

test('compte, identifiants longs, commandes exactes, pseudos et chat sans privilèges', (t) => {
  for (const name of ['https://tiktok.com/@x', '@a b', '../test', '..', '@', 'a'.repeat(25), null, 42])
    assert.equal(channel(name), '')
  assert.equal(channel(' @Kart_Live '), 'kart_live')
  const { input, info, race } = setup()
  t.mock.timers.enable({ apis: ['Date'], now: 1000 })
  input.chat(chat('!play bonus'))
  input.chat(chat('!play', '2', { ...user, id: '0' }))
  input.chat(chat('!play', '3', { ...user, id: 'a' }))
  input.chat({ ...chat('!play'), common: { msgId: '120', roomId: '555' } })
  input.chat(chat('!rose', '4'))
  assert.ok(race.drivers.every((d) => d.bot))
  input.chat(chat('  !PLAY  ', '5'))
  input.chat(chat('  !PLAY  ', '5'))
  input.chat(chat('!play', '5', user2))
  assert.equal(info.comments, 4)
  assert.deepEqual(
    race.drivers.slice(0, 2).map((d) => d.name),
    ['cam.y', 'Cam.Y_2'],
  )
  assert.deepEqual(
    race.drivers.slice(0, 2).map((d) => d.tiktokId),
    [user.id, user2.id],
  )
  step(race)
  input.chat(chat('!rose', '6'))
  assert.deepEqual(race.snapshot().specials.roseReady, {})
  t.mock.timers.tick(500)
  input.chat(chat('!ME', '7', { ...user, displayId: 'NouveauPseudoTrèsLong' }))
  assert.equal(race.drivers[0].name, 'NouveauPseudoT')
  assert.equal(race.snapshot().focus, 0)
  t.mock.timers.tick(500)
  input.chat(chat('!ÉCLAIR', '8'))
  assert.ok(race.snapshot().lightning)
  for (let i = 10; i < 38; i++) input.chat(chat('bonjour', String(i)))
  assert.equal(info.history.length, 16)
})

test('les messages binaires v3 gardent tous les chiffres des ID et une seule série', () => {
  // Synthetic v3 protobufs generated with tiktok-live-proto. No TikTok session or real user.
  const comment = deserializeMessage(
    'WebcastChatMessage',
    Buffer.from(
      'ChQQ2JfcyJH6ou9MGLyO5PSxqeecahIYCLyO5PSxqeecarICBWNhbS554gMAigQAGgUhcGxheaIBANoBAA==',
      'base64',
    ),
  )
  const rose = deserializeMessage(
    'WebcastGiftMessage',
    Buffer.from(
      'ChQQ2JfcyJH6ou9MGLyO5PSxqeecahChBCgCOhgIvI7k9LGp55xqsgIFY2FtLnniAwCKBABIAVji/5uc69XGAXoMWAGCAQRSb3Nl0gYA',
      'base64',
    ),
  )
  const race = new Race('live'),
    info = { ...localLink(), enabled: true }
  const input = new Interactions(race, info, { id: '7654321987654321980' }, new Receipts(), new Map())
  input.chat(comment)
  assert.equal(race.drivers[0].tiktokId, '7654321987654321980')
  assert.equal(race.drivers[0].name, 'cam.y')
  input.gift(rose)
  input.gift(rose)
  assert.equal(info.pending, 2)
  assert.equal(info.received, 2)
})

test('les 15 noms de cadeaux appliquent le bon bonus sans dépendre du prix', () => {
  for (const offer of offers) {
    const { input, race, info } = setup()
    step(race)
    const sent: string[] = []
    const control = race.control.bind(race)
    race.control = (value: unknown) => {
      if (value && typeof value === 'object' && 'gift' in value) sent.push(String(value.gift))
      return control(value)
    }
    for (let i = 0; i < 30; i++)
      input.chat(chat('!play', String(100 + i), { id: String(i + 1), displayId: 'Pilote' + i }))
    const last = race.snapshot().order.at(-1)!
    const pilot = { id: race.drivers[last].tiktokId!, displayId: race.drivers[last].name }
    input.gift(gift(catalog[offer].name, { user: pilot }))
    assert.equal(info.received, 1)
    // The driver can be temporarily ineligible, e.g. in the lead or in flight.
    assert.equal(
      info.history.some((r) => r.detail === catalog[offer].title),
      true,
      offer,
    )
    for (let i = 0; i < 40 && info.pending; i++) {
      step(race, 6)
      input.flush()
    }
    assert.deepEqual(sent, [offer], offer)
    assert.equal(info.pending + info.applied, 1)
  }
  assert.throws(() => giftIds('star=101,giant=101'))
  assert.throws(() => giftIds('fake=42'))
  const { input, info, race } = setup()
  step(race)
  input.gift(gift('Mystère', { giftId: '451' }))
  assert.ok(race.snapshot().items.active[0].shield)
  input.gift(gift('', { gift: undefined, giftId: '400', common: { msgId: '1' } }))
  assert.ok(race.snapshot().items.active[0].invisible)
  input.gift(gift('Test', { common: { msgId: '2' } }))
  assert.equal(info.applied, 2)
  assert.equal(info.history[0].detail, 'Cadeau non associé')
})

test('séries cumulées, destinataire, doublons, recharge et blocage en observation', () => {
  const { input, info, race } = setup()
  const rose = gift('Rose', { gift: { name: 'Rose', type: 1 }, groupId: '789', repeatCount: 2 })
  input.gift(rose)
  input.gift({ ...rose, repeatEnd: 1, toUser: { id: '999' } })
  assert.equal(info.received, 0)
  input.gift({ ...rose, repeatEnd: 1 })
  input.gift({ ...rose, repeatEnd: 1, common: { msgId: '887' } })
  assert.equal(info.pending, 2)
  step(race)
  input.flush()
  assert.equal(info.applied, 1)
  assert.equal(info.pending, 1)
  race.control({ type: 'pause' })
  step(race, 190)
  input.flush()
  assert.equal(info.pending, 1)
  race.control({ type: 'resume' })
  step(race, 182)
  input.flush()
  assert.equal(info.applied, 2)
  assert.equal(info.pending, 0)
  info.enabled = false
  const other = gift('Rose', { user: user2 })
  input.gift(other)
  info.enabled = true
  input.gift(other)
  assert.equal(info.received, 3)
  assert.equal(info.applied, 2)
  assert.equal(race.drivers.filter((d) => !d.bot).length, 1)
  input.gift(gift('Rose', { common: undefined }))
  input.gift(gift('Rose', { common: { msgId: '994' }, repeatCount: 501 }))
  assert.equal(info.pending, 0)
})

test('une inscription pendant le podium préserve le cadeau jusqu’au prochain départ', () => {
  const { input, race, info } = setup()
  for (let i = 0; i < 200 && race.snapshot().stage !== 'podium'; i++) step(race, 30)
  assert.equal(race.snapshot().stage, 'podium')
  input.gift(gift('Rose'))
  assert.deepEqual(race.snapshot().waiting, ['cam.y'])
  assert.equal(info.pending, 1)
  step(race, 320)
  input.flush()
  assert.equal(info.applied, 1)
  assert.equal(race.drivers[0].tiktokId, user.id)
  assert.ok(race.snapshot().specials.roseReady[0] > 0)
})

test('comptes SQLite isolés, reprise avec le même ID, simulation et répétition intactes', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kl12-'))
  t.after(() => rmSync(dir, { force: true, recursive: true }))
  const local = openDailyWins(join(dir, 'daily.json'))
  const pilot = { name: 'Lune', bot: false, color: 1, tiktokId: user.id }
  local.award(pilot)
  local.close()
  const board = openTikTokWins('kart', dir)
  assert.equal(board.stats(pilot).victories, 0)
  board.award(pilot)
  board.award(pilot)
  board.close()
  for (const [name, n] of [
    ['Kart', 2],
    ['autre', 0],
  ] as const) {
    const b = openTikTokWins(name, dir)
    assert.equal(b.stats({ ...pilot, name: 'Nox' }).victories, n)
    b.close()
  }
  const link = new TikTokLink(
    new Race('live', Math.random, openDailyWins(join(dir, 'daily.json'))),
    () => {},
    () => {
      throw Error('réseau interdit')
    },
  )
  const original = link.race
  link.action({ type: 'demo' })
  assert.equal(link.info.mode, 'demo')
  assert.deepEqual(link.race.snapshot().global, [])
  assert.equal(link.info.comments, 1)
  link.action({ type: 'stop' })
  assert.equal(link.race, original)
  assert.equal(link.race.snapshot().global[0].wins, 1)
  link.close()
})

test('reconnexion au même LIVE, événements tardifs et changement de salle', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { link, sources, changeRoom } = fake()
  t.after(() => link.close())
  link.action(start)
  assert.ok(link.action(start))
  await settle()
  const race = link.race
  step(race)
  sources[0].viewers('84')
  assert.equal(link.info.viewers, 84)
  assert.equal(link.info.enabled, false)
  assert.ok(link.control({ type: 'gift', name: 'cam', gift: 'star' }))
  assert.ok(link.control({ type: 'chat', name: 'cam', command: '!play' }))
  link.action({ type: 'gifts', enabled: true })
  const rose = gift('Rose', { repeatCount: 2 })
  sources[0].gift(rose)
  sources[0].lost()
  assert.equal(link.locked, true)
  assert.equal(link.info.mode, 'retry')
  sources[0].chat(chat('!play', '2', user2))
  t.mock.timers.tick(5000)
  await settle()
  assert.equal(link.race, race)
  assert.equal(link.isLive, true)
  sources[0].end()
  sources[1].gift(rose)
  assert.equal(link.info.received, 2)
  assert.equal(link.info.pending, 1)
  assert.equal(link.info.comments, 0)
  changeRoom()
  sources[1].lost()
  t.mock.timers.tick(15000)
  await settle()
  assert.equal(link.info.mode, 'ended')
  assert.equal(link.info.pending, 0)
  link.action({ type: 'stop' })
  assert.notEqual(link.race, race)
})

test('annulation, compte hors ligne et fin du direct sans relance automatique', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { link, sources } = fake()
  link.action(start)
  link.action({ type: 'stop' })
  await settle()
  assert.equal(link.info.mode, 'simulation')
  link.action(start)
  await settle()
  sources[1].end()
  sources[1].lost()
  t.mock.timers.tick(120000)
  assert.equal(sources.length, 2)
  assert.equal(link.info.mode, 'ended')
  link.close()
  const offline = new TikTokLink(
    new Race('live'),
    () => {},
    () => ({
      connect: async () => {
        throw new UserOfflineError('private')
      },
      close: async () => {},
    }),
  )
  offline.action(start)
  await settle()
  assert.equal(offline.info.mode, 'error')
  assert.match(offline.info.message, /hors ligne/)
  assert.doesNotMatch(offline.info.message, /private/)
  offline.close()
})

test(
  'connecteur installé, événements v3 et deux fenêtres Socket.IO sans accès TikTok',
  { timeout: 8000 },
  async (t) => {
    let client: TikTokLiveConnection | undefined
    const stub = t.mock.method(
      TikTokLiveConnection.prototype,
      'connect',
      async function (this: TikTokLiveConnection) {
        client = this
        return { roomId, roomInfo: { data: { owner: { id_str: '70' } } } }
      },
    )
    const http = createServer()
    const io = attachRace(http, new Race('live'), undefined, () => new Race('live'))
    http.listen(0, '127.0.0.1')
    await once(http, 'listening')
    const address = http.address()
    assert.ok(address && typeof address !== 'string')
    const url = 'http://127.0.0.1:' + address.port
    function open(admin: boolean): Socket<ServerEvents, ClientEvents> {
      return connect(url, {
        auth: { admin },
        transports: ['websocket'],
        extraHeaders: { Origin: url },
        reconnection: false,
      })
    }
    const admin = open(true),
      out = open(false)
    t.after(async () => {
      admin.close()
      out.close()
      await io.close()
    })
    function event(socket: typeof admin, match: (state: LinkInfo) => boolean) {
      return new Promise<LinkInfo>((resolve) => {
        function check(s: LinkInfo) {
          if (match(s)) {
            socket.off('link', check)
            resolve(s)
          }
        }
        socket.on('link', check)
      })
    }
    await Promise.all([admin, out].map((s) => new Promise<void>((ok) => s.once('connect', ok))))
    assert.ok(await out.emitWithAck('linkAction', start))
    const ready = event(admin, (s) => s.mode === 'live')
    await admin.emitWithAck('linkAction', start)
    await ready
    assert.ok(client)
    assert.equal(client.uniqueId, 'kart_live')
    assert.equal(client.options.processInitialData, false)
    assert.equal(client.options.authenticateWs, false)
    assert.equal(stub.mock.callCount(), 1)
    const packet = event(admin, (s) => s.comments === 1 && s.received === 1)
    const publicPacket = event(out, (s) => s.comments === 1 && s.received === 1)
    const emit = client.emit.bind(client) as (type: string, data: unknown) => boolean
    emit(WebcastEvent.CHAT, chat('!play'))
    emit(WebcastEvent.GIFT, gift('Rose'))
    emit(WebcastEvent.ROOM_USER, { total: '47', totalUser: '253' })
    const result = await packet
    assert.equal(result.viewers, 47)
    assert.equal(result.history[0].detail, 'Observation seule')
    assert.deepEqual((await publicPacket).history, [])
    await admin.emitWithAck('linkAction', { type: 'gifts', enabled: true })
    const match = event(admin, (s) => s.pending + s.applied === 1)
    emit(WebcastEvent.GIFT, gift('Rose', { common: { msgId: '900' } }))
    await match
    const end = event(admin, (s) => s.mode === 'ended')
    emit(WebcastEvent.STREAM_END, {})
    await end
  },
)
