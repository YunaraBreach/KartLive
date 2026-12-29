import { Director } from './director.ts'
import { boxes, laps, tick, validControl } from '../shared/protocol.ts'
import type { Activity, Density, Driver, Snapshot, Stage } from '../shared/protocol.ts'

const handles = [
  'Nox',
  'Mimi',
  'Sora',
  'Axel',
  'Mochi',
  'Yuki',
  'Maxou',
  'Kyo',
  'Zoé',
  'Nova',
  'Luna',
  'Sky',
  'Jade',
  'Iris',
  'Jin',
  'Lou',
  'Milo',
  'Tao',
  'Riko',
  'Kira',
  'Zig',
  'Lola',
  'Romy',
  'Nina',
  'Lynx',
  'Noa',
  'Vic',
  'Koi',
  'Fox',
  'Pixel',
]

function bot(index: number): Driver {
  const name = handles[index % handles.length] + (Math.floor(index / handles.length) || '')
  return { name, bot: true, color: 1 + ((index * 7) % 9) }
}

type Kart = {
  id: number
  progress: number
  lane: number
  offset: number
  speed: number
  pace: number
  phase: number
  turboUntil: number
  slowUntil: number
}

const rounded = (t: number) => Math.round(t * 1000) / 1000

export class Race {
  drivers: Driver[] = []
  private readonly director = new Director()
  private cars: Kart[] = []
  private order: number[] = []
  private activity: Activity[] = []
  private eventId = 0
  private lanes = 5
  private gap = 0.012
  private round = 0
  private elapsed = 0
  private stage: Stage = 'grid'
  private remaining = 0
  private paused = false
  private focusId = 0
  private focusUntil = 0
  private lightningUntil = 0
  private boxTimes: number[] = []
  private nextEvent = 0

  constructor(
    count: Density = 100,
    private random = Math.random,
  ) {
    this.start(count)
  }

  private notify(sender: string, message: string, color = 0) {
    this.activity.unshift({ id: ++this.eventId, sender, message, color })
    this.activity.length = Math.min(8, this.activity.length)
  }

  private laneOffset(lane: number) {
    return 40 * (lane / (this.lanes - 1) - 0.5)
  }

