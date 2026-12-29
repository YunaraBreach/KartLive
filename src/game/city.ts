import { box, halo, sheet, sprite } from './art'
import type { Pen } from './art'
import { path, locate } from './track'

// Extend the neighbourhood beyond the circuit so there is always scenery
// under the corners of the rotating camera.
export const bleed = 180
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

export const signs = [
  [149, 79],
  [280, 291],
  [78, 255],
  [323, 77],
  [41, 346],
  [165, 393],
]
export const adverts = [
  [-53, 120],
  [217, 166],
  [367, 223],
  [87, -52],
  [120, 432],
]
const road = new Path2D(path)

function cityBlocks(c: Pen, roll: (n: number) => number) {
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
  for (const [x, y] of adverts) {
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
  for (const [x, y] of trees) {
    r(x - 2, y + 2, 4, 16, '#371535')
    for (let j = 0; j < 7; j++) {
      const tx = x + roll(19) - 9,
        ty = y + roll(18) - 9,
        w = 6 + roll(6)
      const palette = ['#4a1b56', '#842567', '#bd3277', '#f65390', '#ff83b7', '#ffc0d9']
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
}

export function city() {
  const { canvas, pen: c } = sheet(360 + bleed * 2, 404 + bleed * 2, 3)
  c.translate(bleed, bleed)
  let seed = 814
  function roll(n: number) {
    seed = (seed * 16807) % 2147483647
    return Math.floor((n * seed) / 2147483647)
  }
  cityBlocks(c, roll)
  function line(width: number, color: string, dash: number[] = []) {
    c.strokeStyle = color
    c.lineWidth = width
    c.setLineDash(dash)
    c.stroke(road)
  }
  line(68, ink)
  c.shadowBlur = 27
  c.shadowColor = '#f51aa2'
  line(63, pink)
  c.shadowBlur = 0
  line(61, '#ffe9fc')
  line(60, '#4e194d')
  line(59, '#fa3b97', [6, 5])
  line(58, '#ffa0c9', [4, 7])
  c.setLineDash([])
  for (let i = 0; i < 12; i++) {
    const p = locate(i / 12, 0)
    c.save()
    c.beginPath()
    c.arc(p.x, p.y, 38, 0, Math.PI * 2)
    c.clip()
    c.shadowBlur = 20
    c.shadowColor = aqua
    line(63, aqua)
    c.shadowBlur = 0
    line(61, '#cfffff')
    line(60, '#164365')
    line(59, '#28b7db', [6, 5])
    line(58, '#93ffff', [4, 7])
    c.restore()
  }
  line(55, ink)
  line(53, '#54406f')
  line(52, '#302748')
  line(49, '#262342')
  line(45, '#211f3a')
  line(36, '#24223f')
  line(17, '#272440')
  line(0.6, '#646080', [5, 8])
  c.setLineDash([])
  // Reflected strips on the asphalt, seams and rubber on the bends.
  for (let i = 0; i < 900; i++) {
    const t = i / 900
    const o = locate(t, (i % 2 === 0 ? 1 : -1) * (22 + roll(4)))
    c.save()
    c.translate(o.x, o.y)
    c.rotate(o.angle)
    box(c, 0, -0.5, roll(5), 0.66, i % 3 ? '#abb0ff24' : '#090f2148')
    c.restore()
  }
  for (let i = 0; i < 84; i++) {
    const t = i / 84
    const p = locate(t, i % 2 ? 25 : -25)
    const color = i % 7 <= 1 ? aqua : pink
    halo(c, p.x, p.y, 14, color + '33')
  }
  for (const t of [0.093, 0.255, 0.377, 0.513, 0.703, 0.857]) {
    const p = locate(t, 0)
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.angle)
    c.lineWidth = 2
    c.strokeStyle = '#696198'
    for (let x = -5; x <= 5; x += 5) {
      c.beginPath()
      c.moveTo(x - 3, -6)
      c.lineTo(x + 1, 0)
      c.lineTo(x - 3, 6)
      c.stroke()
    }
    c.restore()
  }
  // Pairs of worn rubber lines echo the racing line on the tighter bends.
  c.lineCap = 'round'
  for (const t of [0.032, 0.213, 0.34, 0.489, 0.607, 0.733, 0.815, 0.946]) {
    for (let n = 0; n < 6; n++) {
      const lane = roll(34) - 17
      const start = t + roll(20) / 1000 - 0.017
      for (const side of [-2, 2]) {
        c.beginPath()
        for (let j = 0; j <= 12; j++) {
          const point = locate(start + j * 0.0024, lane + side + Math.sin(j * 0.19) * 1.5)
          if (!j) c.moveTo(point.x, point.y)
          else c.lineTo(point.x, point.y)
        }
        c.strokeStyle = '#0a09221e'
        c.lineWidth = 0.85
        c.stroke()
      }
    }
  }
  for (let i = 0; i < 14; i++) {
    for (let j = 0; j < 3; j++)
      box(c, 22 + i * 3.75, 196 + j * 4, 3.75, 4, (i + j) % 2 ? '#f5efff' : '#121226')
  }
  for (const x of [9, 79]) {
    box(c, x, 183, 9, 35, ink)
    box(c, x + 1, 185, 7, 31, '#645299')
    box(c, x + 2, 186, 5, 29, '#210f33')
    for (let y = 188; y <= 211; y += 6) box(c, x + 3, y, 3, 4, aqua)
    halo(c, x + 4, 201, 15, '#35ffff5e')
  }
  return canvas
}
