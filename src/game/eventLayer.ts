import { blastRadius, events } from '../../shared/events'
import type { Snapshot } from '../../shared/protocol'
import { trackFor } from '../../shared/courses'
import { projection } from './nameplates'
import type { Pose } from './camera'

type Sprite = { x: number; y: number; rotation: number; alpha: number }
const tau = Math.PI * 2

// Draw above precipitation and below names. Camera and headlights use the same
// interpolated pose as the karts, including airborne positions and spins.
export class EventLayer {
  private ctx: CanvasRenderingContext2D
  private visible = false
  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
    this.ctx.scale(2, 2)
  }
  draw(s: Snapshot, pose: Pose, cars: Sprite[], scale: number, t: number) {
    const c = this.ctx
    if (this.visible) c.clearRect(0, 0, 360, 404)
    this.visible = !!s.event
    if (!s.event) return
    const screen = projection(pose)
    const z = pose.zoom
    c.save()
    if (s.event === 'blackout') {
      c.fillStyle = 'rgba(3,4,22,0.92)'
      c.fillRect(0, 0, 360, 404)
      // Cache the beam gradient per frame and limit overlap in dense traffic.
      const light = c.createLinearGradient(0, 0, 95, 0)
      light.addColorStop(0, '#000d')
      light.addColorStop(0.55, '#0006')
      light.addColorStop(1, '#0000')
      const glow = c.createRadialGradient(0, 0, 6, 0, 0, 24)
      glow.addColorStop(0, '#000e')
      glow.addColorStop(1, '#0000')
      for (let i = 0; i < s.motion.length; i++) {
        const car = cars[i]
        if (car.alpha < 0.5) continue
        const { x, y } = screen(car.x / scale, car.y / scale)
        if (x < -100 * z || y < -100 * z || x > 360 + 100 * z || y > 404 + 100 * z) continue
        c.save()
        c.translate(x, y)
        c.rotate(car.rotation + pose.rotation)
        c.scale(z, z)
        c.globalCompositeOperation = 'destination-out'
        c.fillStyle = glow
        c.fillRect(-24, -24, 48, 48)
        c.fillStyle = light
        c.beginPath()
        c.moveTo(6, -5)
        c.lineTo(95, -29)
        c.lineTo(95, 29)
        c.lineTo(6, 5)
        c.fill()
        c.globalCompositeOperation = 'source-over'
        c.fillStyle = '#fffecc'
        c.fillRect(7, -5, 2.4, 2.6)
        c.fillRect(7, 2.4, 2.4, 2.6)
        c.restore()
      }
    } else {
      const tone = events[s.event].color
      const edge = c.createRadialGradient(180, 202, 105, 180, 202, 270)
      edge.addColorStop(0, tone + '00')
      edge.addColorStop(1, tone + (s.event === 'ice' ? '9a' : '4d'))
      c.fillStyle = edge
      c.fillRect(0, 0, 360, 404)
      if (s.event === 'grandPrix') {
        for (let i = 0; i < 32; i++) {
          const x = (i % 2 ? 343 : 17) + Math.sin(i + t * 2) * 13
          const y = ((i * 127 + t * (26 + (i % 5) * 7)) % 416) - 6
          c.fillStyle = i % 3 ? '#ffc42cd9' : '#fff4a8'
          c.fillRect(x, y, Math.cos(i + t * 4) * 4, 5)
        }
      }
      if (s.event === 'hyper') {
        c.strokeStyle = '#fffcbd80'
        for (let i = 0; i < 32; i++) {
          const a = i * 2.4,
            r = 112 + ((i * 79 + t * 330) % 148)
          c.beginPath()
          c.moveTo(180 + Math.cos(a) * r, 202 + Math.sin(a) * r)
          c.lineTo(180 + Math.cos(a) * (r + 23), 202 + Math.sin(a) * (r + 23))
          c.stroke()
        }
      }
      if (s.event === 'ice') {
        c.fillStyle = '#76dfff22'
        c.fillRect(0, 0, 360, 404)
        for (let i = 0; i < 42; i++) {
          const x = (i * 173) % 360,
            y = (i * 117) % 404
          c.fillStyle = '#e7ffff'
          c.globalAlpha = Math.max(0, Math.sin(t * 3 + i * 37)) ** 6
          c.fillRect(x - 3, y, 7, 1)
          c.fillRect(x, y - 3, 1, 7)
        }
      }
      if (s.event === 'apocalypse') {
        // Small embers are atmospheric. Only the marked circles can hit a kart.
        for (let i = 0; i < 52; i++) {
          c.fillStyle = i % 2 ? '#ff942ca1' : '#ffe276c4'
          c.fillRect(
            (i * 73 + 380 - ((t * 17) % 380)) % 380,
            (i * 151 + t * (45 + (i % 7) * 9)) % 412,
            1.3,
            3,
          )
        }
        const track = trackFor(s.course.layout)
        for (const m of s.meteors) {
          const p = track.locate(m.at, m.offset)
          const { x, y } = screen(p.x, p.y)
          const left = m.impact - t
          c.save()
          c.translate(x, y)
          c.scale(z, z)
          c.lineWidth = 2 / z
          if (left > 0) {
            c.fillStyle = '#ff401847'
            c.strokeStyle = '#ff622a'
            c.beginPath()
            c.arc(0, 0, blastRadius, 0, tau)
            c.fill()
            c.stroke()
            c.strokeStyle = '#fff4a8'
            c.beginPath()
            c.arc(0, 0, blastRadius * Math.min(1, left / 1.4), 0, tau)
            c.stroke()
            c.translate(left * 105, -left * 210)
            const tail = c.createLinearGradient(0, 0, 50, -100)
            tail.addColorStop(0, '#fff78c')
            tail.addColorStop(0.24, '#ff6300')
            tail.addColorStop(1, '#fe151000')
            c.fillStyle = tail
            c.beginPath()
            c.moveTo(-10, -5)
            c.lineTo(50, -115)
            c.lineTo(11, 4)
            c.fill()
            c.fillStyle = '#ff8222'
            c.fillRect(-9, -7, 18, 14)
            c.fillRect(-6, -10, 12, 20)
            c.fillStyle = '#64204d'
            c.fillRect(-6, -4, 12, 10)
            c.fillRect(-3, -6, 7, 5)
            c.fillStyle = '#ffcf65'
            c.fillRect(1, -5, 4, 4)
          } else {
            const age = -left / 0.65
            c.globalAlpha = Math.max(0, 1 - age)
            c.strokeStyle = '#ffbf4a'
            c.beginPath()
            c.arc(0, 0, blastRadius * (0.5 + age), 0, tau)
            c.stroke()
            for (let i = 0; i < 19; i++) {
              const r = age * (27 + i * 2)
              c.fillStyle = i % 2 ? '#ff602b' : '#fff2a1'
              c.fillRect(r * Math.cos(i * 2.4) - 3, r * Math.sin(i * 2.4) - 3, 6, 6)
            }
          }
          c.restore()
        }
      }
    }
    c.restore()
  }
}
