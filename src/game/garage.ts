import { halo, sheet, sprite } from './art'
import { sedan } from './champion'
import type { Skin } from '../../shared/prestige'

const liveries = {
  volta: ['#ff7919', '#ffb737', '#fc4920'],
  lagoon: ['#17e5cb', '#8affff', '#10bcdb'],
  royal: ['#ffba16', '#fff39b', '#ffcf33'],
  chrome: ['#b8d5fa', '#ffffff', '#40b2ff'],
  bronze: ['#dd6735', '#ffc181', '#ff602c'],
  legend: ['#923ffc', '#efa4ff', '#48f8ff'],
}
// Side profile of one half, mirrored across the vehicle axis. Front points east.
const profiles = {
  volta: 'M-31 0L-31 12Q-30 15 -26 15L23 15Q30 15 31 11L31 0',
  lagoon: 'M-35 0Q-35 13 -27 15Q-22 17 -8 15L16 15Q34 16 36 6L36 0',
  royal: 'M-35 0L-35 13L-24 17L-8 14L0 15L12 12L19 17L30 15L36 7L36 0',
  chrome: 'M-33 0L-36 13L-29 17L-5 13L15 16L26 15L35 11L37 0',
  bronze: 'M-34 0L-33 14L-25 17L-14 17L-10 14L11 14L20 17L32 16L34 11L34 0',
  legend: 'M-33 0L-36 9L-32 16L-23 17L-3 13L13 16L30 15L35 10L32 0',
}
export function vehicle(skin: Skin, paint?: string, lights = true) {
  if (skin === 'aurore') return sedan(paint, lights)
  const { canvas, pen: c } = sheet(128, 64)
  c.translate(64, 32)
  const [body, highlight, accent] = liveries[skin],
    ink = '#0b0921'
  const compact = skin === 'volta',
    sport = skin === 'lagoon',
    racing = !compact && !sport
  const paintwork = c.createLinearGradient(0, -17, 0, 17)
  ;[
    ink,
    paint ?? body,
    paint ?? highlight,
    paint ?? body,
    paint ?? body,
    paint ?? highlight,
    ink,
  ].forEach((col, i) => paintwork.addColorStop([0, 0.09, 0.19, 0.41, 0.68, 0.91, 1][i], col))
  const draw = (d: string, color: string | CanvasGradient, stroke?: string, width = 1) => {
    const p = new Path2D(d)
    c.fillStyle = color
    c.fill(p)
    if (stroke) {
      c.lineWidth = width
      c.strokeStyle = stroke
      c.stroke(p)
    }
  }
  const mirror = (fn: () => void) => {
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(1, sign)
      fn()
      c.restore()
    }
  }
  if (lights) halo(c, 0, 0, 33, accent + '99')
  mirror(() => {
    draw('M-28 9h15v8h-15zM13 9h14v8H13z', ink, ink, 1.5)
    draw(profiles[skin], paintwork, ink, 2.4)
  })
  // Join both halves before laying down trim and glass.
  c.fillStyle = paintwork
  c.fillRect(-30, -1, 60, 2)
  mirror(() => {
    draw('M4 13L6 19L10 18L9 14Z', paint ?? body, ink, 1.4)
    draw('M-16 13L-9 12L6 12L13 13L3 14L-11 14Z', ink)
    draw(compact ? 'M-28 0L-28 11L-22 12L-16 9L-16 0' : 'M-29 0L-26 8L-11 11L-11 0', '#121730', ink)
    draw(compact ? 'M5 0L5 10L14 12L16 7L16 0' : 'M3 0L2 10L14 12Q20 9 20 0', '#111b32', ink)
    draw('M7 2L5 9L13 11L15 7Z', '#496889')
    draw('M7 8L12 10L14 8L9 6Z', '#96dbfc')
    draw('M-17 8L-10 11L3 11L6 9L1 8Z', '#202742')
    const nose = compact ? 30 : 33
    c.save()
    c.translate(nose, 0)
    draw(compact ? 'M0 5V11L-4 12V6Z' : 'M0 5L-3 13L-11 14L-5 11Z', '#ddffff', ink, 1.35)
    if (lights) halo(c, -3, 10, 7, '#adffffbc')
    c.restore()
    draw(compact ? 'M-31 6H-28V13H-31Z' : 'M-33 2L-32 10L-27 14L-29 10L-31 2Z', '#ff3c4b', ink, 1)
    if (racing) {
      draw('M-31 10L-25 16L-13 13L-19 10Z M21 4L30 6L26 8L20 6Z', ink)
      draw('M-11 14L7 13L13 15L-12 16Z', accent)
    }
  })
  if (compact) {
    draw('M-17 -9H4V9H-17Z', paint ?? body, ink)
    draw('M-14 -7H-1V7H-14Z', '#241e30')
    draw('M17 -3L30 -3L30 2H17Z', ink)
    draw('M-32 -14H-29V14H-32Z', ink)
  } else if (sport) {
    draw('M-12 -10Q-4 -12 4 -9L4 9Q-4 12 -12 10Z', '#11172c')
    draw('M-9 -9L1 -8L-10 5Z', '#344765')
    draw('M-34 -8H-33V8H-34Z', '#ff9d90')
  } else {
    draw('M-14 -10H3V10H-14Z', ink)
    draw('M20 -2H33V2H20Z', accent)
    if (skin !== 'chrome') draw('M-36 -18H-32L-31 0L-32 18H-36Z', paint ?? highlight, ink, 1.5)
    const emblem = {
      royal: 'M-10 -6L-2 -7L-5 -3L1 0L-5 3L-2 7L-10 6Z',
      chrome: 'M-10 5L-4 -1L-8 -3L0 -7L-4 -2L0 0Z',
      bronze: 'M-12 -6L-6 0L-12 6L-6 6L0 0L-6 -6Z',
      legend: 'M-11 0L-5 -7L1 0L-5 7Z',
    }
    draw(emblem[skin], accent)
  }
  return canvas
}
const previews = new Map<Skin, string>()
export function preview(skin: Skin) {
  if (!previews.has(skin)) previews.set(skin, vehicle(skin, undefined, false).toDataURL())
  return previews.get(skin)!
}

