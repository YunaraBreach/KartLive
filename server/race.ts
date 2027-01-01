import {
  courseNames,
  different,
  gridFor,
  layouts,
  skies,
  trackFor,
  weatherGrip,
  weatherTypes,
} from '../shared/courses.ts'
import type { Conditions } from '../shared/courses.ts'
import { laneAt, laneOffset, holdTime, turnDelay, type Steering, type Strip } from '../shared/road.ts'
import { makeRoad, crossedStrip } from './road.ts'
import {
  catalog,
  eventDuration,
  isClassic,
  tripleActive,
  unavailable,
  type Offer,
  type Specials,
} from '../shared/gifts.ts'
import { eventKinds, eventInterval, idleLimit, type EventKind, type Meteor } from '../shared/events.ts'
import { meteorShower } from './meteors.ts'
import { driverKey, sameDriver, skinFor, models, type Welcome } from '../shared/prestige.ts'
import { bot } from './bots.ts'
import { DailyWins } from './daily.ts'
import { Director } from './director.ts'
import { RaceItems, type Kart } from './items.ts'
import { bonusNames, giftNames, isPower, rareNames, timing, type Bonus } from '../shared/items.ts'
import {
  colors,
  initialMix,
  laps,
  liveBotLimit,
  maxDrivers,
  tick,
  validControl,
} from '../shared/protocol.ts'
import type { Activity, GridMode, Driver, Snapshot, Stage } from '../shared/protocol.ts'

// A car one lap ahead still occupies the same piece of asphalt.
function distanceAhead(progress: number, other: number) {
  const delta = other - progress
  return delta - Math.floor(delta)
}

const rounded = (t: number) => Math.round(t * 1000) / 1000

// Use the matching bot first, then spare the podium drivers while other bots remain.
function seat(roster: Driver[], player: Driver, prizes: (Driver | undefined)[], limit: number) {
  const { name } = player
  let id = roster.findIndex((d) => sameDriver(d, player))
  if (id >= 0) {
    if (player.tiktokId && roster[id].name !== name) roster[id] = { ...roster[id], name }
    return id
  }
  id = roster.findIndex((d) => d.bot && d.name.toLowerCase() === name.toLowerCase())
  if (id < 0) id = roster.findIndex((d) => d.bot && !prizes.includes(d))
  if (id < 0) id = roster.findIndex((d) => d.bot)
  if (id < 0) id = roster.length
  if (id >= limit) return -1
  roster[id] = { ...player, color: roster[id]?.color ?? id % colors.length }
  return id
}

export class Race {
  drivers: Driver[] = []
  private sound = { ...initialMix }
  private readonly director = new Director()
  private cars: Kart[] = []
  private order: number[] = []
  private activity: Activity[] = []
  private eventId = 0
  private readonly demoPilot = { name: 'Cam', bot: false, color: 0 }
  private waiting: Driver[] = []
  private lastActive = new Map<string, number>()
  private raceNumber = 1
  private event: EventKind | null = null
  private meteors: Meteor[] = []
  private exploded = new WeakSet<Meteor>()
  private nextMeteor = 2
  private awardKeys: string[] = []
  profileRevision = 0
  private idle(d: Driver) {
    return Math.max(
      0,
      this.daily.season.completed - (this.lastActive.get(driverKey(d)) ?? this.daily.season.completed),
    )
  }
  private touch(d: Driver) {
    const n = this.raceNumber + Number(this.stage === 'podium')
    const key = driverKey(d)
    if (this.lastActive.get(key) !== n) this.profileRevision++
    this.lastActive.set(key, n)
  }
  noteGift(driver: Driver) {
    // A queued gift counts as activity even if a cooldown outlasts this lap.
    this.touch(driver)
  }
  profiles() {
    return Object.fromEntries(
      this.drivers.flatMap((d, i) =>
        d.bot ? [] : [[i, { ...this.daily.stats(d), idle: this.idle(d) }]],
      ),
    )
  }
  close() {
    this.daily.close()
  }
  private assignMedals() {
    this.podium = this.awardKeys.map((key) => {
      const i = this.drivers.findIndex((d) => driverKey(d) === key)
      return i < 0 ? null : i
    })
  }
  private starters = 0
  private grid = gridFor(liveBotLimit)
  private course!: Conditions
  private preset: Conditions['preset'] = 'auto'
  private forecast: Conditions['forecast'] = 'auto'
  private track!: ReturnType<typeof trackFor>
  private round = 0
  private road: Strip[] = []
  private steering: Record<number, Steering> = {}
  private get champion() {
    return this.podium[0] ?? null
  }
  private podium: (number | null)[] = []
  private global: Snapshot['global'] = []
  private ranks: Snapshot['ranks'] = {}
  private welcome: Welcome | null = null
  private welcomed = new Set<string>()
  private goal = laps
  private special!: Specials
  private meReady: Record<number, number> = {}
  private indexRanks() {
    this.global = this.daily.overall()
    this.ranks = {}
    this.global.forEach((entry, index) => {
      const id = this.drivers.findIndex((d) => sameDriver(d, entry))
      if (id >= 0) this.ranks[id] = index + 1
    })
  }
  private arrival(id: number) {
    const rank = this.ranks[id]
    if (!rank || rank > 3) return
    this.welcome = { id, rank, at: this.elapsed }
    this.director.onWelcome(this.elapsed, id)
    this.notify(this.drivers[id].name, 'Retour du n° ' + rank + ' du classement', 2)
  }
  private elapsed = 0
  private stage: Stage = 'grid'
  private remaining = 0
  private paused = false
  private focusId = 0
  private focusUntil = 0
  private lightningUntil = 0
  private items!: RaceItems
  private nextEvent = 0

