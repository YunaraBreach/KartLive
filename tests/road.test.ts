import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../server/race'
import { RaceItems, type Kart } from '../server/items'
import { makeRoad, crossedStrip } from '../server/road'
import { layouts, gridFor, trackFor, world, type Layout } from '../shared/courses'
import { timing, boxes } from '../shared/items'
import { densities, laps, tick, validControl, type Density } from '../shared/protocol'
import {
  footprint,
  laneAt,
  laneOffset,
  upcoming,
  movesTo,
  flightPose,
  holdTime,
  type Strip,
} from '../shared/road'

const random =
  (seed = 205640) =>
  () =>
    (seed = (seed * 16807) % 2147483647) / 2147483647
function setup(size: Density, layout: Layout) {
  const race = new Race(size, random())
  race.control({ type: 'layout', value: layout })
  race.control({ type: 'weather', value: 'clear' })
  return race
}
function frames(r: Race, n: number) {
  for (let i = 0; i < n; i++) r.step()
  return r.snapshot()
}
const steer = (r: Race, command: string, name = 'Cam') => r.control({ type: 'chat', command, name })

test('deux rampes et cinq bandes dégagées sur chaque circuit et chaque grille', () => {
  for (const layout of layouts)
    for (const size of densities) {
      const lanes = gridFor(size).lanes,
        track = trackFor(layout),
        rng = random()
      let previous: Strip[] = []
      for (let n = 0; n < 16; n++) {
        const road = makeRoad(layout, size, n < 2 ? () => 0 : rng, previous)
        assert.equal(road.filter((p) => p.kind === 'ramp').length, 2)
        assert.equal(road.filter((p) => p.kind === 'pad').length, 5)
        for (const [i, p] of road.entries()) {
          const f = footprint(p, lanes)
          assert.equal(p.span, p.kind === 'pad' ? 2 : 3)
          assert.ok(p.lane >= 0 && p.lane + p.span <= lanes)
          assert.ok(Math.abs(f.offset) + f.width / 2 < world.road / 2)
          assert.ok(Math.min(p.at, 1 - p.at) * track.length > f.length)
          if (i > 0) assert.ok((p.at - road[i - 1].at) * track.length > 99)
          for (const d of [-1, 0, 1])
            assert.equal(track.sample(p.at + (d * (f.length / 2 + 3)) / track.length).bend, 0)
          assert.ok(
            !boxes.some(
              ([x, y]) =>
                Math.abs(x - p.at) * track.length < f.length / 2 + 10 &&
                Math.abs(y - f.offset) < f.width / 2 + 10,
            ),
          )
          if (p.kind === 'pad')
            assert.ok(
              !previous.some(
                (old) =>
                  old.kind === 'pad' &&
                  old.lane === p.lane &&
                  Math.abs(p.at - old.at) * track.length < 30,
              ),
            )
          for (let j = 0; j < lanes; j++) {
            const y = laneOffset(j, lanes)
            assert.equal(laneAt(y, lanes), j)
            assert.equal(Math.abs(y - f.offset) <= f.width / 2, movesTo(p, j) === 0)
          }
        }
        previous = road
      }
    }
})
test('la météo conserve les bandes, une relance du même circuit les redistribue', () => {
  const r = setup(30, 'bay'),
    layout = r.snapshot().road
  r.control({ type: 'weather', value: 'rain' })
  r.control({ type: 'view', mode: 'drone' })
  assert.deepEqual(frames(r, 300).road, layout)
  r.control({ type: 'restart' })
  assert.notDeepEqual(r.snapshot().road, layout)
  assert.equal(r.snapshot().course.layout, 'bay')
})
const pad: Strip = { kind: 'pad', at: 0.25, lane: 1, span: 2 }
const ramp: Strip = { kind: 'ramp', at: 0.75, lane: 3, span: 3 }
test('détection sur la peinture, y compris les entrées latérales et les pas rapides', () => {
  const sweep = (a: number, b: number, y: number, z = y) =>
    crossedStrip([pad, ramp], 1000, 7, a, b, y, z)
  for (const lap of [-1, 0, 1, 2]) {
    assert.equal(sweep(lap + 0.21, lap + 0.29, -36), pad)
    assert.equal(sweep(lap + 0.216, lap + 0.222, -18), pad)
    assert.equal(sweep(lap + 0.21, lap + 0.26, 0), undefined)
    assert.equal(sweep(lap + 0.248, lap + 0.27, 0, -18), pad)
    assert.equal(sweep(lap + 0.24, lap + 0.25, -18), undefined)
    assert.equal(sweep(lap + 0.25, lap + 0.25, -18), undefined)
    assert.equal(sweep(lap + 0.71, lap + 0.78, 18), undefined)
    assert.equal(sweep(lap + 0.78, lap + 0.79, 36), ramp)
    assert.equal(sweep(lap + 0.78, lap + 0.79, 54), undefined)
  }
})
test('le guide suit la fenêtre du boost, le bord du tremplin et la fin du dernier tour', () => {
  const next = (p: number) => upcoming([pad, ramp], p, laps, 1000)
  assert.equal(next(0.24)?.gap, 0)
  assert.equal(next(0.28)?.strip, pad)
  assert.equal(next(0.29)?.strip, ramp)
  assert.equal(next(0.78)?.strip, ramp)
  assert.equal(next(0.79)?.strip, pad)
  assert.equal(next(laps - 0.21), undefined)
  assert.equal(movesTo(pad, 0), 1)
  assert.equal(movesTo(pad, 5), -3)
})
test('left et right ciblent le pilote inscrit, bornent la piste et respectent le décompte et la pause', () => {
  const r = setup(200, 'city')
  for (const command of ['left', 'right', '!left', '!right'])
    assert.ok(validControl({ type: 'chat', name: 'Cam', command }))
  assert.ok(steer(r, 'left'))
  const s = frames(r, 90)
  assert.equal(laneAt(s.motion[0][1], 11), 10)
  assert.ok(steer(r, 'gauche'))
  assert.ok(steer(r, 'left', 'Nami'))
  assert.ok(steer(r, 'left', r.drivers[1].name))
  assert.ok(steer(r, 'right'))
  assert.equal(steer(r, '!left', 'cam'), undefined)
  const initial = r.snapshot()
  assert.deepEqual(Object.keys(initial.steering), ['0'])
  assert.equal(initial.steering[0].target, 9)
  assert.ok(steer(r, 'left'))
  r.control({ type: 'pause' })
  assert.deepEqual(frames(r, 190).steering, initial.steering)
  assert.ok(steer(r, 'right'))
  r.control({ type: 'resume' })
  frames(r, 8)
  assert.equal(steer(r, 'left'), undefined)
  assert.equal(r.snapshot().steering[0].target, 8)
  frames(r, 8)
  assert.equal(steer(r, '!right'), undefined)
  assert.equal(r.snapshot().steering[0].target, 9)
  assert.equal(initial.steering[0].target, 9)
  assert.equal(frames(r, holdTime / tick - 1).steering[0].command, 'right')
  assert.deepEqual(frames(r, 1).steering, {})
  assert.equal(steer(r, 'left'), undefined)
  r.control({ type: 'restart' })
  assert.deepEqual(r.snapshot().steering, {})
})

