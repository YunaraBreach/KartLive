import type { Driver, Snapshot } from './protocol.ts'
import type { LinkInfo } from './tiktok.ts'

export type Network = { name: string; address: string }
export type PhoneAction = { type: 'start'; address: string } | { type: 'stop' | 'refresh' }
export type PhoneStatus = {
  networks: Network[]
  state: 'off' | 'preparing' | 'waiting' | 'connected' | 'reconnecting' | 'error'
  address?: string
  url?: string
  message?: string
}

// Separate, one-way protocol. The phone never connects to the local control server.
export type PhoneFrame = {
  race: Snapshot
  roster?: Driver[]
  full: boolean
  mode: LinkInfo['mode']
  enabled: boolean
}
export interface PhoneEvents {
  paired: (key: string) => void
  screen: (frame: PhoneFrame) => void
  stopped: () => void
}
