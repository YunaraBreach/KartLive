import { flightPose } from '../../shared/road'
import type Phaser from 'phaser'
import {
  jumpPose,
  powerAt,
  timing,
  type Shell,
  type Projectile,
  type ItemState,
} from '../../shared/items'
import type { trackFor } from '../../shared/courses'

type Layer = Phaser.GameObjects.Graphics
type Point = { x: number; y: number }
type Track = ReturnType<typeof trackFor>
const tau = Math.PI * 2

function burst(g: Layer, x: number, y: number, f: number, color: number, radius: number) {
  if (f < 0 || f >= 1) return
  const alpha = 1 - f
  g.lineStyle(2 * alpha + 0.35, color, alpha).strokeCircle(x, y, 5 + f * radius)
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12 + f * 0.42
    const r = 6 + radius * f * (1 + (j % 3) * 0.26)
    const s = 1 + 2 * alpha
    g.fillStyle(j % 3 ? color : 0xffffff, alpha).fillRect(
      x + Math.cos(a) * r - s / 2,
      y + Math.sin(a) * r - s / 2,
      s,
      s,
    )
  }
}

// The projectile first covers the gap to the leader, even across a lap.
// Its final approach stays in the camera long enough to read the attack.
export function shellPoint(shell: Shell, t: number, p: number, lane: number, track: Track) {
  const f = Math.min(1, Math.max(0, (t - shell.at) / timing.flight))
  const gap = p - shell.from
  const near = Math.min(95 / track.length, gap)
  const remaining = Math.max(0, 1 - f * 2) * (gap - near) + near * (1 - f * f)
  const offset =
    shell.offset + (lane - shell.offset) * f + Math.sin(f * 3 * tau) * Math.sin(f * Math.PI) * 6
  return track.locate(p - remaining, offset)
}

export function projectile(g: Layer, shell: Shell, t: number, p: number, lane: number, track: Track) {
  const target = track.locate(p, lane)
  const bomb = shell.kind === 'leaderBomb'
  const radius = 14 + Math.cos(t * 10) * 1.5
  g.lineStyle(1.4, bomb ? 0xffb533 : 0x68dfff, 0.95).strokeCircle(target.x, target.y, radius)
  for (let i = 0; i < 4; i++) {
    const a = t * 3 + (i * Math.PI) / 2
    const c = Math.cos(a),
      s = Math.sin(a)
    g.lineStyle(2, 0xffffff).lineBetween(
      target.x + c * 11,
      target.y + s * 11,
      target.x + c * 19,
      target.y + s * 19,
    )
  }
  let pos = shellPoint(shell, t, p, lane, track)
  const tip = pos
  for (let i = 1; i <= 13; i++) {
    const prev = shellPoint(shell, t - i * 0.014, p, lane, track)
    const f = 1 - i / 14
    g.lineStyle(8 * f, bomb ? 0xff7031 : 0x237cff, 0.62 * f)
      .lineBetween(pos.x, pos.y, prev.x, prev.y)
      .lineStyle(2 * f, bomb ? 0xffea95 : 0xd3ffff, f)
      .lineBetween(pos.x, pos.y, prev.x, prev.y)
    pos = prev
  }
  return tip
}

// Square lock-on reticle, rolling fuse trail and a short-lived impact. All
// frames follow the server clock, even after a pause or a late connection.
export function shotFX(g: Layer, shot: Projectile, t: number, target?: Point) {
  const { x, y, end } = shot
  const bomb = shot.kind === 'bomb'
  const color = bomb ? 0xff9635 : 0xff456e
  if (end && t >= end.at) {
    const f = (t - end.at) / timing.blast
    const escaped = end.reason === 'evaded'
    burst(g, x, y, f, escaped ? 0x9ba6ff : color, escaped ? 16 : 30)
    if (!escaped) burst(g, x, y, f * 1.6, 0xffed86, 17)
    return false
  }
  if (t < shot.at) return false
  if (target) {
    const r = 13 + Math.max(0, 1 - (t - shot.at) / timing.lock) * 11
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const x = target.x + sx * r,
          y = target.y + sy * r
        for (const [width, tint] of [
          [3.5, 0x3f112e],
          [2, 0xff3868],
        ]) {
          g.lineStyle(width, tint)
            .beginPath()
            .moveTo(x - sx * 7, y)
            .lineTo(x, y)
            .lineTo(x, y - sy * 7)
            .strokePath()
        }
        g.fillStyle(0xfff0cc).fillRect(x - 1, y - 1, 2, 2)
      }
    if (t - shot.at < timing.lock) return false
  }
  const dx = Math.cos(shot.angle),
    dy = Math.sin(shot.angle)
  const trail = Math.min(32, Math.max(0, t - shot.at - (bomb ? 0 : timing.lock)) * 320)
  g.lineStyle(7, color, 0.32)
    .lineBetween(x, y, x - trail * dx, y - trail * dy)
    .lineStyle(2.4, 0xffdd85, 0.9)
    .lineBetween(x, y, x - trail * dx * 0.8, y - trail * dy * 0.8)
  for (let i = 0; i < 8; i++) {
    const u = (t * 4 + i / 8) % 1,
      s = u * 5 * Math.sin(i * 37 + t * 11)
    g.fillStyle(i % 2 ? color : 0xfff68a, 1 - u).fillRect(
      x - dx * trail * u + dy * s,
      y - dy * trail * u - dx * s,
      2.4,
      2.4,
    )
  }
  return true
}

