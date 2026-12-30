import { test } from 'node:test'
import assert from 'node:assert/strict'
import { densities, laps } from '../shared/protocol'
import type { CameraState } from '../shared/protocol'
import { CameraRig } from '../src/game/camera'
import { Race } from '../server/race'
import { Director } from '../server/director'

function seed(seed = 4444) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
function run(race: Race, seconds: number) {
  for (let i = 0; i < 30 * seconds; i++) race.step()
}

for (const count of densities) {
  test(count + ' karts : un plan large, deux vues mobiles et des retours au circuit', () => {
    const r = new Race(count, seed())
    const views = new Set<string>()
    const subjects = new Set<number>()
    let returns = 0
    let wasClose = false
    for (let i = 0; i < 900; i++) {
      run(r, 0.1)
      const s = r.snapshot(),
        shot = s.camera.shot
      if (s.stage === 'podium') {
        assert.equal(shot, null)
        break
      }
      if (s.elapsed < 5) assert.equal(shot, null)
      if (!shot) {
        if (wasClose) returns++
      } else {
        views.add(shot.view)
        subjects.add(shot.id)
        assert.ok(s.motion[shot.id])
        assert.ok(shot.until !== null && shot.until > shot.since && s.elapsed <= shot.until + 0.001)
        if (shot.kind === 'climb') assert.ok(shot.gain > 0)
      }
      wasClose = !!shot
    }
    assert.ok(returns >= 3)
    assert.ok(subjects.size >= 3)
    assert.deepEqual(views, new Set(['drone', 'chase']))
  })
}

test('la réalisation détecte le leader, un gain de places et le sprint final', () => {
  const d = new Director()
  const drivers = Array.from({ length: 4 }, (_, i) => ({ name: 'Kart' + i, color: i, bot: true }))
  const cars = drivers.map((_, i) => ({ progress: 0.8 - i * 0.05, turboUntil: 0, slowUntil: 0 }))
  d.reset(drivers)
  d.update(4, [1, 0, 2, 3], cars)
  d.update(6, [0, 1, 2, 3], cars)
  assert.equal(d.state('race', drivers, 0).shot?.kind, 'lead')
  d.update(12, [0, 3, 2, 1], cars)
  assert.equal(d.state('race', drivers, 0).shot, null)
  d.update(16, [0, 1, 2, 3], cars)
  const shot = d.state('race', drivers, 0).shot
  assert.equal(shot?.kind, 'climb')
  assert.equal(shot?.gain, 2)
  assert.equal(shot?.id, 1)
  cars[0].progress = laps - 0.09
  d.update(22, [0, 1, 2, 3], cars)
  assert.equal(d.state('race', drivers, 0).shot?.kind, 'finish')
})

test('les interactions zooment en auto, la pause conserve le plan et la vue fixe est prioritaire', () => {
  const r = new Race(30, seed())
  run(r, 4)
  const chat = (command: string) => r.control({ type: 'chat', command, name: 'Cam' })
  chat('!me')
  const s = r.snapshot()
  assert.equal(s.camera.shot?.id, 0)
  assert.equal(s.camera.shot?.view, 'drone')
  chat('!boost')
  assert.equal(r.snapshot().camera.shot?.view, 'chase')
  r.control({ type: 'pause' })
  const hold = r.snapshot().camera
  run(r, 6)
  assert.deepEqual(r.snapshot().camera, hold)
  r.control({ type: 'resume' })
  run(r, 5)
  assert.equal(r.snapshot().camera.shot, null)
  r.control({ type: 'view', mode: 'wide' })
  chat('!eclair')
  run(r, 2)
  assert.equal(r.snapshot().camera.shot, null)
  assert.equal(r.snapshot().focus, 0)
})

