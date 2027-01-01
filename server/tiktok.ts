import {
  ControlEvent,
  InvalidResponseCompositeError,
  SignatureRateLimitError,
  SignAPIError,
  TikTokLiveConnection,
  UserOfflineError,
  WebcastEvent,
} from 'tiktok-live-connector'
import { channel, localLink } from '../shared/tiktok.ts'
import type { Offer } from '../shared/gifts.ts'
import type { Control } from '../shared/protocol.ts'
import { Race } from './race.ts'
import { decimal, giftIds, Interactions, Receipts, type Events, type Room } from './tiktokEvents.ts'
import { openTikTokWins } from './dailyFile.ts'

export type Feed = { connect: () => Promise<Room>; close: () => Promise<void> }
export type Source = (handle: string, events: Events) => Feed

// Read-only. No TikTok session cookies, messages or broadcast credentials.
export const remote: Source = (handle, events) => {
  const client = new TikTokLiveConnection(handle, {
    processInitialData: false,
    enableExtendedGiftInfo: true,
    authenticateWs: false,
  })
  client.on(WebcastEvent.CHAT, events.chat)
  client.on(WebcastEvent.GIFT, events.gift)
  client.on(WebcastEvent.ROOM_USER, (data) => events.viewers(data.total))
  client.on(WebcastEvent.STREAM_END, events.end)
  client.on(ControlEvent.DISCONNECTED, events.lost)
  client.on(ControlEvent.ERROR, events.warning)
  return {
    async connect() {
      const state = await client.connect()
      const data = state.roomInfo?.data as
        { owner?: { id_str?: string; id?: string }; owner_user_id_str?: string } | undefined
      const owner = data?.owner
      return {
        id: decimal(state.roomId),
        owner: decimal(owner?.id_str) || decimal(owner?.id) || decimal(data?.owner_user_id_str),
        gifts: state.availableGifts,
      }
    },
    close: () => client.disconnect(),
  }
}

function failure(error: unknown) {
  if (error instanceof UserOfflineError) return 'Compte hors ligne. Démarre ton LIVE puis réessaie.'
  if (error instanceof SignatureRateLimitError)
    return 'Limite de connexions atteinte. Réessaie plus tard.'
  if (error instanceof SignAPIError)
    return 'Connexion au service Euler Stream indisponible. Vérifie ton accès et ton quota.'
  if (error instanceof InvalidResponseCompositeError)
    return 'LIVE introuvable. Vérifie le @pseudo, le direct et l’accès réseau.'
  return 'Connexion impossible. Vérifie le @pseudo et que ton LIVE est public et actif.'
}

const retryDelays = [5000, 15000, 30000, 60000]
export class TikTokLink {
  info = localLink()
  private active?: Race
  private feed?: Feed
  private incoming?: Interactions
  private room = ''
  private readonly receipts = new Receipts()
  private timer?: ReturnType<typeof setTimeout>
  private attempt = 0
  private connectedSince = 0
  private demoStep = 0
  private demoID = 0
  private lastDemo = 0
  constructor(
    private simulation: Race,
    private notify: () => void,
    private source: Source = remote,
    private makeRace = (handle: string) => new Race('live', Math.random, openTikTokWins(handle)),
  ) {}
  get race() {
    return this.active ?? this.simulation
  }
  get locked() {
    return !!this.active && this.info.mode !== 'live' && this.info.mode !== 'demo'
  }
  get isLive() {
    return this.info.mode === 'live'
  }
  control(input: Control) {
    if (this.locked) return 'Flux interrompu.'
    if (this.active && ['density', 'chat', 'gift', 'pickup', 'arrival'].includes(input?.type))
      return 'Simulation désactivée pendant la connexion.'
    return this.race.control(input)
  }
  action(value: unknown) {
    if (!value || typeof value !== 'object' || !('type' in value)) return 'Action inconnue.'
    switch (value.type) {
      case 'stop':
        this.stop()
        break
      case 'gifts':
        if (
          !('enabled' in value) ||
          typeof value.enabled !== 'boolean' ||
          (!this.isLive && this.info.mode !== 'demo')
        )
          return 'Flux indisponible.'
        this.info.enabled = value.enabled
        if (!value.enabled) this.incoming?.clear()
        break
      case 'connect':
      case 'demo': {
        if (this.active || this.feed || this.timer) return 'Une connexion est déjà en cours.'
        const demo = value.type === 'demo'
        const handle = demo ? 'kart_demo' : channel('handle' in value ? value.handle : '')
        if (!handle) return 'Saisis ton @pseudo TikTok, sans espace ni lien.'
        this.info = { ...localLink(), handle, mode: demo ? 'demo' : 'connecting', enabled: demo }
        if (demo) {
          this.use(new Race('live'))
          this.demoStep = 0
          this.lastDemo = Date.now()
          this.incoming = new Interactions(this.race, this.info, { id: '1' }, new Receipts(), new Map())
          this.info.viewers = 3
          this.rehearse()
        } else this.connect()
        break
      }
      default:
        return 'Action inconnue.'
    }
    this.notify()
  }