export function kartFX(
  floor: Layer,
  g: Layer,
  state: ItemState,
  id: number,
  t: number,
  ground: Point & { angle: number },
  rotation: number,
) {
  const status = state.active[id]
  const { x, y } = ground
  const swap = state.swap
  if (swap && (swap.source === id || swap.target === id)) {
    const f = Math.max(0, (t - swap.at) / timing.portal)
    const color = swap.source === id ? 0xffcc37 : 0xff68ba
    burst(g, x, y, f * 4, color, 42)
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + t * 4
      const r = 17 + Math.sin(f * 12) * 2
      floor
        .lineStyle(2.6, i % 2 ? 0xfff3c1 : color, 1 - f * f)
        .beginPath()
        .arc(x, y, r, a, a + 0.53)
        .strokePath()
      g.fillStyle(color, 1 - f * f).fillRect(
        x + Math.cos(a) * 23 - 1,
        y + Math.sin(a) * 23 - 1,
        2.4,
        2.4,
      )
    }
  }
  if (!status) return
  const { jump = 0, shield = 0, magnet = 0, block = 0, bump = 0, freeze = 0 } = status
  if (status.dodge && status.dodge > t)
    burst(g, x, y, 1 - (status.dodge - t) / timing.dodge, 0xb7afff, 21)
  const transformed = powerAt(state, id, t)
  if ((status.invisible ?? 0) > t && !transformed) {
    // Let viewers follow the silhouette even while opponents lose their lock.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * tau - t * 1.5,
        r = 12 + Math.sin(5 * t + i)
      g.fillStyle(i % 3 ? 0xc2baff : 0x9cffff, 0.9).fillRect(
        x + Math.cos(a) * r - 1.6,
        y + Math.sin(a) * r - 0.8,
        3.2,
        1.6,
      )
    }
    const scan = (t * 1.75) % 1
    g.fillStyle(0xcbbaff, Math.sin(scan * Math.PI) * 0.66).fillRect(x - 10, y + scan * 20 - 10, 20, 1.3)
  }
  if ((status.spin ?? 0) > t) {
    const f = 1 - (status.spin! - t) / timing.spin
    burst(g, x, y, f * 1.3, 0xff8624, 22)
    burst(g, x, y, f * 2, 0xffed76, 14)
    if (f >= 0 && f < 0.45) g.fillStyle(0xfffaad, 0.8 * (1 - f / 0.45)).fillCircle(x, y, 11 + f * 10)
    for (let i = 0; i < 3; i++) {
      const a = t * 10 + (tau * i) / 3
      g.lineStyle(1.5, 0xffda49, 1 - f)
        .beginPath()
        .arc(x, y, 12, a, a + 1.35)
        .strokePath()
    }
  }
  if (shield > t && !transformed) {
    const r = 13 + Math.sin(t * 7) * 0.7
    g.fillStyle(0x43ffce, 0.12)
      .fillCircle(x, y, r)
      .lineStyle(1.3, 0x57ffcc, 0.92)
      .strokeCircle(x, y, r)
      .lineStyle(1.5, 0xf5ffff, 0.9)
      .beginPath()
      .arc(x, y, r - 2, 3.8, 4.65)
      .strokePath()
  }
  if (magnet > t) {
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * tau) / 3,
        r = 14
      floor
        .lineStyle(1.4, 0xd57aff, 0.92)
        .beginPath()
        .arc(x, y, r, a, a + 1.25)
        .strokePath()
      g.fillStyle(0xff9aff).fillRect(
        x + Math.cos(a + 1.25) * r - 1,
        y + Math.sin(a + 1.25) * r - 1,
        2.3,
        2.3,
      )
    }
  }
  if (block > t) burst(g, x, y, 1 - (block - t) / 0.55, 0x50ffbe, 30)
  if (bump > t) burst(g, x, y, 1 - (bump - t) / timing.contact, 0xffae3e, 13)
  if (freeze > t) {
    const f = 1 - (freeze - t) / timing.freeze
    if (state.shell?.kind === 'leaderBomb' && state.shell.target === id) {
      burst(g, x, y, f * 2.7, 0xff732a, 45)
      burst(g, x, y, f * 4.1, 0xffed86, 31)
    }
    burst(g, x, y, f * 4, 0x5cdaff, 33)
    const alpha = Math.min(1, (freeze - t) * 5)
    floor.fillStyle(0x408aff, 0.42 * alpha).fillCircle(x, y, 15)
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8 + t * 0.55,
        c = Math.cos(a),
        s = Math.sin(a)
      const r = 11 + Math.sin(t * 9 + j) * 1.2
      g.fillStyle(j % 2 ? 0x65e7ff : 0x3288ff, 0.84 * alpha).fillTriangle(
        x + r * c + 3 * s,
        y + r * s - 3 * c,
        x + (r + 6) * c,
        y + (r + 6) * s,
        x + r * c - 3 * s,
        y + r * s + 3 * c,
      )
    }
    g.lineStyle(1.6, 0xc0fcff, alpha)
      .beginPath()
      .arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + tau * (1 - f))
      .strokePath()
  }
  const { ramp = 0, pad = 0 } = status
  if (pad > t) {
    const u = 1 - (pad - t) / timing.pad
    burst(floor, x, y, u * 4, 0xffcb25, 25)
    for (const sign of [-1, 1]) {
      const dx = Math.cos(ground.angle),
        dy = Math.sin(ground.angle)
      const ox = x - sign * 5 * dy,
        oy = y + sign * 5 * dx
      const length = (25 + Math.sin(30 * t) * 5) * Math.min(1, (pad - t) * 4)
      floor
        .lineStyle(3, 0xff4376, 0.72)
        .lineBetween(ox, oy, ox - dx * length, oy - dy * length)
        .lineStyle(1.3, 0xffef79, 1)
        .lineBetween(ox, oy, ox - dx * length * 0.83, oy - dy * length * 0.83)
    }
  }
  if (ramp && ramp + timing.landing > t) {
    const pose = flightPose(t, ramp, timing.ramp)
    const h = pose.height
    const ax = x - Math.sin(rotation) * h,
      ay = y - Math.cos(rotation) * h
    if (t < ramp) {
      const arc = h / 43
      floor.fillStyle(0x040418, 0.68 - 0.23 * arc).fillEllipse(x, y, 21 - 7 * arc, 13 - 5 * arc)
      floor.lineStyle(1.15, 0x6fffed, 0.68).strokeEllipse(x, y, 21 - 7 * arc, 13 - 5 * arc)
      burst(floor, x, y, (t - ramp + timing.ramp) / 0.39, 0x64ffff, 25)
      // Thin slipstreams curve away from the kart towards its shadow.
      const dx = Math.cos(ground.angle),
        dy = Math.sin(ground.angle)
      for (const sign of [-1, 1]) {
        const spread = 8 * sign * pose.scale
        const bx = ax - dy * spread,
          by = ay + dx * spread
        for (let i = 0; i < 6; i++) {
          const u = (i + 1) / 6,
            v = i / 6
          const px = (f: number) => bx - dx * f * 32 + Math.sin(rotation) * h * f * f * 0.44
          const py = (f: number) => by - dy * f * 32 + Math.cos(rotation) * h * f * f * 0.44
          g.lineStyle(2.4 - u * 1.8, i < 2 ? 0xffffff : 0x5cf7ff, arc * (1 - v)).lineBetween(
            px(v),
            py(v),
            px(u),
            py(u),
          )
        }
      }
    } else {
      burst(floor, x, y, pose.land, 0x7dffed, 26)
      burst(g, x, y, pose.land * 1.5, 0xfff7cb, 15)
    }
    return { ...pose, x: ax, y: ay }
  }
  if (jump && jump + timing.landing > t) {
    const pose = jumpPose(t, jump)
    if (t < jump) {
      floor.fillStyle(0x08061c, 0.62).fillEllipse(x, y, 19, 10)
      burst(floor, x, y, (t - jump + timing.jump) / 0.45, 0xff6653, 25)
    } else {
      burst(floor, x, y, pose.land, 0xffda83, 19)
    }
    // Project elevation towards the top of the screen even in chase mode.
    return { ...pose, x: x - Math.sin(rotation) * pose.height, y: y - Math.cos(rotation) * pose.height }
  }
}
