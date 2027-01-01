import { world } from '../../shared/courses'
import type { CameraState } from '../../shared/protocol'

export type Subject = { x: number; y: number; angle: number; boosted: boolean; span?: number }
export type Pose = { x: number; y: number; zoom: number; rotation: number }

export const fullZoom = 360 / world.width
const base: Pose = { x: world.width / 2, y: world.height / 2, zoom: fullZoom, rotation: 0 }

// A rank, not a fixed driver, keeps the moving pack in shot as cars pass.
export function packId(order: number[]) {
  return order[Math.floor(order.length * 0.3)]
}
const clamp = (n: number, limit: number) => Math.min(limit, Math.max(-limit, n))
const approach = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)
const radians = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

// The logical camera is independent of the canvas resolution. None of the
// shake is fed back into the follow position, the HUD or the simulation.
export class CameraRig {
  private center = { x: base.x, y: base.y }
  private angle = 0
  private zoom = 1
  private travel = 0
  private driver: number | null = null
  private pose = base
  private lastCut = -1

  reset() {
    this.center = { x: base.x, y: base.y }
    this.angle = 0
    this.zoom = 1
    this.travel = 0
    this.driver = null
    this.pose = base
    this.lastCut = -1
    return base
  }

  update(
    state: CameraState,
    subject: Subject | null,
    seconds: number,
    dt: number,
    count: number,
  ): Pose {
    if (dt <= 0) return this.pose
    const shot = state.shot
    const chasing = shot?.view === 'chase'
    const target = shot?.id ?? -1
    // A short jump, attack or teleport would finish before a cross-track pan.
    // Cut to the new location and then ease in the final zoom.
    if (
      subject &&
      shot &&
      (((shot.kind === 'welcome' || shot.kind === 'steer') && this.driver !== shot.id) ||
        shot.kind === 'swap' ||
        shot.kind === 'giant' ||
        shot.kind === 'star' ||
        shot.kind === 'jump' ||
        shot.kind === 'bomb' ||
        shot.kind === 'leaderBomb' ||
        shot.kind === 'missile' ||
        shot.kind === 'invisible') &&
      this.lastCut !== shot.since
    ) {
      this.lastCut = shot.since
      this.center = { x: subject.x, y: subject.y }
      this.driver = target
      this.angle = chasing ? radians(-Math.PI / 2 - subject.angle) : 0
      this.travel = 1
      this.zoom = 1.28 / fullZoom
    }
    const switching = this.driver !== null && this.driver !== target
    if (
      switching &&
      subject &&
      Math.hypot(subject.x - this.center.x, subject.y - this.center.y) > 185
    ) {
      // Break a long cross-track pan with an establishing shot.
      this.driver = null
    }
    const framing =
      (!!shot || state.mode === 'auto') && !!subject && (this.driver !== null || this.travel === 0)
    if (framing && subject) {
      if (this.driver === null) this.center = { x: subject.x, y: subject.y }
      this.driver = target
      // Place the kart slightly below the middle of the chase frame.
      const ahead = chasing ? 35 : shot ? 19 : 32
      const ease = approach(
        shot?.kind === 'bomb' || shot?.kind === 'missile' ? 15 : chasing ? 10 : 7,
        dt,
      )
      this.center.x += (subject.x + Math.cos(subject.angle) * ahead - this.center.x) * ease
      this.center.y += (subject.y + Math.sin(subject.angle) * ahead - this.center.y) * ease
    }
    const framingZoom =
      shot?.kind === 'welcome'
        ? 2.08
        : shot?.kind === 'steer'
          ? 2.14
          : shot?.kind === 'champion'
            ? 3.15
            : shot?.kind === 'star'
              ? 2.7
              : shot?.kind === 'giant'
                ? 2.07
                : chasing
                  ? 2.38
                  : shot
                    ? 1.87
                    : 1.02
    const defaultZoom = (framingZoom + (count === 200 ? 0.12 : count === 30 ? -0.06 : 0)) / fullZoom
    // Smoothstep both ends of a shot. Ease the subject's *screen* offset
    // separately so zoom never pushes an outside-lane kart out of frame.
    const followZoom = subject?.span
      ? Math.min(defaultZoom, Math.max(1, 202 / (subject.span * fullZoom)))
      : defaultZoom
    if (framing) {
      this.travel = Math.min(1, this.travel + dt / 0.85)
      this.zoom += (followZoom - this.zoom) * approach(6, dt)
    } else {
      this.travel = Math.max(0, this.travel - dt / 0.84)
      if (!this.travel) return this.reset()
    }
    const ease = this.travel ** 2 * (3 - 2 * this.travel)
    const zoom = 1 + (this.zoom - 1) * ease
    const amount = 1 - (1 - ease) / zoom
    const yaw = chasing && subject && framing && this.travel > 0.28 ? -Math.PI / 2 - subject.angle : 0
    const turn = radians(yaw - this.angle) * approach(chasing ? 5 : 6, dt)
    this.angle = radians(this.angle + clamp(turn, 3.6 * dt))
    const noise = shot && state.shake ? amount * (subject?.boosted ? 1.1 : 0.58) : 0
    const wave = (rate: number) => Math.sin(seconds * rate)
    const wobble = noise / (zoom * fullZoom)
    return (this.pose = {
      x: base.x + (this.center.x - base.x) * amount + wobble * (wave(17) + 0.52 * wave(35)),
      y: base.y + (this.center.y - base.y) * amount + wobble * (wave(23) + 0.45 * wave(44)),
      rotation: this.angle + noise * 0.002 * wave(11),
      zoom: zoom * fullZoom,
    })
  }
}
