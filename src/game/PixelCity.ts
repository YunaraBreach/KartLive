import Phaser from 'phaser'
import { boxes, colors, snapshotInterval } from '../../shared/protocol'
import type { Snapshot } from '../../shared/protocol'
import { drivers, snapshot } from '../session'
import { crate, kart, trail } from './art'
import { city, bleed } from './city'
import { CameraRig, fullZoom, packId } from './camera'
import { Effects } from './effects'
import { gridFor, trackFor, world, type Layout } from '../../shared/courses'

const scale = 3
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const palette = colors.map((color) => parseInt(color.slice(1), 16))

class PixelCity extends Phaser.Scene {
  private sprites: Phaser.GameObjects.Image[] = []
  private streaks: Phaser.GameObjects.Image[] = []
  private pickups: Phaser.GameObjects.Image[] = []
  private pointer!: Phaser.GameObjects.Graphics
  private label!: Phaser.GameObjects.Text
  private before?: Snapshot
  private latest?: Snapshot
  private received = 0
  private rig = new CameraRig()
  private effects!: Effects
  private background!: Phaser.GameObjects.Image
  private layout?: Layout

  create() {
    this.textures.addCanvas('box', crate())
    colors.forEach((color, i) => {
      for (let model = 0; model < 3; model++)
        this.textures.addCanvas('kart' + i + '-' + model, kart(color, model))
      this.textures.addCanvas('trail' + i, trail(color))
    })
    this.background = this.add
      .image(-bleed * scale, -bleed * scale, '__WHITE')
      .setOrigin(0)
      .setVisible(false)
    boxes.forEach(() => {
      this.pickups.push(this.add.image(0, 0, 'box').setDepth(1))
    })
    this.effects = new Effects(
      this.add.graphics().setScale(scale).setDepth(0.5),
      this.add.graphics().setScale(scale).setDepth(4.5),
    )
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
    this.cameras.main.setRoundPixels(false)
  }

  private loadTrack(layout: Layout) {
    const old = this.layout
    this.textures.addCanvas(layout, city(layout))
    this.background
      .setVisible(true)
      .setTexture(layout)
      .setDisplaySize((world.width + 2 * bleed) * scale, (world.height + 2 * bleed) * scale)
    if (old) this.textures.remove(old)
    const { locate } = trackFor(layout)
    boxes.forEach(([p, lane], i) => {
      const o = locate(p, lane)
      this.pickups[i].setPosition(o.x * scale, o.y * scale)
    })
    this.layout = layout
  }

  private mark(i: number, x: number, y: number, t: number, zoom: number, close: boolean) {
    const driver = drivers.value[i]
    const color = palette[driver.color]
    const radius = (scale * (13 + Math.sin(t * 6))) / Math.sqrt(Math.min(1, zoom))
    if (close) {
      const g = this.pointer
      for (let j = 0; j < 4; j++) {
        const start = (j * Math.PI) / 2 + t * 0.9
        g.lineStyle(9 / zoom, 0x0b081e)
          .beginPath()
          .arc(x, y, radius, start, start + 0.9)
          .strokePath()
        g.lineStyle(5.5 / zoom, color)
          .beginPath()
          .arc(x, y, radius, start, start + 0.9)
          .strokePath()
      }
      return
    }
    this.pointer
      .lineStyle(7 / zoom, 0x0b081e)
      .strokeCircle(x, y, radius)
      .lineStyle(4 / zoom, color)
      .strokeCircle(x, y, radius)
    if (zoom > fullZoom + 0.01) return
    this.label
      .setScale(1 / zoom)
      .setText(driver.name)
      .setVisible(true)
    const width = (this.label.width + 34) / zoom
    const tx = Phaser.Math.Clamp(x, width / 2 + 5, world.width * scale - width / 2 - 5)
    const ty = y + ((y > (55 * scale) / zoom ? -1 : 1) * 29 * scale) / zoom
    this.label.setPosition(tx, ty)
    this.pointer
      .lineStyle(4 / zoom, color)
      .lineBetween(x, y + Math.sign(ty - y) * radius, tx, ty)
      .fillStyle(0x100c27)
      .fillRoundedRect(tx - width / 2, ty - 23 / zoom, width, 46 / zoom, 9 / zoom)
      .strokeRoundedRect(tx - width / 2, ty - 23 / zoom, width, 46 / zoom, 9 / zoom)
  }

