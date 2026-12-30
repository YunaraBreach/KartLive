import type { DailyEntry, Driver } from '../shared/protocol.ts'

export type DailyRecord = { day: string; entries: DailyEntry[] }
const paris = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' })

// One scoreboard for the server, independent of the roster and race clock.
export class DailyWins {
  private record: DailyRecord
  private second = -1

  constructor(
    private now: () => number = Date.now,
    saved?: DailyRecord,
    private save?: (record: DailyRecord) => void,
  ) {
    this.record = saved ?? { day: paris.format(now()), entries: [] }
    this.checkDate()
  }

  private checkDate() {
    const now = this.now()
    const second = Math.floor(now / 1000)
    if (second === this.second) return
    this.second = second
    const day = paris.format(now)
    if (day !== this.record.day) {
      this.record = { day, entries: [] }
      this.save?.(this.record)
    }
  }

  award({ name, bot }: Driver) {
    this.checkDate()
    const key = name.toLowerCase()
    const previous = this.record.entries.find((e) => e.bot === bot && e.name.toLowerCase() === key)
    const winner = { name, bot, wins: (previous?.wins ?? 0) + 1 }
    // Stable sort puts the most recent win first among equal scores.
    const entries = [winner, ...this.record.entries.filter((e) => e !== previous)]
    entries.sort((a, b) => b.wins - a.wins)
    this.record = { day: this.record.day, entries }
    this.save?.(this.record)
    return winner.wins
  }

  leaders() {
    this.checkDate()
    return this.record.entries.slice(0, 3)
  }
}
