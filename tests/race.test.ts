import { test } from 'node:test'
import assert from 'node:assert/strict'
import { world } from '../shared/courses'
import { Race } from '../server/race'
import { densities, laps, tick } from '../shared/protocol'

function seed(value = 71) {
  return () => (value = (value * 16807) % 2147483647) / 2147483647
}

function advance(race: Race, seconds: number) {
  for (let i = 0; i < Math.round(seconds / tick); i++) race.step()
}

for (const count of densities) {
  test(count + ' karts : départ, classement, bonus, podium et nouvelle grille', () => {
    const race = new Race(count, seed())
    assert.equal(race.snapshot().stage, 'grid')
    assert.equal(new Set(race.drivers.map((d) => d.name)).size, count)
    advance(race, 3)
    let s = race.snapshot()
    assert.equal(s.stage, 'race')
    let pickedUp = false
    for (let i = 0; i < 120 && s.stage === 'race'; i++) {
      advance(race, 1)
      const next = race.snapshot()
      const { order, motion } = next
      assert.equal(motion.length, count)
      assert.equal(new Set(order).size, count)
      if (next.boxes.some((ready, i) => !ready && s.boxes[i])) pickedUp = true
      for (let j = 0; j < count; j++) {
        assert.ok(motion[j][0] >= s.motion[j][0])
        assert.ok(Math.abs(motion[j][1]) <= world.laneLimit)
        if (j) assert.ok(motion[order[j - 1]][0] >= motion[order[j]][0])
      }
      s = next
    }
    assert.ok(pickedUp)
    assert.equal(s.stage, 'podium')
    assert.ok(s.motion[s.order[0]][0] >= laps)
    assert.ok(race.control({ type: 'chat', name: 'Cam', command: '!boost' }))
    advance(race, 7)
    assert.equal(race.snapshot().stage, 'grid')
    assert.equal(race.snapshot().round, 2)
  })
}

test('la pause fige les positions et les compteurs', () => {
  const race = new Race(30, seed())
  advance(race, 6)
  race.control({ type: 'pause' })
  const before = race.snapshot()
  advance(race, 4)
  assert.deepEqual(race.snapshot(), before)
  race.control({ type: 'resume' })
  advance(race, 1)
  assert.equal(race.snapshot().elapsed, before.elapsed + 1)
})

test('un pseudo remplace un bot sans perdre sa place et reste inscrit', () => {
  const race = new Race(100, seed())
  advance(race, 15)
  const before = race.snapshot()
  const join = { type: 'chat', name: 'Aurora', command: '!play' }
  assert.equal(race.control(join), undefined)
  assert.equal(race.control({ ...join, name: 'aurora' }), undefined)
  assert.equal(race.drivers.filter((d) => !d.bot).length, 2)
  assert.deepEqual(race.snapshot().motion, before.motion)
  assert.equal(race.snapshot().focus, 1)
  advance(race, 6)
  assert.equal(race.snapshot().focus, null)
  race.control({ ...join, command: '!me' })
  assert.equal(race.snapshot().focus, 1)
  race.control({ type: 'density', count: 30 })
  assert.equal(race.drivers.length, 30)
  assert.equal(race.drivers[1].name, 'Aurora')
  race.control({ type: 'restart' })
  assert.equal(race.snapshot().round, 3)
})

test('la rose prolonge le turbo et l’éclair ne ralentit pas son pilote', () => {
  const race = new Race(30, seed())
  const chat = (command: string) => race.control({ type: 'chat', name: 'Cam', command })
  advance(race, 3)
  chat('!boost')
  chat('!rose')
  advance(race, 4)
  assert.equal(race.snapshot().motion[0][2], 1)
  chat('!eclair')
  const s = race.snapshot()
  assert.ok(s.lightning)
  assert.equal(s.motion[0][2], 1)
  assert.ok(s.motion.slice(1).every((m) => m[2] === 2))
  advance(race, 3)
  assert.ok(!race.snapshot().motion.some((m) => m[2] === 2))
  assert.equal(race.snapshot().motion[0][2], 0)
})

test('les commandes invalides et pseudos inconnus ne changent pas la course', () => {
  const race = new Race(100, seed())
  const before = race.snapshot()
  for (const action of [
    null,
    {},
    { type: 'density', count: 9999 },
    { type: 'chat', name: '<test>', command: '!play' },
    { type: 'chat', name: 'Neo', command: '!boost' },
    { type: 'chat', name: 'Cam', command: '!win' },
  ]) {
    assert.ok(race.control(action))
  }
  assert.deepEqual(race.snapshot(), before)
})
