import Phaser from 'phaser'
import { bonuses, boxes, timing, powerAt, giantScale, rareKinds, itemColors } from '../../shared/items'
import { colors, snapshotInterval } from '../../shared/protocol'
import type { Snapshot } from '../../shared/protocol'
import { soundFrame } from '../audio'
import { drivers, snapshot } from '../session'
import { RoadArt } from './roadArt'
import { itemArt } from './itemArt'
import { kartFX, projectile, shotFX } from './itemFX'
import { vehicle } from './garage'
import { skinFor } from '../../shared/prestige'
import { specialFX, crushFX, spectrum, hueFrame } from './powerFX'
import { crate, kart, trail } from './art'
import { city, bleed } from './city'
import { CameraRig, packId } from './camera'
import { Nameplates } from './nameplates'
import { EventLayer } from './eventLayer'
import { Effects } from './effects'
import { gridFor, trackFor, world, type Layout } from '../../shared/courses'

const scale = 3
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const palette = colors.map((color) => parseInt(color.slice(1), 16))

class PixelCity extends Phaser.Scene {
  private sprites: Phaser.GameObjects.Image[] = []
  private streaks: Phaser.GameObjects.Image[] = []
  private road!: RoadArt
  private pickups: Phaser.GameObjects.Image[] = []
  private rare!: Phaser.GameObjects.Image
  private projectiles: Phaser.GameObjects.Image[] = []
  private shell!: Phaser.GameObjects.Image
  private crown!: Phaser.GameObjects.Image
  private floor!: Phaser.GameObjects.Graphics
  private air!: Phaser.GameObjects.Graphics
  private pointer!: Phaser.GameObjects.Graphics
  constructor(
    private readonly names: Nameplates,
    private readonly eventLayer: EventLayer,
  ) {
    super('PixelCity')
  }
  private before?: Snapshot
  private latest?: Snapshot
  private received = 0
  private rig = new CameraRig()
  private effects!: Effects
  private background!: Phaser.GameObjects.Image
  private layout?: Layout

  create() {
    this.road = new RoadArt(this, scale)
    this.textures.addCanvas('turbo', crate())
    for (const kind of ['trap', 'shield', 'magnet', 'shell', 'swap', ...bonuses, ...rareKinds] as const)
      this.textures.addCanvas(kind, itemArt(kind))
    this.rare = this.add.image(0, 0, 'star').setDepth(1.5).setVisible(false)
    this.shell = this.add
      .image(0, 0, 'missile')
      .setDepth(6)
      .setScale(scale * 0.39)
      .setVisible(false)
    this.crown = this.add
      .image(0, 0, 'swap')
      .setDepth(6)
      .setScale(scale * 0.32)
      .setVisible(false)
    colors.forEach((color, i) => {
      for (let model = 0; model < 3; model++)
        this.textures.addCanvas('kart' + i + '-' + model, kart(color, model))
      this.textures.addCanvas('trail' + i, trail(color))
    })
    spectrum.forEach((paint, frame) => {
      for (let model = 0; model < 3; model++)
        this.textures.addCanvas('star' + frame + '-' + model, kart(paint, model))
    })
    this.background = this.add
      .image(-bleed * scale, -bleed * scale, '__WHITE')
      .setOrigin(0)
      .setVisible(false)
    boxes.forEach(([, , kind]) => {
      this.pickups.push(this.add.image(0, 0, kind).setDepth(1))
    })
    this.floor = this.add.graphics().setScale(scale).setDepth(0.5)
    this.air = this.add.graphics().setScale(scale).setDepth(4.5)
    this.effects = new Effects(this.floor, this.air)
    this.pointer = this.add.graphics().setDepth(5)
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
  }

