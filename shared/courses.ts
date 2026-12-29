export const world = { width: 900, height: 1010, road: 132, laneLimit: 54, startX: 88, startY: 505 }
// Match each sprite footprint to the width of one passing lane.
const grids = {
  small: { lanes: 7, span: 0.33, clearance: 26, kartScale: 0.96 },
  medium: { lanes: 9, span: 0.59, clearance: 21, kartScale: 0.76 },
  large: { lanes: 11, span: 0.77, clearance: 17, kartScale: 0.6 },
}
export function gridFor(count: number) {
  return count === 30 ? grids.small : count === 100 ? grids.medium : grids.large
}

export const courseNames = {
  city: 'Pixel City',
  bay: 'Neon Bay',
  peak: 'Col Sakura',
  sunset: 'Sunset GP',
}
export const skies = { clear: 'Clair', rain: 'Pluie', snow: 'Neige', fog: 'Brume' }
export type Layout = keyof typeof courseNames
export type Weather = keyof typeof skies
export const layouts = Object.keys(courseNames) as Layout[]
export const weatherTypes = Object.keys(skies) as Weather[]
export type Conditions = {
  layout: Layout
  weather: Weather
  preset: Layout | 'auto'
  forecast: Weather | 'auto'
}

export function different<T>(items: readonly T[], current: T | undefined, random: () => number) {
  const others = items.filter((item) => item !== current)
  return others[Math.floor(random() * others.length)]
}

export const weatherGrip: Record<Weather, number> = { clear: 1, rain: 0.91, snow: 0.84, fog: 0.96 }

type Point = [number, number]
// Clockwise control polygons, starting on the shared home straight.
// The radius is limited by the shorter neighbouring straight at each turn.
const corners: Record<Layout, Point[]> = {
  city: [
    [88, 86],
    [812, 86],
    [812, 350],
    [353, 350],
    [353, 653],
    [812, 653],
    [812, 924],
    [88, 924],
  ],
  bay: [
    [88, 86],
    [326, 86],
    [326, 657],
    [574, 657],
    [574, 86],
    [812, 86],
    [812, 924],
    [88, 924],
  ],
  peak: [
    [88, 292],
    [312, 86],
    [599, 86],
    [816, 319],
    [530, 594],
    [807, 924],
    [88, 924],
  ],
  sunset: [
    [88, 345],
    [351, 86],
    [812, 86],
    [812, 383],
    [478, 673],
    [478, 924],
    [88, 924],
  ],
}
type Sample = {
  distance: number
  x: number
  y: number
  angle: number
  dx: number
  dy: number
  bend: number
}
const cache = new Map<Layout, ReturnType<typeof geometry>>()

function geometry(layout: Layout) {
  const vertices = corners[layout]
  const points: Sample[] = []
  let length = 0
  let x = world.startX,
    y = world.startY
  const path = ['M' + x + ' ' + y]
  function add(nx: number, ny: number, angle: number, bend: number) {
    length += Math.hypot(nx - x, ny - y)
    x = nx
    y = ny
    points.push({ distance: length, x, y, angle, bend, dx: Math.cos(angle), dy: Math.sin(angle) })
  }
  function straight(tx: number, ty: number) {
    const fromX = x,
      fromY = y
    const n = Math.ceil(Math.hypot(tx - x, ty - y) * 2)
    const a = Math.atan2(ty - y, tx - x)
    for (let i = 1; i <= n; i++)
      add(fromX + ((tx - fromX) * i) / n, fromY + ((ty - fromY) * i) / n, a, 0)
    path.push('L' + tx + ' ' + ty)
  }
  add(x, y, -Math.PI / 2, 0)
  vertices.forEach(([cx, cy], i) => {
    const [ax, ay] = vertices[(i + vertices.length - 1) % vertices.length]
    const [bx, by] = vertices[(i + 1) % vertices.length]
    const from = Math.atan2(cy - ay, cx - ax)
    const change = Math.atan2(by - cy, bx - cx) - from
    const turn = Math.atan2(Math.sin(change), Math.cos(change))
    const k = Math.tan(Math.abs(turn) / 2)
    const distance = Math.min(
      142 * k,
      0.49 * Math.min(Math.hypot(cx - ax, cy - ay), Math.hypot(cx - bx, cy - by)),
    )
    const radius = distance / k
    const signed = radius * Math.sign(turn)
    straight(cx - distance * Math.cos(from), cy - distance * Math.sin(from))
    const ox = x - Math.sin(from) * signed,
      oy = y + Math.cos(from) * signed
    const n = Math.ceil(radius * Math.abs(turn) * 2)
    for (let j = 1; j <= n; j++) {
      const a = from + (turn * j) / n
      add(ox + Math.sin(a) * signed, oy - Math.cos(a) * signed, a, 1 / signed)
    }
    path.push('A' + radius + ' ' + radius + ' 0 0 ' + (turn > 0 ? 1 : 0) + ' ' + x + ' ' + y)
  })
  straight(world.startX, world.startY)
  path.push('Z')
  // Uniform arc-length lookup shared by the authoritative race, Phaser and map.
  let at = 0
  const resolution = 12000
  const samples = Array.from({ length: resolution }, (_, i) => {
    while (points[at + 1].distance <= (length * i) / resolution) at++
    return points[at]
  })
  function sample(t: number) {
    return samples[Math.floor((t - Math.floor(t)) * samples.length) % samples.length]
  }
  function locate(t: number, offset = 0) {
    const a = sample(t)
    // Continue along the tangent for the fraction between samples.
    const remainder = (t - Math.floor(t)) * length - a.distance
    return {
      x: a.x + a.dx * remainder - a.dy * offset,
      y: a.y + a.dy * remainder + a.dx * offset,
      angle: a.angle,
    }
  }
  return { length, path: path.join(' '), sample, locate }
}

export function trackFor(layout: Layout) {
  let track = cache.get(layout)
  if (!track) {
    track = geometry(layout)
    cache.set(layout, track)
  }
  return track
}
