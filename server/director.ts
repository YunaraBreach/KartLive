import {
  gifts,
  isPower,
  timing,
  type Bonus,
  type Projectile,
  type Gift,
  type RareKind,
} from '../shared/items.ts'
import { holdTime } from '../shared/road.ts'
import { laps } from '../shared/protocol.ts'
import type {
  CameraAction,
  CameraMode,
  CameraState,
  Command,
  Driver,
  Shot,
  Stage,
} from '../shared/protocol.ts'

type Runner = { progress: number; turboUntil: number; slowUntil: number }

// Only the server chooses a shot. The browser animates that shot and the HUD
// using race time, including on a second screen or after a reconnection.
export class Director {
  private mode: CameraMode = 'auto'
  private target: string | null = null
  private shake = true
  private labels: CameraState['labels'] = 'auto'
  private shot: Shot | null = null
  private ranks: number[] = []
  private lastSample = 0
  private nextCut = 5
  private nextPickup = 10
  private lastView: Shot['view'] = 'chase'
  private lastId = -1
  private finalStraight = false

  reset(drivers: Driver[]) {
    this.shot = null
    this.ranks = []
    this.lastSample = 0
    this.nextCut = 5
    this.nextPickup = 10
    this.lastView = 'chase'
    this.lastId = -1
    this.finalStraight = false
    this.checkTarget(drivers)
  }

  rename(before: string, after: string) {
    if (this.target === before) this.target = after
  }

  checkTarget(drivers: Driver[]) {
    if (!drivers.some((d) => d.name === this.target)) this.target = null
  }

  set(action: CameraAction, drivers: Driver[], t: number) {
    if (action.type === 'labels') {
      this.labels = action.mode
      return
    }
    if (action.type === 'shake') {
      this.shake = action.enabled
      return
    }
    if (action.type === 'driver') {
      if (action.name !== null && !drivers.some((d) => d.name === action.name))
        return 'Pilote introuvable.'
      this.target = action.name
      if (this.mode === 'wide' || this.mode === 'auto') this.mode = 'drone'
    } else {
      this.mode = action.mode
    }
    this.shot = null
    this.nextCut = t + 3
  }

  private take(
    t: number,
    id: number,
    view: Shot['view'],
    kind: Shot['kind'],
    gain = 0,
    duration = kind === 'turbo' ? 3.8 : 4.8,
  ) {
    this.shot = { id, view, kind, gain, since: t, until: t + duration }
    this.lastView = view
    this.lastId = id
    this.nextCut = t + duration + 4
  }

  onChampion(id: number) {
    if (this.mode === 'auto') this.take(0, id, 'chase', 'champion', 0, 4)
  }

  onGift(t: number, id: number, kind: Gift) {
    if (this.mode !== 'auto') return
    if (isPower(kind)) {
      this.take(t, id, kind === 'giant' ? 'drone' : 'chase', kind, 0, timing[kind])
      return
    }
    this.take(
      t,
      id,
      'drone',
      kind,
      0,
      kind === 'swap' ? timing.portal + 0.65 : timing.flight + timing.freeze + 0.55,
    )
  }

  onRare(t: number, id: number, kind: RareKind) {
    // A track pickup can replace an automatic cut, never a viewer's interaction.
    if (this.mode !== 'auto' || this.finalStraight) return
    if (this.shot && !['duel', 'lead', 'climb'].includes(this.shot.kind)) return
    const duration = kind === 'leaderBomb' ? timing.flight + timing.freeze : timing[kind]
    this.take(t, id, kind === 'star' ? 'chase' : 'drone', kind, 0, duration)
    if (this.shot) this.shot.fromTrack = true
  }

  onWelcome(t: number, id: number) {
    if (this.mode === 'auto' && !this.showingGift(t)) this.take(t, id, 'chase', 'welcome', 0, 4)
  }

  onSteer(t: number, id: number) {
    if (this.mode !== 'auto' || this.showingGift(t)) return
    if (this.shot?.kind === 'steer' && this.shot.id !== id && t < this.shot.since + 2) return
    this.take(t, id, 'chase', 'steer', 0, holdTime)
  }

