import type { CameraState } from '../../shared/protocol'

export type Subject = { x: number; y: number; angle: number; boosted: boolean }
export type Pose = { x: number; y: number; zoom: number; rotation: number }

const base: Pose = { x: 180, y: 202, zoom: 1, rotation: 0 }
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

  reset() {
    this.center = { x: base.x, y: base.y }
    this.angle = 0
    this.zoom = 1
    this.travel = 0
    this.driver = null
    this.pose = base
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
    const switching = shot && this.driver !== null && this.driver !== shot.id
    if (switching && subject && Math.hypot(subject.x - this.center.x, subject.y - this.center.y) > 85) {
      // Break a long cross-track pan with an establishing shot.
      this.driver = null
    }
    const framing = !!shot && !!subject && (this.driver !== null || this.travel === 0)
    if (framing && shot && subject) {
      if (this.driver === null) this.center = { x: subject.x, y: subject.y }
      this.driver = shot.id
      // Place the kart slightly below the middle of the chase frame.
      const ahead = chasing ? 24 : 9
      const ease = approach(chasing ? 10 : 7, dt)
      this.center.x += (subject.x + Math.cos(subject.angle) * ahead - this.center.x) * ease
      this.center.y += (subject.y + Math.sin(subject.angle) * ahead - this.center.y) * ease
    }
    const followZoom = (chasing ? 3.05 : 2.12) + (count === 200 ? 0.34 : count === 30 ? -0.18 : 0)
    // Smoothstep both ends of a shot. Ease the subject's *screen* offset
    // separately so zoom never pushes an outside-lane kart out of frame.
    if (framing) {
      this.travel = Math.min(1, this.travel + dt / 0.85)
      this.zoom += (followZoom - this.zoom) * approach(6, dt)
    } else {
      this.travel = Math.max(0, this.travel - dt / 1.12)
      if (!this.travel) return this.reset()
    }
    const ease = this.travel ** 2 * (3 - 2 * this.travel)
    const zoom = 1 + (this.zoom - 1) * ease
    const amount = 1 - (1 - ease) / zoom
    const yaw = chasing && subject && framing && this.travel > 0.28 ? -Math.PI / 2 - subject.angle : 0
    const turn = radians(yaw - this.angle) * approach(chasing ? 5 : 6, dt)
    this.angle = radians(this.angle + clamp(turn, 3.6 * dt))
    const noise = state.shake ? amount * (subject?.boosted ? 1.1 : 0.58) : 0
    const wave = (rate: number) => Math.sin(seconds * rate)
    const wobble = noise / zoom
    return (this.pose = {
      x: base.x + (this.center.x - base.x) * amount + wobble * (wave(17) + 0.52 * wave(35)),
      y: base.y + (this.center.y - base.y) * amount + wobble * (wave(23) + 0.45 * wave(44)),
      rotation: this.angle + noise * 0.002 * wave(11),
      zoom,
    })
  }
}
