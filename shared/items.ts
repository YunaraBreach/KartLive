// Times are measured on the server's race clock, including for late joiners.
export const timing = {
  jump: 0.96,
  landing: 0.24,
  shield: 5,
  magnet: 6,
  contact: 0.32,
  contactGrace: 0.24,
  flight: 2.4,
  freeze: 1.5,
  portal: 2.6,
  swapDelay: 18,
  shellDelay: 10,
  boostDelay: 7,
  lightningDelay: 12,
  roseDelay: 6,
}

export const gifts = ['swap', 'shell'] as const
export type Gift = (typeof gifts)[number]
export const itemColors = {
  turbo: '#ffda39',
  shield: '#4fffc3',
  trap: '#ff565e',
  magnet: '#d88aff',
  shell: '#56cdff',
  swap: '#ffce55',
}
export type Pickup = Exclude<keyof typeof itemColors, Gift>

// Distance along the lap, offset across the asphalt, type.
export const boxes: ReadonlyArray<readonly [number, number, Pickup]> = [
  [0.045, 21, 'turbo'],
  [0.082, -11, 'trap'],
  [0.118, -31, 'turbo'],
  [0.152, -43, 'shield'],
  [0.178, 11, 'turbo'],
  [0.226, 48, 'turbo'],
  [0.261, -43, 'trap'],
  [0.299, -12, 'turbo'],
  [0.327, -32, 'magnet'],
  [0.358, 30, 'turbo'],
  [0.39, 11, 'trap'],
  [0.414, -48, 'turbo'],
  [0.445, -21, 'shield'],
  [0.48, 0, 'turbo'],
  [0.514, -21, 'trap'],
  [0.546, -23, 'turbo'],
  [0.594, 11, 'turbo'],
  [0.625, 32, 'shield'],
  [0.665, 41, 'turbo'],
  [0.691, 32, 'trap'],
  [0.718, -32, 'turbo'],
  [0.745, 0, 'magnet'],
  [0.773, 21, 'turbo'],
  [0.798, 0, 'shield'],
  [0.821, -11, 'turbo'],
  [0.852, 0, 'trap'],
  [0.893, 32, 'turbo'],
  [0.947, -43, 'turbo'],
]

export type Impact = 'jump' | 'shield' | 'magnet' | 'block' | 'bump' | 'freeze'
export type Status = Partial<Record<Impact, number>>
type Cast = { source: number; target: number; at: number }
export type Swap = Cast & { rank: number }
export type Shell = Cast & { from: number; offset: number; outcome: 'flying' | 'blocked' | 'hit' }
export type ItemState = {
  active: Record<number, Status>
  swap: Swap | null
  shell: Shell | null
  usedSwap: number[]
  swapReady: number
  shellReady: number
}

// Shared by the console and the authoritative server. A refused gift never
// consumes its cooldown or changes focus. The last stretch is protected.
export function giftProblem(
  gift: Gift,
  id: number,
  leader: number,
  distanceLeft: number,
  t: number,
  state: ItemState,
) {
  if (id < 0) return 'Rejoins la course'
  if (t + 1e-8 < 3) return 'Départ protégé'
  if (distanceLeft <= 0.3) return 'Sprint protégé'
  if (id === leader) return 'Déjà en tête'
  if (gift === 'swap' && state.usedSwap.includes(id)) return 'Échange déjà utilisé'
  const remaining = (gift === 'swap' ? state.swapReady : state.shellReady) - t
  if (remaining > 0.0001) return 'Disponible dans ' + Math.ceil(remaining) + ' s'
  if (state.shell || state.swap) return 'Action en cours'
  if (gift === 'swap' && [leader, id].some((i) => (state.active[i]?.jump ?? 0) > t))
    return 'Kart en vol'
  return ''
}

// Parabolic rise and a damped landing. Height is in track units, so the
// perspective, shadow and reticle remain consistent across camera modes.
export function jumpPose(t: number, end: number) {
  const u = Math.max(0, Math.min(1, 1 + (t - end) / timing.jump))
  const arc = 4 * u * (1 - u)
  const land = Math.max(0, Math.min(1, (t - end) / timing.landing))
  const squash = Math.sin(Math.PI * land) * (1 - land)
  return {
    height: arc * 17,
    scale: 1 + arc * 0.48,
    tilt: Math.sin(u * Math.PI * 2) * 0.42,
    squash,
    land,
  }
}
