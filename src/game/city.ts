import { box, halo, sheet, sprite } from './art'
import type { Pen } from './art'
import { world, trackFor, type Layout } from '../../shared/courses'

// Extend the neighbourhood beyond the circuit so there is always scenery
// under the corners of the rotating camera.
export const bleed = 280
export const sceneryScale = world.width / 360
const pink = '#ff469d',
  aqua = '#4dfff4'
const ink = '#100a29'
const trees = [
  [6, 30],
  [91, 82],
  [113, 94],
  [215, 87],
  [270, 87],
  [351, 74],
  [344, 143],
  [98, 155],
  [93, 215],
  [178, 188],
  [204, 195],
  [300, 185],
  [352, 251],
  [87, 302],
  [135, 317],
  [232, 299],
  [268, 309],
  [4, 346],
  [348, 379],
]

const signs = [
  [149, 79],
  [280, 291],
  [78, 255],
  [323, 77],
  [41, 346],
  [165, 393],
]
const boards: Record<Layout, number[][]> = {
  city: [
    [217, 180],
    [158, 67],
    [236, 298],
  ],
  bay: [
    [146, 300],
    [104, -55],
    [374, 241],
  ],
  peak: [
    [136, 156],
    [86, 276],
    [271, 3],
  ],
  sunset: [
    [108, 163],
    [244, 279],
    [110, 267],
  ],
}
export function adverts(layout: Layout) {
  return boards[layout]
}
const colours = {
  city: ['#ff469d', '#4dfff4', '#272440'],
  bay: ['#3bb7ff', '#53ffcc', '#162b46'],
  peak: ['#ff76bf', '#7effab', '#202d41'],
  sunset: ['#ff7840', '#ffe75d', '#392338'],
}

// Districts are drawn into the same static texture as the road. A full
// race needs only one large background, even after many layout changes.
function district(c: Pen, layout: Layout, roll: (n: number) => number) {
  if (layout === 'city') return
  const r = (x: number, y: number, w: number, h: number, f: string) => box(c, x, y, w, h, f)
  if (layout === 'bay') {
    r(-140, -140, 640, 700, '#0678a428')
    // Canal with stepped quays, reflections, mooring posts and ferries.
    for (const [x, w] of [
      [-60, 120],
      [145, 73],
      [240, 90],
      [386, 100],
    ]) {
      const y = x === 145 ? -140 : 45
      r(x - 5, y, w + 10, 530, ink)
      r(x - 3, y, w + 6, 528, '#1c6892')
      r(x, y, w, 527, '#123260')
      r(x + 4, y, w - 8, 525, '#0e2454')
      for (let j = 0; j < 620; j++) {
        const v = roll(w - 10)
        r(
          x + v,
          y + roll(525),
          2 + roll(9),
          1,
          v < 7 || v > w - 20 ? '#51fcff88' : ['#31cefd3e', '#596ffa5c', '#098d9688'][roll(3)],
        )
      }
      for (let v = 0; v < 520; v += 29) {
        r(x - 3, y + v, 2, 7, '#ffc567')
        r(x + w + 1, y + v, 2, 7, '#45eaff')
      }
      for (let v = 25; v < 520; v += 88) {
        let ox = x + 12 + roll(w - 38),
          oy = y + v
        r(ox + 2, oy + 1, 7, 23, '#0a1c3e')
        r(ox, oy + 5, 9, 16, '#79bbdc')
        r(ox + 1, oy + 2, 7, 17, '#e1f4ff')
        r(ox + 3, oy, 3, 3, '#e1f4ff')
        r(ox + 1, oy + 7, 7, 7, '#175280')
        r(ox + 2, oy + 9, 5, 6, '#ff8480')
        r(ox + 1, oy + 24, 2, 5, '#59dbff80')
        r(ox + 6, oy + 24, 2, 7, '#59dbff80')
      }
    }
  } else if (layout === 'peak') {
    r(-140, -140, 640, 700, '#0a372cf0')
    // Fir trees in staggered rows underneath the cherry blossoms.
    for (let y = -135; y < 530; y += 15)
      for (let x = -130; x < 500; x += 16) {
        const ox = x + roll(9),
          oy = y + roll(7)
        r(ox - 2, oy + 10, 4, 11, '#1b142c')
        const tint = roll(2) ? '#207662' : '#15545a'
        for (let j = 2; j >= 0; j--) {
          for (let l = 0; l <= 5 + j; l++) {
            r(ox - l - 1, oy + 5 * j + l, 2 * l + 3, 3, '#0c2232')
            r(ox - l, oy + 5 * j + l, 2 * l + 1, 2, tint)
            r(ox - l, oy + 5 * j + l, l + 1, 1, '#58bd86a1')
          }
        }
      }
  } else {
    r(-140, -140, 640, 700, '#cb44294a')
    // Illuminated terraces and pool decks.
    for (let i = 0; i < 80; i++) {
      const x = roll(600) - 110,
        y = roll(640) - 118
      r(x, y, 45, 24, ink)
      r(x + 1, y + 1, 43, 21, '#be4d5e')
      r(x + 2, y + 2, 41, 19, '#ffac72')
      r(x + 4, y + 4, 37, 15, '#752753')
      r(x + 5, y + 5, 35, 13, '#6e3daa')
      for (let j = 0; j < 12; j++) r(x + 6 + roll(28), y + 5 + roll(12), 5, 1, '#ff9bb98a')
      halo(c, x + 3, y + 2, 21, '#ff872b67')
    }
  }
}

