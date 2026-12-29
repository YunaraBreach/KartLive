import Phaser from 'phaser'
import { boxes, colors, snapshotInterval } from '../../shared/protocol'
import type { Snapshot } from '../../shared/protocol'
import { drivers, snapshot } from '../session'
import { city, crate, kart, trail } from './art'
import { locate } from './track'

const scale = 3
const mix = (a: number, b: number, t: number) => a + (b - a) * t

class PixelCity extends Phaser.Scene {
  private sprites: Phaser.GameObjects.Image[] = []
  private streaks: Phaser.GameObjects.Image[] = []
  private pickups: Phaser.GameObjects.Image[] = []
  private pointer!: Phaser.GameObjects.Graphics
  private label!: Phaser.GameObjects.Text
  private before?: Snapshot
  private latest?: Snapshot
  private received = 0

  create() {
    this.textures.addCanvas('city', city())
    this.textures.addCanvas('box', crate())
    colors.forEach((color, i) => {
      this.textures.addCanvas('kart' + i, kart(color))
      this.textures.addCanvas('trail' + i, trail(color))
    })
    this.add
      .image(0, 0, 'city')
      .setOrigin(0)
      .setDisplaySize(360 * scale, 404 * scale)
    boxes.forEach(([p, lane]) => {
      const o = locate(p, lane)
      this.pickups.push(this.add.image(o.x * scale, o.y * scale, 'box').setDepth(1))
    })
    this.pointer = this.add.graphics().setDepth(5)
    this.label = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontStyle: 'bold',
        fontSize: '30px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(6)
  }

  update(now: number) {
    const data = snapshot.value
    if (!data || data.motion.length !== drivers.value.length) return
    if (this.latest !== data) {
      this.before = this.latest?.round === data.round && !data.paused ? this.latest : data
      this.latest = data
      this.received = now
    }

    // Render one snapshot behind the clock. Positions are unwrapped, so a
    // lap change never interpolates backwards through the entire course.
    const blend = Math.min(1, (now - this.received) / (1000 * snapshotInterval))
    const count = data.motion.length
    const size = count === 30 ? 0.9 : count === 100 ? 0.66 : 0.49
    while (this.sprites.length < count) {
      this.streaks.push(this.add.image(0, 0, 'trail0').setOrigin(1, 0.5).setDepth(2))
      this.sprites.push(this.add.image(0, 0, 'kart0').setDepth(3))
    }
    this.pickups.forEach((box, i) => {
      const pulse = 0.94 + Math.sin(data.elapsed * 5 + i) * 0.1
      box.setVisible(data.boxes[i]).setScale(scale * 0.73 * pulse)
    })
    this.pointer.clear()
    this.label.setVisible(false)
    this.sprites.forEach((car, i) => {
      const tail = this.streaks[i]
      if (i >= count) {
        car.setVisible(false)
        tail.setVisible(false)
        return
      }
      const [p, offset, fx] = data.motion[i]
      const prev = this.before!.motion[i]
      const o = locate(mix(prev[0], p, blend), mix(prev[1], offset, blend))
      const x = o.x * scale
      const y = o.y * scale
      const driver = drivers.value[i]
      const focus = i === data.focus
      car
        .setVisible(true)
        .setPosition(x, y)
        .setRotation(o.angle)
        .setScale(size * scale)
        .setAlpha(fx === 2 ? 0.62 : 1)
      if (car.texture.key !== 'kart' + driver.color) {
        car.setTexture('kart' + driver.color)
        tail.setTexture('trail' + driver.color)
      }
      const depth = focus ? 4 : 3
      if (car.depth !== depth) car.setDepth(depth)
      tail.setVisible(fx === 1)
      if (fx === 1)
        tail
          .setPosition(x, y)
          .setRotation(o.angle)
          .setScale(scale * size * (0.9 + 0.13 * Math.sin(data.elapsed * 31 + i)), scale * size)
      if (focus) {
        const color = parseInt(colors[driver.color].slice(1), 16)
        const radius = scale * (11.5 + 1.6 * Math.sin(data.elapsed * 6))
        this.pointer
          .lineStyle(7, 0x0b081e)
          .strokeCircle(x, y, radius)
          .lineStyle(4, color)
          .strokeCircle(x, y, radius)
        this.label.setText(driver.name).setVisible(true)
        const width = this.label.width + 34
        const tx = Phaser.Math.Clamp(x, width / 2 + 5, 360 * scale - width / 2 - 5)
        const ty = y + (o.y > 55 ? -1 : 1) * 29 * scale
        this.label.setPosition(tx, ty)
        this.pointer
          .lineStyle(4, color)
          .lineBetween(x, y + Math.sign(ty - y) * radius, tx, ty)
          .fillStyle(0x100c27)
          .fillRoundedRect(tx - width / 2, ty - 23, width, 46, 9)
          .strokeRoundedRect(tx - width / 2, ty - 23, width, 46, 9)
      }
    })
  }
}

export function mountGame(parent: HTMLElement) {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    scene: PixelCity,
    width: 360 * scale,
    height: 404 * scale,
    backgroundColor: '#171129',
    pixelArt: true,
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    fps: { target: 60 },
  })
}
