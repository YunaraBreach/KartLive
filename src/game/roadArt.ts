import type Phaser from 'phaser'
import { sheet, box } from './art'
import { footprint, type Strip } from '../../shared/road'
import type { trackFor } from '../../shared/courses'

// One cache for all maps and grid sizes. The painted area inside the glow
// measures 76 x 44 units and maps to the exact server collision footprint.
const frames = 9
function tile(kind: Strip['kind'], frame: number) {
  const { canvas, pen: c } = sheet(96, 64, 2)
  const lift = kind === 'ramp'
  const light = lift ? '#4cfff7' : '#ffc821'
  const fill = (x: number, y: number, w: number, h: number, paint: string) => box(c, x, y, w, h, paint)
  const band = (x: number, w: number, paint: string, top = 14) => {
    const bottom = 64 - top
    c.fillStyle = paint
    c.beginPath()
    c.moveTo(x, top)
    c.lineTo(x + w, top)
    c.lineTo(x + w + 10, 32)
    c.lineTo(x + w, bottom)
    c.lineTo(x, bottom)
    c.lineTo(x + 10, 32)
    c.fill()
  }
  c.shadowBlur = 14
  c.shadowColor = light
  fill(10, 10, 76, 44, light)
  c.shadowBlur = 0
  if (lift) {
    fill(79, 9, 13, 48, '#09051d98')
    fill(85, 10, 5, 44, '#1b2c47')
    fill(87, 12, 2, 40, '#11738a')
  }
  fill(9, 9, 78, 46, '#100d29')
  fill(10, 10, 76, 44, light)
  const gradient = c.createLinearGradient(10, 0, 86, 0)
  const colors = lift
    ? ['#1e2544', '#354b75', '#173165', '#03bdbf']
    : ['#ff6c14', '#ffb900', '#ffdf32', '#ff8a0d']
  colors.forEach((v, i) => gradient.addColorStop(i / 3, v))
  c.fillStyle = gradient
  c.fillRect(11, 11, 74, 42)
  if (lift) {
    for (let x = 14; x < 83; x += 5) {
      fill(x, 13, 1, 38, '#09162d80')
      fill(x + 1, 13, 1, 38, '#87d8fa44')
    }
  }
  for (const y of [10, 49]) {
    fill(10, y, 76, 5, lift ? '#0c1530' : '#ff7220')
    for (let i = 0; i < 9; i++) {
      const lit = (i - frame + 9) % 9 < 2
      fill(12 + i * 8, y + 1, 6, 3, lit ? '#fff' : lift ? '#5adbf8' : '#ffe848')
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = 13 + 21 * i
    const pulse = 0.5 + 0.5 * Math.cos((frame / frames - i / 3) * Math.PI * 2)
    band(x, 14, lift ? '#0c294d' : '#ed264b', 15)
    band(x + 1, 11, lift ? '#00dbc7' : '#ff4186', 15)
    c.globalAlpha = 0.48 + pulse * 0.52
    c.shadowBlur = 7 * pulse
    c.shadowColor = '#fff'
    band(x + 5, 7, '#ffffef', 15)
    c.shadowBlur = 0
    c.globalAlpha = 1
  }
  fill(81, 11, 4, 42, lift ? '#86fffc' : '#fff79d')
  fill(81, 11, 1.5, 42, 'white')
  if (lift)
    for (const y of [10, 49]) {
      fill(65, y, 20, 5, '#ffb934')
      for (let k = 0; k < 4; k++) {
        c.fillStyle = '#271339'
        const x = 65 + 5 * k
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + 2.6, y)
        c.lineTo(x + 5, y + 5)
        c.lineTo(x + 2.4, y + 5)
        c.fill()
      }
    }
  return canvas
}

export class RoadArt {
  private tiles: Phaser.GameObjects.Image[] = []
  private round = -1
  private road?: Strip[]
  private frame = -1
  constructor(
    private scene: Phaser.Scene,
    private scale: number,
  ) {
    for (const kind of ['pad', 'ramp'] as const)
      for (let i = 0; i < frames; i++) scene.textures.addCanvas('road-' + kind + i, tile(kind, i))
  }
  draw(round: number, road: Strip[], lanes: number, track: ReturnType<typeof trackFor>, t: number) {
    if (
      round !== this.round ||
      this.road?.some((p, i) => p.at !== road[i]?.at || p.lane !== road[i]?.lane)
    ) {
      this.round = round
      this.road = road
      this.frame = -1
      while (this.tiles.length < road.length)
        this.tiles.push(this.scene.add.image(0, 0, 'road-pad0').setDepth(0.25))
      this.tiles.forEach((sprite, i) => {
        const strip = road[i]
        sprite.setVisible(!!strip)
        if (!strip) return
        const f = footprint(strip, lanes)
        const p = track.locate(strip.at, f.offset)
        sprite
          .setPosition(p.x * this.scale, p.y * this.scale)
          .setRotation(p.angle)
          .setDisplaySize((f.length * this.scale * 96) / 76, (f.width * this.scale * 64) / 44)
      })
    }
    const frame = Math.floor(t * 15) % frames
    if (frame === this.frame) return
    this.frame = frame
    road.forEach((strip, i) => this.tiles[i].setTexture('road-' + strip.kind + frame))
  }
}
