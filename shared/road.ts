import { timing } from './items.ts'
import { world } from './courses.ts'

// Center along a lap, leftmost lane (zero-based), number of lanes.
export type Strip = { kind: 'pad' | 'ramp'; at: number; lane: number; span: number }
export type Steering = { target: number; until: number; command: 'left' | 'right' }
export const padCount = 5
export const stripLength = { ramp: 70, pad: 62 }
export const holdTime = 5
export const turnDelay = 0.25

export function laneOffset(lane: number, lanes: number) {
  return world.laneLimit * ((2 * lane) / (lanes - 1) - 1)
}
export function laneAt(offset: number, lanes: number) {
  return Math.round(((offset / world.laneLimit + 1) * (lanes - 1)) / 2)
}
export function footprint(strip: Strip, lanes: number) {
  const pitch = (2 * world.laneLimit) / (lanes - 1)
  return {
    offset: laneOffset(strip.lane + (strip.span - 1) / 2, lanes),
    width: strip.span * pitch - 1.6,
    length: stripLength[strip.kind],
  }
}

// Signed number of one-lane moves to the nearest edge of a strip.
export function movesTo(strip: Pick<Strip, 'lane' | 'span'>, lane: number) {
  return Math.max(strip.lane, Math.min(strip.lane + strip.span - 1, lane)) - lane
}
export function upcoming(road: Strip[], progress: number, laps: number, length: number) {
  let gap = Infinity
  let next: Strip | undefined
  for (const strip of road) {
    // Count down to takeoff at the lip. For a pad, keep showing the
    // adjacent target while it is still possible to steer onto the paint.
    const half = stripLength[strip.kind] / (2 * length)
    const end = strip.at + half - progress
    const toEnd = end - Math.floor(end)
    const distance = strip.kind === 'ramp' ? toEnd : Math.max(0, toEnd - 2 * half)
    if (distance < gap && progress + distance < laps) {
      next = strip
      gap = distance
    }
  }
  return next && { strip: next, gap }
}

// A free flight follows its ground path. Altitude is projected towards
// the top of the viewer's screen, independently of the camera's yaw.
export function flightPose(t: number, end: number, duration: number) {
  const u = Math.min(1, Math.max(0, 1 + (t - end) / duration))
  const height = 4 * u * (1 - u)
  const land = Math.min(1, Math.max(0, (t - end) / timing.landing))
  return {
    height: height * 43,
    scale: 1 + height * 0.68,
    tilt: Math.sin(u * Math.PI * 2) * 0.22,
    squash: Math.sin(Math.PI * land * 1.7) * (1 - land),
    land,
  }
}
