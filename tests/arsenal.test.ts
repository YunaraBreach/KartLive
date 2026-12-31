import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../server/race'
import { RaceItems, type Kart } from '../server/items'
import { advanceShot, contact, radius, rollSpeed, wallFraction } from '../server/projectiles'
import { trackFor, world, layouts } from '../shared/courses'
import { boxes, bonuses, timing, type Bonus } from '../shared/items'
import { tick, densities } from '../shared/protocol'

const track = trackFor('city')
function kart(id: number, distance = 0, offset = 0): Kart {
  return {
    id,
    progress: distance / track.length,
    offset,
    lane: 0,
    previousLane: 0,
    changeAfter: 0,
    speed: 0.04,
    pace: 0.04,
    phase: 0,
    turboUntil: 0,
    slowUntil: 0,
    boostReady: 0,
    roseReady: 0,
    setback: 0,
  }
}
function pick(items: RaceItems, kind: Bonus, car: Kart, t: number, order: number[]) {
  const [p, offset] = boxes.find((b) => b[2] === kind)!
  car.progress = p + 0.001
  car.offset = offset
  return items.collect(car, p - 0.001, t, order)
}
function move(items: RaceItems, cars: Kart[], t: number) {
  const before = items.positions(cars)
  items.update(t, cars)
  return items.moveShots(t, cars, before)
}

for (const count of densities) {
  test(count + ' karts, quantités et réapparitions des trois objets', () => {
    const expected = count === 200 ? 4 : count === 100 ? 3 : 2
    const delay = count === 200 ? 6 : count === 100 ? 7 : 8
    for (const kind of bonuses) {
      const items = new RaceItems(track, count)
      const available = (t: number) =>
        items.snapshot(t).boxes.filter((ready, i) => ready && boxes[i][2] === kind).length
      assert.equal(available(2.5), kind === 'invisible' ? expected : 0)
      assert.equal(available(3), expected)
      assert.equal(pick(items, kind, kart(1), 5, [0, 1]), kind)
      assert.equal(available(5 + delay - 0.01), expected - 1)
      assert.equal(available(5 + delay), expected)
    }
  })
}

test('la bombe traverse plusieurs karts, même côte à côte, une fois chacun, puis éclate au mur', () => {
  const items = new RaceItems(track, 200)
  const cars = [kart(0), kart(1, 52, -7), kart(2, 52, 7), kart(3, 130), kart(4, 110, 30), kart(5, 186)]
  const order = [5, 3, 4, 1, 2, 0]
  assert.equal(items.activate('invisible', cars[3], 1, order), undefined)
  items.activate('bomb', cars[0], 1, order)
  const initial = items.snapshot(1).items.shots[0]
  const victims: number[] = []
  for (let i = 1; i < 100; i++) {
    const t = 1 + i * tick
    for (const hit of move(items, cars, t)) victims.push(hit.victim)
    const s = items.snapshot(t).items.shots[0]
    assert.equal(s.angle, initial.angle)
    assert.ok(Math.abs(s.x - initial.x) < 1e-6)
    if (s.end) {
      assert.equal(s.end.reason, 'wall')
      assert.deepEqual(s.hits, [1, 2, 5])
      assert.deepEqual(s.dodges, [3])
      assert.ok(s.y < 200)
      move(items, cars, t + timing.blast + 0.01)
      assert.equal(items.shots.length, 0)
      break
    }
    assert.ok(Math.abs(s.y - (initial.y - i * tick * rollSpeed)) < 1e-6)
  }
  assert.equal(items.shots.length, 0)
  assert.deepEqual(victims, [1, 2, 5])
  assert.deepEqual(initial.hits, [])
  assert.deepEqual(initial.dodges, [])
  for (const id of [0, 3, 4]) assert.equal(cars[id].speed, 0.04)
  assert.ok(cars[5].speed < 0.04)
})

test('trajectoire sans expiration, arrêt sur le premier bord de chaque tracé, même en diagonale', () => {
  for (const layout of layouts) {
    const road = trackFor(layout)
    for (let i = 0; i < 48; i++) {
      const items = new RaceItems(road, 100)
      const driver = kart(0, 0, ((i % 3) - 1) * world.laneLimit)
      driver.progress = i / 48
      items.activate('bomb', driver, 2, [0])
      const first = items.shots[0]
      let p = first
      const dx = Math.cos(p.angle),
        dy = Math.sin(p.angle)
      const distance = wallFraction(road, first, dx * 1600, dy * 1600) * 1600
      assert.ok(distance > 0 && distance < 1600)
      const pos = items.positions([driver])
      // A late clock value must never expire a bomb in open space.
      for (let j = 0; j < 150 && !p.end; j++)
        p = advanceShot(p, 3600 + j * tick, road, pos, pos, () => false)
      assert.equal(p.end?.reason, 'wall')
      assert.ok(Math.abs(p.x - first.x - dx * distance) < 0.001)
      assert.ok(Math.abs(p.y - first.y - dy * distance) < 0.001)
    }
    const a = road.locate(0)
    assert.ok(Math.abs(wallFraction(road, a, 900, 0) * 900 - (world.road / 2 - radius)) < 0.01)
  }
})

