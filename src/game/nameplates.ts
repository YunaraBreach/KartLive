import { metals, tier } from '../../shared/prestige'
import { powerAt } from '../../shared/items'
import { colors, type Driver, type LabelMode, type Snapshot } from '../../shared/protocol'
import type { Pose } from './camera'

// All placement uses the same 360 x 404 logical viewport as the race feed.
// Project the final sprite position (including jumps), never its last server tick.
const width = 360,
  height = 404
type Point = { x: number; y: number }
type Rect = Point & { w: number; h: number }
export type Anchor = Point & {
  id: number
  radius: number
  gap: number
  w: number
  h: number
  priority: number
}
type Tag = Rect & { id: number; below: boolean; tip: number }
type Sprite = Point & { visible: boolean; scaleX: number }

export function projection(pose: Pose) {
  const c = Math.cos(pose.rotation) * pose.zoom,
    s = Math.sin(pose.rotation) * pose.zoom
  return (x: number, y: number) => ({
    x: width / 2 + (x - pose.x) * c - (y - pose.y) * s,
    y: height / 2 + (x - pose.x) * s + (y - pose.y) * c,
  })
}

export function intersects(a: Rect, b: Rect, pad = 0) {
  return (
    a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad
  )
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi))

// Stable winner for each tight group. Existing tags have a smaller exclusion
// margin so two neighbouring drivers cannot swap labels on every frame.
export function layout(
  anchors: Anchor[],
  reserved: Rect[],
  mode: LabelMode,
  focus: number | null,
  previous: Pick<ReadonlySet<number>, 'has'>,
) {
  if (mode === 'off') return []
  const tags: Tag[] = []
  const bodies = anchors.map(({ x, y, radius }) => ({
    x: x - radius,
    y: y - radius,
    w: 2 * radius,
    h: 2 * radius,
  }))
  const score = (a: Anchor) => (a.id === focus ? 100 : 0) + a.priority + (previous.has(a.id) ? 2 : 0)
  const sorted = [...anchors].sort((a, b) => score(b) - score(a) || a.id - b.id)
  for (const a of sorted) {
    if (a.x < 0 || a.x > width || a.y < 0 || a.y > height) continue
    const x = clamp(a.x - a.w / 2, 1.5, width - a.w - 1.5)
    const below = a.y - a.gap - a.h < 1.5
    const y = below ? a.y + a.gap : a.y - a.gap - a.h
    const tag = { id: a.id, x, y, w: a.w, h: a.h, below, tip: clamp(a.x, x + 3, x + a.w - 3) }
    if (mode === 'auto' && a.id !== focus) {
      const pad = previous.has(a.id) ? 1 : 3.5
      if (reserved.some((r) => intersects(tag, r, 1))) continue
      if (tags.some((r) => intersects(tag, r, pad + 2))) continue
      if (bodies.some((r, i) => anchors[i].id !== a.id && intersects(tag, r, pad))) continue
    }
    tags.push(tag)
  }
  return tags
}

export class Nameplates {
  private ctx: CanvasRenderingContext2D
  private visible = new Map<number, number>()
  private widths = new Map<string, number>()
  private mode?: LabelMode

  constructor(
    canvas: HTMLCanvasElement,
    private readonly scale: number,
  ) {
    this.ctx = canvas.getContext('2d')!
    this.ctx.scale(canvas.width / width, canvas.height / height)
    this.ctx.textAlign = 'center'
    this.ctx.textBaseline = 'middle'
    document.fonts.ready.then(() => this.widths.clear())
  }

  reset() {
    this.visible.clear()
    this.widths.clear()
  }

