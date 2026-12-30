import { trackFor } from '../shared/courses.ts'
import { advanceShot } from './projectiles.ts'
import { bonusProblem, bonusRules, boxes, giftProblem, timing } from '../shared/items.ts'
import type { Bonus, Gift, ItemState, Status, Impact } from '../shared/items.ts'
import { laps } from '../shared/protocol.ts'

export type Kart = {
  id: number
  progress: number
  lane: number
  offset: number
  speed: number
  pace: number
  phase: number
  turboUntil: number
  slowUntil: number
  changeAfter: number
  previousLane: number
  setback: number
  boostReady: number
  roseReady: number
}

// Position, passing reservations and grid compensation belong to the slot.
// The driver, their performance, cooldowns and powers stay with the kart.
function slot(car: Kart) {
  const { progress, lane, offset, previousLane, changeAfter, setback, speed } = car
  return { progress, lane, offset, previousLane, changeAfter, setback, speed }
}

export class RaceItems {
  // The grid has a short safe launch. Hide objects until they can be hit.
  private ready: number[]
  private readonly rules
  private nextShot = 0

  constructor(
    private readonly track = trackFor('city'),
    count = 100,
  ) {
    this.rules = bonusRules(count)
    this.ready = boxes.map(([, , kind, group]) => {
      if (group) return group > this.rules.copies ? Infinity : kind === 'invisible' ? 0 : 3
      return kind === 'trap' ? 2 : kind === 'turbo' ? 2.5 : 0
    })
  }
  private state: ItemState = {
    active: {},
    shots: [],
    swap: null,
    shell: null,
    usedSwap: [],
    swapReady: 0,
    shellReady: 0,
  }
  lightningReady = 0

  snapshot(t: number) {
    // All changes to statuses and casts replace the entry, never edit an
    // object already published in a snapshot.
    return {
      boxes: this.ready.map((at) => at <= t),
      items: { ...this.state, active: { ...this.state.active } },
    }
  }

  has(id: number, kind: Impact, t: number) {
    return (this.state.active[id]?.[kind] ?? 0) > t + 1e-8
  }

  private apply(id: number, changes: Status) {
    this.state.active[id] = { ...this.state.active[id], ...changes }
  }

  cast(gift: Gift, id: number, t: number, order: number[], cars: Kart[]) {
    const leader = order[0]
    const first = cars[leader],
      sender = cars[id]
    const error = giftProblem(gift, id, leader, laps - first.progress, t, this.state)
    if (error) return error
    const action = { source: id, target: leader, at: t }
    if (gift === 'swap') {
      const index = order.indexOf(id)
      const old = slot(first)
      Object.assign(first, slot(sender))
      Object.assign(sender, old)
      order[index] = leader
      order[0] = id
      this.state.swap = { ...action, rank: index + 1 }
      this.state.usedSwap = [...this.state.usedSwap, id]
      this.state.swapReady = t + timing.swapDelay
    } else {
      this.state.shell = { ...action, from: sender.progress, offset: sender.offset, outcome: 'flying' }
      this.state.shellReady = t + timing.shellDelay
    }
  }

  activate(kind: Bonus, car: Kart, t: number, order: number[]) {
    const id = car.id
    const reason = bonusProblem(kind, id, order, t, this.state)
    if (reason) return reason
    if (kind === 'invisible') {
      this.apply(id, { invisible: t + timing.invisible })
      this.state.shots = this.state.shots.map((s) =>
        s.target === id && !s.end ? { ...s, end: { at: t, reason: 'evaded' } } : s,
      )
    } else {
      const target = kind === 'missile' ? order[order.indexOf(id) - 1] : null
      const origin = this.track.locate(car.progress, car.offset)
      this.state.shots = [
        ...this.state.shots,
        { id: ++this.nextShot, kind, source: id, target, at: t, ...origin, hits: [], dodges: [] },
      ]
    }
  }

  get shots() {
    return this.state.shots
  }

  positions(cars: Kart[]) {
    if (!this.state.shots.length) return []
    return cars.map((car) => this.track.locate(car.progress, car.offset))
  }

