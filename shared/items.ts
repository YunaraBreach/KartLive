// Times are measured on the server's race clock, including for late joiners.
export const timing = {
  giant: 6,
  star: 8,
  crush: 2.5,
  powerDelay: 15,
  invisible: 8,
  lock: 0.7,
  spin: 0.8,
  blast: 0.56,
  dodge: 0.7,
  ramp: 2.2,
  pad: 2,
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
  lightningDelay: 15,
  meDelay: 7,
  lightning: 2,
  roseDelay: 6,
}

export const powers = ['giant', 'star'] as const
export type Power = (typeof powers)[number]
export const gifts = ['swap', 'shell', ...powers] as const
export const giftNames = {
  swap: 'Échange royal',
  shell: 'Missile du leader',
  giant: 'Géant',
  star: 'Étoile',
}
export function isPower(gift: Gift): gift is Power {
  return gift === 'giant' || gift === 'star'
}

export type Gift = (typeof gifts)[number]
export const itemColors = {
  missile: '#ff638a',
  bomb: '#ff9e38',
  invisible: '#a8abff',
  turbo: '#ffda39',
  shield: '#4fffc3',
  trap: '#ff565e',
  magnet: '#d88aff',
  shell: '#56cdff',
  swap: '#ffce55',
  pad: '#ffca42',
  ramp: '#53fff3',
  giant: '#ff8754',
  star: '#83fff3',
  leaderBomb: '#ffac50',
}
export type Pickup = Exclude<keyof typeof itemColors, Gift | 'ramp' | 'pad' | 'leaderBomb'>

// Percentages for one shared draw per lap, regardless of the number of drivers.
export const rareKinds = ['giant', 'star', 'leaderBomb'] as const
export type RareKind = (typeof rareKinds)[number]
export const rareOdds = { giant: 12, star: 10, leaderBomb: 2 } as const
export const rareNames = { giant: giftNames.giant, star: giftNames.star, leaderBomb: 'Bombe du leader' }
export type RareDrop = { kind: RareKind; at: number; offset: number }

// Zero-based position. Round the number of eligible drivers up (8 out of 30).
export function firstEligible(kind: RareKind, count: number) {
  return kind === 'leaderBomb' ? 1 : Math.max(1, Math.floor(count * 0.75))
}

export const bonuses = ['missile', 'bomb', 'invisible'] as const
export type Bonus = (typeof bonuses)[number]
export const bonusNames = {
  missile: 'Missile guidé',
  bomb: 'Bombe roulante',
  invisible: 'Invisibilité',
}

export function bonusRules(count: number) {
  if (count >= 200) return { copies: 4, respawn: 6 }
  if (count >= 100) return { copies: 3, respawn: 7 }
  return { copies: 2, respawn: 8 }
}

// Distance along the lap, offset across the asphalt, type, optional group.
// The first two groups are always present. Bigger grids open extra rows.
export const boxes: ReadonlyArray<readonly [number, number, Pickup, number?]> = [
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
  [0.025, 0, 'bomb', 1],
  [0.196, -32, 'invisible', 1],
  [0.343, 20, 'missile', 1],
  [0.566, 32, 'bomb', 2],
  [0.706, 0, 'invisible', 2],
  [0.877, -20, 'missile', 2],
  [0.136, -11, 'bomb', 3],
  [0.462, 43, 'invisible', 3],
  [0.648, -32, 'missile', 3],
  [0.279, 32, 'missile', 4],
  [0.928, -21, 'bomb', 4],
  [0.758, -43, 'invisible', 4],
]

export type Projectile = {
  id: number
  source: number
  target: number | null
  kind: 'missile' | 'bomb'
  at: number
  x: number
  y: number
  angle: number
  hits: number[]
  dodges: number[]
  end?: { at: number; reason: 'wall' | 'impact' | 'evaded' }
}

export type Impact =
  | 'ramp'
  | 'pad'
  | 'crush'
  | 'dodge'
  | 'invisible'
  | 'spin'
  | 'jump'
  | 'shield'
  | 'magnet'
  | 'block'
  | 'bump'
  | 'freeze'
export type Status = Partial<Record<Impact, number>>
type Cast = { source: number; target: number; at: number }
export type Swap = Cast & { rank: number }
export type Shell = Cast & {
  kind: 'missile' | 'leaderBomb'
  from: number
  offset: number
  outcome: 'flying' | 'blocked' | 'hit'
  protection?: Power | 'shield' | 'invisible'
}
export type Transformation = { kind: Power; at: number; hits: number[] }
export type ItemState = {
  powers: Record<number, Transformation>
  shots: Projectile[]
  active: Record<number, Status>
  swap: Swap | null
  shell: Shell | null
  usedSwap: number[]
  swapReady: number
  shellReady: number
}

// Keep the cast during its cooldown. Only the active interval protects the driver.
export function powerAt(state: ItemState, id: number, t: number): Transformation | undefined {
  const power = state.powers[id]
  if (power && t + 1e-8 >= power.at && t + 1e-8 < power.at + timing[power.kind]) return power
}

// The car on screen and the collision envelope grow and shrink together.
export function giantScale(age: number) {
  const u = Math.max(0, Math.min(1, age / 0.28, (timing.giant - age) / 0.32))
  return 1 + 1.12 * u * u * (3 - 2 * u)
}

// The missile can lock just one rank ahead, never skip an invisible driver.
export function bonusProblem(kind: Bonus, id: number, order: number[], t: number, state: ItemState) {
  if (id < 0) return 'Rejoins la course'
  if (kind === 'invisible') return (state.active[id]?.invisible ?? 0) > t + 1e-8 ? 'Déjà invisible' : ''
  if (state.shots.some((s) => s.source === id && s.kind === kind && !s.end)) return 'Tir en cours'
  if (kind === 'missile') {
    const rank = order.indexOf(id)
    if (rank < 1) return 'Déjà en tête'
    if (powerAt(state, order[rank - 1], t)) return 'Cible invincible'
    if ((state.active[order[rank - 1]]?.invisible ?? 0) > t + 1e-8) return 'Cible invisible'
  }
  return ''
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
  if (isPower(gift)) {
    const previous = state.powers[id]
    if (!previous) return ''
    const left = previous.at + timing.powerDelay - t
    return left > 0.0001 ? 'Disponible dans ' + Math.ceil(left) + ' s' : ''
  }
  if (id === leader) return 'Déjà en tête'
  if (gift === 'swap' && state.usedSwap.includes(id)) return 'Échange déjà utilisé'
  const remaining = (gift === 'swap' ? state.swapReady : state.shellReady) - t
  if (remaining > 0.0001) return 'Disponible dans ' + Math.ceil(remaining) + ' s'
  if (state.shell || state.swap) return 'Action en cours'
  if (
    gift === 'swap' &&
    [leader, id].some(
      (i) => Math.max(state.active[i]?.jump ?? 0, state.active[i]?.ramp ?? 0) > t + 1e-8,
    )
  )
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
