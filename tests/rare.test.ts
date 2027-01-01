import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Director } from '../server/director'
import { RaceItems, type Kart } from '../server/items'
import { Race } from '../server/race'
import { gridFor, trackFor } from '../shared/courses'
import { firstEligible, rareKinds, timing } from '../shared/items'
import { densities, laps, validControl } from '../shared/protocol'

function field(count = 30) {
  const order = Array.from({ length: count }, (_, id) => id)
  const lane = (gridFor(count).lanes - 1) / 2
  const cars = order.map((id): Kart => ({
    id,
    progress: 0.4 - id * 0.001,
    lane,
    previousLane: lane,
    offset: 0,
    speed: 0.04,
    pace: 0.04,
    phase: 0,
    turboUntil: 0,
    slowUntil: 0,
    changeAfter: 0,
    setback: 0,
    boostReady: 0,
    roseReady: 0,
  }))
  const items = new RaceItems(trackFor('city'), count)
  function roll(value: number, t = 6) {
    items.rollRare(t, order, cars, laps, [], () => value)
    return items.snapshot(t).rare
  }
  function take(id: number, t = 7, offset = 0) {
    const drop = items.snapshot(t).rare
    assert.ok(drop)
    const car = cars[id]
    car.offset = drop.offset + offset
    car.progress = drop.at + 0.002
    return items.collectRare(car, drop.at - 0.002, t, order, cars, laps)
  }
  return { order, cars, items, roll, take }
}

test('mêmes chances par tour pour 30, 100 et 200 pilotes', () => {
  for (const count of densities) {
    const draws = { giant: 0, star: 0, leaderBomb: 0, empty: 0 }
    for (let i = 0; i < 100; i++) {
      const drop = field(count).roll((i + 0.5) / 100)
      draws[drop?.kind ?? 'empty']++
    }
    assert.deepEqual(draws, { giant: 12, star: 10, leaderBomb: 2, empty: 76 })
  }
})

test('un tirage global par tour du premier, y compris si aucun objet ne sort', () => {
  const { cars, roll, take } = field()
  assert.equal(roll(0, 4), null)
  assert.equal(roll(0.9), null)
  assert.equal(roll(0), null)
  cars[0].progress = 1
  assert.equal(roll(0)?.kind, 'giant')
  assert.equal(take(29), 'giant')
  assert.equal(roll(0.2, 8), null)
  cars[0].progress = 2
  const drop = roll(0.15, 20)
  assert.equal(drop?.kind, 'star')
  cars[0].progress = 1.99
  assert.deepEqual(roll(0.23, 21), drop)
  cars[0].progress = 3
  assert.equal(roll(0.23, 40)?.kind, 'leaderBomb')
  cars[0].progress = 3.71
  assert.equal(roll(0, 54), null)
})

test('Géant et Étoile vérifient le dernier quart au contact, même après un dépassement', () => {
  for (const count of densities) {
    for (const kind of ['giant', 'star'] as const) {
      const { order, cars, items, roll, take } = field(count)
      const cut = firstEligible(kind, count)
      assert.equal(cut, count === 30 ? 22 : count === 100 ? 75 : 150)
      const drop = roll(kind === 'giant' ? 0 : 0.12)
      assert.equal(drop?.kind, kind)
      // Le pilote qui sort du dernier quart ne peut plus prendre l’objet.
      order[cut] = cut - 1
      order[cut - 1] = cut
      assert.equal(take(cut), undefined)
      assert.equal(take(cut - 1, 7, 10), undefined)
      items.roadEffect('ramp', cars[count - 1], 6)
      assert.equal(take(count - 1), undefined)
      assert.deepEqual(items.snapshot(7).rare, drop)
      assert.equal(take(cut - 1), kind)
      assert.equal(items.snapshot(7).rare, null)
      assert.equal(items.power(cut - 1, 7)?.kind, kind)
      assert.equal(items.power(cut - 1, 7 + timing[kind]), undefined)
      assert.ok(items.cast(kind, cut - 1, 16, order, cars))
      assert.equal(items.cast(kind, 0, 16, order, cars), undefined)
    }
  }
})