  private start(count: number) {
    const racers = this.drivers.filter((d) => !d.bot).slice(0, count)
    if (!racers.length) racers.push({ name: 'Cam', bot: false, color: 0 })
    // Keep joined names unique even when they match a generated nickname.
    const taken = new Set(racers.map((d) => d.name.toLowerCase()))
    for (let i = 0; racers.length < count; i++) {
      const next = bot(i)
      if (!taken.has(next.name.toLowerCase())) racers.push(next)
    }
    this.drivers = racers
    this.director.reset(racers)
    this.round++
    this.stage = 'grid'
    this.elapsed = 0
    this.remaining = 3
    this.paused = false
    this.focusId = 0
    this.focusUntil = 5
    this.lightningUntil = 0
    this.boxTimes = boxes.map(() => 0)
    this.nextEvent = 4
    this.lanes = count === 30 ? 4 : count === 100 ? 5 : 7
    this.gap = count === 30 ? 0.015 : count === 100 ? 0.011 : 0.008
    this.order = Array.from({ length: count }, (_, id) => id)
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1))
      ;[this.order[i], this.order[j]] = [this.order[j], this.order[i]]
    }
    this.cars = racers.map((_, id) => {
      const slot = this.order.indexOf(id)
      const lane = slot % this.lanes
      return {
        id,
        lane,
        offset: this.laneOffset(lane),
        progress: -(slot / this.lanes + 0.65) * this.gap * 1.65,
        speed: 0,
        pace: 0.032 + this.random() * 0.013,
        phase: this.random() * Math.PI * 2,
        turboUntil: 0,
        slowUntil: 0,
      }
    })
    this.notify('Pixel City', 'Course ' + this.round + ' • ' + count + ' karts sur la grille', 2)
  }

  control(input: unknown): string | undefined {
    if (!validControl(input)) return 'Commande ou pseudo invalide.'
    switch (input.type) {
      case 'view':
      case 'shake':
      case 'driver':
        return this.director.set(input, this.drivers, this.elapsed)
      case 'restart':
        this.start(this.cars.length)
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

    const { name, command } = input
    if (this.stage === 'podium') return 'La prochaine course va commencer.'
    let id = this.drivers.findIndex((d) => d.name.toLowerCase() === name.toLowerCase())
    if (command === '!play') {
      if (id < 0) id = this.drivers.findIndex((d) => d.bot)
      if (id < 0) return 'Grille complète.'
      if (this.drivers[id].bot) {
        this.drivers = this.drivers.slice()
        this.drivers[id] = { ...this.drivers[id], name, bot: false }
        this.director.checkTarget(this.drivers)
      }
    }
    if (id < 0 || this.drivers[id].bot) return 'Tape !play pour rejoindre la course.'
    const driver = this.drivers[id]
    const car = this.cars[id]
    this.focusId = id
    this.focusUntil = this.elapsed + 5
    let message: string
    switch (command) {
      case '!play':
        message = 'En piste !'
        break
      case '!me':
        message = 'Kart repéré • ' + (this.order.indexOf(id) + 1) + ' / ' + this.cars.length
        break
      case '!boost':
      case '!rose': {
        const rose = command === '!rose'
        car.turboUntil = Math.max(car.turboUntil, this.elapsed + (rose ? 5 : 3))
        message = rose ? 'Rose simulée • Turbo 5 s' : 'Turbo activé • 3 s'
        break
      }
      case '!eclair':
        for (const other of this.cars) {
          if (other !== car) other.slowUntil = this.elapsed + 2.5
        }
        this.lightningUntil = this.elapsed + 0.45
        message = 'Éclair • Peloton ralenti'
    }
    this.director.onCommand(this.elapsed, id, command)
    this.notify(driver.name, message, driver.color)
  }

  private advanceCars() {
    // All distances use the same normalized lap. Reserve a gap in the new
    // lane before overtaking, including across the start/finish seam.
    const lanes: Kart[][] = Array.from({ length: this.lanes }, () => [])
    for (const car of this.cars) lanes[car.lane].push(car)
    for (const id of this.order) {
      const car = this.cars[id]
      const old = car.progress
      const fast = this.elapsed < car.turboUntil
      const slow = this.elapsed < car.slowUntil
      const variation = 1 + 0.17 * Math.sin(this.elapsed * 0.8 + car.phase)
      const startPace = 1 + 0.28 * Math.max(0, 1 - this.elapsed / 12)
      const target = car.pace * variation * startPace * (fast ? 1.8 : 1) * (slow ? 0.45 : 1)
      car.speed += (target - car.speed) * 0.14
      let step = car.speed * tick
      let space = 1
      for (const other of lanes[car.lane]) {
        if (other === car) continue
        const delta = other.progress - old
        space = Math.min(space, delta - Math.floor(delta))
      }
      if (space < this.gap + step) {
        const dir = id % 2 ? 1 : -1
        for (const delta of [dir, -dir, 2 * dir, -2 * dir, 3 * dir, -3 * dir]) {
          const next = car.lane + delta
          if (!lanes[next]) continue
          const clear = lanes[next].every((other) => {
            const distance = other.progress - (old + step)
            return Math.abs(distance - Math.round(distance)) > this.gap
          })
          if (!clear) continue
          const current = lanes[car.lane]
          current.splice(current.indexOf(car), 1)
          lanes[next].push(car)
          car.lane = next
          space = 1
          break
        }
        step = Math.min(step, Math.max(0, space - this.gap))
      }
      car.offset += (this.laneOffset(car.lane) - car.offset) * 0.23
      car.progress += step
      boxes.forEach(([p, lane], index) => {
        if (
          this.elapsed < car.turboUntil + 2.5 ||
          this.boxTimes[index] > this.elapsed ||
          Math.abs(car.offset - lane) > 6
        )
          return
        if (Math.floor(old - p) < Math.floor(car.progress - p)) {
          this.boxTimes[index] = this.elapsed + 2.5
          car.turboUntil = Math.max(car.turboUntil, this.elapsed + 1.8)
        }
      })
    }
    this.order.sort((a, b) => this.cars[b].progress - this.cars[a].progress)
  }

  step() {
    if (this.paused) return
    if (this.stage !== 'race') {
      this.remaining = Math.max(0, this.remaining - tick)
      if (this.remaining > 1e-8) return
      if (this.stage === 'podium') this.start(this.cars.length)
      else {
        this.stage = 'race'
        this.remaining = 0
        this.notify('Départ', 'Trois tours • Plein gaz !', 4)
      }
      return
    }

    this.elapsed += tick
    this.advanceCars()
    this.director.update(this.elapsed, this.order, this.cars)
    const first = this.cars[this.order[0]]
    if (first.progress >= laps) {
      this.stage = 'podium'
      this.remaining = 7
      this.notify(this.drivers[first.id].name, 'Victoire à Pixel City !', 2)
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
      stage: this.stage,
      paused: this.paused,
      elapsed: rounded(this.elapsed),
      remaining: rounded(this.remaining),
      motion: this.cars.map((c) => [
        Math.round(c.progress * 1e6) / 1e6,
        Math.round(c.offset * 10) / 10,
        this.elapsed < c.slowUntil ? 2 : this.elapsed < c.turboUntil ? 1 : 0,
      ]),
      order: [...this.order],
      camera: this.director.state(this.stage, this.drivers, this.order[0]),
      focus: this.focusUntil > this.elapsed ? this.focusId : null,
      boxes: this.boxTimes.map((t) => t <= this.elapsed),
      lightning: this.lightningUntil > this.elapsed,
      activity: [...this.activity],
    }
  }
}
