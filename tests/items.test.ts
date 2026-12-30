import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../server/race'
import { RaceItems, type Kart } from '../server/items'
import { boxes, jumpPose, timing, type Pickup } from '../shared/items'
import { trackFor } from '../shared/courses'
import { laps, tick } from '../shared/protocol'
import { shellPoint } from '../src/game/itemFX'

function seeded(seed = 205633) {
  const r = new Race(100, () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  r.control({ type: 'layout', value: 'city' })
  r.control({ type: 'weather', value: 'clear' })
  r.control({ type: 'chat', command: '!play', name: 'Lina' })
  return r
}
function run(r: Race, seconds: number) {
  for (let i = 0; i < Math.round(seconds / tick); i++) r.step()
  return r.snapshot()
}
function kart(id: number): Kart {
  return {
    id,
    progress: 1 - id * 0.07,
    offset: id * 12,
    lane: id,
    previousLane: id,
    changeAfter: 0,
    speed: 0.04,
    pace: 0.04,
    phase: 0,
    turboUntil: 0,
    slowUntil: 0,
    boostReady: 0,
    roseReady: 0,
    setback: id * 0.07,
  }
}
function checkPickup(items: RaceItems, k: Kart, kind: Pickup, t: number, d = 0) {
  const [p, offset] = boxes.find((b) => b[2] === kind)!
  k.progress = 1 + p + 0.003
  k.offset = offset + d
  return items.collect(k, 1 + p - 0.001, t)
}

const swap = { type: 'gift', name: 'Cam', gift: 'swap' }
const shell = { type: 'gift', name: 'Lina', gift: 'shell' }

test('échange instantané des positions réelles, avec tour, voie et classement', () => {
  const r = seeded()
  const before = run(r, 22.4)
  const leader = before.order[0],
    slot = before.order.indexOf(0)
  assert.ok(slot > 0)
  const roster = r.drivers.slice()
  assert.equal(r.control(swap), undefined)
  const after = r.snapshot()
  assert.equal(after.order[0], 0)
  assert.equal(after.order[slot], leader)
  assert.equal(new Set(after.order).size, 100)
  assert.deepEqual(after.motion[0].slice(0, 2), before.motion[leader].slice(0, 2))
  assert.deepEqual(after.motion[leader].slice(0, 2), before.motion[0].slice(0, 2))
  assert.deepEqual(roster, r.drivers)
  assert.equal(after.camera.shot?.kind, 'swap')
  assert.equal(after.camera.shot?.id, 0)
  assert.equal(after.items.swap?.rank, slot + 1)
  assert.equal(before.items.usedSwap.length, 0)
  assert.ok(r.control(shell))
  const next = run(r, 0.1)
  assert.ok(next.motion[0][0] >= after.motion[0][0])
  assert.ok(next.motion[leader][0] >= after.motion[leader][0])
})

test('les cadeaux ne passent pas par le chat et un refus ne modifie aucun état', () => {
  const r = seeded()
  function refused(input: unknown) {
    const previous = r.snapshot()
    assert.ok(r.control(input))
    assert.deepEqual(r.snapshot(), previous)
  }
  refused(swap)
  run(r, 4)
  refused(shell)
  run(r, 6)
  refused({ ...swap, gift: 'anything' })
  refused({ ...swap, name: 'Invisible' })
  refused({ type: 'chat', command: '!swap', name: 'Cam' })
  refused({ type: 'chat', command: '!shell', name: 'Lina' })
  r.control({ type: 'pause' })
  refused(swap)
  r.control({ type: 'resume' })
  let s = r.snapshot()
  while (s.motion[s.order[0]][0] < laps - 0.29) s = run(r, 0.1)
  assert.equal(s.stage, 'race')
  refused(swap)
  refused(shell)
})

test('l’échange conserve les bonus, limite chaque pilote et protège les deux cibles', () => {
  const items = new RaceItems()
  const cars = [kart(0), kart(1), kart(2)]
  cars[1].turboUntil = 20
  const order = [0, 1, 2]
  assert.ok(items.cast('swap', 0, 8, order, cars))
  assert.equal(items.cast('swap', 1, 8, order, cars), undefined)
  assert.equal(cars[1].turboUntil, 20)
  assert.equal(cars[0].turboUntil, 0)
  assert.equal(cars[1].setback, 0)
  items.update(12, cars)
  assert.ok(items.cast('swap', 2, 12, order, cars))
  assert.equal(items.cast('swap', 2, 27, order, cars), undefined)
  items.update(50, cars)
  assert.ok(items.cast('swap', 1, 50, order, cars))
  assert.deepEqual(order, [2, 0, 1])
})

test('carapace guidée, pause en vol, arrêt complet puis reprise du pilote ciblé', () => {
  const r = seeded()
  run(r, 22.4)
  r.control(swap)
  const launch = run(r, 3)
  const id = launch.order[0]
  assert.equal(r.control(shell), undefined)
  const cast = r.snapshot()
  assert.equal(cast.camera.shot?.id, id)
  assert.equal(cast.items.shell?.target, id)
  assert.equal(cast.items.shell?.outcome, 'flying')
  run(r, 1)
  r.control({ type: 'pause' })
  const hold = r.snapshot()
  assert.deepEqual(run(r, 5), hold)
  r.control({ type: 'resume' })
  const crash = run(r, timing.flight - 1)
  assert.equal(crash.items.shell?.outcome, 'hit')
  assert.equal(crash.items.shell?.target, id)
  assert.equal(cast.items.shell?.outcome, 'flying')
  const stopped = run(r, timing.freeze - tick)
  assert.deepEqual(stopped.motion[id].slice(0, 2), crash.motion[id].slice(0, 2))
  const moving = run(r, 0.6)
  assert.ok(moving.motion[id][0] > stopped.motion[id][0])
  assert.equal(moving.items.shell, null)
  assert.ok(r.control(shell))
  r.control({ type: 'restart' })
  assert.deepEqual(r.snapshot().items, {
    active: {},
    powers: {},
    shots: [],
    swap: null,
    shell: null,
    usedSwap: [],
    swapReady: 0,
    shellReady: 0,
  })
})

test('la carapace traverse la ligne sans changer de cible quand la tête change', () => {
  const items = new RaceItems(),
    order = [0, 1],
    cars = [kart(0), kart(1)]
  cars[1].progress = 0.93
  items.cast('shell', 1, 4, order, cars)
  const shot = items.snapshot(4).items.shell!
  const track = trackFor('bay')
  assert.deepEqual(shellPoint(shot, 4, 1.1, 0, track), track.locate(0.93, cars[1].offset))
  assert.deepEqual(shellPoint(shot, 6.4, 1.1, 0, track), track.locate(1.1))
  order.reverse()
  assert.deepEqual(items.update(6.4, cars), { id: 0, blocked: false })
  assert.equal(cars[0].speed, 0)
  assert.ok(cars[1].speed > 0)
})

test('un bouclier intercepte une seule attaque et la caisse se recharge', () => {
  const items = new RaceItems(),
    cars = [kart(0), kart(1)]
  assert.equal(checkPickup(items, cars[0], 'shield', 5), 'shield')
  assert.equal(checkPickup(items, cars[1], 'shield', 5.1), undefined)
  items.cast('shell', 1, 5.2, [0, 1], cars)
  assert.deepEqual(items.update(7.6, cars), { id: 0, blocked: true })
  assert.equal(items.has(0, 'shield', 7.6), false)
  assert.equal(cars[0].speed, 0.04)
  assert.equal(items.snapshot(7.6).items.shell?.outcome, 'blocked')
  assert.equal(checkPickup(items, cars[0], 'trap', 8), 'jump')
  assert.equal(checkPickup(items, cars[1], 'shield', 8), 'shield')
  assert.equal(checkPickup(items, cars[1], 'trap', 12.6), 'block')
})

test('le piège se déclenche au passage, le kart décolle et reprend contact', () => {
  const items = new RaceItems(),
    driver = kart(0),
    end = 10 + timing.jump
  assert.equal(checkPickup(items, driver, 'trap', 10, 20), undefined)
  assert.equal(checkPickup(items, driver, 'trap', 10), 'jump')
  assert.equal(checkPickup(items, driver, 'turbo', 10.2), undefined)
  assert.ok(driver.speed < 0.04)
  assert.ok(jumpPose(10, end).height < 1e-8)
  assert.ok(jumpPose(10 + timing.jump / 2, end).height > 16)
  assert.equal(jumpPose(end, end).height, 0)
  assert.ok(jumpPose(end + 0.07, end).squash > 0)
  assert.equal(jumpPose(end + 0.5, end).scale, 1)
  assert.equal(items.has(0, 'jump', end), false)
  assert.equal(checkPickup(items, driver, 'trap', 11.1), undefined)
  assert.equal(checkPickup(items, driver, 'trap', 14.6), 'jump')
})

test('un emplacement désactivé reste invisible et ne déclenche pas de turbo, même avec un aimant', () => {
  const items = new RaceItems(undefined, 30, 2),
    car = kart(0)
  assert.equal(items.snapshot(3).boxes[0], false)
  assert.equal(checkPickup(items, car, 'magnet', 5), 'magnet')
  assert.equal(checkPickup(items, car, 'turbo', 6), undefined)
  assert.equal(car.turboUntil, 0)
  assert.equal(items.snapshot(99).boxes[0], false)
})

test('l’aimant étend seulement la prise des turbos et expire', () => {
  const items = new RaceItems(),
    car = kart(0)
  assert.equal(checkPickup(items, car, 'turbo', 8, 26), undefined)
  assert.equal(checkPickup(items, car, 'magnet', 8.1), 'magnet')
  assert.equal(checkPickup(items, car, 'trap', 8.2, 26), undefined)
  assert.equal(checkPickup(items, car, 'turbo', 8.3, 26), 'turbo')
  assert.ok(car.turboUntil > 10)
  assert.equal(checkPickup(items, car, 'turbo', 15, 26), undefined)
})

test('le choc transfère de la vitesse une fois et épargne un kart en vol', () => {
  const items = new RaceItems(),
    a = kart(0),
    b = kart(1)
  a.speed = 0.075
  items.bump(a, b, 6)
  assert.ok(a.speed < 0.075 && b.speed > 0.04)
  const after = [a.speed, b.speed]
  items.bump(a, b, 6.1)
  assert.deepEqual([a.speed, b.speed], after)
  checkPickup(items, b, 'trap', 10)
  const slow = b.speed
  items.bump(a, b, 10.15)
  assert.equal(b.speed, slow)
})

test('les contacts et sauts ont lieu naturellement sans détourner une caméra fixe', () => {
  const r = seeded()
  r.control({ type: 'view', mode: 'wide' })
  const seen = new Set()
  for (let i = 0; i < 140; i++) {
    const s = run(r, 0.2)
    assert.equal(s.camera.shot, null)
    for (const a of Object.values(s.items.active)) for (const k of Object.keys(a)) seen.add(k)
  }
  for (const kind of ['bump', 'jump', 'magnet', 'shield']) assert.ok(seen.has(kind))
})

test('les commandes du chat respectent les délais et laissent la caméra sur la carapace', () => {
  const r = seeded()
  run(r, 10)
  assert.equal(r.control(shell), undefined)
  const shot = r.snapshot().camera.shot
  assert.equal(shot?.kind, 'shell')
  const boost = { type: 'chat', command: '!boost', name: 'Cam' }
  assert.equal(r.control(boost), undefined)
  assert.deepEqual(r.snapshot().camera.shot, shot)
  assert.ok(r.control(boost))
  const lightning = { ...boost, command: '!eclair' }
  assert.equal(r.control(lightning), undefined)
  assert.ok(r.control({ ...lightning, name: 'Lina' }))
  run(r, timing.boostDelay)
  assert.equal(r.control(boost), undefined)
  assert.ok(r.control(lightning))
  run(r, timing.lightningDelay - timing.boostDelay)
  assert.equal(r.control(lightning), undefined)
})
