import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../server/race'
import { timing, type Projectile } from '../shared/items'
import { initialMix, type Density, type Snapshot } from '../shared/protocol'
import { CameraRig, type Pose } from '../src/game/camera'
import { SoundCues, spatial } from '../src/game/soundCues'

const center = { x: 200, y: 210 }
const near: Pose = { ...center, zoom: 2, rotation: 0 }
const kart = () => center

function race(count: Density = 30) {
  const race = new Race(count, () => 0.45)
  for (let i = 0; i < 100; i++) race.step()
  race.control({ type: 'driver', name: 'Cam' })
  return race
}

test('volumes indépendants et sourdine validés, inchangés entre les manches', () => {
  const r = race()
  assert.deepEqual(r.snapshot().sound, initialMix)
  const set = (channel: string, value: unknown) => r.control({ type: 'volume', channel, value })
  for (const bad of [101, -1, 50.5, NaN, '12', null]) assert.ok(set('music', bad))
  assert.ok(set('master', 0))
  assert.ok(r.control({ type: 'mute', enabled: 1 }))
  assert.deepEqual(r.snapshot().sound, initialMix)
  assert.equal(set('music', 0), undefined)
  assert.equal(set('effects', 100), undefined)
  assert.equal(r.control({ type: 'mute', enabled: true }), undefined)
  r.control({ type: 'density', count: 200 })
  r.control({ type: 'restart' })
  assert.deepEqual(r.snapshot().sound, { music: 0, effects: 100, muted: true })
  r.control({ type: 'mute', enabled: false })
  assert.deepEqual(r.snapshot().sound, { music: 0, effects: 100, muted: false })
})

test('le volume décroît dans le cadre, la stéréo tourne avec la caméra', () => {
  assert.deepEqual(spatial(near, center), { level: 1, pan: 0 })
  const point = { x: center.x + 50, y: center.y }
  const right = spatial(near, point)!
  assert.ok(right.level > 0 && right.level < 1 && right.pan > 0)
  const left = spatial({ ...near, rotation: Math.PI }, point)!
  assert.equal(left.level, right.level)
  assert.equal(left.pan, -right.pan)
  assert.equal(spatial(near, { x: center.x + 95, y: center.y }), undefined)
  assert.equal(spatial({ ...near, zoom: 1 }, center), undefined)
})

test('un seul son pour un turbo en Drone ou en Poursuite, aucun en Circuit', () => {
  for (const mode of ['drone', 'chase', 'wide'] as const) {
    const r = race()
    const cues = new SoundCues()
    r.control({ type: 'view', mode })
    cues.frame(r.snapshot(), near, kart)
    assert.equal(r.control({ type: 'chat', command: '!boost', name: 'Cam' }), undefined)
    const s = r.snapshot()
    assert.equal(cues.frame(s, near, kart)?.kind, mode === 'wide' ? undefined : 'boost')
    assert.equal(cues.frame(s, near, kart), undefined)
    assert.equal(cues.frame(r.snapshot(), near, kart), undefined)
  }
})

test('le turbo qui déclenche un zoom auto attend que le sujet soit assez proche', () => {
  const r = race()
  r.control({ type: 'view', mode: 'auto' })
  const cues = new SoundCues(),
    rig = new CameraRig()
  cues.frame(r.snapshot(), rig.reset(), kart)
  r.control({ type: 'chat', command: '!boost', name: 'Cam' })
  const played = []
  for (let i = 0; i < 45; i++) {
    const s = r.snapshot()
    const pose = rig.update(s.camera, { ...center, boosted: true, angle: 0 }, s.elapsed, 1 / 30, 30)
    const sound = cues.frame(s, pose, kart)
    if (sound?.kind === 'boost') played.push(i)
    r.step()
  }
  assert.equal(played.length, 1)
  assert.ok(played[0] > 0 && played[0] <= 24)
})

test('200 pilotes groupés ne cumulent ni les sons de contact ni les explosions', () => {
  const cues = new SoundCues()
  const s = race(200).snapshot()
  cues.frame(s, near, kart)
  const hit = (dt: number) => {
    const active = Object.fromEntries(s.motion.map((_, id) => [id, { bump: 2 + dt, spin: 2 + dt }]))
    return cues.frame({ ...s, elapsed: s.elapsed + dt, items: { ...s.items, active } }, near, kart)
  }
  assert.deepEqual(hit(0.06), { kind: 'blast', level: 1, pan: 0 })
  assert.equal(hit(0.12), undefined)
  assert.equal(hit(0.3)?.kind, 'blast')
})

test('le tir se situe sur la piste, la bombe explose au mur et le missile attend le verrouillage', () => {
  const s = race().snapshot()
  const p: Projectile = {
    ...center,
    angle: 0,
    id: 1,
    kind: 'bomb',
    source: 0,
    target: null,
    at: s.elapsed,
    hits: [],
    dodges: [],
  }
  const cues = new SoundCues()
  const shot = (dt: number, projectile: Projectile) => {
    const next = { ...s, elapsed: s.elapsed + dt, items: { ...s.items, shots: [projectile] } }
    return cues.frame(next, near, () => ({ x: 0, y: 0 }))?.kind
  }
  cues.frame(s, near, kart)
  assert.equal(shot(0, p), 'bomb')
  assert.equal(shot(0.1, p), undefined)
  const wall = { ...p, end: { at: s.elapsed + 0.2, reason: 'wall' as const } }
  assert.equal(shot(0.2, wall), 'blast')
  assert.equal(shot(0.3, wall), undefined)
  const missile = { ...p, id: 2, kind: 'missile' as const, target: 1, at: s.elapsed + 0.4 }
  assert.equal(shot(0.4, missile), undefined)
  assert.equal(shot(0.7, missile), undefined)
  assert.equal(shot(1, missile), undefined)
  assert.equal(shot(0.4 + timing.lock + 0.01, missile), 'missile')
  assert.equal(shot(1.2, missile), undefined)
  assert.equal(shot(1.3, { ...p, id: 3, x: 0 }), undefined)
})

test('une invisibilité ne sonne qu’à son activation et les événements anciens restent silencieux', () => {
  const r = race()
  const from = r.snapshot()
  assert.equal(r.control({ type: 'pickup', name: 'Cam', kind: 'invisible' }), undefined)
  const s = r.snapshot()
  const cues = new SoundCues()
  cues.frame(from, near, kart)
  assert.equal(cues.frame(s, near, kart)?.kind, 'sparkle')
  const muted: Partial<Snapshot>[] = [
    { paused: true },
    { stage: 'grid' },
    { stage: 'podium' },
    { round: s.round + 1 },
    { elapsed: s.elapsed + 0.5 },
    { sound: { ...s.sound, muted: true } },
    { sound: { ...s.sound, effects: 0 } },
  ]
  for (const flags of muted) {
    cues.reset()
    cues.frame(from, near, kart)
    assert.equal(cues.frame({ ...s, ...flags }, near, kart), undefined)
    assert.equal(cues.frame(s, near, kart), undefined)
  }
  cues.reset()
  assert.equal(cues.frame(s, near, kart), undefined)
})
