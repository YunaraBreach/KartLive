import type { Driver } from './protocol.ts'
export const podiumCars = ['aurore', 'volta', 'lagoon'] as const
export const globalCars = ['royal', 'chrome', 'bronze', 'legend'] as const
export type Skin = (typeof podiumCars)[number] | (typeof globalCars)[number]
export const models: Record<Skin, string> = {
  aurore: 'Aurore GT',
  volta: 'Volta GTI',
  lagoon: 'Lagoon S',
  royal: 'Solis Or',
  chrome: 'Vortex Chrome',
  bronze: 'Inferno Bronze',
  legend: 'Spectre Néon',
}
export const titles = ['Le Roi du circuit', 'Le Challenger', 'Le Pilote d’élite', 'Les Légendes']
export const metals = ['#ffda57', '#d0e7ff', '#ff9f60', '#cb95ff']
export function tier(rank: number) {
  return Math.min(3, rank - 1)
}
export function skinFor(rank: number, medal: number): Skin | undefined {
  return rank > 0 && rank <= 10 ? globalCars[tier(rank)] : podiumCars[medal - 1]
}
type Identity = Pick<Driver, 'name' | 'bot' | 'tiktokId'>
export function driverKey(d: Identity) {
  if (d.bot) return 'bot/' + d.name.toLowerCase()
  return d.tiktokId ? 'tt/' + d.tiktokId : 'local/' + d.name.toLowerCase()
}
export function sameDriver(a: Identity, b: Identity) {
  return driverKey(a) === driverKey(b)
}
export type Welcome = { id: number; rank: number; at: number }