  update(now: number, delta: number) {
    const data = snapshot.value
    if (!data || data.motion.length !== drivers.value.length) return
    if (this.layout !== data.course.layout) this.loadTrack(data.course.layout)
    const track = trackFor(data.course.layout)
    const { locate } = track
    if (this.latest !== data) {
      const previous = this.latest
      const reset =
        !previous ||
        previous.round !== data.round ||
        previous.course.layout !== data.course.layout ||
        (data.items.swap !== null && data.items.swap.at !== previous.items.swap?.at) ||
        previous.motion.length > data.motion.length ||
        data.elapsed < previous.elapsed ||
        data.elapsed - previous.elapsed > 0.32
      if (reset) {
        this.names.reset()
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
      const prev = this.before!.motion[id] ?? data.motion[id]
      const progress = mix(prev[0], p, blend)
      const lane = mix(prev[1], offset, blend)
      return { ...locate(progress, lane), lane, progress, boosted: fx === 1 }
    }
    const count = data.motion.length
    const shot = data.camera.shot
    const showPack = data.stage === 'race' && data.camera.mode === 'auto' && !shot
    const shots = data.items.shots.map((s) => {
      const prev = this.before!.items.shots.find((p) => p.id === s.id)
      return prev ? { ...s, x: mix(prev.x, s.x, blend), y: mix(prev.y, s.y, blend) } : s
    })
    const follow =
      shot && shots.find((p) => p.kind === shot.kind && p.source === shot.id && p.at === shot.since)
    // Keep both the reticle and the missile on screen until impact.
    const subject = () => {
      if (follow) {
        if (follow.target === null) return { ...follow, boosted: false }
        const target = motion(follow.target)
        if (follow.end) return target
        const span = Math.max(Math.abs(follow.x - target.x), Math.abs(follow.y - target.y))
        return { ...target, x: (follow.x + target.x) / 2, y: (follow.y + target.y) / 2, span }
      }
      if (shot) return motion(shot.id)
      return showPack ? { ...locate(motion(packId(data.order)).progress), boosted: false } : null
    }
    const pose =
      data.stage === 'grid'
        ? this.rig.reset()
        : this.rig.update(
            data.camera,
            subject(),
            t,
            data.paused ? 0 : Math.min(0.1, delta / 1000),
            data.starters,
          )
    const cam = this.cameras.main
    cam
      .setZoom(pose.zoom)
      .setRotation(pose.rotation)
      .centerOn(pose.x * scale, pose.y * scale)
    const grid = gridFor(data.starters)
    this.road.draw(data.round, data.road, grid.lanes, track, t)
    const size = grid.kartScale
    while (this.sprites.length < count) {
      this.streaks.push(this.add.image(0, 0, 'trail0').setOrigin(1, 0.5).setDepth(2))
      this.sprites.push(this.add.image(0, 0, 'kart0-0').setDepth(3))
    }
    this.effects.begin(t, data.stage === 'race', data.boxes, data.course.layout)
    this.pickups.forEach((box, i) => {
      const pulse = 0.98 + Math.sin(t * 5 + i) * 0.075
      if (data.event === 'chaos' && data.boxes[i] && ['bomb', 'missile'].includes(boxes[i][2])) {
        this.floor
          .lineStyle(1.7, 0xff418a, 0.94)
          .strokeCircle(box.x / scale, box.y / scale, 12 + pulse * 2)
      }
      box
        .setVisible(data.boxes[i])
        .setScale(scale * (boxes[i][2] === 'turbo' ? 0.47 : 0.28) * pulse)
        .setRotation(Math.sin(t * 2 + i) * 0.12)
    })
    const drop = data.rare
    this.rare.setVisible(!!drop)
    if (drop) {
      const { x, y } = locate(drop.at, drop.offset)
      const tone = parseInt(itemColors[drop.kind].slice(1), 16)
      const pulse = Math.sin(t * 6)
      this.rare
        .setTexture(drop.kind)
        .setPosition(x * scale, y * scale)
        .setScale(scale * (0.36 + pulse * 0.02))
        .setRotation(-pose.rotation + pulse * 0.08)
      this.floor.fillStyle(0x160d37, 0.87).fillCircle(x, y, 13)
      this.floor.lineStyle(1.4, tone, 0.95).strokeCircle(x, y, 13 + pulse * 0.7)
      for (let j = 0; j < 4; j++) {
        const a = t * 2.2 + (j * Math.PI) / 2
        this.floor
          .lineStyle(2, 0xfff6bd, 0.9)
          .beginPath()
          .arc(x, y, 16, a, a + 0.45)
          .strokePath()
      }
    }
    // Pool the live images, independently of the pickups on the asphalt.
    for (const sprite of this.projectiles) sprite.setVisible(false)
    let index = 0
    shots.forEach((s) => {
      const target = s.target === null ? undefined : motion(s.target)
      if (!shotFX(this.air, s, t, target)) return
      const sprite = (this.projectiles[index++] ??= this.add.image(0, 0, s.kind).setDepth(6))
      const bomb = s.kind === 'bomb'
      sprite
        .setVisible(true)
        .setTexture(s.kind)
        .setPosition(s.x * scale, s.y * scale)
        .setScale(scale * (bomb ? 0.28 : 0.34))
        .setRotation(bomb ? (t - s.at) * 13 : s.angle + Math.PI / 2)
    })
    const { shell, swap } = data.items
    this.shell.setVisible(shell?.outcome === 'flying')
    if (shell?.outcome === 'flying') {
      const target = motion(shell.target)
      const point = projectile(this.air, shell, t, target.progress, target.lane, track)
      this.shell
        .setTexture(shell.kind)
        .setPosition(point.x * scale, point.y * scale)
        .setRotation(shell.kind === 'leaderBomb' ? (t - shell.at) * 9 : point.angle + Math.PI / 2)
    }
    this.crown.setVisible(!!swap && swap.source === data.order[0])
    if (swap) {
      const o = motion(swap.source)
      const h = 21 + Math.sin(t * 7) * 1.5
      this.crown
        .setPosition(
          (o.x - Math.sin(pose.rotation) * h) * scale,
          (o.y - Math.cos(pose.rotation) * h) * scale,
        )
        .setRotation(-pose.rotation)
    }
    this.pointer.clear()
    this.sprites.forEach((car, i) => {
      const tail = this.streaks[i]
      if (i >= count) {
        car.setVisible(false)
        tail.setVisible(false)
        return
      }
      const o = motion(i)
      const state = data.items.active[i]
      const power = powerAt(data.items, i, t)
      const rank = data.ranks[i],
        skin = skinFor(rank, data.medals[i]),
        champion = !!skin
      const giant = power?.kind === 'giant' ? giantScale(t - power.at) : 1
      const star = power?.kind === 'star' ? hueFrame(t - power.at) : null
      const crushed = crushFX(this.air, o, t, state?.crush ?? 0)
      const frozen = (state?.freeze ?? 0) > t
      const lift = kartFX(this.floor, this.air, data.items, i, t, o, pose.rotation)
      const invisible = !power && (state?.invisible ?? 0) > t
      const spin = Math.min(1, Math.max(0, ((state?.spin ?? 0) - t) / timing.spin))
      const fx = frozen || lift || invisible || spin || crushed ? 0 : data.motion[i][2]
      const driver = drivers.value[i]
      const focus = i === (shot?.id ?? data.focus)
      const x = (lift?.x ?? o.x) * scale,
        y = (lift?.y ?? o.y) * scale
      const heading = locate(o.progress + 0.009, 0).angle - o.angle
      const bend = data.stage === 'race' ? Math.sin(heading) : 0
      const angle = o.angle + bend * 0.55 + (lift?.tilt ?? 0) - spin * spin * Math.PI * 2
      const kartSize = size * scale * 0.41 * (lift?.scale ?? 1) * giant
      if ((power || champion) && data.stage === 'race' && !invisible && !frozen && !lift) {
        if (power && rank)
          specialFX(this.floor, this.air, track, o, t, undefined, true, size * giant, rank)
        specialFX(this.floor, this.air, track, o, t, power, champion, size * giant, power ? 0 : rank)
      }
      const squash = lift?.squash ?? 0
      const variant = skin
        ? skin + '-' + (star ?? 'base')
        : (star === null ? 'kart' + driver.color : 'star' + star) + '-' + (i % 3)
      if (skin && !this.textures.exists(variant))
        this.textures.addCanvas(variant, vehicle(skin, star === null ? undefined : spectrum[star]))
      if (car.texture.key !== variant) {
        car.setTexture(variant)
        tail.setTexture('trail' + driver.color)
      }
      car
        .setVisible(true)
        .setPosition(x, y)
        .setRotation(angle)
        .setScale(
          kartSize * (1 + 0.23 * squash - 0.56 * crushed),
          kartSize * (1 - 0.32 * squash + 0.18 * crushed),
        )
        .setAlpha(invisible ? 0.2 + 0.07 * Math.sin(t * 11) : fx === 2 ? 0.78 : 1)
      const depth = lift ? (focus ? 4.45 : 4.4) : power ? 4.3 : focus ? 4 : champion ? 3.5 : 3
      if (car.depth !== depth) car.setDepth(depth)
      tail.setVisible(fx === 1 && !power)
      if (fx === 1 && !power)
        tail
          .setPosition(x - Math.cos(angle) * size * scale * 7, y - Math.sin(angle) * size * scale * 7)
          .setRotation(angle)
          .setScale(scale * size * (0.6 + 0.1 * Math.sin(t * 34 + i)), scale * size * 0.8)
      if (!lift && !frozen && !invisible)
        this.effects.exhaust(t, i, o.x, o.y, angle, size * giant, fx, palette[driver.color], focus, bend)
      if (focus && !power && !champion && !lift) this.mark(i, x, y, t, pose.zoom, !!shot)
    })
    this.effects.end(t)
    this.eventLayer.draw(data, pose, this.sprites, scale, t)
    soundFrame(data, pose, (id) => ({ x: this.sprites[id].x / scale, y: this.sprites[id].y / scale }))
    this.names.draw(
      data,
      drivers.value,
      pose,
      this.sprites,
      [...this.pickups, this.rare, this.shell, this.crown, ...this.projectiles],
      now,
    )
  }
}

export function mountGame(parent: HTMLElement, names: HTMLCanvasElement, eventLayer: HTMLCanvasElement) {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    scene: new PixelCity(new Nameplates(names, scale), new EventLayer(eventLayer)),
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
