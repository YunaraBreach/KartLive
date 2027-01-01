import { timing } from '../../shared/items'
import type { Snapshot } from '../../shared/protocol'
import type { Pose } from './camera'
import { projection } from './nameplates'

// Minimum spacing per family, in race seconds. Multiple simultaneous contacts
// in a dense pack should sound like one impact.
const spacing = {
  boost: 0.55,
  bomb: 0.32,
  missile: 0.32,
  blast: 0.22,
  spring: 0.4,
  sparkle: 0.45,
  bump: 0.7,
}
export type Effect = keyof typeof spacing
type Point = { x: number; y: number }
type Event = { kind: Effect; id: number; point?: Point }
export type Cue = { kind: Effect; level: number; pan: number }

function changes(before: Snapshot, s: Snapshot) {
  const events: Event[] = []
  const old = before.items,
    current = s.items
  const shot = s.camera.shot
  for (let id = 0; id < s.motion.length; id++) {
    if (
      s.motion[id][2] === 1 &&
      current.active[id]?.pad === old.active[id]?.pad &&
      (before.motion[id]?.[2] !== 1 ||
        (shot?.kind === 'turbo' && shot.id === id && shot.since !== before.camera.shot?.since))
    )
      events.push({ kind: 'boost', id })
    const power = current.powers[id]
    if (power && power.at !== old.powers[id]?.at)
      events.push({ kind: power.kind === 'giant' ? 'boost' : 'sparkle', id })
    const effects = current.active[id],
      last = old.active[id]
    if (!effects) continue
    for (const key of [
      'ramp',
      'pad',
      'crush',
      'spin',
      'freeze',
      'jump',
      'shield',
      'magnet',
      'invisible',
      'dodge',
      'block',
      'bump',
    ] as const) {
      const end = effects[key]
      if (!end || end <= s.elapsed || end === last?.[key]) continue
      const kind =
        key === 'spin' || key === 'freeze'
          ? 'blast'
          : key === 'pad'
            ? 'boost'
            : key === 'ramp' || key === 'jump'
              ? 'spring'
              : key === 'bump' || key === 'crush'
                ? 'bump'
                : 'sparkle'
      events.push({ kind, id })
    }
  }
  for (const p of current.shots) {
    const was = old.shots.find((o) => o.id === p.id)
    if (p.end) {
      if (!was?.end && p.end.reason === 'wall') events.push({ kind: 'blast', id: p.source, point: p })
      continue
    }
    if (p.kind === 'bomb' && !was) events.push({ kind: 'bomb', id: p.source, point: p })
    if (p.kind === 'missile' && s.elapsed >= p.at + timing.lock && before.elapsed < p.at + timing.lock)
      events.push({ kind: 'missile', id: p.source, point: p })
  }
  if (current.shell && current.shell.at !== old.shell?.at)
    events.push({ kind: current.shell.kind === 'leaderBomb' ? 'bomb' : 'missile', id: current.shell.source })
  if (current.swap && current.swap.at !== old.swap?.at)
    events.push({ kind: 'sparkle', id: current.swap.source })
  return events
}

export function spatial(pose: Pose, point: Point) {
  // Screen coordinates include rotation, so left and right also work in chase view.
  const p = projection(pose)(point.x, point.y)
  const dx = (p.x - 180) / 180,
    dy = (p.y - 202) / 202
  const d = Math.hypot(dx, dy)
  if (d >= 0.96 || pose.zoom < 1.15) return
  return { level: Math.max(0, 1 - (d / 0.96) ** 2) ** 2, pan: dx * 0.68 }
}

export class SoundCues {
  private previous?: Snapshot
  private next = 0
  private ready = new Map<Effect, number>()
  private waiting?: { event: Event; until: number }

  reset() {
    this.previous = undefined
    this.ready.clear()
    this.next = 0
    this.waiting = undefined
  }

  frame(s: Snapshot, pose: Pose, kart: (id: number) => Point): Cue | undefined {
    const before = this.previous
    this.previous = s
    const shot = s.camera.shot
    if (
      !before ||
      before.round !== s.round ||
      before.motion.length > s.motion.length ||
      before.stage !== 'race' ||
      s.stage !== 'race' ||
      s.paused ||
      before.paused ||
      s.elapsed - before.elapsed > 0.32 ||
      s.elapsed < before.elapsed ||
      s.sound.muted ||
      !s.sound.effects ||
      !shot
    ) {
      this.next = 0
      this.ready.clear()
      this.waiting = undefined
      return
    }
    if (s === before && !this.waiting) return
    const events = s === before ? [] : changes(before, s)
    const queued = this.waiting
    this.waiting = undefined
    if (queued && queued.until >= s.elapsed && queued.event.id === shot.id) events.push(queued.event)
    let best: Cue | undefined
    let score = 0
    for (const event of events) {
      const { kind, id } = event
      if ((this.ready.get(kind) ?? 0) > s.elapsed) continue
      const pos = spatial(pose, event.point ?? kart(id))
      // A boost may trigger the very zoom that brings its source into earshot.
      if (kind === 'boost' && id === shot.id && s.motion[id][2] === 1 && (!pos || pos.level < 0.4)) {
        this.waiting = event === queued?.event ? queued : { event, until: s.elapsed + 0.8 }
        continue
      }
      if (!pos || pos.level < 0.04 || s.elapsed < this.next) continue
      const weight = pos.level * (id === shot.id ? 2 : 1) * (kind === 'bump' ? 0.3 : 1)
      if (weight > score) {
        best = { kind, ...pos }
        score = weight
      }
    }
    if (best) {
      this.ready.set(best.kind, s.elapsed + spacing[best.kind])
      this.next = s.elapsed + 0.095
    }
    return best
  }
}
