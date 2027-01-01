import { catalog, offers, unavailable, type Offer } from '../shared/gifts.ts'
import { actions } from '../shared/protocol.ts'
import type { LinkInfo } from '../shared/tiktok.ts'
import type { Race } from './race.ts'

// Subset of the v3 protobuf events delivered by tiktok-live-connector 2.7.
// IDs are decimal strings, often larger than Number.MAX_SAFE_INTEGER.
type Sender = { id?: string; displayId?: string; nickname?: string }
type Base = {
  common?: { msgId?: string; roomId?: string }
  user?: Sender
}
export type Chat = Base & { content: string }
export type Gift = Base & {
  giftId: string
  gift?: { name?: string; type?: number }
  extendedGiftInfo?: { name?: string; type?: number }
  repeatEnd: number
  repeatCount: number
  groupId?: string
  toUser?: Sender
}
export type Room = { id: string; owner?: string; gifts?: unknown }
export type Events = {
  chat: (data: Chat) => void
  gift: (data: Gift) => void
  viewers: (total: string) => void
  end: () => void
  lost: () => void
  warning: () => void
}

export function decimal(value: unknown) {
  return typeof value === 'string' && /^[1-9]\d{0,31}$/.test(value) ? value : ''
}

const aliases: Partial<Record<Offer, string[]>> = {
  shield: ['Cœur avec les doigts', 'Coeur avec les doigts'],
  invisible: ['Perfume'],
  shell: ['Cap', 'Hat', 'Baseball Cap'],
  star: ['Confetti'],
  giant: ['Sunglasses', 'Lunettes de soleil'],
  swap: ['Boxing Gloves', 'Boxing Glove'],
  galaxy: ['Galaxie'],
  flood: ['Whale', 'Whale Diving', 'Plongeon de baleine'],
}
function normal(label: string) {
  return label.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
}
const names = new Map<string, Offer>()
for (const kind of offers) {
  for (const name of [catalog[kind].name, ...(aliases[kind] ?? [])]) names.set(normal(name), kind)
}

// Optional per-installation gift IDs override names, which vary by language.
// Never infer a gift from its price.
export function giftIds(input = '') {
  const ids = new Map<string, Offer>()
  if (!input.trim()) return ids
  for (const pair of input.split(',')) {
    const [key, id, ...rest] = pair.trim().split('=')
    const offer = offers.find((k) => k === key)
    if (!offer || !decimal(id) || rest.length || ids.has(id)) throw Error('KARTLIVE_GIFT_IDS invalide')
    ids.set(id, offer)
  }
  return ids
}

type Pilot = { name: string; tiktokId: string }
type Pending = { pilot: Pilot; offer: Offer; left: number; until: number }

export class Receipts {
  private seen = new Set<string>()
  take(key: string) {
    if (this.seen.has(key)) return false
    this.seen.add(key)
    if (this.seen.size > 20000) this.seen.delete(this.seen.values().next().value!)
    return true
  }
}

export class Interactions {
  private queue: Pending[] = []
  private gifts = new Map<string, { name: string; type?: number }>()
  private lastCommand = new Map<string, number>()

  constructor(
    private race: Race,
    private info: LinkInfo,
    private room: Room,
    private receipts: Receipts,
    private ids: Map<string, Offer>,
  ) {
    if (Array.isArray(room.gifts))
      for (const g of room.gifts) {
        if (g && typeof g.name === 'string' && (typeof g.id === 'string' || Number.isSafeInteger(g.id)))
          this.gifts.set(String(g.id), { name: g.name, type: g.type })
      }
  }

  private log(name: string, text: string, detail: string, kind: LinkInfo['history'][number]['kind']) {
    this.info.history.unshift({ name, text, detail, kind })
    this.info.history.length = Math.min(16, this.info.history.length)
  }
  private unique(data: Base, kind: string, group = '') {
    const room = decimal(data.common?.roomId)
    if (room && room !== this.room.id) return false
    const id = decimal(data.user?.id)
    const msg = decimal(data.common?.msgId)
    if (!id || (!msg && !group)) {
      if (kind === 'gift') this.log('TikTok', 'Cadeau ignoré', 'Identifiant manquant', 'warning')
      return false
    }
    const prefix = [this.room.id, kind, id].join(':') + ':'
    if (msg && !this.receipts.take(prefix + msg)) return false
    return !group || this.receipts.take(prefix + group)
  }

  private pilot(data: Base): Pilot {
    const tiktokId = data.user!.id!
    const label = (data.user?.displayId || data.user?.nickname || '')
      .normalize('NFKC')
      .replace(/[^\p{L}\p{N}_.-]/gu, '')
    const base = Array.from(label || 'Kart' + tiktokId.slice(-6))
    const taken = this.race.occupiedNames(tiktokId)
    let name = base.slice(0, 14).join('')
    for (let i = 2; taken.has(name.toLowerCase()); i++) {
      const suffix = '_' + i
      name = base.slice(0, 14 - suffix.length).join('') + suffix
    }
    return { name, tiktokId }
  }

