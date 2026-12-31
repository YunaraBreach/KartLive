import { bonusProblem, gifts, giftProblem, type Gift } from './items.ts'
import type { Snapshot } from './protocol.ts'

// Display values supplied for the simulator. No virtual currency is debited.
function offer(
  symbol: string,
  name: string,
  coins: number | null,
  price: string,
  title: string,
  detail: string,
  color: string,
) {
  return { symbol, name, coins, price, title, detail, color }
}
export const catalog = {
  rose: offer('🌹', 'Rose', 1, '0,012', 'Turbo', '5 s de turbo', '#ff789a'),
  shield: offer('🫰', 'Finger Heart', 5, '0,059', 'Bouclier', 'Une parade · 5 s', '#54ffca'),
  triple: offer('🌷', 'Rosa', 10, '0,12', 'Triple turbo', '3 poussées de 2 s', '#ff9adb'),
  invisible: offer('🧴', 'Parfum', 20, '0,24', 'Invisibilité', 'Esquive · 8 s', '#c8afff'),
  bomb: offer('🍩', 'Donut', 30, '0,36', 'Bombe roulante', 'Tir en ligne droite', '#ffb254'),
  shell: offer('🧢', 'Casquette', 99, '1,17', 'Missile du leader', 'Arrêt du 1ᵉʳ · 1,5 s', '#73cfff'),
  star: offer('🎊', 'Confettis', 100, '1,19', 'Étoile', 'Invincible · +60 % · 8 s', '#62fff5'),
  giant: offer('🕶️', 'Lunettes', 199, '2,36', 'Géant', 'Écrase · +50 % · 6 s', '#ff956e'),
  swap: offer('🥊', 'Gants de boxe', 299, '3,54', 'Échange royal', 'Échange avec le 1ᵉʳ', '#ffde77'),
  super: offer('💸', 'Money Gun', 500, '5,93', 'Super turbo', 'Vitesse ×2,2 · 6 s', '#8bf5a8'),
  galaxy: offer('🌌', 'Galaxy', 1000, '11,85', 'Tempête cosmique', 'Tous à +20 % · 8 s', '#c2acff'),
  flood: offer('🐋', 'Baleine', 2150, '25,48', 'Inondation', 'Rivaux à −25 % · 8 s', '#69d9ff'),
  lion: offer('🦁', 'Lion', 29999, '355,49', 'Hommage royal', 'Pluie d’or · 8 s', '#ffda5c'),
  addLap: offer('＋', 'Tour supplémentaire', null, '', '+1 tour', 'Prolonger la course', '#5af8ce'),
  removeLap: offer('−', 'Tour en moins', null, '', '−1 tour', 'Raccourcir la course', '#ff89ab'),
}
export type Offer = keyof typeof catalog
export const offers = Object.keys(catalog) as Offer[]
export type Festival = { kind: 'galaxy' | 'flood' | 'lion'; id: number; at: number }
export type Specials = {
  festival: Festival | null
  lapChange: { id: number; at: number; delta: number } | null
  triples: Record<number, number>
  supers: Record<number, number>
  roseReady: Record<number, number>
}
export const eventDuration = 8
export const lapDelay = 15
export function isClassic(key: Offer): key is Gift {
  return gifts.some((g) => g === key)
}
export function tripleActive(start: number | undefined, t: number) {
  if (start === undefined) return false
  const age = t - start + 1e-8
  return age >= 0 && age < 8 && age % 3 < 2
}
export function unavailable(gift: Offer, id: number, s: Snapshot) {
  if (id < 0) return 'Rejoins la course'
  if (s.stage !== 'race') return 'En attente du départ'
  if (s.paused) return 'Course en pause'
  const t = s.elapsed,
    leader = s.order[0],
    left = s.laps - s.motion[leader][0],
    x = s.specials
  if (isClassic(gift)) return giftProblem(gift, id, leader, left, t, s.items)
  if (gift === 'rose') {
    const wait = (x.roseReady[id] ?? 0) - t
    return wait > 0.0001 ? 'Disponible dans ' + Math.ceil(wait) + ' s' : ''
  }
  if (gift === 'invisible' || gift === 'bomb') return bonusProblem(gift, id, s.order, t, s.items)
  if (gift === 'shield') return (s.items.active[id]?.shield ?? 0) > t ? 'Bouclier actif' : ''
  if (gift === 'triple') return x.triples[id] != null ? 'Triple turbo actif' : ''
  if (gift === 'super') return x.supers[id] != null ? 'Super turbo actif' : ''
  if (gift === 'addLap' || gift === 'removeLap') {
    if (t + 1e-8 < 3) return 'Départ protégé'
    if (gift === 'addLap' && s.laps >= 6) return 'Maximum de 6 tours'
    if (gift === 'removeLap' && s.laps <= 2) return 'Minimum de 2 tours'
    if (left <= (gift === 'removeLap' ? 1.3 : 0.3)) return 'Arrivée trop proche'
    const wait = (x.lapChange?.at ?? -lapDelay) + lapDelay - t
    return wait > 0.0001 ? 'Disponible dans ' + Math.ceil(wait) + ' s' : ''
  }
  return x.festival ? 'Événement en cours' : ''
}
