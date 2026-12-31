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

function play(race: Race, name: string) {
  return race.control({ type: 'chat', name, command: '!play' })
}

function finish(race: Race) {
  for (let n = 0; n < 150 && race.snapshot().stage === 'race'; n++) advance(race, 1)
  const result = race.snapshot()
  assert.equal(result.stage, 'podium')
  advance(race, result.remaining)
  assert.equal(race.snapshot().stage, 'grid')
  return result
}

test('Live par défaut, 30 pseudos uniques et un seul remplacement par joueur', () => {
  const race = new Race(undefined, seed())
  const original = race.drivers
  assert.equal(race.snapshot().density, 'live')
  assert.equal(original.length, 30)
  assert.ok(original.every((d) => d.bot && /^[\w.-]{1,14}$/.test(d.name)))
  assert.equal(new Set(original.map((d) => d.name.toLowerCase())).size, 30)
  advance(race, 9)
  const before = race.snapshot()
  assert.equal(play(race, 'Cam'), undefined)
  assert.equal(play(race, 'CAM'), undefined)
  assert.equal(race.drivers.length, 30)
  assert.equal(race.drivers.filter((d) => d.bot).length, 29)
  assert.equal(race.drivers[0].name, 'Cam')
  assert.deepEqual(race.drivers.slice(1), original.slice(1))
  assert.deepEqual(race.snapshot().motion, before.motion)
  assert.deepEqual(race.snapshot().order, before.order)
  assert.equal(race.snapshot().elapsed, before.elapsed)
  const roster = race.drivers
  race.control({ type: 'restart' })
  assert.deepEqual(race.drivers, roster)
})

test('Live, un joueur ne récupère ni le titre ni les scores du bot qui porte son pseudo', () => {
  const race = new Race('live', seed())
  advance(race, 3)
  const result = finish(race)
  const id = race.snapshot().champion!
  const { name, bot } = race.drivers[id]
  assert.equal(bot, true)
  assert.deepEqual(result.daily, [{ name, bot, wins: 1 }])
  assert.deepEqual(result.global, result.daily)
  assert.equal(race.snapshot().ranks[id], 1)
  assert.equal(race.snapshot().medals[id], 1)
  assert.equal(play(race, name.toUpperCase()), undefined)
  assert.equal(race.drivers[id].bot, false)
  assert.equal(race.snapshot().champion, null)
  assert.equal(race.snapshot().ranks[id], undefined)
  assert.equal(race.snapshot().medals[id], undefined)
  assert.equal(race.snapshot().welcome, null)
  race.control({ type: 'restart' })
  assert.deepEqual(race.snapshot().global, result.global)
  assert.deepEqual(race.snapshot().daily, result.daily)
  assert.equal(new Set(race.drivers.map((d) => d.name.toLowerCase())).size, 30)
})

test('Live, les arrivées pendant le podium réservent une place sans modifier le résultat', () => {
  const race = new Race('live', seed())
  advance(race, 3)
  for (let n = 0; n < 150 && race.snapshot().stage === 'race'; n++) advance(race, 1)
  const result = race.snapshot()
  assert.equal(result.stage, 'podium')
  const roster = race.drivers
  const winner = roster[result.order[0]].name
  assert.equal(play(race, winner), undefined)
  assert.equal(play(race, winner.toUpperCase()), undefined)
  assert.deepEqual(race.snapshot().waiting, [winner])
  for (let i = 1; i < 200; i++) assert.equal(play(race, 'P' + i), undefined)
  assert.equal(play(race, 'P200'), 'Grille complète.')
  assert.equal(race.drivers, roster)
  assert.equal(race.drivers[result.order[0]].bot, true)
  assert.deepEqual(race.snapshot().order, result.order)
  assert.deepEqual(race.snapshot().daily, result.daily)
  advance(race, result.remaining)
  const grid = race.snapshot()
  assert.equal(grid.starters, 200)
  assert.deepEqual(grid.waiting, [])
  assert.deepEqual(grid.medals, {})
  assert.deepEqual(grid.ranks, {})
  assert.equal(grid.champion, null)
  assert.deepEqual(grid.global, result.global)
  assert.ok(race.drivers.every((d) => !d.bot))
  assert.equal(race.drivers.filter((d) => d.name === winner).length, 1)
})

test('Live, le peloton passe de 30 à 200 sans interrompre la manche ni les bonus', () => {
  const race = new Race('live', seed())
  advance(race, 6)
  for (let i = 0; i < 30; i++) {
    assert.equal(play(race, 'P' + i), undefined)
    assert.equal(race.drivers.filter((d) => d.bot).length, 29 - i)
  }
  assert.equal(race.control({ type: 'gift', name: 'P0', gift: 'star' }), undefined)
  const before = race.snapshot()
  for (let i = 30; i < 200; i++) assert.equal(play(race, 'P' + i), undefined)
  const full = race.snapshot()
  assert.equal(full.motion.length, 200)
  assert.equal(full.starters, 30)
  assert.equal(full.round, before.round)
  assert.equal(full.elapsed, before.elapsed)
  assert.deepEqual(full.motion.slice(0, 30), before.motion)
  assert.deepEqual(full.order.slice(0, 30), before.order)
  assert.deepEqual(full.items, before.items)
  assert.deepEqual(full.road, before.road)
  for (let i = 30; i < 200; i++) {
    assert.equal(full.order[i], i)
    assert.ok(full.motion[i][0] < full.motion[full.order[i - 1]][0])
  }
  assert.equal(play(race, 'p199'), undefined)
  assert.equal(play(race, 'P200'), 'Grille complète.')
  const roster = race.drivers
  assert.equal(roster.length, 200)
  assert.ok(roster.every((d) => !d.bot))
  const result = finish(race)
  assert.ok(result.motion.every((m) => m.every(Number.isFinite)))
  assert.equal(result.global[0].bot, false)
  assert.deepEqual(race.drivers, roster)
  assert.equal(race.snapshot().starters, 200)
})

test('le passage des grilles de test au Live enlève le pilote de démo et les bots en trop', () => {
  const race = new Race(200, seed())
  assert.equal(race.drivers.filter((d) => d.bot).length, 199)
  assert.equal(play(race, 'Lili'), undefined)
  assert.equal(race.control({ type: 'density', count: 'live' }), undefined)
  assert.equal(race.drivers.length, 30)
  assert.deepEqual(
    race.drivers.filter((d) => !d.bot).map((d) => d.name),
    ['Lili'],
  )
  assert.equal(play(race, 'Cam'), undefined)
  race.control({ type: 'density', count: 100 })
  race.control({ type: 'density', count: 'live' })
  assert.deepEqual(
    race.drivers.filter((d) => !d.bot).map((d) => d.name),
    ['Lili', 'Cam'],
  )
  assert.equal(race.drivers.filter((d) => d.bot).length, 28)
})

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