  chat(data: Chat) {
    if (typeof data.content !== 'string' || !this.unique(data, 'chat')) return
    this.info.comments++
    const text = data.content.slice(0, 250).normalize('NFC').trim()
    const command = actions.find((a) => a === text.toLowerCase())
    if (!command || command === '!rose') {
      const name = (data.user?.displayId || 'Pilote').slice(0, 24)
      this.log(name, text.slice(0, 80), command ? 'Réservé au simulateur' : '', 'chat')
      return
    }
    const now = Date.now(),
      id = data.user!.id!
    if (now - (this.lastCommand.get(id) ?? -Infinity) < 300) {
      this.log(data.user?.displayId || 'Pilote', command, 'Trop rapide', 'warning')
      return
    }
    this.lastCommand.set(id, now)
    if (this.lastCommand.size > 1000) this.lastCommand.delete(this.lastCommand.keys().next().value!)
    const pilot = this.pilot(data)
    const result = this.race.control({ type: 'chat', command, ...pilot })
    this.log(pilot.name, command, result || 'OK', result ? 'warning' : 'chat')
  }

  gift(data: Gift) {
    const id = decimal(data.giftId)
    if (!id) return
    const target = decimal(data.toUser?.id)
    if (target && this.room.owner && target !== this.room.owner) return
    const meta = this.gifts.get(id) ?? data.extendedGiftInfo
    const type = Number(meta?.type) === 1 ? 1 : (data.gift?.type ?? meta?.type)
    if (type === 1 && data.repeatEnd !== 1) return
    const group =
      (type === 1 || data.repeatEnd === 1) && decimal(data.groupId) ? 's' + id + '-' + data.groupId : ''
    if (!this.unique(data, 'gift', group)) return
    const label = data.gift?.name || meta?.name || ''
    const kind = this.ids.get(id) ?? names.get(normal(label)) ?? names.get(normal(meta?.name ?? ''))
    const count = data.repeatCount === 0 ? 1 : data.repeatCount
    const pilot = this.pilot(data)
    const event = (label || 'Cadeau').slice(0, 32) + ' ×' + count + ' · #' + id
    if (
      !Number.isSafeInteger(count) ||
      count < 1 ||
      count > 99999 ||
      (type == null && data.repeatEnd !== 1)
    ) {
      this.log(pilot.name, event, 'Série non vérifiable', 'warning')
      return
    }
    this.info.received += count
    if (!kind || !this.info.enabled || count + this.info.pending > 500) {
      const reason = !kind
        ? 'Cadeau non associé'
        : !this.info.enabled
          ? 'Observation seule'
          : 'File pleine'
      this.log(pilot.name, event, reason, !kind || this.info.enabled ? 'warning' : 'gift')
      return
    }
    const driver = this.race.drivers.find((d) => d.tiktokId === pilot.tiktokId)
    const state = this.race.snapshot()
    const reason =
      driver?.name === pilot.name && state.stage !== 'podium'
        ? this.race.noteGift(driver)
        : this.race.control({ type: 'chat', command: '!play', ...pilot })
    if (reason) return this.log(pilot.name, event, reason, 'warning')
    this.log(pilot.name, event, catalog[kind].title, 'gift')
    this.info.pending += count
    this.queue.push({
      pilot,
      offer: kind,
      left: count,
      until: state.raceNumber + 3 + Number(state.stage === 'podium'),
    })
    this.flush()
  }

  // A streak is cumulative. Schedule one use per unit respecting the engine’s cooldowns.
  flush() {
    if (!this.queue.length || !this.info.enabled) return
    const s = this.race.snapshot()
    if (s.stage !== 'race' || s.paused) return
    const checked = new Set<string>()
    for (const entry of this.queue) {
      const { pilot, offer } = entry
      const id = this.race.drivers.findIndex((d) => d.tiktokId === pilot.tiktokId)
      if (id < 0 || s.raceNumber >= entry.until) {
        this.info.pending -= entry.left
        this.log(
          pilot.name,
          catalog[offer].name + ' ×' + entry.left,
          'Pilote parti ou bonus expiré',
          'warning',
        )
        entry.left = 0
        continue
      }
      const key = id + ':' + offer
      if (checked.has(key)) continue
      checked.add(key)
      if (unavailable(offer, id, s)) continue
      const name = this.race.drivers[id].name
      if (this.race.control({ type: 'gift', gift: offer, tiktokId: pilot.tiktokId, name })) continue
      this.info.applied++
      this.info.pending--
      entry.left--
      this.log(name, catalog[offer].symbol + ' ' + catalog[offer].title, 'Activé', 'gift')
      break
    }
    this.queue = this.queue.filter((e) => e.left > 0)
  }
  clear() {
    if (this.info.pending) this.log('Régie', 'Bonus annulés', '×' + this.info.pending, 'warning')
    this.info.pending = 0
    this.queue = []
  }
}