  constructor(
    private density: GridMode = 'live',
    private random = Math.random,
    private daily = new DailyWins(),
  ) {
    this.start()
  }

  private notify(sender: string, message: string, color = 0) {
    this.activity.unshift({ id: ++this.eventId, sender, message, color })
    this.activity.length = Math.min(8, this.activity.length)
  }

  private laneOffset(lane: number) {
    return laneOffset(lane, this.grid.lanes)
  }

  // Reserve aliases for both the current grid and signups during the podium.
  occupiedNames(exceptId: string) {
    return new Set(
      [...this.drivers, ...this.waiting]
        .filter((d) => d.tiktokId !== exceptId)
        .map((d) => d.name.toLowerCase()),
    )
  }

  private pendingNames() {
    const roster = new Set(this.drivers.map(driverKey))
    return this.waiting.filter((w) => !roster.has(driverKey(w))).map((d) => d.name)
  }

  private nextRoster(mode: GridMode, prizes: (Driver | undefined)[]) {
    // Apply podium signups only after recording the finishers, before sizing the new grid.
    const prune = this.density === 'live' && this.stage === 'podium'
    const roster = this.drivers.filter((d) => !prune || d.bot || this.idle(d) < idleLimit)
    for (const player of this.waiting) seat(roster, player, prizes, maxDrivers)
    if (mode === 'live' && this.density === 'live' && roster.length) {
      const names = new Set(roster.map((d) => d.name.toLowerCase()))
      for (let i = 0; roster.length < liveBotLimit; i++) {
        const d = bot(i)
        if (names.has(d.name.toLowerCase())) continue
        names.add(d.name.toLowerCase())
        roster.push(d)
      }
      return roster
    }

    const live = mode === 'live'
    const players = roster.filter((d) => !d.bot && (!live || d !== this.demoPilot))
    const count = live ? Math.max(liveBotLimit, players.length) : mode
    const racers = players.slice(0, count)
    let tail = count - 1
    for (const pilot of prizes) {
      if (
        !pilot ||
        pilot.bot ||
        !roster.includes(pilot) ||
        racers.includes(pilot) ||
        (live && pilot === this.demoPilot)
      )
        continue
      while (tail >= 0 && prizes.includes(racers[tail])) tail--
      racers[tail--] = pilot
    }
    if (!live && !racers.length) racers.push(this.demoPilot)
    // Keep joined names unique even when they match a generated nickname.
    const taken = new Set(racers.map((d) => d.name.toLowerCase()))
    for (let i = 0; racers.length < count; i++) {
      const next = bot(i)
      if (!taken.has(next.name.toLowerCase())) racers.push(next)
    }
    tail = racers.length - 1
    for (const pilot of prizes) {
      if (live || !pilot?.bot || racers.some((d) => d.name.toLowerCase() === pilot.name.toLowerCase()))
        continue
      while (tail >= 0 && (!racers[tail].bot || prizes.some((p) => p && sameDriver(p, racers[tail]))))
        tail--
      if (tail >= 0) racers[tail--] = pilot
    }
    return racers
  }

