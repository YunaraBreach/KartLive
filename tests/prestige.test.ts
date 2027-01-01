import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Race } from '../server/race'
import { DailyWins } from '../server/daily'
import { openDailyWins } from '../server/dailyFile'
import { validControl, type Command, tick, type Density } from '../shared/protocol'
import { catalog, offers, tripleActive, unavailable, type Offer } from '../shared/gifts'
import { skinFor } from '../shared/prestige'

const pilot = (name: string, bot = false) => ({ name, bot, color: 0 })
function simulation(board = new DailyWins(), count: Density = 30) {
  let seed = 205631
  const r = new Race(count, () => (seed = (seed * 16807) % 2147483647) / 2147483647, board)
  r.control({ type: 'weather', value: 'clear' })
  return r
}
function run(r: Race, seconds: number) {
  for (let f = 0; f < Math.round(seconds / tick); f++) r.step()
  return r.snapshot()
}
const chat = (r: Race, command: Command, name = 'Cam') => r.control({ type: 'chat', command, name })
const gift = (r: Race, gift: Offer, name = 'Cam') => r.control({ type: 'gift', gift, name })
function finish(r: Race) {
  for (let i = 0; i < 180; i++) {
    const s = run(r, 1)
    if (s.stage === 'podium') return s
  }
  throw new Error('Arrivée manquante')
}