function cityBlocks(c: Pen, layout: Layout, roll: (n: number) => number) {
  const r = (x: number, y: number, w: number, h: number, f: string) => box(c, x, y, w, h, f)
  r(-bleed, -bleed, 360 + bleed * 2, 404 + bleed * 2, '#100d29')
  // Each block has a shaded south wall, lit windows and a roof garden,
  // water tank or cooling unit. Leave alleys just wide enough for a tram.
  for (let y = -180; y < 600; y += 38) {
    for (let x = -180; x < 550; x += 34) {
      const w = 23 + roll(9),
        h = 17 + roll(8),
        l = x + roll(3),
        t = y + roll(7)
      const [tile, rim] = [
        ['#362061', '#824282'],
        ['#211f51', '#4a4b8e'],
        ['#332665', '#6446a1'],
        ['#232059', '#405397'],
        ['#222350', '#42698d'],
      ][roll(5)]
      r(l - 1, t - 1, w + 2, h + 14, ink)
      r(l, t, w, h + 11, '#211943')
      r(l, t, w, h, tile)
      r(l + 1, t + 1, w - 2, h - 2, '#161333')
      r(l + 2, t + 2, w - 4, h - 4, tile)
      r(l, t, w, 1, rim)
      r(l, t, 1, h, rim)
      r(l + 3, t + h - 4, w - 6, 1, rim)
      const light = ['#fd87bf', '#ffbc66', '#899dff', '#60d8fc'][roll(4)]
      for (let m = 2; m < w - 2; m += 4) {
        for (let v = 2; v < 10; v += 3) {
          r(l + m, t + h + v, 2, 2, roll(3) ? '#443577' : light)
        }
      }
      if (roll(2)) {
        for (let u = 0; u < 2; u++) {
          const tx = l + 4 + u * 8
          r(tx, t + 5, 7, 9, '#171731')
          r(tx, t + 4, 7, 7, rim)
          for (let a = 1; a < 6; a += 2) r(tx + 1, t + 4 + a, 5, 1, '#2c274e')
        }
      } else {
        r(l + 6, t + 6, 10, 8, '#12132e')
        r(l + 5, t + 5, 9, 7, '#474678')
        r(l + 6, t + 4, 7, 9, '#474678')
        r(l + 6, t + 4, 6, 1, rim)
        r(l + 7, t + 6, 4, 4, '#302955')
      }
      if (roll(3) === 0) {
        r(l + w - 5, t + 4, 2, h - 8, light)
        halo(c, l + w - 4, t + h / 2, 11, light + '61')
      }
    }
  }
  district(c, layout, roll)
  for (const [x, y] of signs) {
    r(x, y, 31, 16, ink)
    r(x + 1, y + 1, 29, 14, '#932565')
    r(x + 2, y + 2, 27, 12, '#2e1643')
    for (let i = 0; i < 3; i++)
      sprite(
        c,
        x + 4 + 9 * i,
        y + 3,
        ['.www.', 'wrrrw', 'wryrw', 'wryrw', 'wrrrw', '.www.'],
        { w: '#fff2d6', r: '#ff4f72', y: '#ffcf36' },
        1.55,
      )
    halo(c, x + 15, y + 8, 24, '#ff41553b')
  }

  // Rooftop sunset made of individual LED scanlines.
  r(153, 287, 59, 38, ink)
  r(155, 289, 55, 34, '#8144b7')
  r(156, 290, 53, 32, '#311957')
  for (let v = -13; v < 14; v++) {
    if (v > 1 && v % 3 === 0) continue
    const width = Math.round(Math.sqrt(184 - v * v))
    r(
      182 - width,
      305 + v,
      width * 2,
      1,
      ['#ffeb89', '#ff995c', '#ff609c', '#db43ac'][Math.floor((v + 13) / 7)],
    )
  }
  for (let i = 0; i < 12; i++) {
    const h = 3 + roll(7)
    r(157 + i * 4.3, 321 - h, 5, h, ink)
    r(158 + i * 4.3, 322 - h, 1, 1, aqua)
  }
  const grove = Array.from({ length: layout === 'peak' ? 66 : 20 }, () => [
    roll(470) - 55,
    roll(494) - 45,
  ])
  for (const [x, y] of [...trees, ...grove]) {
    r(x - 2, y + 2, 4, 16, '#371535')
    for (let j = 0; j < 7; j++) {
      const tx = x + roll(19) - 9,
        ty = y + roll(18) - 9,
        w = 6 + roll(6)
      const palette =
        layout === 'sunset'
          ? ['#59193e', '#b63241', '#df473b', '#ff813d', '#ffbf56', '#ffd676']
          : layout === 'bay'
            ? ['#0b2455', '#083e73', '#166699', '#278cb7', '#32bdcf', '#72ffe8']
            : ['#4a1b56', '#842567', '#bd3277', '#f65390', '#ff83b7', '#ffc0d9']
      for (let u = -w; u <= w; u += 2)
        for (let v = -w; v <= w; v += 2) {
          if (u * u + v * v > w * w + roll(14)) continue
          const hue = Math.max(
            0,
            Math.min(palette.length - 1, Math.floor(2.4 - (u + v * 1.6) / w + roll(3) - 1)),
          )
          r(tx + u, ty + v, 2.4, 2.4, palette[hue])
        }
    }
  }
  for (const [x, y] of adverts(layout)) {
    r(x - 1, y, 65, 41, ink)
    r(x + 1, y + 2, 61, 36, pink)
    r(x + 2, y + 3, 59, 34, '#381750')
    r(x + 4, y + 5, 55, 30, '#1c103c')
    // A waving cat in the heart of Pixel City.
    sprite(
      c,
      x + 8,
      y + 7,
      [
        '.p........p.',
        '.pp......pp.',
        '.pwppppppwp.',
        '.pppppppppp.',
        'pppppppppppp',
        'pppddppddppp',
        'pwpddppddpwp',
        'pppppwwppppp',
        '.pppwwwwppp.',
        '..pppppppp..',
        '.bbppppppbb.',
        '.bb......bb.',
      ],
      { p: '#ff72b8', d: '#41133b', w: '#fff8ef', b: aqua },
      2,
    )
    for (let i = 0; i < 3; i++)
      sprite(c, x + 33 + 8 * i, y + 14, ['xx..', '.xx.', '..xx', '.xx.', 'xx..'], { x: '#28426c' }, 2)
    halo(c, x + 20, y + 19, 19, '#ff2a9330')
  }
}