test('la bombe gratuite vise le premier au ramassage et partage la recharge du missile', () => {
  const { order, cars, items, roll, take } = field()
  assert.equal(roll(0.23)?.kind, 'leaderBomb')
  assert.equal(take(0), undefined)
  assert.equal(take(1), 'leaderBomb')
  const hit = 7 + timing.flight
  order[0] = 2
  order[2] = 0
  assert.equal(items.update(hit - 0.01, cars), undefined)
  assert.deepEqual(items.update(hit, cars), { id: 0, blocked: false })
  assert.equal(cars[0].speed, 0)
  assert.equal(items.has(0, 'freeze', hit + 1.49), true)
  assert.equal(items.has(0, 'freeze', hit + 1.5), false)
  items.update(12, cars)
  assert.ok(items.cast('shell', 1, 16, order, cars))
  assert.equal(items.cast('shell', 1, 17, order, cars), undefined)
})

test('les protections à l’impact arrêtent la bombe sans figer le leader', () => {
  for (const protection of ['shield', 'invisible', 'giant', 'star'] as const) {
    const { order, cars, items, roll, take } = field()
    roll(0.22)
    take(4)
    if (protection === 'shield') items.shield(0, 8)
    else if (protection === 'invisible') items.activate('invisible', cars[0], 8, order)
    else items.cast(protection, 0, 8, order, cars)
    assert.deepEqual(items.update(10, cars), { id: 0, blocked: true })
    assert.equal(items.leaderAttack?.protection, protection)
    assert.equal(items.has(0, 'freeze', 10), false)
    assert.equal(items.has(0, 'shield', 10), false)
  }
})

test('un ramassage refusé laisse le bonus au suivant et le chat ne peut pas le forcer', () => {
  const { order, cars, items, roll, take } = field()
  const drop = roll(0)
  items.cast('star', 29, 6, order, cars)
  assert.equal(take(29), undefined)
  assert.deepEqual(items.snapshot(7).rare, drop)
  assert.equal(take(28), 'giant')
  for (const kind of rareKinds) {
    assert.equal(validControl({ type: 'pickup', kind, name: 'Cam' }), false)
    assert.equal(validControl({ type: 'chat', command: '!' + kind, name: 'Cam' }), false)
  }
  assert.equal(validControl({ type: 'gift', gift: 'leaderBomb', name: 'Cam' }), false)
})

test('la caméra donne la priorité aux commandes et cadeaux sur les bonus gratuits', () => {
  const d = new Director()
  const shot = () => d.state('race', [], 0).shot
  d.onRare(7, 25, 'star')
  assert.equal(shot()?.fromTrack, true)
  d.onSteer(8, 2)
  d.onRare(9, 0, 'leaderBomb')
  assert.equal(shot()?.kind, 'steer')
  d.onGift(10, 4, 'giant')
  d.onRare(11, 29, 'star')
  assert.equal(shot()?.id, 4)
})

test('le serveur diffuse le bonus de piste, le fige en pause et le retire au ramassage', () => {
  let seed = 5
  const race = new Race(30, () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const step = () => {
    race.step()
    return race.snapshot()
  }
  let frame = step()
  while (!frame.rare && frame.stage !== 'podium') frame = step()
  const drop = frame.rare
  assert.ok(drop)
  race.control({ type: 'pause' })
  assert.deepEqual(step().rare, drop)
  race.control({ type: 'resume' })
  let previous = frame
  while (frame.rare && frame.stage === 'race') {
    previous = frame
    frame = step()
  }
  const who = frame.camera.shot
  assert.ok(who?.fromTrack)
  assert.equal(who.kind, drop.kind)
  assert.ok(previous.order.indexOf(who.id) >= firstEligible(drop.kind, 30))
  assert.equal(frame.rare, null)
  assert.equal(frame.items.powers[who.id]?.kind, drop.kind)
  race.control({ type: 'restart' })
  assert.equal(race.snapshot().rare, null)
  assert.deepEqual(race.snapshot().items.powers, {})
})