test('!me individuel pendant 7 s, éclair partagé entre les deux orthographes sur 15 s, effet de 2 s', () => {
  const r = simulation()
  run(r, 4)
  assert.equal(chat(r, '!play', 'Pia'), undefined)
  assert.equal(chat(r, '!me'), undefined)
  assert.equal(chat(r, '!me', 'Pia'), undefined)
  assert.equal(chat(r, '!éclair'), undefined)
  assert.equal(r.snapshot().motion[0][2], 0)
  assert.equal(run(r, 2 - tick).motion[1][2], 2)
  assert.notEqual(run(r, tick).motion[1][2], 2)
  run(r, 5 - tick)
  assert.ok(chat(r, '!me'))
  run(r, tick)
  assert.equal(chat(r, '!me'), undefined)
  run(r, 8 - tick)
  assert.ok(chat(r, '!eclair', 'Pia'))
  run(r, tick)
  assert.equal(chat(r, '!eclair', 'Pia'), undefined)
  assert.ok(chat(r, '!éclair'))
})
test('les quinze cadeaux tarifés de la régie, dont GG et TikTok à une pièce', () => {
  assert.deepEqual(
    offers.map((k) => catalog[k].coins),
    [1, 1, 1, 5, 10, 20, 30, 99, 100, 199, 299, 500, 1000, 2150, 29999],
  )
  for (const key of ['addLap', 'removeLap'] as const) {
    const item = catalog[key]
    assert.equal(item.name, key === 'addLap' ? 'GG' : 'TikTok')
    assert.equal(item.symbol, key === 'addLap' ? '🎮' : '🎵')
    assert.equal(item.title, key === 'addLap' ? '+1 tour' : '−1 tour')
    assert.equal(item.price, catalog.rose.price)
  }
  for (const gift of offers) {
    assert.ok(validControl({ type: 'gift', gift, name: 'Cam' }))
    assert.equal(validControl({ type: 'chat', command: '!' + gift, name: 'Cam' }), gift === 'rose')
  }
  for (const gift of ['__proto__', 'laps', null, 100])
    assert.ok(!validControl({ type: 'gift', gift, name: 'Cam' }))
})
test('les cadeaux de piste appliquent les mêmes protections que les objets ramassés', () => {
  const r = simulation()
  run(r, 4)
  assert.equal(gift(r, 'shield'), undefined)
  assert.equal(r.snapshot().items.active[0].shield, 6)
  assert.ok(gift(r, 'shield'))
  assert.equal(gift(r, 'invisible'), undefined)
  assert.equal(r.snapshot().items.active[0].invisible, 9)
  assert.equal(gift(r, 'bomb'), undefined)
  assert.ok(r.snapshot().items.shots.some((s) => s.kind === 'bomb' && s.source === 0))
  assert.equal(gift(r, 'rose'), undefined)
  assert.ok(chat(r, '!rose'))
  assert.equal(r.snapshot().motion[0][2], 1)
})
test('triple turbo, super turbo et gel des durées en pause', () => {
  const r = simulation()
  run(r, 4)
  assert.equal(gift(r, 'triple'), undefined)
  assert.ok(gift(r, 'triple'))
  assert.deepEqual(
    Array.from({ length: 9 }, (_, i) => tripleActive(1, 1 + i)),
    [true, true, false, true, true, false, true, true, false],
  )
  assert.equal(run(r, 8).specials.triples[0], undefined)
  assert.equal(gift(r, 'super'), undefined)
  assert.ok(gift(r, 'super'))
  r.control({ type: 'pause' })
  const paused = r.snapshot()
  assert.deepEqual(run(r, 9), paused)
  assert.ok(gift(r, 'galaxy'))
  r.control({ type: 'resume' })
  assert.equal(run(r, 6 - tick).motion[0][2], 1)
  assert.equal(run(r, tick).specials.supers[0], undefined)
})
test('tempête, inondation et hommage ont des effets distincts. Un événement à la fois pendant 8 s', () => {
  const advance = (event?: Offer, star = false) => {
    const r = simulation()
    chat(r, '!play', 'Pia')
    const s = run(r, 7)
    if (star) assert.equal(gift(r, 'star'), undefined)
    if (event) {
      assert.equal(gift(r, event, 'Pia'), undefined)
      assert.ok(gift(r, 'lion'))
    }
    const next = run(r, tick)
    if (event) {
      assert.equal(next.specials.festival?.kind, event)
      assert.equal(run(r, 8 - tick).specials.festival, null)
    }
    return next.motion[0][0] - s.motion[0][0]
  }
  const base = advance()
  assert.ok(base > 0)
  assert.ok(Math.abs(advance('galaxy') - base * 1.2) < 0.000003)
  assert.ok(Math.abs(advance('flood') - base * 0.75) < 0.000003)
  assert.equal(advance('lion'), base)
  assert.equal(advance('flood', true), advance(undefined, true))
})
test('durée modifiable pour toute la grille, 15 s entre deux changements, arrivée réelle et remise à quatre', () => {
  for (const delta of [1, -1]) {
    const r = simulation()
    chat(r, '!play', 'Pia')
    const kind = delta === 1 ? 'addLap' : 'removeLap'
    run(r, 5)
    assert.ok(gift(r, kind))
    run(r, 1)
    assert.equal(gift(r, kind), undefined)
    assert.equal(r.snapshot().laps, 4 + delta)
    run(r, 15 - tick)
    assert.ok(gift(r, 'addLap', 'Pia'))
    run(r, tick)
    if (delta === 1) assert.equal(gift(r, kind, 'Pia'), undefined)
    const podium = finish(r)
    assert.equal(podium.laps, delta === 1 ? 6 : 3)
    assert.ok(podium.motion[podium.order[0]][0] >= podium.laps)
    assert.equal(podium.global[0].wins, 1)
    const grid = run(r, 7)
    assert.equal(grid.laps, 4)
    assert.equal(grid.specials.lapChange, null)
  }
})
test('protection de la ligne et bornes de la distance', () => {
  const r = simulation()
  const s = run(r, 8)
  assert.ok(unavailable('removeLap', 0, { ...s, laps: 2 }))
  assert.ok(unavailable('addLap', 0, { ...s, laps: 6 }))
  s.motion[s.order[0]][0] = 2.71
  assert.ok(unavailable('removeLap', 0, s))
  assert.equal(unavailable('addLap', 0, s), '')
  s.motion[s.order[0]][0] = 3.8
  assert.ok(unavailable('addLap', 0, s))
})
test('migration du dernier jour disponible, minuit à Paris, redémarrage et retour du 11e dans le top 10', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kartlive-prestige-'))
  try {
    const path = join(dir, 'daily.json')
    let now = Date.parse('2026-12-31T22:59:58Z')
    writeFileSync(
      path,
      JSON.stringify({ day: '2026-12-31', entries: [{ name: 'Cam', bot: false, wins: 4 }] }),
    )
    const board = openDailyWins(path, () => now)
    for (let i = 1; i <= 11; i++) board.award(pilot('Bot' + i, true))
    assert.equal(board.overall().length, 10)
    assert.ok(!board.overall().some((p) => p.name === 'Bot1'))
    now += 3000
    assert.deepEqual(board.leaders(), [])
    board.close()
    const next = openDailyWins(path, () => now)
    assert.equal(next.overall()[0].wins, 4)
    assert.equal(next.award(pilot('Bot1', true)), 1)
    assert.equal(next.overall()[1].wins, 2)
    next.award(pilot('CAM'))
    next.close()
    const restored = openDailyWins(path, () => now)
    assert.equal(restored.overall()[0].wins, 5)
    restored.close()
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
})
test('étoiles du podium pour une seule manche et priorité absolue au skin du classement', () => {
  const r = simulation()
  const p = finish(r)
  const podium = p.order.slice(0, 3).map((id) => r.drivers[id].name)
  const grid = run(r, 7)
  for (let place = 1; place <= 3; place++) {
    const id = r.drivers.findIndex((d) => d.name === podium[place - 1])
    assert.equal(grid.medals[id], place)
    assert.equal(skinFor(grid.ranks[id], place), ['royal', 'volta', 'lagoon'][place - 1])
  }
  assert.equal(skinFor(0, 1), 'aurore')
  assert.equal(skinFor(2, 1), 'chrome')
  assert.equal(skinFor(3, 2), 'bronze')
  for (let i = 4; i <= 10; i++) assert.equal(skinFor(i, 3), 'legend')
  r.control({ type: 'density', count: 100 })
  assert.equal(Object.keys(r.snapshot().medals).length, 3)
  run(r, 4)
  r.control({ type: 'restart' })
  assert.deepEqual(r.snapshot().medals, {})
  assert.equal(r.snapshot().global.length, 1)
})
test('une arrivée par champion du top 3 et par session, distinction avec un bot homonyme', () => {
  const board = new DailyWins()
  for (const n of ['Van', 'Lys', 'Max', 'zoe.bzh']) board.award(pilot(n))
  board.award(pilot('zoe.bzh', true))
  const r = simulation(board, 200)
  run(r, 4)
  const previous = r.drivers.findIndex((d) => d.bot && d.name === 'zoe.bzh')
  assert.equal(r.snapshot().ranks[previous], 1)
  assert.equal(chat(r, '!play', 'zoe.bzh'), undefined)
  const s = r.snapshot(),
    id = r.drivers.findIndex((d) => d.name === 'zoe.bzh')
  assert.equal(id, previous)
  assert.equal(s.ranks[id], 2)
  assert.equal(s.welcome?.id, id)
  assert.equal(s.camera.shot?.kind, 'welcome')
  assert.equal(run(r, 4).welcome, null)
  chat(r, '!play', 'ZOE.BZH')
  assert.equal(r.snapshot().welcome, null)
  assert.equal(r.control({ type: 'arrival', name: 'zoe.bzh' }), undefined)
  assert.equal(r.snapshot().welcome?.rank, 2)
  run(r, 4)
  chat(r, '!play', 'Van')
  assert.equal(r.snapshot().welcome, null)
  assert.ok(r.control({ type: 'arrival', name: 'Van' }))
})
