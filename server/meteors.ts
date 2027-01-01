import type { Kart } from './items.ts'
import type { Meteor } from '../shared/events.ts'

// Mark a patch of asphalt in advance. Once marked it never follows the pilot.
export function meteorShower(cars: Kart[], t: number, random: () => number): Meteor[] {
  const count = 3 + Math.floor(cars.length / 60)
  return Array.from({ length: count }, (_, i) => {
    const car = cars[Math.floor(random() * cars.length)]
    const delay = 1.4 + i * 0.19
    const p = car.progress + delay * car.speed
    return { at: p - Math.floor(p), offset: car.offset, impact: t + delay }
  })
}
