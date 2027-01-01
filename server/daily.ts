import { driverKey } from '../shared/prestige.ts'
import type { DailyEntry, Driver } from '../shared/protocol.ts'
import type { EventKind, Stats } from '../shared/events.ts'

export type DailyRecord = { day: string; entries: DailyEntry[]; global?: DailyEntry[] }
const paris = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' })
type Identity = Omit<Driver, 'color'>
export type Profile = Identity &
  Stats & {
    day: string
    today: number
    lastWin: number
    lastDaily: number
  }
export type Season = { completed: number; next: EventKind | null; podium: string[] }
export type Storage = {
  profiles: Profile[]
  season: Season
  commit: (rows: Profile[], season: Season) => void
  close: () => void
}
function blank({ name, bot, tiktokId }: Identity): Profile {
  return {
    name,
    bot,
    ...(tiktokId ? { tiktokId } : {}),
    races: 0,
    victories: 0,
    podiums: 0,
    best: 0,
    points: 0,
    day: '',
    today: 0,
    lastWin: 0,
    lastDaily: 0,
  }
}

// Legacy files contain weighted scores only. Preserve both tie orders independently.
export function importScores(saved: DailyRecord) {
  const profiles = new Map<string, Profile>()
  const get = (entry: DailyEntry) => {
    const key = driverKey(entry)
    const row = profiles.get(key) ?? blank(entry)
    profiles.set(key, row)
    return row
  }
  const global = saved.global ?? saved.entries
  global.forEach((entry, i) => {
    const row = get(entry)
    row.points = row.victories = entry.wins
    row.lastWin = global.length - i
  })
  saved.entries.forEach((entry, i) => {
    const row = get(entry)
    row.today = entry.wins
    row.day = saved.day
    row.lastDaily = saved.entries.length - i
  })
  return [...profiles.values()]
}

export class DailyWins {
  private profiles = new Map<string, Profile>()
  private serial = 0
  private second = -1
  private day = ''
  private daily?: DailyEntry[]
  private global?: DailyEntry[]
  season: Season = { completed: 0, next: null, podium: [] }
  constructor(
    private now: () => number = Date.now,
    private storage?: Storage,
  ) {
    if (storage) {
      this.season = storage.season
      for (const p of storage.profiles) {
        this.profiles.set(driverKey(p), p)
        this.serial = Math.max(this.serial, p.lastWin, p.lastDaily)
      }
    }
  }
  close() {
    this.storage?.close()
  }
  private checkDate() {
    const now = this.now(),
      second = Math.floor(now / 1000)
    if (second === this.second) return
    this.second = second
    const day = paris.format(now)
    if (this.day !== day) {
      this.day = day
      this.daily = undefined
    }
  }
  private commit(rows: Profile[], season = this.season) {
    this.storage?.commit(rows, season)
    this.season = season
    for (const row of rows) this.profiles.set(driverKey(row), row)
    this.daily = this.global = undefined
  }
  register(driver: Driver) {
    const old = this.profiles.get(driverKey(driver))
    if (!old) this.commit([blank(driver)])
    else if (old.name !== driver.name) this.commit([{ ...old, name: driver.name }])
  }
  stats(driver: Driver): Stats {
    const { races, victories, podiums, best, points } =
      this.profiles.get(driverKey(driver)) ?? blank(driver)
    return { races, victories, podiums, best, points }
  }
  private result(d: Driver, place: number, weight: number) {
    const p = { ...(this.profiles.get(driverKey(d)) ?? blank(d)), name: d.name }
    p.races++
    p.best = p.best ? Math.min(place, p.best) : place
    if (place <= 3) p.podiums++
    if (place === 1) {
      p.victories++
      p.points += weight
      p.today = (p.day === this.day ? p.today : 0) + weight
      p.day = this.day
      p.lastWin = p.lastDaily = ++this.serial
    }
    return p
  }
  award(driver: Driver) {
    this.checkDate()
    const row = this.result(driver, 1, 1)
    this.commit([row])
    return row.today
  }
  finish(finishers: Driver[], next: EventKind | null) {
    this.checkDate()
    const weight = this.season.next === 'grandPrix' ? 2 : 1
    const rows = finishers.map((d, i) => this.result(d, i + 1, weight))
    this.commit(rows, {
      completed: this.season.completed + 1,
      next,
      podium: rows.slice(0, 3).map(driverKey),
    })
    return rows[0].today
  }
  private top(today: boolean) {
    const score = (p: Profile) => (today ? p.today : p.points)
    return [...this.profiles.values()]
      .filter((p) => score(p) > 0 && (!today || p.day === this.day))
      .sort((a, b) => score(b) - score(a) || (today ? b.lastDaily - a.lastDaily : b.lastWin - a.lastWin))
      .slice(0, today ? 3 : 10)
      .map((p) => ({
        name: p.name,
        bot: p.bot,
        ...(p.tiktokId ? { tiktokId: p.tiktokId } : {}),
        wins: score(p),
      }))
  }
  overall() {
    return (this.global ??= this.top(false))
  }
  leaders() {
    this.checkDate()
    return (this.daily ??= this.top(true))
  }
}
