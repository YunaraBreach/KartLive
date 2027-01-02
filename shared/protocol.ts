import type { PhoneAction, PhoneStatus } from './phone.ts'
import type { LinkAction, LinkInfo } from './tiktok.ts'
import { idleLimit, type EventKind, type Meteor, type Stats } from './events.ts'
import { offers, type Offer, type Specials } from './gifts.ts'
import type { Welcome } from './prestige.ts'
import { bonuses, type Gift, type Bonus, type ItemState, type RareDrop, type RareKind } from './items.ts'
import { layouts, weatherTypes } from './courses.ts'
import type { Strip, Steering } from './road.ts'
import type { Conditions } from './courses.ts'
export const liveBotLimit = 30
export const maxDrivers = 200
export const densities = [liveBotLimit, 100, maxDrivers] as const
export type Density = (typeof densities)[number]
export type GridMode = 'live' | Density
export const laps = 4
export const tick = 1 / 30
export const snapshotInterval = 2 * tick
export const actions = [
  '!play',
  '!me',
  '!boost',
  '!rose',
  '!eclair',
  '!éclair',
  'left',
  'right',
  '!left',
  '!right',
] as const
export type Command = (typeof actions)[number]

export const labelModes = ['auto', 'all', 'off'] as const
export type LabelMode = (typeof labelModes)[number]
export const cameraModes = ['auto', 'wide', 'drone', 'chase'] as const
export type CameraMode = (typeof cameraModes)[number]
export type CameraAction =
  | { type: 'labels'; mode: LabelMode }
  | { type: 'view'; mode: CameraMode }
  | { type: 'shake'; enabled: boolean }
  | { type: 'driver'; name: string | null }

export type Shot = {
  id: number
  view: 'drone' | 'chase'
  kind:
    | 'steer'
    | 'welcome'
    | 'champion'
    | 'manual'
    | 'lead'
    | 'climb'
    | 'turbo'
    | 'finish'
    | 'spot'
    | 'lightning'
    | 'duel'
    | 'jump'
    | Gift
    | RareKind
    | Bonus
  fromTrack?: boolean
  gain: number
  since: number
  until: number | null
}

export type CameraState = {
  labels: LabelMode
  mode: CameraMode
  target: string | null
  shake: boolean
  shot: Shot | null
}

export type SoundMix = { music: number; effects: number; muted: boolean }
export const initialMix: SoundMix = { music: 20, effects: 30, muted: false }

export type Control =
  | { type: 'volume'; channel: 'music' | 'effects'; value: number }
  | { type: 'mute'; enabled: boolean }
  | CameraAction
  | { type: 'layout'; value: Conditions['preset'] }
  | { type: 'weather'; value: Conditions['forecast'] }
  | { type: 'density'; count: GridMode }
  | { type: 'restart' | 'pause' | 'resume' }
  | { type: 'pickup'; name: string; kind: Bonus }
  | { type: 'arrival'; name: string }
  | { type: 'gift'; name: string; tiktokId?: string; gift: Offer }
  | { type: 'chat'; name: string; tiktokId?: string; command: Command }

export type Driver = { name: string; bot: boolean; color: number; tiktokId?: string }
export type DailyEntry = Pick<Driver, 'name' | 'bot' | 'tiktokId'> & { wins: number }
export type Activity = { id: number; sender: string; message: string; color: number }
export type Stage = 'grid' | 'race' | 'podium'
export type Motion = [progress: number, offset: number, effect: 0 | 1 | 2]

export interface Snapshot {
  round: number
  raceNumber: number
  event: EventKind | null
  meteors: Meteor[]
  density: GridMode
  waiting: string[]
  starters: number
  champion: number | null
  stage: Stage
  remaining: number
  paused: boolean
  elapsed: number
  motion: Motion[]
  road: Strip[]
  steering: Record<number, Steering>
  order: number[]
  course: Conditions
  camera: CameraState
  sound: SoundMix
  focus: number | null
  boxes: boolean[]
  rare: RareDrop | null
  items: ItemState
  lightning: boolean
  activity: Activity[]
  daily: DailyEntry[]
  global: DailyEntry[]
  ranks: Record<number, number>
  medals: Record<number, number>
  welcome: Welcome | null
  laps: number
  specials: Specials
  meReady: Record<number, number>
  lightningReady: number
}

export function gridFull(race: Snapshot, drivers: Driver[], profiles: Record<number, { idle: number }>) {
  const limit = race.density === 'live' ? maxDrivers : race.density
  const leaving =
    race.stage === 'podium' && race.density === 'live'
      ? Object.values(profiles).filter((p) => p.idle >= idleLimit).length
      : 0
  return drivers.filter((d) => !d.bot).length - leaving + race.waiting.length >= limit
}

export interface ServerEvents {
  phone: (status: PhoneStatus) => void
  link: (info: LinkInfo) => void
  roster: (drivers: Driver[]) => void
  profiles: (profiles: Record<number, Stats & { idle: number }>) => void
  frame: (snapshot: Snapshot) => void
}

export interface ClientEvents {
  phoneAction: (action: PhoneAction, reply: (error?: string) => void) => void
  linkAction: (action: LinkAction, reply: (error?: string) => void) => void
  control: (action: Control, reply: (error?: string) => void) => void
}

export const colors = [
  '#52fff6',
  '#ff5388',
  '#ffc64c',
  '#9d81ff',
  '#64fa8c',
  '#ff8b3e',
  '#81baff',
  '#fdf6ff',
  '#fa78f7',
  '#c2fa56',
]

export function validControl(value: unknown): value is Control {
  if (!value || typeof value !== 'object' || !('type' in value)) return false
  switch (value.type) {
    case 'layout':
      return 'value' in value && (value.value === 'auto' || layouts.some((k) => k === value.value))
    case 'weather':
      return 'value' in value && (value.value === 'auto' || weatherTypes.some((k) => k === value.value))
    case 'labels':
      return 'mode' in value && labelModes.some((mode) => mode === value.mode)
    case 'view':
      return 'mode' in value && cameraModes.some((mode) => mode === value.mode)
    case 'driver':
      return (
        'name' in value &&
        (value.name === null || (typeof value.name === 'string' && value.name.length <= 28))
      )
    case 'volume':
      return (
        'channel' in value &&
        (value.channel === 'music' || value.channel === 'effects') &&
        'value' in value &&
        typeof value.value === 'number' &&
        Number.isInteger(value.value) &&
        value.value >= 0 &&
        value.value <= 100
      )
    case 'mute':
    case 'shake':
      return 'enabled' in value && typeof value.enabled === 'boolean'
    case 'density':
      return 'count' in value && (value.count === 'live' || densities.some((n) => value.count === n))
    case 'pause':
    case 'resume':
    case 'restart':
      return true
    case 'arrival':
      return 'name' in value && typeof value.name === 'string' && value.name.length <= 28
    case 'pickup':
    case 'gift':
    case 'chat':
      return (
        'name' in value &&
        typeof value.name === 'string' &&
        (!('tiktokId' in value) ||
          ((value.type === 'chat' || value.type === 'gift') &&
            typeof value.tiktokId === 'string' &&
            /^[0-9]{1,32}$/.test(value.tiktokId))) &&
        /^[\p{L}\p{N}_.-]{1,14}$/u.test(value.name) &&
        (value.type === 'pickup'
          ? 'kind' in value && bonuses.some((k) => k === value.kind)
          : value.type === 'gift'
            ? 'gift' in value && offers.some((g) => g === value.gift)
            : 'command' in value && actions.some((cmd) => cmd === value.command))
      )
    default:
      return false
  }
}
