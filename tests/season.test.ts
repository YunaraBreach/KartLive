import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Race } from '../server/race'
import { DailyWins } from '../server/daily'
import { openDailyWins } from '../server/dailyFile'
import { RaceItems, type Kart } from '../server/items'
import { boxes, timing } from '../shared/items'
import { eventKinds, type EventKind } from '../shared/events'
import { validControl } from '../shared/protocol'

function seed(value = 43642) {
  return () => (value = (value * 16807) % 2147483647) / 2147483647
}
function run(r: Race, count: number) {
  for (let i = 0; i < count; i++) r.step()
  return r.snapshot()
}
function finish(r: Race) {
  for (let i = 0; i < 220; i++) {
    const s = run(r, 30)
    if (s.stage === 'podium') return s
  }
  throw Error('Course bloquée')
}
function nextGrid(r: Race) {
  const s = finish(r)
  return run(r, Math.round(s.remaining * 30))
}
function eventRace(next: EventKind | null) {
  const board = new DailyWins()
  board.season = { completed: 4, next, podium: [] }
  return new Race('live', seed(), board)
}
function play(r: Race, name: string, tiktokId?: string) {
  return r.control({ type: 'chat', command: '!play', name, ...(tiktokId ? { tiktokId } : {}) })
}
test('les arrivées 4 et 9 préparent les manches spéciales, sans relancer le tirage', () => {
  const race = new Race('live', seed())
  for (let n = 1; n <= 10; n++) {
    const s = race.snapshot()
    assert.equal(s.raceNumber, n)
    if (n % 5 === 0) assert.ok(s.event && eventKinds.includes(s.event))
    else assert.equal(s.event, null)
    race.control({ type: 'restart' })
    assert.equal(race.snapshot().event, s.event)
    assert.equal(race.snapshot().raceNumber, n)
    nextGrid(race)
  }
  assert.equal(race.snapshot().event, null)
})
test('un Grand Prix compte double au général et au quotidien, avec une seule victoire réelle', () => {
  const race = eventRace('grandPrix')
  for (let i = 0; i < 30; i++) play(race, 'P' + i)
  const s = finish(race)
  const winner = s.order[0]
  assert.deepEqual(race.profiles()[winner], {
    races: 1,
    victories: 1,
    podiums: 1,
    points: 2,
    best: 1,
    idle: 0,
  })
  assert.equal(s.daily[0].wins, 2)
  assert.equal(s.global[0].wins, 2)
  assert.equal(race.profiles()[s.order[1]].points, 0)
  assert.equal(race.profiles()[s.order[3]].podiums, 0)
  assert.equal(run(race, 210).event, null)
})
test('inactivité Live, trois manches sans interaction, retour au podium et remplacement', () => {
  const race = new Race('live', seed())
  for (let i = 0; i < 33; i++) play(race, 'P' + i)
  nextGrid(race)
  assert.equal(race.profiles()[0].idle, 0)
  nextGrid(race)
  assert.equal(race.profiles()[0].idle, 1)
  race.control({ type: 'pause' })
  run(race, 300)
  race.control({ type: 'restart' })
  assert.equal(race.profiles()[0].idle, 1)
  nextGrid(race)
  run(race, 200)
  assert.equal(race.profiles()[0].idle, 2)
  assert.equal(race.control({ type: 'gift', gift: 'rose', name: 'P1' }), undefined)
  assert.equal(race.control({ type: 'chat', command: '!me', name: 'P2' }), undefined)
  const podium = finish(race)
  assert.equal(race.drivers.length, 33)
  assert.equal(race.profiles()[0].idle, 3)
  play(race, 'P3')
  play(race, 'Lisa', '999')
  run(race, Math.round(podium.remaining * 30))
  assert.equal(race.drivers.length, 30)
  assert.equal(race.drivers.filter((d) => d.bot).length, 26)
  assert.deepEqual(
    race.drivers.filter((d) => !d.bot).map((d) => d.name),
    ['P1', 'P2', 'P3', 'Lisa'],
  )
  assert.equal(play(race, 'P0'), undefined)
  const id = race.drivers.findIndex((d) => d.name === 'P0')
  assert.equal(race.profiles()[id].races, 4)
  assert.equal(race.profiles()[id].idle, 0)
})
test('SQLite, import unique, ID long, renommage, podium, reprise du tirage et changement de jour', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kl-profiles-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const legacy = join(dir, 'daily.json')
  let now = Date.parse('2027-01-01T22:59:58Z')
  const before = JSON.stringify({ day: '2027-01-01', entries: [{ name: 'Ada', bot: false, wins: 5 }] })
  writeFileSync(legacy, before)
  const open = () => openDailyWins(legacy, () => now)
  const board = open()
  const tiktokId = '7890123456789012345'
  const ada = { name: 'Ada', bot: false, color: 1, tiktokId }
  const fox = { name: 'fox', bot: false, color: 2, tiktokId: '7890123456789012346' }
  board.finish([ada, fox], null)
  board.finish([fox, ada], null)
  board.finish([ada, fox], null)
  board.finish([ada, fox], 'blackout')
  board.close()
  assert.equal(readFileSync(legacy, 'utf8'), before)
  assert.equal(readFileSync(join(dir, 'kartlive.sqlite')).subarray(0, 15).toString(), 'SQLite format 3')
  const r = new Race('live', seed(), open())
  assert.equal(r.snapshot().raceNumber, 5)
  assert.equal(r.snapshot().event, 'blackout')
  assert.equal(play(r, 'Ada2', tiktokId), undefined)
  assert.equal(r.snapshot().medals[0], 1)
  assert.equal(r.snapshot().ranks[0], 2)
  assert.equal(r.snapshot().daily[1].name, 'Ada2')
  const motion = r.snapshot().motion
  assert.equal(play(r, 'New', tiktokId), undefined)
  assert.deepEqual(r.snapshot().motion, motion)
  assert.equal(r.drivers[0].name, 'New')
  assert.equal(r.drivers.filter((d) => !d.bot).length, 1)
  assert.equal(r.profiles()[0].victories, 3)
  assert.equal(r.profiles()[0].races, 4)
  assert.ok(play(r, 'New', fox.tiktokId))
  assert.equal(play(r, 'Ada', fox.tiktokId), undefined)
  assert.equal(r.profiles()[1].victories, 1)
  assert.equal(r.snapshot().medals[1], 2)
  assert.equal(r.snapshot().ranks[1], 3)
  run(r, 120)
  assert.ok(r.control({ type: 'chat', name: 'New', command: '!me' }))
  assert.ok(r.control({ type: 'gift', name: 'New', gift: 'rose', tiktokId: fox.tiktokId }))
  assert.equal(r.control({ type: 'gift', name: 'New', gift: 'rose', tiktokId }), undefined)
  r.close()
  now += 3000
  const loaded = open()
  assert.equal(loaded.overall()[0].wins, 5)
  assert.equal(loaded.overall()[1].name, 'New')
  assert.equal(loaded.stats(ada).podiums, 4)
  assert.deepEqual(loaded.leaders(), [])
  loaded.close()
  for (const id of [null, '', '1e9', 123, '0'.repeat(33)])
    assert.equal(validControl({ type: 'chat', command: '!play', name: 'Ada', tiktokId: id }), false)
})
test('HyperSpeed double la progression libre, le verglas réduit l’adhérence', () => {
  const normal = eventRace(null),
    fast = eventRace('hyper'),
    ice = eventRace('ice')
  const initial = normal.snapshot()
  const id = initial.order[0]
  const advance = (r: Race) => run(r, 91).motion[id][0] - initial.motion[id][0]
  assert.ok(Math.abs(advance(fast) - 2 * advance(normal)) < 0.000003)
  advance(ice)
  assert.notDeepEqual(run(ice, 120).motion, run(normal, 120).motion)
  assert.ok(finish(fast).elapsed < finish(normal).elapsed)
})
test('Chaos triple uniquement la fréquence des bombes et missiles pour chaque taille de grille', () => {
  for (const count of [30, 100, 200])
    for (const kind of ['bomb', 'missile', 'invisible']) {
      const items = new RaceItems(undefined, count, 1, true)
      const i = boxes.findIndex((b) => b[2] === kind)
      const [p, offset] = boxes[i]
      const car = { id: 1, progress: p + 0.001, offset } as Kart
      assert.equal(items.collect(car, p - 0.001, 5, [0, 1]), kind)
      const delay = (count === 30 ? 8 : count === 100 ? 7 : 6) / (kind === 'invisible' ? 1 : 3)
      assert.equal(items.snapshot(5 + delay - 0.01).boxes[i], false)
      assert.equal(items.snapshot(5 + delay).boxes[i], true)
    }
})
test('Apocalypse, préavis et pause, impact local, protections et saut', () => {
  const r = eventRace('apocalypse')
  const s = run(r, 158)
  assert.ok(s.meteors.length > 0)
  assert.ok(s.meteors.every((m) => m.impact > s.elapsed + 1))
  r.control({ type: 'pause' })
  assert.deepEqual(run(r, 100), { ...s, paused: true })
  const cars = Array.from(
    { length: 6 },
    (_, id) => ({ id, progress: id === 5 ? 0.8 : 0.3, offset: 0, speed: 0.04 }) as Kart,
  )
  const items = new RaceItems()
  items.shield(1, 5)
  items.roadEffect('ramp', cars[2], 5)
  items.cast('star', 3, 5, [0, 1, 2, 3, 4, 5], cars)
  items.cast('giant', 4, 5, [0, 1, 2, 3, 4, 5], cars)
  items.explode({ at: 0.3, offset: 0, impact: 6 }, cars, 6)
  assert.equal(items.has(0, 'spin', 6), true)
  assert.equal(items.has(0, 'spin', 6 + timing.spin), false)
  assert.equal(items.has(1, 'shield', 6), false)
  for (const d of cars.slice(1)) assert.equal(d.speed, 0.04)
})