  private start(mode = this.density) {
    // A restart in the middle of a race is not a win. Changes on the
    // starting grid may reorder the roster before the next green light.
    const prev =
      this.stage === 'podium' ? this.order.slice(0, 3) : this.stage === 'grid' ? this.podium : []
    const prizes = prev.map((id) => (id == null ? undefined : this.drivers[id]))
    const racers = this.nextRoster(mode, prizes)
    const count = racers.length
    this.density = mode
    if (!this.round || this.stage === 'podium') this.awardKeys = this.daily.season.podium
    else if (this.stage === 'race') this.awardKeys = []
    this.raceNumber = this.daily.season.completed + 1
    this.event = this.daily.season.next
    this.meteors = []
    this.nextMeteor = 2
    this.goal = laps
    this.special = { festival: null, lapChange: null, triples: {}, supers: {}, roseReady: {} }
    this.meReady = {}
    this.welcome = null
    const layout =
      this.preset === 'auto' ? different(layouts, this.course?.layout, this.random) : this.preset
    const weather =
      this.forecast === 'auto'
        ? different(weatherTypes, this.course?.weather, this.random)
        : this.forecast
    this.track = trackFor(layout)
    this.course = { layout, weather, preset: this.preset, forecast: this.forecast }
    this.drivers = racers
    this.assignMedals()
    const active = new Set(racers.map(driverKey))
    for (const key of this.lastActive.keys()) if (!active.has(key)) this.lastActive.delete(key)
    for (const d of racers)
      if (!d.bot && !this.lastActive.has(driverKey(d)))
        this.lastActive.set(driverKey(d), this.raceNumber)
    this.profileRevision++
    this.indexRanks()
    this.director.reset(racers)
    this.round++
    this.stage = 'grid'
    this.elapsed = 0
    this.remaining = 3
    this.paused = false
    this.focusId = this.champion ?? 0
    this.focusUntil = 5
    this.lightningUntil = 0
    this.items = new RaceItems(this.track, count, this.round, this.event === 'chaos')
    this.nextEvent = 4
    // Lane geometry and pickup density stay fixed until the next grid, even on a busy live.
    this.starters = count
    this.grid = gridFor(count)
    // A staggered grid leaves a free lane between starters. Each wave
    // alternates sides to open passing space from the first second.
    const gridLength = this.grid.span
    this.order = Array.from({ length: count }, (_, id) => id)
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1))
      ;[this.order[i], this.order[j]] = [this.order[j], this.order[i]]
    }
    this.cars = racers.map((_, id) => {
      const slot = this.order.indexOf(id)
      const lane = (2 * slot) % this.grid.lanes
      const setback = ((slot + 1 + this.random() * 0.42) * gridLength) / count
      return this.makeKart(id, lane, setback)
    })
    this.steering = {}
    this.road = makeRoad(layout, count, this.random, this.road)
    this.notify(courseNames[layout], 'Course ' + this.raceNumber + ' • ' + skies[weather], 2)
    for (const player of this.waiting) {
      const id = racers.findIndex((d) => sameDriver(d, player))
      if (id >= 0) this.welcomePlayer(id)
    }
    this.waiting = []
  }

  private makeKart(id: number, lane: number, setback: number): Kart {
    return {
      id,
      lane,
      previousLane: lane,
      setback,
      offset: this.laneOffset(lane),
      progress: -setback,
      speed: 0,
      pace: (0.031 + this.random() * 0.014) * Math.pow(3100 / this.track.length, 0.36),
      phase: this.random() * Math.PI * 2,
      turboUntil: 0,
      slowUntil: 0,
      changeAfter: 0,
      boostReady: 0,
      roseReady: 0,
    }
  }

  private join(player: Driver) {
    const roster = this.drivers.slice()
    const prizes = this.podium.map((p) => (p === null ? undefined : this.drivers[p]))
    const limit = this.density === 'live' ? maxDrivers : this.density
    const id = seat(roster, player, prizes, limit)
    if (id < 0 || this.drivers[id] === roster[id]) return id
    const renamed = this.drivers[id] && !this.drivers[id].bot
    if (renamed) this.director.rename(this.drivers[id].name, player.name)
    this.daily.register(roster[id])
    this.drivers = roster
    this.profileRevision++
    if (id < this.cars.length) {
      // Only the driver changes. Keep the kart, its place, motion and effects.
      if (!renamed && this.welcome?.id === id) this.welcome = null
      this.director.checkTarget(this.drivers)
    } else {
      // Stagger late entrants behind the last kart. Do not reset the clock, the
      // existing starting handicaps or any active powers when the field grows.
      const last = this.cars[this.order[id - 1]]
      const lane = (2 * id) % this.grid.lanes
      const spacing = (1.4 * this.grid.clearance) / (this.track.length * this.grid.lanes)
      let progress = last.progress - spacing
      for (const other of this.cars) {
        if (other.lane === lane || other.previousLane === lane)
          progress = Math.min(progress, other.progress - this.grid.clearance / this.track.length)
      }
      const car = this.makeKart(id, lane, Math.min(this.grid.span, last.setback + spacing))
      car.progress = progress
      car.speed = this.stage === 'race' ? car.pace : 0
      this.cars.push(car)
      this.order.push(id)
    }
    this.assignMedals()
    this.indexRanks()
    return id
  }

  control(input: unknown): string | undefined {
    if (!validControl(input)) return 'Commande ou pseudo invalide.'
    switch (input.type) {
      case 'layout':
        this.preset = input.value
        this.start()
        return
      case 'weather': {
        this.forecast = input.value
        const weather =
          this.forecast === 'auto'
            ? different(weatherTypes, this.course.weather, this.random)
            : this.forecast
        this.course = { ...this.course, forecast: this.forecast, weather }
        this.notify('Météo', skies[weather], 6)
        return
      }
      case 'volume':
        this.sound = { ...this.sound, [input.channel]: input.value }
        return
      case 'mute':
        this.sound = { ...this.sound, muted: input.enabled }
        return
      case 'labels':
      case 'view':
      case 'shake':
      case 'driver':
        return this.director.set(input, this.drivers, this.elapsed)
      case 'restart':
        this.start()
        return
      case 'density':
        this.start(input.count)
        return
      case 'pause':
        this.paused = true
        return
      case 'resume':
        this.paused = false
        return
    }

    const { name } = input
    const play = input.type === 'chat' && input.command === '!play'
    const interaction = input.type === 'chat' || input.type === 'gift'
    const tiktokId = interaction ? input.tiktokId : undefined
    const player: Driver = { name, bot: false, color: 0, ...(tiktokId ? { tiktokId } : {}) }
    const matches = (d: Driver) => sameDriver(d, player)
    const byName = (d: Driver) => d.name.toLowerCase() === name.toLowerCase()
    const existing = tiktokId || play ? this.drivers.findIndex(matches) : -1
    const conflict = (d: Driver) => !d.bot && byName(d) && !matches(d)
    if (
      (play || tiktokId) &&
      (this.drivers.some(conflict) ||
        this.waiting.some(conflict) ||
        (existing >= 0 && this.drivers.some((d) => d.bot && byName(d))))
    )
      return 'Pseudo déjà utilisé en course.'
    if (this.stage === 'podium') {
      if (!play || this.density !== 'live') return 'La prochaine course va commencer.'
      const pending = this.waiting.findIndex(matches)
      if (pending >= 0) {
        if (tiktokId) {
          this.waiting[pending] = player
          this.daily.register(player)
        }
        return
      }
      const reserved = this.pendingNames().length
      const players = this.drivers.filter((d) => !d.bot && this.idle(d) < idleLimit)
      if (!players.some(matches) && players.length + reserved >= maxDrivers) return 'Grille complète.'
      this.touch(player)
      this.daily.register(player)
      if (existing >= 0 && (!tiktokId || this.drivers[existing].name === name)) return
      this.waiting = [...this.waiting, player]
      this.notify(name, 'Inscrit pour la prochaine course')
      return
    }
    const id =
      play || (tiktokId && existing >= 0 && this.drivers[existing].name !== name)
        ? this.join(player)
        : tiktokId
          ? existing
          : this.drivers.findIndex(byName)
    if (input.type === 'arrival') {
      if (this.paused || this.stage !== 'race' || !this.ranks[id] || this.ranks[id] > 3)
        return 'Choisis un champion du top 3 en course.'
      this.arrival(id)
      return
    }
    if (play && id < 0) return 'Grille complète.'
    if (id < 0 || this.drivers[id].bot) return 'Tape !play pour rejoindre la course.'
    const driver = this.drivers[id]
    if (interaction) {
      if (!matches(driver)) return 'Identifiant du pilote requis.'
      this.touch(driver)
    }
    const car = this.cars[id]
    const t = this.elapsed
    if (input.type === 'pickup') {
      if (this.paused || this.stage !== 'race') return 'Attends le départ ou reprends la course.'
      const error = this.items.activate(input.kind, car, t, this.order)
      if (error) return error
      this.showBonus(input.kind, id, true)
      return
    }
    if (input.type === 'gift') {
      if (this.paused || this.stage !== 'race') return 'Attends le départ ou reprends la course.'
      const leader = this.order[0]
      if (!isClassic(input.gift)) return this.extraGift(input.gift, id)
      const error = this.items.cast(input.gift, id, t, this.order, this.cars, this.goal)
      if (error) return error
      if (isPower(input.gift)) {
        this.focusId = id
        this.focusUntil = t + timing[input.gift]
        this.director.onGift(t, id, input.gift)
        this.notify(
          driver.name,
          giftNames[input.gift] + (input.gift === 'giant' ? ' • +50 %' : ' • Invincible +60 %'),
          driver.color,
        )
        return
      }
      const swap = input.gift === 'swap'
      if (swap) {
        delete this.steering[id]
        delete this.steering[leader]
      }
      this.focusId = swap ? id : leader
      this.focusUntil = t + 4
      this.director.onGift(t, this.focusId, input.gift)
      this.notify(
        driver.name,
        (swap ? 'Échange avec ' : 'Missile sur ') + this.drivers[leader].name,
        driver.color,
      )
      return
    }

    const command = input.command === '!éclair' ? '!eclair' : input.command
    if (this.paused && command !== '!play' && command !== '!me') return 'La course est en pause.'
    if (command === 'left' || command === 'right' || command === '!left' || command === '!right') {
      if (this.stage !== 'race') return 'Attends le feu vert.'
      const current = this.steering[id]
      if (current && t + 1e-8 < current.until - holdTime + turnDelay) return 'Patiente un instant.'
      const left = command.endsWith('left')
      const target = (current?.target ?? laneAt(car.offset, this.grid.lanes)) + (left ? -1 : 1)
      if (target < 0 || target >= this.grid.lanes) return 'Bord de piste atteint.'
      this.steering[id] = { target, until: t + holdTime, command: left ? 'left' : 'right' }
      this.focusId = id
      this.focusUntil = t + holdTime
      this.director.onSteer(t, id)
      this.notify(driver.name, (left ? '← left' : 'right →') + ' · Voie ' + (target + 1), driver.color)
      return
    }
    const ready =
      command === '!me'
        ? (this.meReady[id] ?? 0)
        : command === '!boost'
          ? car.boostReady
          : command === '!rose'
            ? car.roseReady
            : command === '!eclair'
              ? this.items.lightningReady
              : 0
    if (ready - t > 0.0001) return 'Bonus disponible dans ' + Math.ceil(ready - t) + ' s.'
    this.focusId = id
    this.focusUntil = t + 5
    let message: string
    switch (command) {
      case '!play':
        message = 'En piste !'
        break
      case '!me':
        this.meReady[id] = t + timing.meDelay
        message = 'Kart repéré • ' + (this.order.indexOf(id) + 1) + ' / ' + this.cars.length
        break
      case '!boost':
      case '!rose': {
        const rose = command === '!rose'
        if (rose) this.special.roseReady[id] = car.roseReady = t + timing.roseDelay
        else car.boostReady = t + timing.boostDelay
        car.turboUntil = Math.max(car.turboUntil, this.elapsed + (rose ? 5 : 3))
        message = rose ? 'Rose • Turbo 5 s' : 'Turbo activé • 3 s'
        break
      }
      case '!eclair':
        this.items.lightningReady = t + timing.lightningDelay
        for (const other of this.cars) {
          if (other !== car && !this.items.power(other.id, t))
            other.slowUntil = this.elapsed + timing.lightning
        }
        this.lightningUntil = this.elapsed + 0.45
        message = 'Éclair • Peloton ralenti'
    }
    this.director.onCommand(this.elapsed, id, command)
    this.notify(driver.name, message, driver.color)
    if (command === '!play') this.welcomePlayer(id)
  }

  private welcomePlayer(id: number) {
    const key = driverKey(this.drivers[id])
    if (this.ranks[id] <= 3 && !this.welcomed.has(key)) {
      this.welcomed.add(key)
      this.arrival(id)
    }
  }

  private extraGift(kind: Offer, id: number) {
    const error = unavailable(kind, id, this.snapshot())
    if (error) return error
    const t = this.elapsed,
      pilot = this.drivers[id],
      x = this.special
    switch (kind) {
      case 'rose':
        return this.control({
          type: 'chat',
          command: '!rose',
          name: pilot.name,
          ...(pilot.tiktokId ? { tiktokId: pilot.tiktokId } : {}),
        })
      case 'bomb':
      case 'invisible':
        return this.control({ type: 'pickup', kind, name: pilot.name })
      case 'shield':
        this.items.shield(id, t)
        break
      case 'triple':
        x.triples[id] = t
        break
      case 'super':
        x.supers[id] = t
        break
      case 'addLap':
      case 'removeLap': {
        const delta = kind === 'addLap' ? 1 : -1
        this.goal += delta
        x.lapChange = { at: t, id, delta }
        break
      }
      case 'galaxy':
      case 'flood':
      case 'lion':
        x.festival = { kind, id, at: t }
        break
    }
    this.focusId = id
    this.focusUntil = t + 5
    if (kind === 'triple' || kind === 'super') this.director.onCommand(t, id, '!boost')
    if (kind === 'shield' || kind === 'lion') this.director.onCommand(t, id, '!me')
    this.notify(pilot.name, catalog[kind].title, pilot.color)
  }

  private isFast(car: Kart) {
    return (
      this.elapsed < car.turboUntil ||
      tripleActive(this.special.triples[car.id], this.elapsed) ||
      this.special.supers[car.id] != null
    )
  }
  private expireGifts() {
    const x = this.special,
      t = this.elapsed + 1e-8
    if (x.festival && t >= x.festival.at + eventDuration) x.festival = null
    if (this.welcome && t >= this.welcome.at + 4) this.welcome = null
    for (const id in x.supers) if (t >= x.supers[id] + 6) delete x.supers[id]
    for (const id in x.triples) if (t >= x.triples[id] + 8) delete x.triples[id]
  }

  private showBonus(kind: Bonus, id: number, manual = false) {
    const driver = this.drivers[id]
    const show = this.director.onBonus(this.elapsed, id, kind, manual)
    if (manual) {
      this.focusId = id
      this.focusUntil = this.elapsed + (kind === 'invisible' ? timing.invisible : 3)
    }
    if (!show && driver.bot) return
    const target = this.order[this.order.indexOf(id) - 1]
    const escaped =
      kind === 'invisible' &&
      this.items.shots.some(
        (s) => s.target === id && s.end?.reason === 'evaded' && s.end.at === this.elapsed,
      )
    const label = escaped
      ? 'Missile esquivé • Invisible'
      : kind === 'missile'
        ? 'Missile sur ' + this.drivers[target].name
        : kind === 'invisible'
          ? 'Invisibilité • 8 s'
          : 'Bombe lancée !'
    this.notify(driver.name, label, driver.color)
  }

  private advanceCars() {
    this.items.rollRare(this.elapsed, this.order, this.cars, this.goal, this.road, this.random)
    const before = this.items.positions(this.cars, this.elapsed)
    const grip = weatherGrip[this.course.weather] * (this.event === 'ice' ? 0.45 : 1)
    if (this.event === 'apocalypse') {
      this.meteors = this.meteors.filter((m) => m.impact + 0.65 > this.elapsed)
      if (this.elapsed >= this.nextMeteor) {
        this.meteors.push(...meteorShower(this.cars, this.elapsed, this.random))
        this.nextMeteor += 1.85
      }
      for (const m of this.meteors) {
        if (m.impact <= this.elapsed && !this.exploded.has(m)) {
          this.items.explode(m, this.cars, this.elapsed)
          this.exploded.add(m)
        }
      }
    }
    const len = this.track.length
    const lanes: Kart[][] = Array.from({ length: this.grid.lanes }, () => [])
    for (const car of this.cars) {
      // Protected karts pass through traffic. Giant-to-kart contact is
      // resolved separately after everybody has moved for this tick.
      if (this.steering[car.id]?.until <= this.elapsed + 1e-8) delete this.steering[car.id]
      if (Math.abs(this.laneOffset(car.lane) - car.offset) < 1.8) car.previousLane = car.lane
      if (this.items.power(car.id, this.elapsed) || this.items.has(car.id, 'ramp', this.elapsed))
        continue
      lanes[car.lane].push(car)
      // Reserve both lanes while the body still crosses the painted line.
      if (car.previousLane !== car.lane) lanes[car.previousLane].push(car)
    }
    const startPace = 1 + 0.22 * Math.max(0, 1 - this.elapsed / 12)
    // Back rows have further to go. Phase in their pace allowance over
    // the race to avoid compressing the grid in the first few corners.
    const fraction = this.cars[this.order[0]].progress / this.goal
    const ramp = Math.max(0, Math.min(1, (fraction - 0.25) * 2))
    const allowance = ramp * 0.91
    for (const id of this.order) {
      const car = this.cars[id]
      const power = this.items.power(id, this.elapsed)
      const old = car.progress,
        oldOffset = car.offset
      const flying = this.items.has(id, 'ramp', this.elapsed)
      const input = this.steering[id]
      if (this.items.has(id, 'freeze', this.elapsed)) continue
      const jumping = this.items.has(id, 'jump', this.elapsed)
      const spinning = this.items.has(id, 'spin', this.elapsed)
      const fast = this.isFast(car)
      const slow = this.elapsed + 1e-8 < car.slowUntil
      const curve = this.track.sample(old).bend
      const wetTurn = Math.min(1, Math.abs(curve) * 140) * (1 - grip)
      const variation =
        1 + 0.18 * Math.sin(this.elapsed * 0.8 + car.phase) + 0.07 * Math.cos(12 * old + car.phase)
      const target =
        car.pace *
        (1 + allowance * car.setback) *
        variation *
        startPace *
        (1 - wetTurn) *
        (spinning ? 0.3 : jumping ? 0.65 : this.special.supers[id] != null ? 2.2 : fast ? 1.8 : 1) *
        (slow ? 0.45 : 1) *
        (this.items.has(id, 'crush', this.elapsed) ? 0.5 : 1)
      car.speed += (target - car.speed) * 0.14
      const event = this.special.festival
      const factor =
        event?.kind === 'galaxy'
          ? 1.2
          : event?.kind === 'flood' && event.id !== id && !power && !flying && !jumping
            ? 0.75
            : 1
      let step =
        car.speed *
        tick *
        (this.event === 'hyper' ? 2 : 1) *
        (power?.kind === 'giant' ? 1.5 : power?.kind === 'star' ? 1.6 : 1) *
        factor
      // Convert physical clearance to progress, compensating for the
      // shorter inside line on hairpins. Cars anticipate slower traffic.
      const clearance = this.grid.clearance
      const impending = this.track.sample(old + car.speed * 0.23).bend
      const gap = clearance / len / (1 - Math.max(curve * car.offset, impending * car.offset))
      let blocker: Kart | undefined
      let front = 1,
        closing = 0
      if (!power && !flying)
        for (const other of lanes[car.lane]) {
          if (other === car) continue
          const ahead = distanceAhead(old, other.progress)
          if (ahead < front) {
            front = ahead
            blocker = other
            closing = Math.max(0, car.speed - other.speed)
          }
        }
      const lookAhead = gap * 1.7 + closing * 0.78
      const move = input
        ? input.target !== car.lane
        : !power && front < lookAhead && this.elapsed >= car.changeAfter
      if (move && !flying && !jumping && !spinning && car.previousLane === car.lane) {
        // A chat command reserves its destination for five seconds. Try one
        // adjacent lane at a time and wait for traffic to clear if necessary.
        const direction = id % 2 ? 1 : -1
        let best = car.lane,
          bestSpace = input ? 0 : front
        const options = input
          ? [car.lane + Math.sign(input.target - car.lane)]
          : [car.lane + direction, car.lane - direction]
        for (const lane of options) {
          if (!lanes[lane]) continue
          if (power) {
            best = lane
            bestSpace = 1
            break
          }
          let free = 1
          for (const other of lanes[lane]) {
            const ahead = distanceAhead(old, other.progress)
            const rear = 1 - ahead
            if (rear < gap * 1.4 + Math.max(0, other.speed - car.speed) * 0.5) {
              free = 0
              break
            }
            free = Math.min(free, ahead - Math.max(0, car.speed - other.speed) * 0.35)
          }
          if (free > Math.max(gap * 1.35, bestSpace)) {
            bestSpace = free
            best = lane
          }
        }
        if (best !== car.lane) {
          car.previousLane = car.lane
          car.lane = best
          if (!power) lanes[best].push(car)
          car.changeAfter = this.elapsed + 0.45
          front = bestSpace
          blocker = undefined
        }
      }
      if (!power && !flying && car.previousLane !== car.lane) {
        for (const other of lanes[car.previousLane]) {
          if (other === car) continue
          front = Math.min(front, distanceAhead(old, other.progress))
        }
      }
      if (blocker && car.previousLane === car.lane && front <= gap + step)
        this.items.bump(car, blocker, this.elapsed)
      step = Math.min(step, Math.max(0, front - gap))
      car.offset += (this.laneOffset(car.lane) - car.offset) * 0.24 * grip
      car.progress += step
      if (!jumping && !flying) {
        const strip = crossedStrip(
          this.road,
          len,
          this.grid.lanes,
          old,
          car.progress,
          oldOffset,
          car.offset,
        )
        if (strip && this.items.roadEffect(strip.kind, car, this.elapsed)) {
          if (!this.drivers[id].bot)
            this.notify(
              this.drivers[id].name,
              strip.kind === 'pad' ? 'Boost au sol • 2 s' : 'Décollage !',
              strip.kind === 'pad' ? 2 : 0,
            )
        }
      }
      const rare = this.items.collectRare(car, old, this.elapsed, this.order, this.cars, this.goal)
      if (rare) {
        const target = rare === 'leaderBomb' ? this.order[0] : id
        this.director.onRare(this.elapsed, target, rare)
        this.notify(this.drivers[id].name, rareNames[rare] + ' • Bonus de piste', this.drivers[id].color)
        continue
      }
      const item = this.items.collect(car, old, this.elapsed, this.order)
      if (item === 'bomb' || item === 'missile' || item === 'invisible') this.showBonus(item, id)
      else if (item === 'jump') {
        const show = this.director.onBonus(this.elapsed, id, 'jump')
        if (show || !this.drivers[id].bot) this.notify(this.drivers[id].name, 'Caisse piège !', 1)
      } else if (item && item !== 'turbo' && !this.drivers[id].bot) {
        const label = { shield: 'Bouclier • 5 s', magnet: 'Aimant • 6 s', block: 'Piège bloqué' }
        this.notify(this.drivers[id].name, label[item], this.drivers[id].color)
      }
    }
    const after = before.length ? this.items.positions(this.cars, this.elapsed) : []
    this.items.crush(this.elapsed, this.cars, before, after)
    const hits = this.items.moveShots(this.elapsed, this.cars, before, after)
    const tracked = hits.length
      ? this.director.state(this.stage, this.drivers, this.order[0]).shot?.id
      : null
    for (const { source, kind, victim, count } of hits) {
      const pilot = this.drivers[source]
      if (pilot.bot && this.drivers[victim].bot && tracked !== source) continue
      this.notify(
        pilot.name,
        kind === 'bomb'
          ? 'Bombe • ' + count + (count === 1 ? ' kart touché' : ' karts touchés')
          : bonusNames.missile + ' • ' + this.drivers[victim].name,
        pilot.color,
      )
    }
    this.order.sort((a, b) => this.cars[b].progress - this.cars[a].progress)
  }

  step() {
    if (this.paused) return
    if (this.stage !== 'race') {
      this.remaining = Math.max(0, this.remaining - tick)
      if (this.remaining > 1e-8) return
      if (this.stage === 'podium') this.start()
      else {
        this.stage = 'race'
        this.remaining = 0
        this.notify('Départ', this.goal + ' tours • Plein gaz !', 4)
        if (this.welcome) this.director.onWelcome(0, this.welcome.id)
        else if (this.champion !== null) {
          this.director.onChampion(this.champion)
          this.notify(
            this.drivers[this.champion].name,
            models[skinFor(this.ranks[this.champion], 1)!],
            2,
          )
        }
      }
      return
    }

    this.elapsed += tick
    this.expireGifts()
    const impact = this.items.update(this.elapsed, this.cars)
    if (impact) {
      const bomb = this.items.leaderAttack?.kind === 'leaderBomb'
      this.notify(
        this.drivers[impact.id].name,
        impact.blocked
          ? bomb
            ? 'Bombe bloquée'
            : 'Missile bloqué'
          : (bomb ? 'Bombe' : 'Missile') + ' • Arrêt 1,5 s',
        6,
      )
    }
    this.advanceCars()
    this.director.update(this.elapsed, this.order, this.cars, this.items.shots, this.goal)
    const first = this.cars[this.order[0]]
    if (first.progress >= this.goal) {
      this.stage = 'podium'
      this.remaining = 7
      const winner = this.drivers[first.id]
      const next =
        (this.raceNumber + 1) % eventInterval === 0
          ? eventKinds[Math.floor(this.random() * eventKinds.length)]
          : null
      const wins = this.daily.finish(
        this.order.map((id) => this.drivers[id]),
        next,
      )
      this.profileRevision++
      this.indexRanks()
      this.notify(winner.name, wins + (wins === 1 ? ' victoire' : ' victoires') + ' aujourd’hui', 2)
    } else if (this.elapsed >= this.nextEvent) {
      this.nextEvent = this.elapsed + 5
      const id = this.order.find((i) => this.cars[i].turboUntil > this.elapsed)
      const driver = this.drivers[id ?? first.id]
      this.notify(
        driver.name,
        id === undefined ? 'En tête de la course' : 'Turbo en cours !',
        driver.color,
      )
    }
  }

  snapshot(): Snapshot {
    return {
      round: this.round,
      raceNumber: this.raceNumber,
      event: this.event,
      meteors: [...this.meteors],
      density: this.density,
      waiting: this.waiting.length ? this.pendingNames() : [],
      starters: this.starters,
      champion: this.champion,
      stage: this.stage,
      paused: this.paused,
      elapsed: rounded(this.elapsed),
      remaining: rounded(this.remaining),
      road: this.road,
      steering: { ...this.steering },
      motion: this.cars.map((c) => [
        Math.round(c.progress * 1e6) / 1e6,
        Math.round(c.offset * 10) / 10,
        this.elapsed + 1e-8 < c.slowUntil ? 2 : this.isFast(c) ? 1 : 0,
      ]),
      order: [...this.order],
      course: this.course,
      sound: this.sound,
      camera: this.director.state(this.stage, this.drivers, this.order[0]),
      focus: this.focusUntil > this.elapsed ? this.focusId : null,
      ...this.items.snapshot(this.elapsed),
      lightning: this.lightningUntil > this.elapsed,
      activity: [...this.activity],
      daily: this.daily.leaders(),
      global: this.global,
      ranks: this.ranks,
      medals: Object.fromEntries(this.podium.flatMap((id, i) => (id === null ? [] : [[id, i + 1]]))),
      welcome: this.welcome,
      laps: this.goal,
      meReady: { ...this.meReady },
      lightningReady: this.items.lightningReady,
      specials: {
        ...this.special,
        triples: { ...this.special.triples },
        supers: { ...this.special.supers },
        roseReady: { ...this.special.roseReady },
      },
    }
  }
}
