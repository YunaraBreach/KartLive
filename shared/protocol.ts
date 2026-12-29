import { layouts, weatherTypes } from './courses.ts'
import type { Conditions } from './courses.ts'
export const densities = [30, 100, 200] as const
export type Density = (typeof densities)[number]
export const laps = 3
export const tick = 1 / 30
export const snapshotInterval = 2 * tick
export const actions = ['!play', '!me', '!boost', '!rose', '!eclair'] as const
export type Command = (typeof actions)[number]

export const cameraModes = ['auto', 'wide', 'drone', 'chase'] as const
export type CameraMode = (typeof cameraModes)[number]
export type CameraAction =
  | { type: 'view'; mode: CameraMode }
  | { type: 'shake'; enabled: boolean }
  | { type: 'driver'; name: string | null }

export type Shot = {
  id: number
  view: 'drone' | 'chase'
  kind: 'manual' | 'lead' | 'climb' | 'turbo' | 'finish' | 'spot' | 'lightning' | 'duel'
  gain: number
  since: number
  until: number | null
}

export type CameraState = {
  mode: CameraMode
  target: string | null
  shake: boolean
  shot: Shot | null
}

export type Control =
  | CameraAction
  | { type: 'layout'; value: Conditions['preset'] }
  | { type: 'weather'; value: Conditions['forecast'] }
  | { type: 'density'; count: Density }
  | { type: 'restart' | 'pause' | 'resume' }
  | { type: 'chat'; name: string; command: Command }

export type Driver = { name: string; bot: boolean; color: number }
export type Activity = { id: number; sender: string; message: string; color: number }
export type Stage = 'grid' | 'race' | 'podium'
export type Motion = [progress: number, offset: number, effect: 0 | 1 | 2]

export interface Snapshot {
  round: number
  stage: Stage
  remaining: number
  paused: boolean
  elapsed: number
  motion: Motion[]
  order: number[]
  course: Conditions
  camera: CameraState
  focus: number | null
  boxes: boolean[]
  lightning: boolean
  activity: Activity[]
}

export interface ServerEvents {
  roster: (drivers: Driver[]) => void
  frame: (snapshot: Snapshot) => void
}

export interface ClientEvents {
  control: (action: Control, reply: (error?: string) => void) => void
}

// Progress is measured in laps from the start line, offsets in track pixels.
export const boxes = [
  [0.045, 21],
  [0.118, -31],
  [0.178, 11],
  [0.226, 48],
  [0.299, -12],
  [0.358, 30],
  [0.414, -48],
  [0.48, 0],
  [0.546, -23],
  [0.594, 11],
  [0.665, 41],
  [0.718, -32],
  [0.773, 21],
  [0.821, -11],
  [0.893, 32],
  [0.947, -43],
] as const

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
    case 'view':
      return 'mode' in value && cameraModes.some((mode) => mode === value.mode)
    case 'driver':
      return (
        'name' in value &&
        (value.name === null || (typeof value.name === 'string' && value.name.length <= 28))
      )
    case 'shake':
      return 'enabled' in value && typeof value.enabled === 'boolean'
    case 'density':
      return 'count' in value && densities.some((n) => value.count === n)
    case 'pause':
    case 'resume':
    case 'restart':
      return true
    case 'chat':
      return (
        'name' in value &&
        typeof value.name === 'string' &&
        /^[\p{L}\p{N}_.-]{1,14}$/u.test(value.name) &&
        'command' in value &&
        actions.some((cmd) => cmd === value.command)
      )
    default:
      return false
  }
}
