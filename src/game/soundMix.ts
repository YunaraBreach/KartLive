import type { SoundMix } from '../../shared/protocol'
import type { Cue } from './soundCues'

// A few milliseconds of a drum or keys attack from our own loop. Crossfade
// the two edges so we can stretch and pitch the sound as an event unfolds.
function grain(
  ctx: BaseAudioContext,
  music: AudioBuffer,
  start: number,
  length: number,
  bright = false,
) {
  const hz = music.sampleRate,
    size = Math.round(length * hz),
    overlap = Math.round(0.006 * hz)
  const buffer = ctx.createBuffer(1, size, hz)
  const out = buffer.getChannelData(0),
    src = music.getChannelData(0)
  const first = Math.round(start * hz)
  const read = (i: number) => (bright ? src[i] - 2 * src[i - 1] + src[i - 2] : src[i])
  let peak = 0.001
  for (let i = 0; i < size; i++) {
    const a = read(first + i)
    const f = i < overlap ? 0.5 + 0.5 * Math.cos((Math.PI * i) / overlap) : 0
    out[i] = a + (read(first + i + size) - a) * f
    peak = Math.max(peak, Math.abs(out[i]))
  }
  for (let i = 0; i < size; i++) out[i] /= peak
  return buffer
}

export class RaceMix {
  private music: GainNode
  private effects: GainNode
  private track: AudioBufferSourceNode
  private kit: Record<'air' | 'kick' | 'keys', AudioBuffer>
  private mix?: SoundMix
  private enabled = false
  private lastBlast = -Infinity
  constructor(
    private ctx: BaseAudioContext,
    buffer: AudioBuffer,
  ) {
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -10
    limit.ratio.value = 8
    limit.knee.value = 6
    limit.attack.value = 0.003
    limit.release.value = 0.15
    limit.connect(ctx.destination)
    this.music = ctx.createGain()
    this.effects = ctx.createGain()
    for (const node of [this.music, this.effects]) {
      node.gain.value = 0
      node.connect(limit)
    }
    this.track = ctx.createBufferSource()
    this.track.buffer = buffer
    this.track.loop = true
    this.track.connect(this.music)
    this.track.start()
    // Offsets are in seconds in pixel-night.mp3. The bright slice isolates
    // the cymbal for the rush of air behind launches and passing karts.
    this.kit = {
      air: grain(ctx, buffer, 30.843, 0.019, true),
      kick: grain(ctx, buffer, 0.044, 0.08),
      keys: grain(ctx, buffer, 0.856, 0.046),
    }
  }

  levels(mix: SoundMix, enabled: boolean) {
    if (
      enabled === this.enabled &&
      mix.music === this.mix?.music &&
      mix.effects === this.mix.effects &&
      mix.muted === this.mix.muted
    )
      return
    this.enabled = enabled
    this.mix = mix
    const scale = enabled && !mix.muted ? 0.01 : 0
    this.music.gain.setTargetAtTime(mix.music * scale, this.ctx.currentTime, 0.045)
    this.effects.gain.setTargetAtTime(mix.effects * scale, this.ctx.currentTime, 0.012)
  }

  play({ kind, level, pan }: Cue) {
    if (!this.enabled || this.mix?.muted || !this.mix?.effects) return
    const ctx = this.ctx
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    stereo.connect(this.effects)
    const now = ctx.currentTime
    const layer = (
      piece: keyof RaceMix['kit'],
      from: number,
      to: number,
      peak: number,
      duration: number,
      attack: number,
      delay = 0,
    ) => {
      const start = now + delay,
        end = start + duration
      const sample = ctx.createBufferSource(),
        envelope = ctx.createGain()
      sample.buffer = this.kit[piece]
      sample.loop = true
      sample.playbackRate.setValueAtTime(from, start)
      sample.playbackRate.exponentialRampToValueAtTime(to, end)
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime(level * peak, start + attack)
      envelope.gain.exponentialRampToValueAtTime(0.0001, end)
      sample.connect(envelope).connect(stereo)
      sample.start(start)
      sample.stop(end + 0.005)
    }
    switch (kind) {
      case 'boost':
        layer('air', 0.048, 0.34, 0.215, 1.1, 0.26)
        layer('air', 0.15, 0.048, 0.14, 0.88, 0.18)
        layer('kick', 0.88, 3.8, 0.22, 0.93, 0.21)
        break
      case 'bomb':
        layer('kick', 2.3, 0.4, 0.55, 0.42, 0.009)
        layer('air', 0.13, 0.045, 0.2, 0.47, 0.02)
        break
      case 'missile':
        layer('air', 0.34, 0.056, 0.29, 0.85, 0.048)
        layer('keys', 1.8, 0.48, 0.21, 0.38, 0.015)
        break
      case 'blast': {
        // Keep the first impact distinct, then soften a run of hits.
        const gap = now - this.lastBlast
        this.lastBlast = now
        const pitch = gap < 0.8 ? 0.8 + gap * 0.5 : 1
        level *= 0.85 * Math.min(1, 0.42 + gap * 0.72)
        layer('air', 0.084 * pitch, 0.04, 0.25, 1.1, 0.009)
        layer('kick', 1.19 * pitch, 0.67, 0.41, 0.96, 0.007)
        layer('air', 0.039 * pitch, 0.018, 0.36, 1.14, 0.03, 0.031)
        break
      }
      case 'spring':
        layer('keys', 0.53, 2.1, 0.36, 0.38, 0.036)
        break
      case 'sparkle':
        layer('keys', 1.4, 1.52, 0.19, 0.32, 0.014)
        layer('keys', 2.12, 2.3, 0.14, 0.37, 0.017, 0.065)
        break
      case 'bump':
        layer('kick', 1.9, 0.85, 0.23, 0.17, 0.004)
        break
    }
  }

  stop() {
    this.track.stop()
    this.music.disconnect()
    this.effects.disconnect()
  }
}
