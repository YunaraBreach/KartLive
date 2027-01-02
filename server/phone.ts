import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { isIPv4 } from 'node:net'
import { networkInterfaces } from 'node:os'
import { Server, type Socket } from 'socket.io'
import type { Network, PhoneEvents, PhoneStatus } from '../shared/phone.ts'
import type { DailyEntry, Driver, Snapshot } from '../shared/protocol.ts'
import type { LinkInfo } from '../shared/tiktok.ts'
import { buildPhone, type PhoneFiles } from './phoneAssets.ts'

type Screen = Socket<{}, PhoneEvents>
export type PhoneOptions = {
  networks?: () => Network[]
  build?: () => Promise<PhoneFiles>
  port?: number
  timeout?: number
}
export function privateAddress(address: string) {
  return isIPv4(address) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address)
}

export function networks(): Network[] {
  try {
    const found = Object.entries(networkInterfaces()).flatMap(([name, rows]) =>
      (rows ?? [])
        .filter((row) => !row.internal && privateAddress(row.address))
        .map(({ address }) => ({ name, address })),
    )
    const priority = (n: Network) =>
      /docker|virtual|vmware|veth|vpn|utun|tailscale|wsl|bridge|vbox/i.test(n.name)
        ? 2
        : /wi-?fi|wlan|^en0$|ethernet/i.test(n.name)
          ? 0
          : 1
    return found.sort((a, b) => priority(a) - priority(b))
  } catch {
    return []
  }
}

function key() {
  return randomBytes(24).toString('base64url')
}

function scores(entries: DailyEntry[]) {
  return entries.map(({ name, bot, wins }) => ({ name, bot, wins }))
}

// The screen sees the broadcast, never the TikTok IDs, chat, queue or player profiles.
function screenRace(frame: Snapshot): Snapshot {
  return {
    ...frame,
    activity: [],
    waiting: [],
    meReady: {},
    daily: scores(frame.daily),
    global: scores(frame.global),
  }
}

export class PhoneShare {
  status: PhoneStatus
  private closeServer?: () => void
  private viewer?: Screen
  private lastRoster?: Driver[]
  private timer?: ReturnType<typeof setTimeout>
  private generation = 0

  constructor(
    private notify: (status: PhoneStatus) => void,
    private sync: () => void,
    private options: PhoneOptions = {},
  ) {
    this.status = { state: 'off', networks: (options.networks ?? networks)() }
  }

  get connected() {
    return !!this.viewer
  }

  private update(data: Omit<PhoneStatus, 'networks'>) {
    this.status = { networks: this.status.networks, ...data }
    this.notify(this.status)
  }

  action(action: unknown) {
    if (!action || typeof action !== 'object' || !('type' in action)) return 'Action inconnue.'
    if (action.type === 'stop') {
      this.stop()
      return
    }
    if (this.status.state !== 'off' && this.status.state !== 'error') return 'Partage déjà en cours.'
    this.status = { ...this.status, networks: (this.options.networks ?? networks)() }
    if (action.type === 'refresh') {
      this.update({ state: 'off' })
      return
    }
    if (action.type !== 'start' || !('address' in action)) return 'Action inconnue.'
    const address = action.address
    if (typeof address !== 'string' || !this.status.networks.some((n) => n.address === address)) {
      this.update({
        state: 'error',
        message: 'Adresse indisponible. Vérifie le réseau de ton ordinateur.',
      })
      return
    }
    this.update({ state: 'preparing', address })
    void this.open(address, ++this.generation)
  }

  private expire() {
    clearTimeout(this.timer)
    this.timer = setTimeout(
      () => this.stop('Délai dépassé. Génère un nouveau QR code.'),
      this.options.timeout ?? 300000,
    )
    this.timer.unref()
  }

