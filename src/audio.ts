import { ref, watch } from 'vue'
import { snapshot, connected } from './session'
import { RaceMix } from './game/soundMix'
import { SoundCues } from './game/soundCues'
import type { Snapshot } from '../shared/protocol'
import type { Pose } from './game/camera'

export const listening = ref(false)
export const audioState = ref<'idle' | 'loading' | 'blocked' | 'playing' | 'error'>('idle')
let context: AudioContext | undefined
let mix: RaceMix | undefined
const cues = new SoundCues()

function sync() {
  const s = snapshot.value
  const on = listening.value && context?.state === 'running' && connected.value && !!s && !s.paused
  if (s) mix?.levels(s.sound, on)
  if (!on || s?.sound.muted || !s?.sound.effects) cues.reset()
}

function updateState() {
  if (!context) return
  audioState.value = context.state !== 'running' ? 'blocked' : mix ? 'playing' : 'loading'
  sync()
}

// Only start local monitoring on request. The broadcast attempts autoplay,
// then resumes the same context on the first permitted user gesture.
export function listen(on = true) {
  listening.value = on
  if (!on) {
    sync()
    return
  }
  try {
    if (!context) {
      const ctx = (context = new AudioContext())
      ctx.onstatechange = updateState
      fetch('/audio/pixel-night.mp3')
        .then((response) => {
          if (!response.ok) throw Error('Audio unavailable')
          return response.arrayBuffer()
        })
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((buffer) => {
          if (context !== ctx) return
          mix = new RaceMix(ctx, buffer)
          updateState()
        })
        .catch(() => {
          if (context !== ctx) return
          dispose()
          audioState.value = 'error'
        })
    }
    if (context.state !== 'running') void context.resume().catch(updateState)
    updateState()
  } catch {
    dispose()
    audioState.value = 'error'
  }
}

function dispose() {
  listening.value = false
  mix?.stop()
  mix = undefined
  if (context) {
    context.onstatechange = null
    void context.close()
    context = undefined
  }
  cues.reset()
}

export function startAudio(admin: boolean) {
  const unwatch = watch([snapshot, connected], sync)
  const unlock = () => {
    if ((!admin || listening.value) && audioState.value === 'blocked') listen()
  }
  if (!admin) listen()
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
  window.addEventListener('touchend', unlock)
  return () => {
    unwatch()
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
    window.removeEventListener('touchend', unlock)
    dispose()
  }
}

export function soundFrame(s: Snapshot, pose: Pose, kart: (id: number) => { x: number; y: number }) {
  if (!mix || audioState.value !== 'playing' || !listening.value || !connected.value) return
  const cue = cues.frame(s, pose, kart)
  if (cue) mix.play(cue)
}