  private use(next: Race) {
    const { sound, camera } = this.simulation.snapshot()
    for (const channel of ['music', 'effects'] as const)
      next.control({ type: 'volume', channel, value: sound[channel] })
    next.control({ type: 'mute', enabled: sound.muted })
    next.control({ type: 'labels', mode: camera.labels })
    next.control({ type: 'shake', enabled: camera.shake })
    next.control({ type: 'view', mode: camera.mode })
    this.active = next
  }
  private release() {
    clearTimeout(this.timer)
    this.timer = undefined
    const old = this.feed
    this.feed = undefined
    if (old) void old.close().catch(() => {})
    this.info.viewers = null
  }
  private stop() {
    this.release()
    this.active?.close()
    this.active = undefined
    this.incoming = undefined
    this.room = ''
    this.attempt = 0
    this.info = localLink()
  }
  close() {
    this.stop()
    this.simulation.close()
  }
  private interrupted(message: string, retry = false) {
    this.release()
    if (this.active && retry && this.attempt < retryDelays.length) {
      const delay = retryDelays[this.attempt++]
      this.info.mode = 'retry'
      this.info.message = message + ' Nouvel essai dans ' + delay / 1000 + ' s.'
      this.timer = setTimeout(() => {
        this.timer = undefined
        this.connect()
      }, delay)
    } else {
      this.info.mode = this.active ? 'ended' : 'error'
      this.incoming?.clear()
      this.info.enabled = false
      this.info.message = message
    }
    this.notify()
  }

  private connect() {
    let ids: Map<string, Offer>
    try {
      ids = giftIds(process.env.KARTLIVE_GIFT_IDS)
    } catch {
      this.interrupted('Corrige KARTLIVE_GIFT_IDS dans la configuration locale.')
      return
    }
    const handle = this.info.handle
    let feed: Feed
    const current = () => !!feed && this.feed === feed
    const ready = () => current() && this.isLive
    try {
      feed = this.source(handle, {
        chat: (data) => {
          if (ready()) this.incoming!.chat(data)
        },
        gift: (data) => {
          if (ready()) this.incoming!.gift(data)
        },
        viewers: (total) => {
          if (ready() && /^\d{1,10}$/.test(total)) this.info.viewers = Number(total)
        },
        lost: () => {
          if (!current()) return
          if (this.isLive && Date.now() - this.connectedSince >= 60000) this.attempt = 0
          this.interrupted('Liaison TikTok interrompue.', true)
        },
        end: () => {
          if (current()) this.interrupted('LIVE terminé ou suspendu.')
        },
        warning: () => {
          if (ready()) this.info.message = 'Un événement n’a pas pu être lu.'
        },
      })
    } catch (e) {
      this.interrupted(failure(e))
      return
    }
    this.feed = feed
    this.info.message = this.active ? 'Reconnexion au même LIVE…' : 'Recherche du LIVE public…'
    this.timer = setTimeout(() => {
      if (current()) this.interrupted('Délai de connexion dépassé.', true)
    }, 30000)
    this.notify()
    void feed
      .connect()
      .then((room) => {
        if (!current()) {
          void feed.close().catch(() => {})
          return
        }
        clearTimeout(this.timer)
        this.timer = undefined
        if (!decimal(room.id)) return this.interrupted('Identifiant du LIVE indisponible.')
        if (this.room && room.id !== this.room)
          return this.interrupted('Un autre LIVE a démarré. Reconnecte la régie.')
        if (!this.active) {
          try {
            this.use(this.makeRace(handle))
          } catch {
            return this.interrupted('Impossible d’ouvrir le classement SQLite du LIVE.')
          }
          this.room = room.id
          this.incoming = new Interactions(this.race, this.info, room, this.receipts, ids)
        }
        this.connectedSince = Date.now()
        this.info.mode = 'live'
        this.info.message = ''
        this.notify()
      })
      .catch((error) => {
        if (current())
          this.interrupted(
            failure(error),
            !(error instanceof UserOfflineError || error instanceof SignAPIError),
          )
      })
  }
  // Same ingestion path as the connector, with an in-memory race and no network.
  private rehearse() {
    const people = ['Luna_83', 'zack.tv', 'Mia_Rush']
    const step = this.demoStep++
    const person = step % 3
    const user = { displayId: people[person], id: String(100 + person) }
    const common = () => ({ roomId: '1', msgId: String(++this.demoID) })
    if (step === 3 || step === 5) {
      const rose = step === 3
      const gift = {
        user,
        giftId: rose ? '1' : '2',
        gift: { type: 1, name: rose ? 'Rose' : 'Finger Heart' },
        groupId: String(step),
        repeatCount: rose ? 2 : 1,
      }
      this.incoming!.gift({ ...gift, common: common(), repeatEnd: 0, repeatCount: 1 })
      const final = { ...gift, common: common(), repeatEnd: 1 }
      this.incoming!.gift(final)
      this.incoming!.gift(final)
    } else {
      const content =
        step < 3
          ? '!play'
          : step === 4
            ? '!me'
            : ['!boost', 'left', '!éclair', 'right', '!me', '!boost'][step % 6]
      this.incoming!.chat({ common: common(), user, content })
    }
  }
  poll() {
    if (!this.active || this.locked) return
    if (
      this.info.mode === 'demo' &&
      this.demoStep < 12 &&
      Date.now() - this.lastDemo >= 1700 &&
      !this.race.snapshot().paused
    ) {
      this.lastDemo = Date.now()
      this.rehearse()
    }
    this.incoming?.flush()
  }
}