  moveShots(t: number, cars: Kart[], before: ReturnType<RaceItems['positions']>) {
    const hits: { source: number; victim: number; kind: 'bomb' | 'missile'; count: number }[] = []
    if (!before.length) return hits
    const after = this.positions(cars)
    const invisible = (id: number) => this.has(id, 'invisible', t)
    this.state.shots = this.state.shots
      .filter((s) => !s.end || s.end.at + timing.blast > t)
      .map((s) => {
        const next = advanceShot(s, t, this.track, before, after, invisible)
        for (let i = s.dodges.length; i < next.dodges.length; i++)
          this.apply(next.dodges[i], { dodge: t + timing.dodge })
        for (let i = s.hits.length; i < next.hits.length; i++) {
          const victim = next.hits[i]
          this.apply(victim, { spin: t + timing.spin })
          cars[victim].speed *= 0.3
          hits.push({ source: s.source, kind: s.kind, victim, count: i + 1 })
        }
        return next
      })
    return hits
  }

  private absorb(id: number, t: number) {
    if (!this.has(id, 'shield', t)) return false
    this.apply(id, { shield: 0, block: t + 0.55 })
    return true
  }

  update(t: number, cars: Kart[]) {
    const { active, swap, shell } = this.state
    for (const key in active) {
      const id = Number(key),
        status = active[id]
      if (
        (status.bump ?? -1) + timing.contactGrace <= t &&
        Object.values(status).every((end) => end + timing.landing <= t)
      )
        delete active[id]
    }
    if (swap && t + 1e-8 >= swap.at + timing.portal) this.state.swap = null
    if (!shell) return
    if (t + 1e-8 >= shell.at + timing.flight + timing.freeze) {
      this.state.shell = null
      return
    }
    if (shell.outcome !== 'flying' || t + 1e-8 < shell.at + timing.flight) return
    const id = shell.target
    const blocked = this.absorb(id, t)
    if (!blocked) {
      this.apply(id, { freeze: t + timing.freeze })
      cars[id].speed = 0
    }
    this.state.shell = { ...shell, outcome: blocked ? 'blocked' : 'hit' }
    return { id, blocked }
  }

  collect(car: Kart, old: number, t: number, order: number[] = []) {
    const id = car.id
    if (this.has(id, 'jump', t)) return
    const magnet = this.has(id, 'magnet', t)
    for (let i = 0; i < boxes.length; i++) {
      const [p, offset, kind] = boxes[i]
      // Sweep the full step including the finish seam. Magnets only widen
      // the turbo pickup area, never pull a trap into an adjacent lane.
      if (t < this.ready[i] || Math.abs(car.offset - offset) > (magnet && kind === 'turbo' ? 38 : 8))
        continue
      if (Math.floor(old - p) === Math.floor(car.progress - p)) continue
      if (kind === 'bomb' || kind === 'missile' || kind === 'invisible') {
        // Keep a missile on the road if the first driver cannot lock on.
        if (this.activate(kind, car, t, order)) continue
        this.ready[i] = t + this.rules.respawn
        return kind
      }
      if (kind === 'turbo') {
        if (t < car.turboUntil + 2.5) continue
        car.turboUntil = t + 1.8
      } else if (kind === 'trap') {
        this.ready[i] = t + 4.5
        if (this.absorb(id, t)) return 'block'
        this.apply(id, { jump: t + timing.jump })
        car.speed *= 0.65
        return 'jump'
      } else {
        if (this.has(id, kind, t)) continue
        this.apply(id, { [kind]: t + timing[kind] })
      }
      this.ready[i] = t + 2.5
      return kind
    }
  }

  // A fast approach in a blocked lane transfers a little speed. A short
  // grace period on both bumpers prevents a cascading pile-up.
  bump(rear: Kart, front: Kart, t: number) {
    if (rear.speed - front.speed < 0.009 || t < 1) return
    for (const car of [rear, front]) {
      const state = this.state.active[car.id]
      if (
        state &&
        ((state.bump ?? -2) + timing.contactGrace > t ||
          (state.jump ?? 0) > t ||
          (state.freeze ?? 0) > t)
      )
        return
    }
    const impulse = (rear.speed - front.speed) * 0.22
    rear.speed -= impulse * 2
    front.speed += impulse
    for (const car of [rear, front]) this.apply(car.id, { bump: t + timing.contact })
  }
}