  update(now: number, delta: number) {
    const data = snapshot.value
    if (!data || data.motion.length !== drivers.value.length) return
    if (this.layout !== data.course.layout) this.loadTrack(data.course.layout)
    const { locate } = trackFor(data.course.layout)
    if (this.latest !== data) {
      const previous = this.latest
      const reset =
        !previous ||
        previous.round !== data.round ||
        previous.course.layout !== data.course.layout ||
        previous.motion.length !== data.motion.length ||
        data.elapsed < previous.elapsed ||
        data.elapsed - previous.elapsed > 0.32
      if (reset) {
        this.effects.reset()
        this.rig.reset()
      }
      this.before =
        !reset && !data.paused && previous.stage === data.stage && previous.elapsed !== data.elapsed
          ? previous
          : data
      this.latest = data
      this.received = now
    }

    // One network tick of interpolation, using unwrapped distance across the finish line.
    const blend = Math.min(1, (now - this.received) / (1000 * snapshotInterval))
    const t = mix(this.before!.elapsed, data.elapsed, blend)
    const motion = (id: number) => {
      const [p, offset, fx] = data.motion[id]
      const prev = this.before!.motion[id]
      const progress = mix(prev[0], p, blend)
      return { ...locate(progress, mix(prev[1], offset, blend)), progress, boosted: fx === 1 }
    }
    const count = data.motion.length
    const shot = data.camera.shot
    const showPack = data.stage === 'race' && data.camera.mode === 'auto' && !shot
    const subject = shot
      ? motion(shot.id)
      : showPack
        ? { ...locate(motion(packId(data.order)).progress), boosted: false }
        : null
    const pose =
      data.stage === 'grid'
        ? this.rig.reset()
        : this.rig.update(data.camera, subject, t, data.paused ? 0 : Math.min(0.1, delta / 1000), count)
    const cam = this.cameras.main
    cam
      .setZoom(pose.zoom)
      .setRotation(pose.rotation)
      .centerOn(pose.x * scale, pose.y * scale)
    const size = gridFor(count).kartScale
    while (this.sprites.length < count) {
      this.streaks.push(this.add.image(0, 0, 'trail0').setOrigin(1, 0.5).setDepth(2))
      this.sprites.push(this.add.image(0, 0, 'kart0-0').setDepth(3))
    }
    this.effects.begin(t, data.stage === 'race', data.boxes, data.course.layout)
    this.pickups.forEach((box, i) => {
      const pulse = 0.98 + Math.sin(t * 5 + i) * 0.075
      box
        .setVisible(data.boxes[i])
        .setScale(scale * 0.47 * pulse)
        .setRotation(Math.sin(t * 2 + i) * 0.12)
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
      const fx = data.motion[i][2]
      const o = motion(i)
      const driver = drivers.value[i]
      const focus = i === (shot?.id ?? data.focus)
      const x = o.x * scale,
        y = o.y * scale
      const heading = locate(o.progress + 0.009, 0).angle - o.angle
      const bend = data.stage === 'race' ? Math.sin(heading) : 0
      const angle = o.angle + bend * 0.55
      const variant = 'kart' + driver.color + '-' + (i % 3)
      if (car.texture.key !== variant) {
        car.setTexture(variant)
        tail.setTexture('trail' + driver.color)
      }
      car
        .setVisible(true)
        .setPosition(x, y)
        .setRotation(angle)
        .setScale(size * scale * 0.41)
        .setAlpha(fx === 2 ? 0.78 : 1)
      if (car.depth !== (focus ? 4 : 3)) car.setDepth(focus ? 4 : 3)
      tail.setVisible(fx === 1)
      if (fx === 1)
        tail
          .setPosition(x - Math.cos(angle) * size * scale * 7, y - Math.sin(angle) * size * scale * 7)
          .setRotation(angle)
          .setScale(scale * size * (0.6 + 0.1 * Math.sin(t * 34 + i)), scale * size * 0.8)
      this.effects.exhaust(t, i, o.x, o.y, angle, size, fx, palette[driver.color], focus, bend)
      if (focus) this.mark(i, x, y, t, pose.zoom, !!shot)
    })
    this.effects.end(t)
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
