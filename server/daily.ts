import { sameDriver } from '../shared/prestige.ts'
import type { DailyEntry, Driver } from '../shared/protocol.ts'

export type DailyRecord = { day: string; entries: DailyEntry[]; global?: DailyEntry[] }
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
    // Import the last available v0.9 day once, before a possible midnight reset.
    this.record = saved
      ? { ...saved, global: saved.global ?? saved.entries }
      : { day: paris.format(now()), entries: [], global: [] }
    this.checkDate()
  }

  private checkDate() {
    const now = this.now()
    const second = Math.floor(now / 1000)
    if (second === this.second) return
    this.second = second
    const day = paris.format(now)
    if (day !== this.record.day) {
      this.record = { ...this.record, day, entries: [] }
      this.save?.(this.record)
    }
  }

  award({ name, bot }: Driver) {
    this.checkDate()
    const increment = (entries: DailyEntry[]) => {
      const previous = entries.find((e) => sameDriver(e, { name, bot }))
      const winner = { name, bot, wins: (previous?.wins ?? 0) + 1 }
      const updated = [winner, ...entries.filter((e) => e !== previous)]
      updated.sort((a, b) => b.wins - a.wins)
      return { updated, wins: winner.wins }
    }
    const daily = increment(this.record.entries)
    this.record = {
      day: this.record.day,
      entries: daily.updated,
      global: increment(this.record.global ?? []).updated,
    }
    this.save?.(this.record)
    return daily.wins
  }

  overall() {
    return this.record.global?.slice(0, 10) ?? []
  }

  leaders() {
    this.checkDate()
    return this.record.entries.slice(0, 3)
  }
}