  onBonus(t: number, id: number, kind: Bonus | 'jump', manual = false) {
    if (this.mode !== 'auto') return false
    if (this.showingGift(t)) return false
    if (!manual && (this.shot || t < this.nextCut - 1.6 || t < this.nextPickup || this.finalStraight))
      return false
    this.take(t, id, 'drone', kind, 0, kind === 'bomb' ? 3 : 2.4)
    this.nextPickup = t + 16
    return true
  }

  private showingGift(t: number) {
    const shot = this.shot
    return shot && !shot.fromTrack && t < (shot.until ?? 0) && gifts.some((kind) => kind === shot.kind)
  }

  onCommand(t: number, id: number, command: Command) {
    // Keep a gift in frame through impact, even on a busy chat.
    if (this.mode !== 'auto' || this.showingGift(t)) return
    if (command === '!boost' || command === '!rose') this.take(t, id, 'chase', 'turbo')
    else this.take(t, id, 'drone', command === '!eclair' ? 'lightning' : 'spot')
  }

  update(t: number, order: number[], cars: Runner[], shots: readonly Projectile[] = [], goal = laps) {
    if (this.mode !== 'auto') return
    const current = this.shot
    if (current?.until != null && t >= current.until) this.shot = null
    // Release the projectile camera at the wall instead of panning back to the shooter.
    if (
      (current?.kind === 'bomb' || current?.kind === 'missile') &&
      !shots.some((s) => s.kind === current.kind && s.source === current.id && s.at === current.since)
    )
      this.shot = null

    const leader = order[0]
    // Give the finish line priority over an idle wide shot, without
    // interrupting a viewer's own command or jumping between close leaders.
    if (!this.finalStraight && !this.shot && cars[leader].progress >= goal - 0.146) {
      this.finalStraight = true
      this.take(t, leader, 'drone', 'finish')
    }
    if (t - this.lastSample < 1.2) return
    const previous = this.ranks
    this.ranks = []
    order.forEach((id, rank) => {
      this.ranks[id] = rank
    })
    this.lastSample = t
    if (!previous.length || this.shot || t < this.nextCut) return

    if (previous[leader] > 0) {
      this.take(t, leader, 'drone', 'lead')
      return
    }
    const gain = (id: number) => (previous[id] ?? this.ranks[id]) - this.ranks[id]
    const candidates = order.filter((id) => id !== this.lastId)
    const mover = candidates.reduce((a, b) => (gain(b) > gain(a) ? b : a))
    const boost = candidates.find((id) => cars[id].turboUntil > t + 0.65 && cars[id].slowUntil <= t)
    const duel = cars[leader].progress - cars[order[1]].progress < 0.025
    // Big grids almost always have a multi-position pass. Deliberately
    // favour a close battle or a pickup after a rotating shot.
    const view = this.lastView === 'chase' ? 'drone' : 'chase'
    if (duel && view === 'drone') this.take(t, order[1], 'drone', 'duel')
    else if (boost !== undefined && (view === 'drone' || gain(mover) < 2))
      this.take(t, boost, view, 'turbo')
    else if (gain(mover) > 0) this.take(t, mover, view, 'climb', gain(mover))
    else if (duel) this.take(t, order[1], 'drone', 'duel')
  }

  state(stage: Stage, drivers: Driver[], leader: number): CameraState {
    const { mode, target, shake } = this
    let shot: Shot | null = null
    if (stage === 'race') {
      if (mode === 'auto') shot = this.shot
      if (mode === 'drone' || mode === 'chase') {
        const index = target ? drivers.findIndex((d) => d.name === target) : -1
        shot = {
          id: index < 0 ? leader : index,
          view: mode,
          kind: 'manual',
          gain: 0,
          since: 0,
          until: null,
        }
      }
    }
    return { mode, target, shake, shot, labels: this.labels }
  }
}
