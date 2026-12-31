import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../server/race'
import { RaceItems, type Kart } from '../server/items'
import { trackFor } from '../shared/courses'
import { boxes, giantScale, powers, powerAt, timing } from '../shared/items'
import { densities, laps, tick, type Density } from '../shared/protocol'
import { hueFrame, spectrum } from '../src/game/powerFX'

function makeRace(count: Density = 30, seed = 205633) {
  const race = new Race(count, () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  race.control({ type: 'layout', value: 'city' })
  race.control({ type: 'weather', value: 'clear' })
  return race
}
function run(race: Race, seconds: number) {
  for (let i = 0; i < Math.round(seconds / tick); i++) race.step()
  return race.snapshot()
}

const city = trackFor('city')
function kart(id: number): Kart {
  return {
    id,
    pace: 0.04,
    speed: 0.04,
    phase: 0,
    progress: 1 - (id * 10) / city.length,
    offset: 0,
    lane: 0,
    previousLane: 0,
    changeAfter: 0,
    setback: 0,
    turboUntil: 0,
    slowUntil: 0,
    boostReady: 0,
    roseReady: 0,
  }
}

for (const kind of powers) {
  test(
    kind + ' protège des pièges, chocs, bombes, missiles et carapaces sans dépenser le bouclier',
    () => {
      const items = new RaceItems(city, 30),
        cars = [kart(0), kart(1)],
        order = [0, 1]
      const [a, b] = cars
      const pickup = (name: 'shield' | 'trap', t: number) => {
        const [p, offset] = boxes.find((box) => box[2] === name)!
        a.progress = p + 0.001
        a.offset = offset
        return items.collect(a, p - 0.001, t, order)
      }
      assert.equal(pickup('shield', 3.4), 'shield')
      a.progress = 1
      a.offset = 0
      assert.equal(items.activate('missile', b, 3.8, order), undefined)
      assert.equal(items.cast('shell', 1, 3.9, order, cars), undefined)
      const previous = items.snapshot(3.9)
      assert.equal(items.cast(kind, 0, 4, order, cars), undefined)
      assert.equal(items.shots[0].end?.reason, 'evaded')
      assert.equal(previous.items.shots[0].end, undefined)
      assert.equal(items.activate('missile', b, 4.1, order), 'Cible invincible')
      assert.equal(items.activate('bomb', b, 4.1, order), undefined)
      items.moveShots(4.1 + tick, cars, items.positions(cars))
      assert.deepEqual(items.shots.find((s) => s.kind === 'bomb')?.dodges, [0])
      assert.equal(items.has(0, 'spin', 4.2), false)
      assert.equal(pickup('trap', 4.3), 'block')
      assert.equal(items.has(0, 'jump', 4.3), false)
      b.speed = 0.08
      items.bump(b, a, 4.5)
      assert.equal(a.speed, 0.04)
      assert.equal(b.speed, 0.08)
      const impact = items.update(3.9 + timing.flight, cars)
      assert.equal(impact?.blocked, true)
      assert.equal(items.has(0, 'freeze', 6.4), false)
      assert.equal(items.has(0, 'shield', 6.4), true)
      assert.equal(items.power(0, 4 + timing[kind]), undefined)
      assert.equal(pickup('trap', 4 + timing[kind]), 'jump')
    },
  )
  test(
    kind + ' laisse l’échange royal déplacer le leader sans donner son pouvoir au nouveau premier',
    () => {
      const items = new RaceItems(),
        cars = [kart(0), kart(1)],
        order = [0, 1]
      const first = cars[0].progress
      assert.equal(items.cast(kind, 0, 4, order, cars), undefined)
      assert.equal(items.cast('swap', 1, 4.2, order, cars), undefined)
      assert.equal(cars[1].progress, first)
      assert.deepEqual(order, [1, 0])
      assert.equal(items.power(0, 4.3)?.kind, kind)
      assert.equal(items.power(1, 4.3), undefined)
      assert.equal(items.cast(kind, 1, 4.4, order, cars), undefined)
      assert.ok(items.cast(kind, 0, 4.4, order, cars))
    },
  )
  test(kind + ' ignore l’éclair et suit le temps de course avec pause et délai par pilote', () => {
    const r = makeRace()
    r.control({ type: 'chat', command: '!play', name: 'Lina' })
    const cast = { type: 'gift', gift: kind, name: 'Cam' }
    assert.ok(r.control(cast))
    run(r, 5)
    assert.ok(r.control(cast))
    run(r, 1)
    assert.equal(r.control(cast), undefined)
    const state = r.snapshot()
    assert.equal(state.camera.shot?.kind, kind)
    assert.equal(state.camera.shot?.id, 0)
    assert.equal(r.control({ type: 'chat', command: '!eclair', name: 'Lina' }), undefined)
    assert.notEqual(r.snapshot().motion[0][2], 2)
    assert.equal(r.snapshot().motion[2][2], 2)
    assert.equal(r.snapshot().camera.shot?.kind, kind)
    r.control({ type: 'pause' })
    const frozen = r.snapshot()
    assert.ok(r.control({ ...cast, name: 'Lina' }))
    assert.deepEqual(run(r, 10), frozen)
    r.control({ type: 'resume' })
    const active = run(r, timing[kind] - tick)
    assert.equal(powerAt(active.items, 0, active.elapsed)?.kind, kind)
    const end = run(r, tick)
    assert.equal(powerAt(end.items, 0, end.elapsed), undefined)
    assert.ok(r.control({ ...cast, gift: kind === 'giant' ? 'star' : 'giant' }))
    run(r, timing.powerDelay - timing[kind])
    assert.equal(r.control(cast), undefined)
    r.control({ type: 'restart' })
    assert.deepEqual(r.snapshot().items.powers, {})
  })
}

test('croissance progressive, +50 % pour le géant, +60 % pour l’étoile et retour à la taille initiale', () => {
  assert.equal(giantScale(0), 1)
  assert.ok(giantScale(0.12) > 1)
  assert.ok(giantScale(2) > 2)
  assert.equal(giantScale(timing.giant), 1)
  assert.equal(new Set(spectrum.map((_, i) => hueFrame(i / 12))).size, spectrum.length)
  const steps = powers.map((gift) => {
    const race = makeRace()
    const before = run(race, 7)
    assert.equal(race.control({ type: 'gift', gift, name: 'Cam' }), undefined)
    return run(race, tick).motion[0][0] - before.motion[0][0]
  })
  assert.ok(steps[1] > 0)
  const ref = makeRace(),
    start = run(ref, 7)
  const step = run(ref, tick).motion[0][0] - start.motion[0][0]
  assert.ok(Math.abs(steps[0] - 1.5 * step) < 0.000003)
  assert.ok(Math.abs(steps[1] - 1.6 * step) < 0.000003)
})

test('le géant traverse la ligne, écrase une seule fois par adversaire et épargne les autres pouvoirs', () => {
  const items = new RaceItems(city, 30),
    cars = [0, 1, 2, 3, 4, 5].map(kart)
  const order = [0, 1, 2, 3, 4, 5]
  for (const id of [0, 2, 3])
    assert.equal(items.cast(id === 2 ? 'star' : 'giant', id, 4, order, cars), undefined)
  cars[0].progress = 1 - 35 / city.length
  for (const car of cars.slice(1)) car.progress = 0
  cars[3].progress = -30 / city.length
  cars[4].offset = 45
  cars[5].offset = -7
  const original = items.snapshot(4)
  const before = items.positions(cars)
  cars[0].progress = 1 + 35 / city.length
  const after = items.positions(cars)
  items.crush(5, cars, before, after)
  assert.deepEqual(items.power(0, 5)?.hits, [1, 5])
  assert.deepEqual(original.items.powers[0].hits, [])
  assert.equal(cars[1].speed, 0.02)
  for (const j of [0, 2, 3, 4]) assert.equal(items.has(j, 'crush', 5), false)
  assert.equal(items.has(1, 'crush', 5 + timing.crush - tick), true)
  assert.equal(items.cast('star', 5, 5.1, order, cars), undefined)
  assert.equal(items.has(5, 'crush', 5.1), false)
  items.crush(8, cars, before, after)
  assert.equal(items.has(1, 'crush', 8), false)
  assert.equal(cars[1].speed, 0.02)
})

for (const n of densities)
  test(n + ' karts, écrasement en conditions de course et caméra manuelle conservée', () => {
    const race = makeRace(n)
    run(race, (n === 200 ? 931 : 349) * tick)
    race.control({ type: 'view', mode: 'wide' })
    assert.equal(race.control({ type: 'gift', gift: 'giant', name: 'Cam' }), undefined)
    const s = run(race, 5.95)
    const hits = s.items.powers[0].hits
    if (n !== 30) assert.ok(hits.length > 0)
    assert.equal(hits.length, new Set(hits).size)
    assert.equal(s.camera.shot, null)
    assert.equal(s.order.length, n)
    assert.ok(s.motion.flat().every(Number.isFinite))
  })

function finish(r: Race) {
  for (let i = 0; i < 140; i++) {
    const s = run(r, 1)
    if (s.stage === 'podium') return s
  }
  throw Error('Podium attendu')
}

test('la berline suit le vainqueur par identité, pour la manche suivante uniquement', () => {
  const race = makeRace()
  assert.equal(race.snapshot().champion, null)
  // Register the leader late, forcing a roster reorder on the next grid.
  let s = run(race, 45)
  while (s.motion[s.order[0]][0] < laps - 0.012 && s.stage === 'race') s = run(race, 0.1)
  const winner = race.drivers[s.order[0]]
  assert.ok(winner.bot)
  assert.equal(race.control({ type: 'chat', command: '!play', name: winner.name }), undefined)
  const podium = finish(race)
  assert.equal(race.drivers[podium.order[0]].name, winner.name)
  const grid = run(race, podium.remaining)
  assert.equal(grid.stage, 'grid')
  assert.notEqual(grid.champion, podium.order[0])
  assert.equal(race.drivers[grid.champion!].name, winner.name)
  race.control({ type: 'density', count: 100 })
  const start = run(race, 3)
  assert.equal(start.camera.shot?.kind, 'champion')
  assert.equal(start.camera.shot?.id, start.champion)
  assert.equal(race.drivers[start.champion!].name, winner.name)
  const next = finish(race)
  const newName = race.drivers[next.order[0]].name
  assert.notEqual(newName, winner.name)
  const third = run(race, next.remaining)
  assert.equal(race.drivers[third.champion!].name, newName)
  run(race, 4)
  race.control({ type: 'restart' })
  assert.equal(race.snapshot().champion, null)
})

test('un pilote reprenant le kart d’un bot vainqueur ne récupère pas sa récompense', () => {
  const race = makeRace()
  const podium = finish(race)
  const bot = race.drivers[podium.order[0]]
  assert.ok(bot.bot)
  run(race, podium.remaining)
  const join = (name: string) => race.control({ type: 'chat', command: '!play', name })
  assert.equal(join('Lina'), undefined)
  assert.equal(race.drivers[race.snapshot().champion!].name, bot.name)
  assert.equal(join(bot.name), undefined)
  assert.equal(race.snapshot().champion, null)
})
