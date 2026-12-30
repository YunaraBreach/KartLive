import { halo, sheet } from './art'

// Aurore GT. The sprite faces east like the karts. The same paintwork is
// used in the prize presentation and when the defending driver races.
export function sedan(paint = '#fffefa', lights = true) {
  const { canvas, pen: c } = sheet(128, 64)
  c.translate(64, 32)
  const shape = (d: string, fill: string | CanvasGradient, stroke?: string, width = 1) => {
    const p = new Path2D(d)
    c.fillStyle = fill
    c.fill(p)
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = width
      c.stroke(p)
    }
  }
  const shade = (x: number, y: number, x2: number, y2: number, stops: string[]) => {
    const g = c.createLinearGradient(x, y, x2, y2)
    stops.forEach((v, i) => g.addColorStop(i / (stops.length - 1), v))
    return g
  }
  const ink = '#0b0921',
    gold = '#ffd454'
  const body =
    'M-34 -11 Q-33 -15 -25 -15 L-14 -14.7 L17 -14.5 Q30 -14 33 -10 C36 -6 36 6 33 10 Q30 14 17 14.5 L-14 14.7 L-25 15 Q-33 15 -34 11 Q-36 0 -34 -11Z'
  if (lights) {
    const beam = shade(30, 0, 63, 0, ['#ceffffa6', '#9aeaff30', '#98ffff00'])
    for (const side of [1, -1]) {
      c.save()
      c.scale(1, side)
      shape('M30 7 L64 3 L64 20 L30 11Z', beam)
      halo(c, -33, 10, 14, '#ff432794')
      c.restore()
    }
    halo(c, 0, 0, 32, '#ffbf35bf')
  }
  c.save()
  c.translate(-1, 2)
  shape(body, '#11062699', '#11062670', 4)
  c.restore()
  shape(body, paint, ink, 3.8)
  shape(
    body,
    shade(0, -15, 0, 15, ['#59428680', '#ffffff88', '#ffffff00', '#9dbffe30', '#5c47a490']),
    gold,
    1.3,
  )
  // Panoramic glass, a curved windscreen and two bright reflections.
  shape(
    'M-25 -9 Q-14 -13 7 -12 L17 -10 Q24 0 17 10 L7 12 Q-14 13 -25 9 Q-28 0 -25 -9Z',
    shade(-8, -12, 6, 12, ['#173056', '#071026', '#1a2753', '#090f29']),
    ink,
    1.6,
  )
  shape(
    'M-22 -8 Q-17 -10 -10 -10 Q-13 0 -10 10 Q-17 10 -22 8 Q-26 0 -22 -8Z',
    shade(-23, -6, -12, 7, ['#537fc0', '#192652', '#0e1937']),
  )
  shape(
    'M8 -10 L17 -9 Q23 0 17 9 L8 10 Q11 0 8 -10Z',
    shade(9, -9, 16, 10, ['#9ae6ff', '#356299', '#203a72', '#0d1638']),
  )
  shape('M-12 -10 L-8 -10 L-16 9 L-19 8Z M12 -9 L15 -9 L10 3Z', '#b0e8ff40')
  // Recessed door glass, mirrors, shoulder line and lightning-shaped LEDs.
  for (const side of [1, -1]) {
    c.save()
    c.scale(1, side)
    shape('M-23 10 Q-6 15 18 10 L9 12.6 L-14 13Z', ink)
    shape('M-25 13 L23 12 L13 14 L-18 14Z', gold)
    shape('M11 13 L16 13 L15 18 L12 18 L10 16Z', ink)
    shape('M12 14 L15 14 L14 17 L12 16Z', paint)
    shape('M-32 4 L-30 9 L-23 12 L-32 12 L-34 9Z', ink)
    shape('M-33 5 L-31 9 L-25 11 L-32 11Z', '#ff2857')
    shape('M-32.5 8 L-27 10.5 L-32 10Z', '#ffb29c')
    shape('M18 10 L32 5 L29 6 L24 8Z', '#ae8f57')
    shape('M25 11 L33 5 L32 10 L28 12Z', ink)
    shape('M26 11 L33 6 L31 10Z', '#8affff')
    shape('M27 11 L33 7 L31 10Z', '#ffffff')
    shape('M27 11 L33 7 L32 8.5Z', '#ffffff')
    if (lights) halo(c, 32, 8, 7, '#b3ffffa8')
    c.restore()
  }
  shape('M-34 -6 L-32 -6 L-32 6 L-34 6Z', ink)
  shape('M-33 -5 L-32 -5 L-32 5 L-33 5Z', '#ff4462')
  shape('M21 -1.6 L34 -1 L34 1 L21 1.6Z M-34 -1 L-27 -1.6 L-27 1.6 L-34 1Z', gold)
  // Gold crown on the glass reads upright in the chase camera.
  shape('M-4 -5 L3 -6 L0 -2 L5 0 L0 2 L3 6 L-4 5Z', gold, ink, 0.7)
  shape('M-6 -5 L-5 -5 L-5 5 L-6 5Z M1 0 L-2 -2 L-2 2Z', '#fff2c0')
  return canvas
}

let preview: string
export function carPreview() {
  return (preview ??= sedan(undefined, false).toDataURL())
}
