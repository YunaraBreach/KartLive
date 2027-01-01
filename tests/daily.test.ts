import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DailyWins } from '../server/daily'
import { openDailyWins } from '../server/dailyFile'
import { RaceItems } from '../server/items'
import { Race } from '../server/race'
import { densities, laps, tick } from '../shared/protocol'
import { boxes, bonusRules } from '../shared/items'

const driver = (name: string, bot = false) => ({ name, bot, color: 0 })
const random =
  (seed = 205631) =>
  () =>
    (seed = (seed * 16807) % 2147483647) / 2147483647

test('les trois meilleurs scores restent visibles et les ex æquo sont départagés par la dernière victoire', () => {
  const board = new DailyWins()
  assert.deepEqual(board.leaders(), [])
  for (const name of ['Cam', 'Sky', 'Riko', 'Milo', 'cam', 'Sky']) board.award(driver(name))
  const before = board.leaders()
  assert.deepEqual(
    before.map((e) => [e.name, e.wins]),
    [
      ['Sky', 2],
      ['cam', 2],
      ['Milo', 1],
    ],
  )
  assert.equal(board.award(driver('Riko')), 2)
  assert.equal(board.award(driver('CAM')), 3)
  assert.deepEqual(
    board.leaders().map((e) => [e.name, e.wins]),
    [
      ['CAM', 3],
      ['Riko', 2],
      ['Sky', 2],
    ],
  )
  assert.equal(before[1].wins, 2)
})

test('un joueur inscrit sous le pseudo d’un bot ne reprend pas ses victoires', () => {
  const board = new DailyWins()
  board.award(driver('Milo', true))
  board.award(driver('Milo', true))
  assert.equal(board.award(driver('Milo')), 1)
  assert.deepEqual(
    board.leaders().map((e) => [e.bot, e.wins]),
    [
      [true, 2],
      [false, 1],
    ],
  )
})

test('les anciens scores des bots Live suivent leur nouveau pseudo sans toucher aux homonymes', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'kartlive-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const file = join(root, 'daily.json')
  const open = () => openDailyWins(file, () => Date.parse('2026-12-30T12:00:00Z'))
  const entries = [
    { name: 'Nox', bot: true, wins: 4 },
    { name: 'Nox', bot: false, wins: 3 },
    { name: 'Nox1', bot: true, wins: 2 },
  ]
  writeFileSync(file, JSON.stringify({ day: '2026-12-30', entries, global: entries }))
  const board = open()
  const renamed = [{ name: 'nox_7', bot: true, wins: 4 }, ...entries.slice(1)]
  assert.deepEqual(board.leaders(), renamed)
  assert.deepEqual(board.overall(), renamed)
  assert.equal(board.award(driver('nox_7', true)), 5)
  board.close()
  const restored = open()
  assert.deepEqual(restored.overall(), board.overall())
  assert.deepEqual(restored.leaders(), board.leaders())
  restored.close()
})

test('le fichier conserve tous les scores entre deux démarrages, y compris hors du top 3', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'kartlive-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const file = join(root, 'local', 'daily.json')
  let time = Date.parse('2026-12-30T22:59:59Z')
  const open = () => openDailyWins(file, () => time)
  const before = open()
  for (const name of ['Cam', 'Sky', 'Riko', 'Milo']) before.award(driver(name))
  before.close()
  const after = open()
  assert.deepEqual(after.leaders(), before.leaders())
  assert.equal(after.award(driver('Cam')), 2)
  after.close()
  const restored = open()
  assert.equal(restored.leaders()[0].wins, 2)
  time += 1000
  assert.deepEqual(restored.leaders(), [])
  assert.equal(restored.award(driver('Cam')), 1)
  restored.close()
})

test('à minuit à Paris, le compteur repart à zéro même en pause ou en heure d’été', () => {
  for (const stamp of ['2026-12-30T22:59:59.999Z', '2026-07-14T21:59:59.999Z']) {
    let now = Date.parse(stamp)
    const board = new DailyWins(() => now)
    const r = new Race(30, random(), board)
    board.award(driver('Cam'))
    r.control({ type: 'pause' })
    assert.equal(r.snapshot().daily[0].wins, 1)
    now++
    assert.deepEqual(r.snapshot().daily, [])
    assert.equal(board.award(driver('Cam')), 1)
  }
})

test('une seule victoire au quatrième tour, aucune pendant les relances, les pauses ou le podium', () => {
  const r = new Race(30, random())
  assert.equal(laps, 4)
  const advance = (steps: number) => {
    for (let i = 0; i < steps; i++) r.step()
    return r.snapshot()
  }
  for (let round = 0; round < 2; round++) {
    let s = advance(3 / tick)
    assert.equal(s.stage, 'race')
    assert.match(s.activity[0].message, /4 tours/)
    for (let i = 0; i < 140 && s.motion[s.order[0]][0] < 3; i++) s = advance(1 / tick)
    assert.equal(s.stage, 'race')
    assert.ok(s.motion[s.order[0]][0] >= 3)
    assert.deepEqual(s.daily, [])
    if (!round) r.control({ type: 'restart' })
  }
  let s = r.snapshot()
  for (let i = 0; i < 60 && s.stage === 'race'; i++) s = advance(1 / tick)
  assert.equal(s.stage, 'podium')
  assert.ok(s.motion[s.order[0]][0] >= 4)
  assert.deepEqual(s.daily, [
    { name: r.drivers[s.order[0]].name, bot: r.drivers[s.order[0]].bot, wins: 1 },
  ])
  r.control({ type: 'pause' })
  assert.deepEqual(advance(12 / tick).daily, s.daily)
  r.control({ type: 'resume' })
  assert.deepEqual(advance(7 / tick).daily, s.daily)
  r.control({ type: 'layout', value: 'bay' })
  r.control({ type: 'density', count: 200 })
  assert.deepEqual(r.snapshot().daily, s.daily)
})

test('sur cinq manches, chaque turbo est présent trois fois sans modifier les autres objets', () => {
  const turbos = boxes.flatMap((b, i) => (b[2] === 'turbo' ? [i] : []))
  assert.equal(turbos.length, 16)
  for (const count of densities) {
    const uses = Array<number>(boxes.length).fill(0)
    const totals = []
    for (let round = 1; round <= 5; round++) {
      const items = new RaceItems(undefined, count, round)
      const ready = items.snapshot(3).boxes
      assert.deepEqual(items.snapshot(120).boxes, ready)
      totals.push(turbos.filter((i) => ready[i]).length)
      for (const i of turbos) if (ready[i]) uses[i]++
      boxes.forEach(([, , kind, group], i) => {
        if (kind !== 'turbo') assert.equal(ready[i], !group || group <= bonusRules(count).copies)
      })
    }
    assert.deepEqual(totals, [10, 9, 10, 9, 10])
    for (const i of turbos) assert.equal(uses[i], 3)
  }
})
