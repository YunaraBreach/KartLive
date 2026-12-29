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
  [0.06, 10],
  [0.18, -9],
  [0.31, 8],
  [0.42, -10],
  [0.54, 6],
  [0.67, -10],
  [0.79, 10],
  [0.906, -9],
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
