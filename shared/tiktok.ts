export type LinkAction =
  { type: 'connect'; handle: string } | { type: 'demo' | 'stop' } | { type: 'gifts'; enabled: boolean }

export type LinkMode = 'simulation' | 'connecting' | 'live' | 'demo' | 'retry' | 'ended' | 'error'
export type LinkInfo = {
  mode: LinkMode
  handle: string
  message: string
  viewers: number | null
  comments: number
  received: number
  applied: number
  pending: number
  enabled: boolean
  history: { name: string; text: string; detail: string; kind: 'chat' | 'gift' | 'warning' }[]
}
export function localLink(): LinkInfo {
  return {
    mode: 'simulation',
    handle: '',
    message: '',
    viewers: null,
    comments: 0,
    received: 0,
    applied: 0,
    pending: 0,
    enabled: false,
    history: [],
  }
}

export function channel(input: unknown) {
  if (typeof input !== 'string') return ''
  const id = input.trim().replace(/^@/, '').toLowerCase()
  return /^(?!.*\.\.)[\p{L}\p{N}_.]{1,24}$/u.test(id) && !id.endsWith('.') ? id : ''
}