test('choix de pilote et secousses indépendants de la simulation et des changements de grille', () => {
  const r = new Race(100, seed())
  const twin = new Race(100, seed())
  r.control({ type: 'driver', name: 'Cam' })
  r.control({ type: 'shake', enabled: false })
  r.control({ type: 'view', mode: 'chase' })
  run(r, 12)
  run(twin, 12)
  const s = r.snapshot()
  assert.equal(s.camera.shot?.id, 0)
  assert.equal(s.camera.shot?.view, 'chase')
  assert.deepEqual(s.motion, twin.snapshot().motion)
  assert.deepEqual(s.order, twin.snapshot().order)
  r.control({ type: 'driver', name: r.drivers[85].name })
  assert.equal(r.snapshot().camera.shot?.id, 85)
  r.control({ type: 'density', count: 30 })
  assert.equal(r.snapshot().camera.shot, null)
  run(r, 4)
  const changed = r.snapshot()
  assert.equal(changed.camera.target, null)
  assert.equal(changed.camera.shot?.id, changed.order[0])
  assert.equal(changed.camera.shake, false)
  for (const input of [
    { type: 'shake', enabled: 'yes' },
    { type: 'view', mode: 'broken' },
    { type: 'driver', name: 'absent' },
  ]) {
    assert.ok(r.control(input))
    assert.deepEqual(changed.camera, r.snapshot().camera)
  }
})

test('le drone reste stable sans secousses et le suivi revient au centre sans dérive', () => {
  const rig = new CameraRig()
  const pose = { x: 83, y: 210, angle: 0, boosted: true }
  const camera: CameraState = {
    mode: 'drone',
    target: null,
    shake: false,
    labels: 'auto',
    shot: { id: 0, view: 'drone', kind: 'manual', since: 0, until: null, gain: 0 },
  }
  const frame = (i: number, dt = 1 / 60) => rig.update(camera, pose, i / 60, dt, 100)
  for (let i = 0; i < 180; i++) frame(i)
  const a = frame(180)
  assert.ok(a.zoom > 1.8)
  assert.equal(a.rotation, 0)
  assert.ok(Math.abs(a.x - 102) < 0.001)
  assert.deepEqual(frame(200, 0), a)
  camera.shake = true
  const b = frame(201)
  assert.ok(Math.abs(b.x - a.x) > 0)
  assert.ok(Math.abs(b.x - a.x) < 1.1)
  assert.ok(Math.abs(b.rotation) < 0.003)
  camera.shot = null
  for (let i = 202; i < 334; i++) frame(i)
  assert.deepEqual(frame(335), { x: 450, y: 505, zoom: 0.4, rotation: 0 })
})

test('poursuite : la caméra tourne au plus court et conserve son sujet dans les virages', () => {
  const rig = new CameraRig()
  const camera: CameraState = {
    mode: 'chase',
    target: 'Cam',
    shake: true,
    labels: 'auto',
    shot: { id: 0, view: 'chase', kind: 'manual', since: 0, until: null, gain: 0 },
  }
  let previous = 0
  for (let i = 0; i < 450; i++) {
    const a = (2 * i) / 60
    const subject = {
      x: 280 + 42 * Math.cos(a),
      y: 310 + 42 * Math.sin(a),
      angle: Math.atan2(Math.cos(a), -Math.sin(a)),
      boosted: true,
    }
    const pose = rig.update(camera, subject, i / 60, 1 / 60, 200)
    const delta = pose.rotation - previous
    assert.ok(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) < 0.065)
    if (i > 40) assert.ok(Math.hypot(subject.x - pose.x, subject.y - pose.y) * pose.zoom < 140)
    previous = pose.rotation
  }
})

test('auto se rapproche du groupe entre les plans et Circuit cadre les quatre tracés', () => {
  const rig = new CameraRig()
  const state: CameraState = { mode: 'auto', shot: null, shake: true, target: null, labels: 'auto' }
  const subject = { x: 120, y: 404, angle: 0, boosted: false }
  const frame = (i: number) => rig.update(state, subject, i / 60, 1 / 60, 200)
  for (let i = 0; i < 120; i++) frame(i)
  const pack = frame(120)
  assert.ok(pack.zoom > 1 && pack.zoom < 1.5)
  assert.equal(pack.rotation, 0)
  assert.ok(Math.abs(pack.y - subject.y) < 0.01)
  state.mode = 'wide'
  for (let i = 121; i < 240; i++) frame(i)
  assert.deepEqual(frame(240), { x: 450, y: 505, zoom: 0.4, rotation: 0 })
})
