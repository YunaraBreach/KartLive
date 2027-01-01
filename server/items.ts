import { blastRadius, type Meteor } from '../shared/events.ts'
import { gridFor, trackFor } from '../shared/courses.ts'
import { advanceShot, contact } from './projectiles.ts'
import { drawRare } from './rare.ts'
import type { Strip } from '../shared/road.ts'
import {
  bonusProblem,
  bonusRules,
  boxes,
  giftProblem,
  timing,
  isPower,
  powerAt,
  giantScale,
  firstEligible,
} from '../shared/items.ts'
import type { Bonus, Gift, ItemState, Status, Impact, RareDrop } from '../shared/items.ts'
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

// Rotate the enabled slots. Over five rounds each turbo is available
// three times, keeping the distribution even across the circuit.
const turboRotation = [true, false, true, false, true]

export class RaceItems {
  // The grid has a short safe launch. Hide objects until they can be hit.
  private ready: number[]
  private readonly kartScale: number
  private readonly lanes: number
  private readonly rules
  private nextShot = 0
  private rare: RareDrop | null = null
  private rolledLap = -1

  constructor(
    private readonly track = trackFor('city'),
    count = 100,
    round = 1,
    private chaos = false,
  ) {
    const grid = gridFor(count)
    this.kartScale = grid.kartScale
    this.lanes = grid.lanes
    this.rules = bonusRules(count)
    let turbo = round - 1
    this.ready = boxes.map(([, , kind, group]) => {
      if (kind === 'turbo' && !turboRotation[turbo++ % turboRotation.length]) return Infinity
      if (group) return group > this.rules.copies ? Infinity : kind === 'invisible' ? 0 : 3
      return kind === 'trap' ? 2 : kind === 'turbo' ? 2.5 : 0
    })
  }
  private state: ItemState = {
    active: {},
    powers: {},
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
      rare: this.rare,
      items: { ...this.state, powers: { ...this.state.powers }, active: { ...this.state.active } },
    }
  }

  has(id: number, kind: Impact, t: number) {
    return (this.state.active[id]?.[kind] ?? 0) > t + 1e-8
  }

  power(id: number, t: number) {
    return powerAt(this.state, id, t)
  }

  private evade(id: number, t: number) {
    this.state.shots = this.state.shots.map((s) =>
      s.target === id && !s.end ? { ...s, end: { at: t, reason: 'evaded' } } : s,
    )
  }

  private apply(id: number, changes: Status) {
    this.state.active[id] = { ...this.state.active[id], ...changes }
  }

  shield(id: number, t: number) {
    this.apply(id, { shield: t + timing.shield })
  }

  cast(kind: Gift | 'leaderBomb', id: number, t: number, order: number[], cars: Kart[], goal = laps) {
    const gift = kind === 'leaderBomb' ? 'shell' : kind
    const leader = order[0]
    const first = cars[leader],
      sender = cars[id]
    const error = giftProblem(gift, id, leader, goal - first.progress, t, this.state)
    if (error) return error
    if (isPower(gift)) {
      this.state.powers[id] = { kind: gift, at: t, hits: [] }
      // A transformation can rescue a kart already trapped, spun or frozen.
      sender.slowUntil = 0
      this.apply(id, { jump: 0, freeze: 0, spin: 0, bump: 0, crush: 0 })
      this.evade(id, t)
      if (this.state.shell?.target === id && this.state.shell.outcome === 'hit') this.state.shell = null
      return
    }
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
      this.state.shell = {
        ...action,
        kind: kind === 'leaderBomb' ? kind : 'missile',
        from: sender.progress,
        offset: sender.offset,
        outcome: 'flying',
      }
      this.state.shellReady = t + timing.shellDelay
    }
  }

  activate(kind: Bonus, car: Kart, t: number, order: number[]) {
    const id = car.id
    const reason = bonusProblem(kind, id, order, t, this.state)
    if (reason) return reason
    if (kind === 'invisible') {
      this.apply(id, { invisible: t + timing.invisible })
      this.evade(id, t)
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

  get leaderAttack() {
    return this.state.shell
  }

  positions(cars: Kart[], t = 0) {
    if (
      !this.state.shots.length &&
      !Object.values(this.state.powers).some((p) => p.kind === 'giant' && t < p.at + timing.giant)
    )
      return []
    return cars.map((car) => this.track.locate(car.progress, car.offset))
  }

  crush(
    t: number,
    cars: Kart[],
    before: ReturnType<RaceItems['positions']>,
    after: ReturnType<RaceItems['positions']>,
  ) {
    if (!before.length) return
    for (const key in this.state.powers) {
      const id = Number(key),
        power = this.power(id, t)
      if (power?.kind !== 'giant' || this.has(id, 'ramp', t)) continue
      const origin = before[id],
        end = after[id]
      const extent = this.kartScale * (1 + giantScale(t - power.at))
      // Sweep relative motion in the kart's own axes. A front bumper reaches
      // farther than a side pod, including in turns and across the finish line.
      const c = Math.cos(end.angle),
        s = Math.sin(end.angle)
      const local = (x: number, y: number) => ({ x: (x * c + y * s) / 10, y: (y * c - x * s) / 7 })
      const start = { x: 0, y: 0 }
      const step = local(end.x - origin.x, end.y - origin.y)
      const hits: number[] = []
      for (const car of cars) {
        const j = car.id
        if (
          j === id ||
          this.power(j, t) ||
          power.hits.includes(j) ||
          this.has(j, 'jump', t) ||
          this.has(j, 'ramp', t) ||
          this.has(j, 'crush', t)
        )
          continue
        const a = local(before[j].x - origin.x, before[j].y - origin.y)
        const b = local(after[j].x - origin.x, after[j].y - origin.y)
        if (!contact(start, step.x, step.y, a, b, extent, 1)) continue
        hits.push(j)
        car.speed *= 0.5
        this.apply(j, { crush: t + timing.crush })
      }
      if (hits.length) this.state.powers[id] = { ...power, hits: [...power.hits, ...hits] }
    }
  }

  moveShots(
    t: number,
    cars: Kart[],
    before: ReturnType<RaceItems['positions']>,
    after = this.positions(cars, t),
  ) {
    const hits: { source: number; victim: number; kind: 'bomb' | 'missile'; count: number }[] = []
    if (!before.length || !this.state.shots.length) return hits
    const immune = (id: number) => !!this.power(id, t) || this.has(id, 'invisible', t)
    this.state.shots = this.state.shots
      .filter((s) => !s.end || s.end.at + timing.blast > t)
      .map((s) => {
        const next = advanceShot(
          s,
          t,
          this.track,
          before,
          after,
          (id) => immune(id) || (s.kind === 'bomb' && this.has(id, 'ramp', t)),
          this.kartScale,
        )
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
    if (this.power(id, t)) {
      this.apply(id, { block: t + 0.55 })
      return true
    }
    if (!this.has(id, 'shield', t)) return false
    this.apply(id, { shield: 0, block: t + 0.55 })
    return true
  }

  update(t: number, cars: Kart[]) {
    const { active, swap, shell } = this.state
    for (const key in this.state.powers) {
      const id = Number(key)
      if (t + 1e-8 >= this.state.powers[id].at + timing.powerDelay) delete this.state.powers[id]
    }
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
    const hidden = shell.kind === 'leaderBomb' && this.has(id, 'invisible', t)
    const blocked = hidden || this.absorb(id, t)
    const protection = hidden ? 'invisible' : (this.power(id, t)?.kind ?? 'shield')
    if (!blocked) {
      this.apply(id, { freeze: t + timing.freeze })
      cars[id].speed = 0
    }
    this.state.shell = blocked
      ? { ...shell, outcome: 'blocked', protection }
      : { ...shell, outcome: 'hit' }
    return { id, blocked }
  }

  explode(m: Meteor, cars: Kart[], t: number) {
    const point = this.track.locate(m.at, m.offset)
    for (const car of cars) {
      const id = car.id
      if (
        this.has(id, 'ramp', t) ||
        this.has(id, 'jump', t) ||
        this.has(id, 'spin', t) ||
        this.has(id, 'block', t)
      )
        continue
      const pos = this.track.locate(car.progress, car.offset)
      if (Math.hypot(pos.x - point.x, pos.y - point.y) > blastRadius || this.absorb(id, t)) continue
      this.apply(id, { spin: t + timing.spin })
      car.speed *= 0.3
    }
  }

  roadEffect(kind: 'ramp' | 'pad', car: Kart, t: number) {
    if (this.has(car.id, 'jump', t) || this.has(car.id, 'ramp', t)) return false
    if (kind === 'pad') car.turboUntil = Math.max(car.turboUntil, t + timing.pad)
    this.apply(car.id, { [kind]: t + timing[kind] })
    return true
  }

  rollRare(t: number, order: number[], cars: Kart[], goal: number, road: Strip[], random: () => number) {
    const progress = cars[order[0]].progress
    if (t + 1e-8 < 5 || progress < 0) return
    if (goal - progress <= 0.3) {
      this.rare = null
      return
    }
    const lap = Math.floor(progress)
    if (lap <= this.rolledLap) return
    this.rolledLap = lap
    this.rare = drawRare(random, order, cars, road, this.track.length, this.lanes)
  }

  collectRare(car: Kart, old: number, t: number, order: number[], cars: Kart[], goal: number) {
    const drop = this.rare
    if (!drop || Math.abs(car.offset - drop.offset) > 8) return
    if (Math.floor(old - drop.at) === Math.floor(car.progress - drop.at)) return
    if (this.has(car.id, 'jump', t) || this.has(car.id, 'ramp', t)) return
    // Eligibility is evaluated again on contact. An ineligible kart leaves the pickup intact.
    if (order.indexOf(car.id) < firstEligible(drop.kind, order.length)) return
    if (this.cast(drop.kind, car.id, t, order, cars, goal)) return
    this.rare = null
    return drop.kind
  }

  collect(car: Kart, old: number, t: number, order: number[] = []) {
    const id = car.id
    if (this.has(id, 'jump', t) || this.has(id, 'ramp', t)) return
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
        this.ready[i] = t + this.rules.respawn / (this.chaos && kind !== 'invisible' ? 3 : 1)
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
    if (this.power(rear.id, t) || this.power(front.id, t)) return
    if (rear.speed - front.speed < 0.009 || t < 1) return
    for (const car of [rear, front]) {
      const state = this.state.active[car.id]
      if (
        state &&
        ((state.bump ?? -2) + timing.contactGrace > t ||
          (state.jump ?? 0) > t ||
          (state.ramp ?? 0) > t ||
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