  draw(s: Snapshot, drivers: Driver[], pose: Pose, karts: Sprite[], objects: Sprite[], now: number) {
    const ctx = this.ctx
    const { labels: mode, shot } = s.camera
    if (this.mode === mode && mode === 'off') return
    ctx.clearRect(0, 0, width, height)
    if (this.mode !== mode) this.visible.clear()
    this.mode = mode
    if (mode === 'off' || s.stage !== 'race') return
    const focus = shot?.id ?? s.focus
    const screen = projection(pose)
    const wide = pose.zoom < 0.65
    const anchors: Anchor[] = []
    const reserved: Rect[] = []
    const selected = focus == null ? undefined : s.items.active[focus]
    // Keep the map, shot caption and item ribbon readable.
    if (shot || s.camera.mode === 'auto') reserved.push({ x: 284, y: 6, w: 72, h: 77 })
    if (
      s.welcome ||
      s.specials.festival ||
      (s.specials.lapChange && s.elapsed - s.specials.lapChange.at < 3)
    )
      reserved.push({ x: 43, y: 81, w: 274, h: 55 })
    if (shot) reserved.push({ x: 6, y: 7, w: 198, h: 57 })
    if (
      (focus != null && (s.specials.supers[focus] != null || s.specials.triples[focus] != null)) ||
      selected?.ramp ||
      selected?.pad ||
      (shot && focus != null && (!drivers[focus]?.bot || s.camera.target === drivers[focus]?.name)) ||
      s.items.swap ||
      s.items.shell ||
      (focus != null && powerAt(s.items, focus, s.elapsed)) ||
      selected?.crush ||
      selected?.invisible ||
      s.items.shots.some((p) => p.source === focus) ||
      selected?.jump ||
      selected?.shield ||
      selected?.magnet ||
      selected?.block
    )
      reserved.push({ x: 10, y: 334, w: 340, h: 67 })
    for (const obj of objects) {
      if (!obj.visible) continue
      const { x, y } = screen(obj.x / this.scale, obj.y / this.scale)
      const r = 8 * pose.zoom
      reserved.push({ x: x - r, y: y - r, w: 2 * r, h: 2 * r })
    }

    const font = (key: boolean) =>
      '700 ' + (key ? 14 : wide ? 11.5 : 12.5) + 'px "Barlow Condensed", sans-serif'
    drivers.forEach((driver, id) => {
      const car = karts[id]
      const { x, y } = screen(car.x / this.scale, car.y / this.scale)
      if (x < 0 || x > width || y < 0 || y > height) return
      const key = id === focus
      const name = (s.medals[id] ? '★ ' : '') + (s.ranks[id] >= 4 ? '◆ ' : '') + driver.name
      const style = font(key)
      const cacheKey = style + name
      let w = this.widths.get(cacheKey)
      if (!w) {
        ctx.font = style
        w = Math.min(148, Math.ceil(ctx.measureText(name).width) + (key ? 11 : 7))
        this.widths.set(cacheKey, w)
      }
      const radius = Math.max(
        2.4,
        ((s.medals[id] || s.ranks[id] ? 37 : 26) * car.scaleX * pose.zoom) / this.scale,
      )
      let top = radius
      if (key) top = Math.max(top, (14 * pose.zoom) / Math.sqrt(Math.min(1, pose.zoom)))
      if (s.items.swap?.source === id && id === s.order[0]) top = Math.max(top, 33 * pose.zoom)
      anchors.push({
        id,
        x,
        y,
        radius,
        gap: top + 4,
        w,
        h: key ? 17 : wide ? 13 : 14.5,
        priority:
          (s.medals[id] || s.ranks[id] ? 14 : 0) + (!driver.bot ? 8 : 0) + (id === s.order[0] ? 4 : 0),
      })
    })
    const tags = layout(anchors, reserved, mode, focus, this.visible)
    const previous = this.visible
    this.visible = new Map()
    // Paint the followed kart last, even when all labels are forced on.
    for (const tag of tags.reverse()) {
      const { id, x, y, w, h, tip, below } = tag
      const key = id === focus
      // Ignore brief openings during overtakes. The followed driver and
      // manual mode switches are always visible immediately.
      const since = mode === 'all' || key || !previous.size ? now - 180 : (previous.get(id) ?? now)
      this.visible.set(id, since)
      ctx.globalAlpha = clamp((now - since - 80) / 100, 0, 1)
      if (!ctx.globalAlpha) continue
      const driver = drivers[id]
      const rank = s.ranks[id],
        medal = s.medals[id],
        color = metals[tier(rank || medal)] ?? colors[driver.color]
      const edge = below ? y : y + h
      ctx.fillStyle = key ? '#0c0a23' : '#09091ee8'
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 3)
      ctx.fill()
      ctx.strokeStyle = key || rank || medal ? color : '#ddd5ff50'
      ctx.lineWidth = key ? 1.2 : 0.5
      ctx.stroke()
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(tip - 2.8, edge)
      ctx.lineTo(tip, edge + (below ? -2.8 : 2.8))
      ctx.lineTo(tip + 2.8, edge)
      ctx.fill()
      ctx.font = font(key)
      const center = y + h / 2 - 0.2
      let extra = 0
      for (const [text, shade] of [
        ['★', metals[medal - 1]],
        ['◆', rank >= 4 ? metals[3] : null],
      ] as const) {
        if (!shade) continue
        ctx.fillStyle = shade
        ctx.fillText(text, x + extra + 9, center, 11)
        extra += 12
      }
      ctx.fillStyle = (rank && rank <= 3) || (!rank && medal) ? color : '#fff'
      ctx.fillText(driver.name, x + (w + extra) / 2, center, w - 5 - extra)
      if (rank === 1) {
        ctx.save()
        ctx.translate(x + w / 2, y - 2 + Math.sin(s.elapsed * 5) * 1.3)
        const crown = new Path2D('M-7 0L-9 -9L-4 -5L0 -11L4 -5L9 -9L7 0Z')
        ctx.lineWidth = 2
        ctx.strokeStyle = '#25132c'
        ctx.stroke(crown)
        ctx.fillStyle = metals[0]
        ctx.fill(crown)
        ctx.fillStyle = '#ff5463'
        ctx.fillRect(-1.5, -5, 3, 3)
        ctx.fillStyle = '#fff5b4'
        ctx.fillRect(-6, -1, 12, 1)
        ctx.restore()
      }
    }
    ctx.globalAlpha = 1
  }
}