test('sur Col Sakura, right permet de prendre un boost manqué en pilotage automatique', () => {
  const auto = setup(30, 'peak'),
    r = setup(30, 'peak')
  const s = frames(r, 822)
  assert.equal(s.motion[0][1], -18)
  assert.equal(steer(r, 'right'), undefined)
  assert.equal(r.snapshot().camera.shot?.kind, 'steer')
  let hit = r.snapshot()
  for (let i = 0; i < holdTime / tick && !hit.items.active[0]?.pad; i++) hit = frames(r, 1)
  assert.ok(hit.items.active[0]?.pad)
  assert.ok(Math.abs(hit.motion[0][1]) < 1)
  assert.equal(hit.motion[0][2], 1)
  assert.ok(Math.abs(hit.items.active[0].pad! - hit.elapsed - timing.pad) < 0.001)
  // Compare the same stretch of road rather than assuming equal speeds.
  let other = frames(auto, 822)
  for (let i = 0; i < holdTime / tick && other.motion[0][0] < hit.motion[0][0] + 0.025; i++) {
    other = frames(auto, 1)
    assert.equal(other.items.active[0]?.pad, undefined)
  }
  assert.ok(other.motion[0][0] >= hit.motion[0][0] + 0.025)
  assert.equal(frames(r, 61).motion[0][2], 0)
})
test('dans le trafic, la consigne attend une ouverture puis le kart décolle et atterrit', () => {
  const r = setup(30, 'sunset')
  const before = frames(r, 444)
  assert.equal(laneAt(before.motion[0][1], 7), 3)
  assert.equal(steer(r, 'left'), undefined)
  const waiting = frames(r, 30)
  assert.equal(laneAt(waiting.motion[0][1], 7), 3)
  assert.equal(waiting.steering[0].target, 2)
  const hit = frames(r, 39)
  assert.equal(laneAt(hit.motion[0][1], 7), 2)
  assert.equal(hit.camera.shot?.kind, 'ramp')
  assert.equal(hit.camera.shot?.id, 0)
  const end = hit.items.active[0].ramp!
  assert.ok(Math.abs(end - hit.elapsed - timing.ramp) < 0.001)
  const top = flightPose(end - timing.ramp / 2, end, timing.ramp)
  assert.ok(top.height > 40 && top.scale > 1.5)
  assert.equal(flightPose(end, end, timing.ramp).height, 0)
  assert.ok(flightPose(end + 0.07, end, timing.ramp).squash > 0)
  const landed = frames(r, 75)
  assert.ok(landed.motion[0][0] > hit.motion[0][0])
  assert.ok(!landed.items.active[0]?.ramp)
})
test('le suivi d’un pilote dans le chat passe avant le saut d’un bot et respecte une caméra manuelle', () => {
  const r = setup(100, 'bay')
  frames(r, 249)
  assert.equal(steer(r, 'left'), undefined)
  assert.equal(r.snapshot().camera.shot?.id, 0)
  const s = frames(r, 72)
  assert.equal(s.camera.shot?.kind, 'ramp')
  assert.equal(s.camera.shot?.id, 0)
  assert.ok(s.items.active[0].ramp)
  r.control({ type: 'view', mode: 'wide' })
  assert.equal(steer(r, 'right'), undefined)
  assert.equal(r.snapshot().camera.shot, null)
})
test('les bandes sont partagées et préservent les turbos plus longs, les karts en vol évitent le sol', () => {
  const items = new RaceItems()
  const [p, y] = boxes.find((b) => b[2] === 'trap')!
  function driver(id: number): Kart {
    return {
      id,
      progress: p + 0.001,
      offset: y,
      lane: 2,
      previousLane: 2,
      speed: 0.04,
      pace: 0.04,
      phase: 0,
      turboUntil: 0,
      slowUntil: 0,
      changeAfter: 0,
      setback: 0,
      boostReady: 0,
      roseReady: 0,
    }
  }
  const a = driver(0),
    b = driver(1)
  a.turboUntil = 12
  for (const car of [a, b]) assert.ok(items.roadEffect('pad', car, 6))
  assert.equal(a.turboUntil, 12)
  assert.equal(b.turboUntil, 8)
  assert.ok(items.roadEffect('ramp', a, 8))
  assert.equal(items.roadEffect('pad', a, 9), false)
  assert.equal(items.collect(a, p - 0.001, 9), undefined)
  a.speed = 0.08
  items.bump(a, b, 9)
  assert.equal(a.speed, 0.08)
  assert.equal(items.collect(a, p - 0.001, 11), 'jump')
  assert.equal(items.roadEffect('ramp', a, 11), false)
})
