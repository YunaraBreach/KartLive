import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { botHandle } from './bots.ts'
import { DailyWins, type DailyRecord } from './daily.ts'

function load(file: string): DailyRecord | undefined {
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'))
    const valid = (rows: unknown) =>
      Array.isArray(rows) &&
      rows.every(
        (e) =>
          typeof e?.name === 'string' &&
          typeof e.bot === 'boolean' &&
          Number.isSafeInteger(e.wins) &&
          e.wins > 0,
      )
    if (
      typeof data?.day === 'string' &&
      valid(data.entries) &&
      (data.global === undefined || valid(data.global))
    ) {
      // Only migrate saved bot names. A human with the same name keeps a separate record.
      const saved: DailyRecord = data
      for (const rows of [saved.entries, saved.global ?? []])
        for (const row of rows) if (row.bot) row.name = botHandle(row.name)
      return saved
    }
    console.warn('KartLive — classement du jour illisible.', file)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      console.warn('KartLive — lecture du classement impossible.', error)
  }
}

// Only the local Socket.IO host writes, once per win or date change.
// Rename a completed file so an interrupted write cannot truncate the board.
export function openDailyWins(
  file = join(homedir(), '.kartlive', 'daily.json'),
  now: () => number = Date.now,
) {
  return new DailyWins(now, load(file), (record) => {
    try {
      mkdirSync(dirname(file), { recursive: true })
      const temp = file + '.' + process.pid + '.tmp'
      writeFileSync(temp, JSON.stringify(record), { mode: 0o600 })
      renameSync(temp, file)
    } catch (error) {
      console.warn('KartLive — classement conservé en mémoire uniquement.', error)
    }
  })
}
