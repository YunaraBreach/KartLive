import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trackFor } from '../shared/courses'
import { Race } from '../server/race'
import { layout, projection, intersects, type Anchor } from '../src/game/nameplates'

function kart(id: number, x: number, y: number, priority = 0): Anchor {
  return { id, x, y, radius: 5, gap: 9, w: 40, h: 14, priority }
}

test('la projection suit le zoom et la rotation autour du centre du cadre', () => {
  const full = projection({ x: 450, y: 505, zoom: 0.4, rotation: 0 })
  assert.deepEqual(full(0, 0), { x: 0, y: 0 })
  assert.deepEqual(full(900, 1010), { x: 360, y: 404 })
  const chase = projection({ x: 50, y: 100, zoom: 2, rotation: -Math.PI / 2 })
  assert.deepEqual(chase(50, 100), { x: 180, y: 202 })
  assert.deepEqual(chase(65, 100), { x: 180, y: 172 })
  assert.deepEqual(chase(50, 90), { x: 160, y: 202 })
})

test('Tous garde les karts dans le cadre, y compris les groupes serrés. Aucun masque tout', () => {
  const group = [kart(0, 2, 8), kart(1, 5, 6), kart(2, 358, 404), kart(3, -10, 200)]
  const tags = layout(group, [], 'all', 0, new Set())
  assert.deepEqual(
    tags.map((t) => t.id),
    [0, 1, 2],
  )
  assert.ok(tags[0].below && tags[0].y > group[0].y)
  assert.ok(!tags[2].below && tags[2].y < group[2].y)
  assert.ok(tags.every((t) => t.x >= 0 && t.x + t.w <= 360 && t.y >= 0 && t.y + t.h <= 404))
  assert.equal(layout(group, [], 'off', 0, new Set()).length, 0)
})

test('en peloton, priorité au pilote suivi puis aux inscrits et à la visibilité précédente', () => {
  const group = [kart(0, 90, 110), kart(1, 102, 110), kart(2, 115, 110)]
  const ids = (focus: number | null, old: number[]) =>
    layout(group, [], 'auto', focus, new Set(old)).map((t) => t.id)
  assert.deepEqual(ids(null, [2]), [2])
  group[0].priority = 4
  assert.deepEqual(ids(null, [2]), [0])
  group[1].priority = 8
  assert.deepEqual(ids(null, [0]), [1])
  assert.deepEqual(ids(2, [1]), [2])
})

test('le mode adaptatif protège les autres karts, les objets et la mini-carte', () => {
  const group = [kart(0, 90, 100), kart(1, 90, 85), kart(2, 300, 60), kart(3, 210, 170)]
  const reserved = [
    { x: 284, y: 6, w: 72, h: 77 },
    { x: 206, y: 150, w: 8, h: 8 },
  ]
  const tags = layout(group, reserved, 'auto', null, new Set())
  assert.deepEqual(
    tags.map((t) => t.id),
    [1],
  )
})

test('200 karts sur le circuit, des étiquettes lisibles et sans recouvrement', () => {
  let seed = 205633
  const race = new Race(200, () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 30 * 23; i++) race.step()
  const s = race.snapshot()
  const { locate } = trackFor(s.course.layout)
  const screen = projection({ x: 450, y: 505, zoom: 0.4, rotation: 0 })
  const crowded = s.motion.map(([distance, lane], id) => {
    const pos = locate(distance, lane)
    const { x, y } = screen(pos.x, pos.y)
    return { ...kart(id, x, y), radius: 2.6, gap: 6.6, w: 8 + 5 * race.drivers[id].name.length }
  })
  const reserved = [{ x: 284, y: 6, w: 72, h: 77 }]
  const visible = layout(crowded, reserved, 'auto', null, new Set())
  assert.ok(visible.length > 0 && visible.length < crowded.length)
  for (const [i, t] of visible.entries()) {
    assert.ok(!visible.slice(i + 1).some((other) => intersects(t, other)))
    assert.ok(!reserved.some((r) => intersects(t, r)))
    assert.ok(
      !crowded.some(({ x, y, radius: r }) => intersects(t, { x: x - r, y: y - r, w: 2 * r, h: 2 * r })),
    )
  }
})

test('changer les pseudos conserve le plan et la course, y compris après relance', () => {
  const r = new Race(30)
  for (let i = 0; i < 120; i++) r.step()
  r.control({ type: 'chat', command: '!me', name: 'Cam' })
  const before = r.snapshot()
  assert.equal(before.camera.labels, 'auto')
  assert.equal(before.camera.shot?.id, 0)
  assert.equal(r.control({ type: 'labels', mode: 'all' }), undefined)
  assert.deepEqual(r.snapshot(), { ...before, camera: { ...before.camera, labels: 'all' } })
  assert.ok(r.control({ type: 'labels', mode: 'bad' }))
  assert.equal(r.snapshot().camera.labels, 'all')
  r.control({ type: 'labels', mode: 'off' })
  r.control({ type: 'restart' })
  r.control({ type: 'density', count: 200 })
  assert.equal(r.snapshot().camera.labels, 'off')
})
