// Orthographic coordinates, 360 x 404. One sample roughly every 1/4 pixel.
// The start/finish line is at t = 0 on the left straight.
export const path = [
  'M48 202 L48 86 Q48 37 102 37 L259 37',
  'Q312 37 312 86 Q312 135 261 135 L183 135',
  'C115 135 115 242 183 242 L260 242',
  'Q312 242 312 301 Q312 366 250 366 L107 366',
  'Q48 366 48 306 Z',
].join(' ')

function buildLookup() {
  const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  shape.setAttribute('d', path)
  const length = shape.getTotalLength()
  return Array.from({ length: 6000 }, (_, i) => {
    const p = (i * length) / 6000
    const a = shape.getPointAtLength(p)
    const b = shape.getPointAtLength(p + 0.18)
    const angle = Math.atan2(b.y - a.y, b.x - a.x)
    return { x: a.x, y: a.y, angle, dx: Math.cos(angle), dy: Math.sin(angle) }
  })
}
const samples = buildLookup()

export function locate(progress: number, offset: number) {
  const t = progress - Math.floor(progress)
  const p = samples[Math.floor(t * samples.length)]
  return { x: p.x - p.dy * offset, y: p.y + p.dx * offset, angle: p.angle }
}
