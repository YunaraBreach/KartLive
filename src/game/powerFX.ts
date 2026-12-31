import type Phaser from 'phaser'
import { timing, type Transformation } from '../../shared/items'
import type { trackFor } from '../../shared/courses'

type Layer = Phaser.GameObjects.Graphics
type Body = { x: number; y: number; progress: number; lane: number; angle: number }
const tau = 2 * Math.PI
// Use real paint variants for Canvas, where WebGL tint is unavailable.
export const spectrum = [
  '#ff547d',
  '#ff7160',
  '#ff943d',
  '#ffce46',
  '#fff467',
  '#baff54',
  '#63ff87',
  '#37ffbd',
  '#4dfff4',
  '#47d7ff',
  '#599eff',
  '#7371ff',
  '#ad64ff',
  '#ec5dfc',
  '#ff56c4',
  '#ff599c',
]
const rgb = spectrum.map((v) => parseInt(v.slice(1), 16))
export function hueFrame(t: number) {
  return Math.floor(Math.max(0, t) * 12) % spectrum.length
}

function glint(g: Layer, x: number, y: number, r: number, tint: number, alpha: number) {
  g.fillStyle(tint, alpha)
  for (const s of [-1, 1])
    g.fillTriangle(x - r, y, x + r, y, x, y + s * 0.5 * r).fillTriangle(
      x - 0.4 * r,
      y,
      x + 0.4 * r,
      y,
      x,
      y + s * r * 1.35,
    )
  g.fillStyle(0xffffff, alpha).fillRect(x - r * 0.21, y - r * 0.21, r * 0.42, r * 0.42)
}

// The ribbons follow the local curve, including when a chase shot rotates.
export function specialFX(
  floor: Layer,
  g: Layer,
  track: ReturnType<typeof trackFor>,
  o: Body,
  t: number,
  power: Transformation | undefined,
  champion: boolean,
  size: number,
  rank = 0,
) {
  const star = power?.kind === 'star',
    giant = power?.kind === 'giant'
  const age = power ? t - power.at : t
  const head = hueFrame(age)
  const electric = rank === 2,
    fire = rank === 3
  const tint = star ? rgb[head] : giant ? 0xff7a31 : electric ? 0x37adff : fire ? 0xff681f : 0xffd75a
  if (rank >= 4) {
    for (let i = 0; i < 3; i++)
      floor.fillStyle(0xac49ff, 0.18).fillCircle(o.x, o.y, (17 - 3 * i + Math.sin(t * 5)) * size)
    floor.lineStyle(1.6 * size, 0xea7fff, 0.9).strokeCircle(o.x, o.y, 12 * size)
    if (!power) return
  }
  const radius = size * (champion ? 16 : 12)
  const reach = star ? 65 : giant ? 44 : 36
  const stripes = star ? 5 : 2
  for (let j = 0; j < stripes; j++) {
    const lane = o.lane + (j - (stripes - 1) / 2) * (star ? 2.75 : giant ? 10 : 9) * size
    let pt = track.locate(o.progress, lane)
    const color = star
      ? rgb[(head + 3 * j) % rgb.length]
      : electric
        ? 0x4fc9ff
        : fire
          ? 0xff7624
          : j
            ? 0xfff09a
            : tint
    for (let i = 1; i <= 8; i++) {
      const u = i / 8,
        fade = 1 - u * 0.97
      const jitter =
        !power && (electric || fire)
          ? Math.sin(Math.floor(t * 15) + i * 4 + j) * size * (electric ? 3 : 1.6)
          : 0
      const next = track.locate(o.progress - (u * reach) / track.length, lane + jitter)
      if (!power && electric)
        floor.lineStyle(size * 6 * fade, 0x1268ff, fade * 0.65).lineBetween(pt.x, pt.y, next.x, next.y)
      if (!power && fire) {
        floor.fillStyle(0xff4010, fade).fillCircle(pt.x, pt.y, size * 5.2 * fade)
        floor.fillStyle(0xffd235, fade).fillCircle(pt.x, pt.y, size * 3.3 * fade)
      }
      floor
        .lineStyle((star ? 3.3 : giant ? 5 : 2.5) * size * fade, color, fade * 0.9)
        .lineBetween(pt.x, pt.y, next.x, next.y)
      if (!power && electric)
        floor.lineStyle(0.95 * size, 0xffffff, fade).lineBetween(pt.x, pt.y, next.x, next.y)
      pt = next
    }
  }
  if (power && age < 0.52) {
    const u = age / 0.52
    floor.lineStyle(3 * (1 - u), tint, 1 - u).strokeCircle(o.x, o.y, 8 + u * 42)
  }
  if (giant) {
    // Orange expanding shock rings, broken into four segments.
    const u = (t * 1.9) % 1
    floor.lineStyle(2.4, tint, 0.35).strokeCircle(o.x, o.y, radius)
    for (let j = 0; j < 4; j++) {
      const a = o.angle + (j * tau) / 4 - 0.48
      floor
        .lineStyle(2.6 * (1 - u) + 0.5, j % 2 ? tint : 0xffdf6a, 1 - u)
        .beginPath()
        .arc(o.x, o.y, radius + u * 9, a, a + 0.96)
        .strokePath()
    }
  }
  if (star) floor.fillStyle(tint, 0.21).fillCircle(o.x, o.y, radius + 3)
  const count = star ? 9 : 5
  for (let j = 0; j < count; j++) {
    const u = (t * 1.55 + j / count) % 1
    const a = star ? t * 2.7 + (j * tau) / count : o.angle + Math.PI + Math.sin(j * 23) * 0.71
    const r = star ? radius + 5 + Math.cos(j * 11 + t * 4) * 4 : radius + u * 22
    const x = o.x + Math.cos(a) * r,
      y = o.y + Math.sin(a) * r
    const alpha = Math.sin(Math.PI * u)
    if (giant) g.fillStyle(j % 2 ? tint : 0xfff5a1, alpha).fillRect(x, y, 2, 2)
    else glint(g, x, y, (star ? 4.7 : 3.1) * alpha, j % 3 ? tint : 0xffffff, alpha)
  }
}

export function crushFX(g: Layer, o: Body, t: number, end: number) {
  const age = t - end + timing.crush
  if (age < 0 || t >= end) return 0
  if (age < 0.4) {
    const u = age / 0.4
    for (let j = 0; j < 10; j++) {
      const a = (j * tau) / 10,
        r = 8 + u * (16 + (j % 3) * 3)
      const dx = Math.cos(a),
        dy = Math.sin(a)
      g.lineStyle((1 - u) * 2.5, j % 2 ? 0xffdf54 : 0xffffff, 1 - u).lineBetween(
        o.x + dx * r,
        o.y + dy * r,
        o.x + dx * (r + 6),
        o.y + dy * (r + 6),
      )
    }
  }
  const k = Math.min(1, (end - t) / 0.32)
  for (let j = 0; j < 3; j++) {
    const a = t * 5 + (j * tau) / 3
    glint(g, o.x + Math.cos(a) * 8, o.y + Math.sin(a) * 7, 2.4, 0xffd632, k)
  }
  return k * (1 + 0.25 * Math.exp(-age * 7) * Math.sin(24 * age))
}