export function city(layout: Layout) {
  const { path, locate, sample } = trackFor(layout)
  const [rail, highlight, asphalt] = colours[layout]
  const road = new Path2D(path)
  const { canvas, pen: c } = sheet(world.width + bleed * 2, world.height + bleed * 2, 2)
  c.translate(bleed, bleed)
  let seed = 814 + layout.length
  function roll(n: number) {
    seed = (seed * 16807) % 2147483647
    return Math.floor((n * seed) / 2147483647)
  }
  c.save()
  c.scale(sceneryScale, sceneryScale)
  cityBlocks(c, layout, roll)
  c.restore()
  function line(width: number, color: string, dash: number[] = []) {
    c.strokeStyle = color
    c.lineWidth = width
    c.setLineDash(dash)
    c.stroke(road)
  }
  const w = world.road
  line(w + 33, ink)
  c.shadowBlur = 26
  c.shadowColor = rail
  line(w + 23, rail)
  c.shadowBlur = 0
  line(w + 20, '#fff6fb')
  line(w + 17, '#211634')
  line(w + 15, rail, [13, 11])
  line(w + 13, '#ffffff8a', [10, 14])
  c.setLineDash([])
  c.save()
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const p = locate(i / 10)
    c.moveTo(p.x + 92, p.y)
    c.arc(p.x, p.y, 92, 0, Math.PI * 2)
  }
  c.clip()
  line(w + 23, highlight)
  line(w + 20, '#dcffff')
  line(w + 17, '#153e56')
  line(w + 15, highlight, [13, 11])
  line(w + 13, '#ffffff88', [10, 14])
  c.restore()
  line(w + 7, ink)
  line(w + 2, '#aea5d3')
  line(w, asphalt)
  line(w - 4, '#191a344d')
  line(w - 14, '#090d2029')
  line(w - 28, '#ffffff06')
  line(w - 66, '#ffffff04')
  line(0.85, '#aca6de77', [13, 17])
  c.setLineDash([])
  // Small side lane markings, rubber and edge reflections on asphalt.
  for (let i = 0; i < 120; i++) {
    const t = i / 120
    for (const side of [-1, 1]) {
      const o = locate(t, side * 31)
      c.save()
      c.translate(o.x, o.y)
      c.rotate(o.angle)
      box(c, 0, 0, 7, 0.8, '#b3b0da3d')
      c.restore()
    }
    const p = locate(t, (i % 2 ? 1 : -1) * (w / 2 - 2))
    const color = i % 12 < 2 ? highlight : rail
    halo(c, p.x, p.y, 29, color + '41')
  }
  for (let i = 0; i < 1800; i++) {
    const o = locate(i / 1800, (i % 2 ? 1 : -1) * (w / 2 - 11 + roll(10)))
    c.save()
    c.translate(o.x, o.y)
    c.rotate(o.angle)
    box(c, 0, -0.5, roll(10), 1, i % 3 ? '#abb0ff2b' : '#090f2148')
    c.restore()
  }
  for (let i = 0; i < 10; i++) {
    const p = locate((i + 0.6) / 10)
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.angle)
    c.lineWidth = 3.5
    c.strokeStyle = '#bbbaf564'
    for (let x = -9; x <= 9; x += 9) {
      c.beginPath()
      c.moveTo(x - 6, -12)
      c.lineTo(x + 2, 0)
      c.lineTo(x - 6, 12)
      c.stroke()
    }
    c.restore()
  }
  c.lineCap = 'round'
  for (let i = 0; i < 100; i++) {
    const t = i / 100
    if (!sample(t).bend) continue
    for (let n = 0; n < 3; n++) {
      const lane = roll(78) - 39
      const start = t + roll(20) / 1000 - 0.017
      for (const side of [-4, 4]) {
        c.beginPath()
        for (let j = 0; j <= 12; j++) {
          const point = locate(start + j * 0.0024, lane + side + Math.sin(j * 0.19) * 3)
          if (!j) c.moveTo(point.x, point.y)
          else c.lineTo(point.x, point.y)
        }
        c.strokeStyle = '#03041627'
        c.lineWidth = 1.6
        c.stroke()
      }
    }
  }
  const { startX: x, startY: y } = world
  const sq = w / 20
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 3; j++)
      box(
        c,
        x - w / 2 + i * sq,
        y + (j - 1.5) * sq,
        sq + 0.2,
        sq + 0.2,
        (i + j) % 2 ? '#f5efff' : '#121226',
      )
  for (const left of [x - w / 2 - 24, x + w / 2 + 6]) {
    box(c, left, y - 37, 18, 74, ink)
    box(c, left + 2, y - 34, 14, 68, '#645299')
    box(c, left + 4, y - 32, 10, 64, '#210f33')
    for (let j = -28; j <= 24; j += 12) box(c, left + 6, y + j, 6, 8, highlight)
    halo(c, left + 9, y, 30, highlight + '55')
  }
  return canvas
}
