import { boxes, firstEligible, rareKinds, rareOdds, type RareDrop } from '../shared/items.ts'
import { footprint, laneOffset, type Strip } from '../shared/road.ts'
import type { Kart } from './items.ts'

// A single physical pickup on the shared circuit. Give an eligible kart a few
// seconds to reach it, keeping it off ramps, boost strips and ordinary boxes.
export function drawRare(
  random: () => number,
  order: number[],
  cars: Kart[],
  road: Strip[],
  length: number,
  lanes: number,
): RareDrop | null {
  const roll = random() * 100
  let threshold = 0
  const kind = rareKinds.find((k) => {
    threshold += rareOdds[k]
    return roll < threshold
  })
  if (!kind) return null
  const start = firstEligible(kind, order.length)
  if (start >= order.length) return null
  const rank = start + Math.floor(random() * (order.length - start))
  const car = cars[order[rank]]
  const offset = laneOffset(car.lane, lanes)
  const ahead = 190 + random() * 100
  for (let distance = ahead; distance < length; distance += 12) {
    const p = car.progress + distance / length
    const at = p - Math.floor(p)
    if (at * length < 48 || (1 - at) * length < 48) continue
    if (boxes.some(([x, y]) => Math.abs(x - at) * length < 32 && Math.abs(y - offset) < 24))
      continue
    if (
      road.some((strip) => {
        const area = footprint(strip, lanes)
        // The landing zone of a late ramp can cross the start line.
        const gap = (at - strip.at - Math.round(at - strip.at)) * length
        return (
          Math.abs(area.offset - offset) < area.width / 2 + 14 &&
          gap > -area.length / 2 - 22 &&
          gap < area.length / 2 + (strip.kind === 'ramp' ? 280 : 22)
        )
      })
    )
      continue
    return { kind, at, offset }
  }
  return null
}