test('collision continue entre deux images, limitée à la portion avant le mur', () => {
  const p = { x: 0, y: 0 }
  const a = { x: 10, y: -10 },
    b = { x: 10, y: 10 }
  assert.equal(contact(p, 20, 0, a, b, 1, 1), true)
  assert.equal(contact(p, 20, 0, a, b, 1, 0.4), false)
})

test('le missile verrouille le rang précédent, même si les places changent. Le premier laisse le bonus en piste', () => {
  const items = new RaceItems(track, 30)
  const cars = [kart(0, 60), kart(1, 130), kart(2)]
  const order = [1, 0, 2]
  assert.equal(pick(items, 'missile', kart(1), 3, order), undefined)
  assert.ok(items.snapshot(3).boxes[boxes.findIndex((b) => b[2] === 'missile')])
  assert.equal(items.activate('missile', cars[2], 4, order), undefined)
  order.reverse()
  assert.equal(items.shots[0].target, 0)
  for (let i = 1; i <= 29; i++) move(items, cars, 4 + i * tick)
  assert.deepEqual(items.shots[0].hits, [0])
  assert.equal(items.shots[0].end?.reason, 'impact')
  assert.equal(items.has(0, 'spin', 5), true)
  assert.equal(cars[1].speed, 0.04)
  assert.equal(cars[2].speed, 0.04)
  assert.equal(items.has(0, 'spin', 6), false)
})

test('l’invisibilité annule un missile déjà en vol, interdit le verrouillage pendant 8 s, puis expire', () => {
  const items = new RaceItems(track, 30),
    cars = [kart(0, 178), kart(1)]
  const order = [0, 1]
  items.activate('missile', cars[1], 1, order)
  for (let i = 1; i <= 24; i++) move(items, cars, 1 + i * tick)
  const flying = items.shots[0]
  assert.ok(flying.y < world.startY)
  assert.equal(flying.end, undefined)
  items.activate('invisible', cars[0], 2, order)
  assert.equal(items.shots[0].end?.reason, 'evaded')
  assert.equal(flying.end, undefined)
  for (let i = 1; i <= 60; i++) move(items, cars, 2 + i * tick)
  assert.equal(cars[0].speed, 0.04)
  assert.equal(items.has(0, 'spin', 3), false)
  assert.ok(items.activate('missile', cars[1], 9.99, order))
  assert.equal(items.activate('missile', cars[1], 10, order), undefined)
  assert.equal(items.shots[0].target, 0)
})

test('le missile ne traverse pas le terre-plein pour atteindre sa cible', () => {
  const items = new RaceItems(track)
  const cars = [kart(0, track.length * 0.5), kart(1)]
  items.activate('missile', cars[1], 1, [0, 1])
  for (let i = 1; i <= 60 && !items.shots[0].end; i++) move(items, cars, 1 + i * tick)
  assert.equal(items.shots[0].end?.reason, 'wall')
  assert.deepEqual(items.shots[0].hits, [])
})

test('la régie simule un ramassage, sans tir via le chat, pause et relance cohérentes', () => {
  let seed = 205633
  const race = new Race(100, () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const fire = { type: 'pickup', name: 'Cam', kind: 'bomb' }
  assert.ok(race.control(fire))
  for (let i = 0; i < 115; i++) race.step()
  assert.ok(race.control({ ...fire, kind: 'swap' }))
  assert.ok(race.control({ ...fire, name: race.drivers.find((d) => d.bot)!.name }))
  assert.ok(race.control({ type: 'chat', command: '!bomb', name: 'Cam' }))
  assert.equal(race.control(fire), undefined)
  assert.ok(race.control(fire))
  assert.equal(race.snapshot().camera.shot?.kind, 'bomb')
  race.control({ type: 'pause' })
  assert.ok(race.control({ ...fire, kind: 'invisible' }))
  const frozen = race.snapshot()
  for (let i = 0; i < 90; i++) race.step()
  assert.deepEqual(race.snapshot(), frozen)
  race.control({ type: 'resume' })
  race.step()
  assert.notDeepEqual(race.snapshot().items.shots, frozen.items.shots)
  race.control({ type: 'restart' })
  assert.deepEqual(race.snapshot().items.shots, [])
  assert.deepEqual(race.snapshot().items.active, {})
})
