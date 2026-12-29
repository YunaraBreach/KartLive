import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../server/race'
import { trackFor, world, layouts, weatherTypes } from '../shared/courses'
import { densities, tick } from '../shared/protocol'

function seed(value: number) {
  return () => (value = (value * 16807) % 2147483647) / 2147483647
}
function run(race: Race, seconds: number) {
  for (let i = 0; i < Math.round(seconds / tick); i++) race.step()
}

for (const layout of layouts) {
  test(layout + ' garde deux bords continus et une ligne de départ commune', () => {
    const track = trackFor(layout)
    assert.ok(track.length > 2500)
    assert.equal(track.locate(0).x, world.startX)
    assert.equal(track.locate(0).y, world.startY)
    assert.deepEqual(track.locate(-0.25), track.locate(0.75))
    assert.deepEqual(track.locate(0), track.locate(1))
    for (let i = 0; i < 2048; i++) {
      const p = i / 2048,
        radius = world.road / 2
      const left = track.locate(p, -radius),
        right = track.locate(p, radius)
      assert.ok(Math.abs(Math.hypot(left.x - right.x, left.y - right.y) - world.road) < 0.001)
      assert.ok(Math.abs(track.sample(p).bend) * radius < 0.8)
      for (const side of [-radius, radius]) {
        const a = track.locate(p, side),
          b = track.locate(p + 1 / 2048, side)
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 4.5)
        assert.ok(a.x > 0 && a.x < world.width && a.y > 0 && a.y < world.height)
      }
    }
  })
}

test('la rotation automatique varie le circuit et la météo sans répétition immédiate', () => {
  const race = new Race(30, seed(17353))
  let s = race.snapshot()
  const tracks = new Set(),
    skies = new Set()
  for (let i = 0; i < 20; i++) {
    race.control({ type: 'restart' })
    const next = race.snapshot()
    assert.notEqual(s.course.layout, next.course.layout)
    assert.notEqual(s.course.weather, next.course.weather)
    tracks.add(next.course.layout)
    skies.add(next.course.weather)
    s = next
  }
  assert.deepEqual(tracks, new Set(layouts))
  assert.deepEqual(skies, new Set(weatherTypes))
})

test('la régie peut fixer un circuit et ajuster la météo sans déplacer les pilotes', () => {
  const race = new Race(100, seed(851))
  race.control({ type: 'layout', value: 'bay' })
  run(race, 10)
  const before = race.snapshot()
  race.control({ type: 'weather', value: 'rain' })
  const next = race.snapshot()
  assert.equal(next.round, before.round)
  assert.deepEqual(next.motion, before.motion)
  assert.equal(next.elapsed, before.elapsed)
  assert.equal(next.course.weather, 'rain')
  assert.equal(next.course.layout, 'bay')
  for (const control of [
    { type: 'layout', value: 'toString' },
    { type: 'weather', value: 42 },
    { type: 'weather' },
  ]) {
    assert.ok(race.control(control))
    assert.deepEqual(race.snapshot(), next)
  }
  race.control({ type: 'restart' })
  assert.deepEqual(race.snapshot().course, {
    layout: 'bay',
    weather: 'rain',
    preset: 'bay',
    forecast: 'rain',
  })
  race.control({ type: 'weather', value: 'auto' })
  race.control({ type: 'layout', value: 'auto' })
  assert.notEqual(race.snapshot().course.layout, 'bay')
  assert.equal(race.snapshot().course.forecast, 'auto')
})

test('la neige ralentit les pilotes en courbe', () => {
  const dry = new Race(30, seed(321)),
    snow = new Race(30, seed(321))
  dry.control({ type: 'weather', value: 'clear' })
  snow.control({ type: 'weather', value: 'snow' })
  run(dry, 11)
  run(snow, 11)
  const total = (r: Race) => r.snapshot().motion.reduce((sum, [p]) => sum + p, 0)
  assert.ok(total(dry) > total(snow))
})

for (const n of densities) {
  test(n + ' karts se répartissent dès le départ et continuent de doubler', () => {
    const race = new Race(n, seed(96936))
    const start = race.snapshot()
    assert.equal(new Set(start.motion.map((m) => m[1])).size, n === 30 ? 7 : n === 100 ? 9 : 11)
    const span = start.motion[start.order[0]][0] - start.motion[start.order[n - 1]][0]
    assert.ok(span > (n === 30 ? 0.3 : n === 100 ? 0.55 : 0.7))
    run(race, 3)
    let last = race.snapshot(),
      peakSum = 0,
      passes = 0
    for (let i = 0; i < 45; i++) {
      run(race, 1)
      const now = race.snapshot()
      const sectors = Array(10).fill(0)
      for (const [id, [p]] of now.motion.entries()) {
        sectors[Math.floor((p - Math.floor(p)) * 10)]++
        assert.ok(p > last.motion[id][0] + 0.004, 'Un kart est resté bloqué')
        if (now.order.indexOf(id) < last.order.indexOf(id)) passes++
      }
      peakSum += Math.max(...sectors)
      last = now
    }
    assert.ok(passes > n)
    assert.ok(peakSum / 45 < (n === 30 ? 12 : n === 100 ? 26 : 46), 'Le peloton s’est trop regroupé')
  })
}