  private async open(address: string, generation: number) {
    const active = () => this.generation === generation
    let files: PhoneFiles
    try {
      files = await (this.options.build ?? buildPhone)()
    } catch (error) {
      if (!active()) return
      console.error('Écran mobile', error)
      this.stop('Écran indisponible. Vérifie le terminal et relance npm ci puis npm run dev.')
      return
    }
    if (!active()) return

    let host = ''
    let secret = key()
    const http = createServer((req, res) => {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Referrer-Policy', 'no-referrer')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; connect-src 'self' ws://" +
          host +
          "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
      )
      const file = files.get(req.url ?? '')
      if (
        !active() ||
        !file ||
        req.headers.host !== host ||
        !['HEAD', 'GET'].includes(req.method ?? '')
      ) {
        res.writeHead(404).end()
        return
      }
      res.writeHead(200, { 'Content-Type': file.type, 'Content-Length': Buffer.byteLength(file.body) })
      res.end(file.body)
    })
    // Only the chosen interface, with no route forwarding to localhost.
    http.on('connection', (socket) => {
      const ip = socket.remoteAddress
      if (!ip || (!privateAddress(ip) && ip !== address)) socket.destroy()
    })
    const io = new Server<{}, PhoneEvents>(http, {
      serveClient: false,
      transports: ['websocket'],
      maxHttpBufferSize: 512,
      connectTimeout: 5000,
      pingInterval: 5000,
      pingTimeout: 8000,
      allowRequest(req, accept) {
        accept(null, active() && req.headers.host === host && req.headers.origin === 'http://' + host)
      },
    })
    this.closeServer = () => {
      secret = ''
      io.emit('stopped')
      io.disconnectSockets(true)
      void io.close()
      http.closeAllConnections()
    }
    // Authentication and consumption of the invitation happen synchronously.
    // No listener for commands, even when a client supplies an "admin" flag.
    io.on('connection', (socket) => {
      if (!active() || !secret || socket.handshake.auth?.key !== secret) {
        socket.emit('stopped')
        socket.disconnect(true)
        return
      }
      clearTimeout(this.timer)
      if (this.status.state === 'waiting') secret = key()
      const previous = this.viewer
      this.viewer = socket
      previous?.disconnect(true)
      this.lastRoster = undefined
      socket.emit('paired', secret)
      this.update({ state: 'connected', address })
      socket.once('disconnect', () => {
        if (socket !== this.viewer || !active()) return
        this.viewer = undefined
        this.update({ state: 'reconnecting', address })
        this.expire()
      })
      this.sync()
    })
    http.on('error', (err: NodeJS.ErrnoException) => {
      if (!active()) return
      this.stop(
        err.code === 'EADDRINUSE'
          ? 'Port 5174 occupé. Ferme l’autre partage puis réessaie.'
          : 'Partage indisponible. Vérifie le réseau choisi et le pare-feu local.',
      )
    })
    http.listen(this.options.port ?? 5174, address, () => {
      if (!active()) {
        http.close()
        return
      }
      const bound = http.address()
      if (!bound || typeof bound === 'string') return this.stop('Adresse indisponible.')
      host = address + ':' + bound.port
      this.update({ state: 'waiting', address, url: 'http://' + host + '/screen#' + secret })
      this.expire()
    })
  }

  push(frame: Snapshot, drivers: Driver[], full: boolean, link: LinkInfo, sync = false) {
    if (!this.viewer) return
    const roster =
      this.lastRoster === drivers
        ? undefined
        : drivers.map(({ name, bot, color }) => ({ name, bot, color }))
    this.lastRoster = drivers
    // Do not buffer old positions on a slow phone. Roster changes and
    // connection transitions are reliable, even if the race clock is frozen.
    const stream = roster || sync ? this.viewer : this.viewer.volatile
    stream.emit('screen', {
      race: screenRace(frame),
      roster,
      full,
      mode: link.mode,
      enabled: link.enabled,
    })
  }

  stop(message?: string) {
    this.generation++
    clearTimeout(this.timer)
    this.viewer = undefined
    this.lastRoster = undefined
    this.closeServer?.()
    this.closeServer = undefined
    this.update({ state: message ? 'error' : 'off', message })
  }
}
