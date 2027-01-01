import { mkdirSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { driverKey } from '../shared/prestige.ts'
import { botHandle } from './bots.ts'
import { DailyWins, importScores, type Profile, type Season, type DailyRecord } from './daily.ts'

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

// The JSON path is retained for migration and for isolated test directories.
export function openDailyWins(
  file = join(homedir(), '.kartlive', 'daily.json'),
  now: () => number = Date.now,
) {
  return openBoard(join(dirname(file), 'kartlive.sqlite'), now, file)
}

// A channel cannot select a path or import a simulated profile.
export function openTikTokWins(handle: string, root = join(homedir(), '.kartlive')) {
  const key = createHash('sha256').update(handle.toLowerCase()).digest('hex')
  return openBoard(join(root, 'tiktok', key + '.sqlite'), Date.now)
}

function openBoard(file: string, now: () => number, legacyFile?: string) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS players(
      id TEXT PRIMARY KEY, name TEXT NOT NULL, bot INTEGER NOT NULL, tiktokId TEXT UNIQUE,
      races INTEGER NOT NULL, victories INTEGER NOT NULL, podiums INTEGER NOT NULL,
      best INTEGER NOT NULL, points INTEGER NOT NULL, day TEXT NOT NULL, today INTEGER NOT NULL,
      lastWin INTEGER NOT NULL, lastDaily INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS season(
      id INTEGER PRIMARY KEY CHECK(id=1), completed INTEGER NOT NULL, next TEXT, podium TEXT NOT NULL
    );
  `)
  const put = db.prepare('INSERT OR REPLACE INTO players VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
  const save = db.prepare('INSERT OR REPLACE INTO season VALUES(1,?,?,?)')
  function commit(rows: Profile[], season: Season) {
    db.exec('BEGIN IMMEDIATE')
    try {
      for (const p of rows)
        put.run(
          driverKey(p),
          p.name,
          +p.bot,
          p.tiktokId ?? null,
          p.races,
          p.victories,
          p.podiums,
          p.best,
          p.points,
          p.day,
          p.today,
          p.lastWin,
          p.lastDaily,
        )
      save.run(season.completed, season.next, JSON.stringify(season.podium))
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  const state = db.prepare('SELECT * FROM season WHERE id=1').get()
  const season: Season = state
    ? {
        completed: Number(state.completed),
        next: state.next as Season['next'],
        podium: JSON.parse(String(state.podium)),
      }
    : { completed: 0, next: null, podium: [] }
  if (!state) {
    const legacy = legacyFile ? load(legacyFile) : undefined
    commit(legacy ? importScores(legacy) : [], season)
  }
  const profiles = db
    .prepare('SELECT * FROM players')
    .all()
    .map((row) => ({
      name: String(row.name),
      bot: !!row.bot,
      ...(row.tiktokId ? { tiktokId: String(row.tiktokId) } : {}),
      races: Number(row.races),
      victories: Number(row.victories),
      podiums: Number(row.podiums),
      best: Number(row.best),
      points: Number(row.points),
      day: String(row.day),
      today: Number(row.today),
      lastWin: Number(row.lastWin),
      lastDaily: Number(row.lastDaily),
    }))
  return new DailyWins(now, { profiles, season, commit, close: () => db.close() })
}
