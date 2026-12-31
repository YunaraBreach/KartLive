import { gridFor, world, type trackFor } from '../shared/courses.ts'
import { timing, type Projectile } from '../shared/items.ts'
import { tick } from '../shared/protocol.ts'

type Track = ReturnType<typeof trackFor>
type Point = { x: number; y: number }
type Rail = Point & { dx: number; dy: number }
const rails = new WeakMap<Track, Rail[]>()
export const radius = 7
export const rollSpeed = 335

// Offset the two rails by the projectile radius, following the same curves
// as the painted track. Cache this polyline once per circuit, including the seam.
function boundaries(track: Track) {
  const cached = rails.get(track)
  if (cached) return cached
  const lines: Rail[] = []
  const n = Math.ceil(track.length / 2)
  for (const sign of [-1, 1]) {
    const offset = sign * (world.road / 2 - radius)
    let p = track.locate(0, offset)
    for (let i = 1; i <= n; i++) {
      const q = track.locate(i / n, offset)
      lines.push({ x: p.x, y: p.y, dx: q.x - p.x, dy: q.y - p.y })
      p = q
    }
  }
  rails.set(track, lines)
  return lines
}

// First intersection along this step. A shot cannot cross the infield to
// reach another section even if it would end the step back on asphalt.
export function wallFraction(track: Track, start: Point, dx: number, dy: number) {
  let limit = Infinity
  for (const rail of boundaries(track)) {
    const det = dx * rail.dy - dy * rail.dx
    if (Math.abs(det) < 1e-10) continue
    const x = rail.x - start.x,
      y = rail.y - start.y
    const u = (x * dy - y * dx) / det
    if (u < 0 || u > 1) continue
    const f = (x * rail.dy - y * rail.dx) / det
    if (f >= 0 && f <= 1 && f < limit) limit = f
  }
  return limit
}

// Sweep in relative coordinates. Stop testing at the wall, even if a kart
// moves across the projected line later in this same tick.
export function contact(
  start: Point,
  dx: number,
  dy: number,
  a: Point,
  b: Point,
  r: number,
  limit: number,
) {
  const x = start.x - a.x,
    y = start.y - a.y
  const vx = dx - (b.x - a.x),
    vy = dy - (b.y - a.y)
  const speed2 = vx * vx + vy * vy
  const f = speed2 ? Math.min(limit, Math.max(0, -(x * vx + y * vy) / speed2)) : 0
  return (x + vx * f) ** 2 + (y + vy * f) ** 2 <= r * r
}

export function advanceShot(
  shot: Projectile,
  t: number,
  track: Track,
  before: Point[],
  after: Point[],
  immune: (id: number) => boolean,
  kartScale = gridFor(after.length).kartScale,
) {
  if (shot.end || t <= shot.at) return shot
  const { source, target, at } = shot
  const next = { ...shot }
  if (target !== null) {
    if (immune(target)) return { ...shot, end: { at: t, reason: 'evaded' as const } }
    const goal = after[target]
    if (t - at < timing.lock) {
      next.x = after[source].x
      next.y = after[source].y
    }
    next.angle = Math.atan2(goal.y - next.y, goal.x - next.x)
    if (t - at < timing.lock) return next
  }

  // A bomb never steers or times out. Only a wall ends its trajectory.
  const length = (target === null ? rollSpeed : 425) * tick
  const dx = Math.cos(next.angle) * length,
    dy = Math.sin(next.angle) * length
  const wall = wallFraction(track, shot, dx, dy)
  const limit = Math.min(wall, 1)
  next.x += dx * limit
  next.y += dy * limit
  const r = radius + 8 * kartScale
  for (let id = 0; id < after.length; id++) {
    if (id === source || (target !== null && id !== target) || shot.hits.includes(id)) continue
    if (!contact(shot, dx, dy, before[id], after[id], r, limit)) continue
    if (immune(id)) {
      if (!shot.dodges.includes(id)) next.dodges = [...next.dodges, id]
      continue
    }
    next.hits = [...next.hits, id]
    if (target !== null) {
      next.x = after[id].x
      next.y = after[id].y
      next.end = { at: t, reason: 'impact' }
      return next
    }
  }
  if (wall <= 1) next.end = { at: t, reason: 'wall' }
  return next
}