// Three fallback helmets for the simulated roster. Identity survives reordering.
const helmets = [
  [
    '..X..........X..',
    '..XX..XXXX..XX..',
    '..XAXXHHHHXXAX..',
    '..XAAAAHHAAAAX..',
    '..XAAHHAAAAAAX..',
    '..XAXXXXXXXXXX..',
    '.XXWVVVVVVVVVXX.',
    '.XXVVXVVVVXVVXX.',
    '.XAVVWXVVXWVVAX.',
    '..XAVVVVVVVVAX..',
    '..XAAAAXXAAAAX..',
    '...XXXCAACXXX...',
    '....XAXXXXAX....',
    '..XXAAACCAAAKX..',
    '.XHAAXXCCXXAAKX.',
    'XAAAXXXCCXXXAAAX',
  ],
  [
    '......XXXX......',
    '....XXAHHAXX....',
    '...XAAAHHAAAX...',
    '..XAAAAHHAAAAX..',
    '.XACCCCCCCCCCAX.',
    '.XAXXXXXXXWXXAX.',
    'XXVVVVXXVVVVVVXX',
    'XAVWHVXXVWHVVVAX',
    'XAVVVVXXVVVVVVAX',
    'XXVVVXCCXVVVVXXX',
    '.XXXXCAACXXXXX..',
    '..XAXXCCXXAAX...',
    '...XAAAXAAAX....',
    '..XCXXXXXXXCX...',
    '.XAAAACCCAAAAX..',
    'XHAAXXXCXXXAAAX.',
  ],
  [
    '.....XXXXXX.....',
    '...XXAACCAAXX...',
    '..XAAAACCAAAAX..',
    '.XAHHAACCAAAAAX.',
    '.XHAAAACCAAAAAX.',
    '.XXXXXXXXXXXXXX.',
    'XAVWWWVVVVVVVVAX',
    'XAVVWVVVVVVVVVAX',
    'XXVVVVVVVVVVVVXX',
    '.XAXXXXXXXXXXAX.',
    '.XAAACCCCCCAAAX.',
    '..XAAAXXXXAAAX..',
    '...XXAACCAAXX...',
    '..XCCXXXXXXCCX..',
    '.XHAAAXCCXAAAAX.',
    'XAHAAAXCCXAAAAAX',
  ],
]
const portraits: string[] = []
export function avatar(name: string) {
  let hash = 0
  for (const char of name.toLowerCase()) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0
  const i = hash % 3
  if (!portraits[i]) {
    const { canvas, pen } = sheet(16, 16)
    const [bg, A, H, V, C] = [
      ['#184964', '#2fe4cd', '#b2ffff', '#264479', '#ff7583'],
      ['#492574', '#ba79fd', '#ffceff', '#4e329b', '#ffa565'],
      ['#753549', '#ffc83d', '#fff1ac', '#284469', '#f45e42'],
    ][i]
    pen.fillStyle = bg
    pen.fillRect(0, 0, 16, 16)
    sprite(pen, 0, 0, helmets[i], { A, H, V, C, X: '#100e27', W: '#ffffff', K: '#23184a' })
    portraits[i] = canvas.toDataURL()
  }
  return portraits[i]
}
