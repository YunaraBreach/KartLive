import { gridFor, trackFor, type Layout } from '../shared/courses.ts'
import { boxes } from '../shared/items.ts'
import { footprint, padCount, stripLength, type Strip } from '../shared/road.ts'

// Long tangent sections chosen for a clear launch and sightline. The
// second coordinate is the ramp center relative to the middle lane.
const jumps: Record<Layout, [number, number][]> = {
  city: [
    [0.174, -2],
    [0.821, 2],
  ],
  bay: [
    [0.218, -2],
    [0.646, 2],
  ],
  peak: [
    [0.232, -2],
    [0.932, 2],
  ],
  sunset: [
    [0.122, 2],
    [0.58, -2],
  ],
}
export function makeRoad(layout: Layout, count: number, random: () => number, previous: Strip[] = []) {
  const lanes = gridFor(count).lanes
  const track = trackFor(layout)
  const road: Strip[] = jumps[layout].map(([at, side]) => ({
    kind: 'ramp',
    at,
    lane: (lanes - 1) / 2 + side - 1,
    span: 3,
  }))
  const candidates: Strip[] = []
  // Never lay painted strips across a bend, a box or the starting line.
  const extent = stripLength.pad / 2 + 4
  for (let m = 84; m < track.length - 84; m += 10) {
    if ([-extent, 0, extent].some((d) => track.sample((m + d) / track.length).bend)) continue
    for (let lane = 0; lane < lanes - 1; lane++) {
      const strip: Strip = { kind: 'pad', at: m / track.length, lane, span: 2 }
      const { offset, width } = footprint(strip, lanes)
      if (
        boxes.some(
          ([p, y]) =>
            Math.abs(p * track.length - m) < extent + 10 && Math.abs(y - offset) < width / 2 + 10,
        )
      )
        continue
      if (
        previous.some(
          (p) => p.kind === 'pad' && p.lane === lane && Math.abs(strip.at - p.at) * track.length < 30,
        )
      )
        continue
      candidates.push(strip)
    }
  }
  // Favor the largest remaining gaps, with extra space after takeoff.
  for (let i = 0; i < padCount; i++) {
    let best = 0
    const options = []
    for (const strip of candidates) {
      const gap = Math.min(
        ...road.map((p) => {
          const d = (strip.at - p.at + 1) % 1
          return Math.min(p.kind === 'ramp' ? d * 0.65 : d, 1 - d)
        }),
      )
      if (gap * track.length < 100) continue
      options.push({ strip, gap })
      best = Math.max(best, gap)
    }
    const pool = options.filter((p) => p.gap >= 0.68 * best)
    if (!pool.length) throw Error('Insufficient clear road on ' + layout)
    road.push(pool[Math.floor(random() * pool.length)].strip)
  }
  return road.sort((a, b) => a.at - b.at)
}

// Longitudinal sweep plus an interpolated crossing of the lateral envelope.
// The lip launches the kart. A boost is available anywhere on its paint.
export function crossedStrip(
  road: Strip[],
  length: number,
  lanes: number,
  from: number,
  to: number,
  oldOffset: number,
  offset: number,
) {
  if (to <= from) return
  for (const strip of road) {
    const half = stripLength[strip.kind] / (2 * length)
    const center = strip.at + Math.floor(to - strip.at + half)
    const end = center + half
    if (from >= end) continue
    const start = strip.kind === 'ramp' ? end : center - half
    if (to < start) continue
    const area = footprint(strip, lanes)
    const at = (p: number) => oldOffset + (offset - oldOffset) * ((p - from) / (to - from))
    const inside = (x: number) => Math.abs(x - area.offset) <= area.width / 2
    if (from >= start && inside(oldOffset)) continue
    const a = at(Math.max(start, from)),
      b = at(Math.min(end, to))
    if (inside(a) || inside(b) || (a - area.offset) * (b - area.offset) < 0) return strip
  }
}
