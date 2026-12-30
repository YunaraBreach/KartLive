import type Phaser from 'phaser'
import { adverts, sceneryScale } from './city'
import { trackFor, type Layout } from '../../shared/courses'
import { boxes, itemColors } from '../../shared/items'

type Layer = Phaser.GameObjects.Graphics
type Spark = {
  x: number
  y: number
  vx: number
  vy: number
  color: number
  size: number
  start: number
  life: number
  smoke?: boolean
}

// All effects are evaluated in race seconds. Cap the transient population
// for high-density races and discard it when changing grids.
export class Effects {
  private motes: Spark[] = []
  private emit = false
  private lastTick = -1
  private previous: boolean[] = []

  constructor(
    private floor: Layer,
    private air: Layer,
  ) {}

  reset() {
    this.motes = []
    this.previous = []
    this.lastTick = -1
  }

  begin(t: number, active: boolean, ready: boolean[], layout: Layout) {
    const { locate } = trackFor(layout)
    this.emit = active && this.lastTick !== Math.floor(t * 22)
    this.lastTick = Math.floor(t * 22)
    this.floor.clear()
    this.air.clear()
    // A marquee sweeps across the cat sign and the track's light rails.
    for (const [x, y] of adverts(layout)) {
      const offset = Math.floor(t * 6) % 4
      for (let index = 0; index < 3; index++) {
        const left = (x + 33 + index * 8) * sceneryScale,
          top = (y + 14) * sceneryScale
        this.floor
          .lineStyle(5, 0x65fff8, index === offset ? 1 : 0.36)
          .beginPath()
          .moveTo(left, top)
          .lineTo(left + 4.4 * sceneryScale, top + 5 * sceneryScale)
          .lineTo(left, top + 10 * sceneryScale)
          .strokePath()
      }
      if (t % 3.6 < 0.18)
        this.floor
          .fillStyle(0xfc72b8)
          .fillRect(
            (x + 14) * sceneryScale,
            (y + 16) * sceneryScale,
            12 * sceneryScale,
            3 * sceneryScale,
          )
    }
    for (let i = 0; i < 16; i++) {
      const p = locate(i / 16 + ((t * 0.04) % 1), i % 2 ? 76 : -76)
      this.floor.fillStyle(0xd7ffff, 0.83).fillCircle(p.x, p.y, 1.85)
    }
    // A short burst marks the exact moment each box is consumed.
    ready.forEach((value, i) => {
      if (value || !this.previous[i]) return
      const o = locate(boxes[i][0], boxes[i][1])
      for (let j = 0; j < 13; j++) {
        const a = j * 2.4,
          speed = 16 + ((j * 17) % 47)
        this.add({
          x: o.x,
          y: o.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          color: j % 2 ? parseInt(itemColors[boxes[i][2]].slice(1), 16) : 0xfffaca,
          size: 2.1,
          life: 0.36,
          start: t,
        })
      }
    })
    this.previous = ready
  }

  private add(p: Spark) {
    if (this.motes.length < 240) this.motes.push(p)
  }

  exhaust(
    t: number,
    i: number,
    x: number,
    y: number,
    angle: number,
    scale: number,
    fx: number,
    color: number,
    focus: boolean,
    bend: number,
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    if (fx === 2) {
      this.air
        .lineStyle(0.9, 0x96a6ff, 0.9)
        .beginPath()
        .moveTo(x - 3, y - 3)
        .lineTo(x + 2, y)
        .lineTo(x - 1, y + 1)
        .lineTo(x + 4, y + 4)
        .strokePath()
    }
    if (!this.emit) return
    const n = this.lastTick + i * 17
    const v = Math.sin(n * 2.4)
    if (fx === 1) {
      const side = v * scale * 6
      this.add({
        x: x - c * scale * 10 - s * side,
        y: y - s * scale * 10 + c * side,
        vx: -c * 28 - v * 6,
        vy: -s * 28 + v * 6,
        color: n % 4 ? color : 0xffffff,
        size: focus ? 1.9 : 1.2,
        life: 0.26,
        start: t,
      })
    }
    if (Math.abs(bend) > 0.115 && (focus || n % 8 === 0)) {
      const side = scale * (v > 0 ? 5 : -5)
      const tireX = x - c * scale * 7 - s * side,
        tireY = y - s * scale * 7 + c * side
      this.add({
        x: tireX,
        y: tireY,
        vx: -c * 4 - s * v * 10,
        vy: -s * 4 + c * v * 10,
        color: 0xbbc5e0,
        size: 1.5,
        life: 0.37,
        start: t,
        smoke: true,
      })
      if (focus && n % 2) {
        this.add({
          x: tireX,
          y: tireY,
          vx: -c * 26 + s * 16,
          vy: -s * 26 - c * 16,
          color: 0xffc457,
          size: 1.55,
          life: 0.18,
          start: t,
        })
      }
    }
  }

  end(t: number) {
    this.motes = this.motes.filter((p) => t >= p.start && t - p.start < p.life)
    for (const p of this.motes) {
      const age = t - p.start
      const f = age / p.life
      const size = p.size * (p.smoke ? 1 + 2 * f : 1 - 0.7 * f)
      const layer = p.smoke ? this.floor : this.air
      layer
        .fillStyle(p.color, (p.smoke ? 0.45 : 1) * (1 - f))
        .fillRect(p.x + age * p.vx - size / 2, p.y + age * p.vy - size / 2, size, size)
    }
  }
}
