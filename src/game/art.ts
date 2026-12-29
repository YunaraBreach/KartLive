import { path, locate } from './track'

type Pen = CanvasRenderingContext2D
const pink = '#ff4bae'
const mint = '#5cfafa'

function sheet(w: number, h: number, scale = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = w * scale
  canvas.height = h * scale
  const pen = canvas.getContext('2d')!
  pen.scale(scale, scale)
  return { canvas, pen }
}

function box(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

function sprite(
  c: Pen,
  x: number,
  y: number,
  pixels: string[],
  palette: Record<string, string>,
  size = 1,
) {
  pixels.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (palette[row[i]]) box(c, x + i * size, y + j * size, size, size, palette[row[i]])
    }
  })
}

export function kart(color: string) {
  const { canvas, pen } = sheet(20, 14)
  sprite(
    pen,
    0,
    0,
    [
      '..bbbb.......bbbb...',
      'ccbddb.......bddb...',
      'wcbddbcccccccbddbc..',
      'ccbbbbcccccccbbbbcw.',
      'dc.cccbbbbbbccccccw.',
      'dccccbcwwwcbwdccccc.',
      'dccddbcwwcbbwdccc.cc',
      'dccddbccdcbbwdccc.cc',
      'dccccbcccccbwdccccc.',
      'dc.cccbbbbbbccccccw.',
      'ccbbbbcccccccbbbbcw.',
      'wcbddbcccccccbddbc..',
      'ccbddb.......bddb...',
      '..bbbb.......bbbb...',
    ],
    { c: color, b: '#090b1e', w: '#ffffff', d: '#373258' },
  )
  return canvas
}

export function crate() {
  const { canvas, pen } = sheet(32, 32)
  pen.shadowColor = '#ffb520'
  pen.shadowBlur = 7
  box(pen, 9, 9, 14, 14, '#ffe140')
  pen.shadowBlur = 0
  sprite(
    pen,
    8,
    8,
    [
      '..wwwwwwwwwwww..',
      '.wwyyyyyyyyyyyw.',
      'wwyyyyyyydddyyyy',
      'wyyyyyyydddyyyyy',
      'wyyyyyydddyyyyyy',
      'wyyyyydddyyyyyyy',
      'wyyyyddddddddyyy',
      'wyyyddddddddyyyy',
      'wyyyyyyydddyyyyy',
      'wyyyyyydddyyooyo',
      'wyyyyydddyyyooyo',
      'wyyyydddyyyyyyyo',
      'wyyyddyyyyyyyyyo',
      'yyyyyyyyyyyyyyyo',
      '.yooooooooooooo.',
      '..oooooooooooo..',
    ],
    { w: '#fffce7', y: '#ffe43a', o: '#ff881d', d: '#61226b' },
  )
  return canvas
}

export function trail(color: string) {
  const { canvas, pen } = sheet(44, 16)
  const g = pen.createLinearGradient(0, 0, 44, 0)
  g.addColorStop(0, color + '00')
  g.addColorStop(1, color)
  pen.fillStyle = g
  pen.fillRect(0, 3, 43, 10)
  box(pen, 26, 4, 18, 2, '#fffdd5')
  box(pen, 33, 10, 11, 2, '#fffdd5')
  return canvas
}

function backdrop(c: Pen) {
  // Seed the neighbourhood so a second browser and OBS get the same city.
  let seed = 1938
  const roll = (n: number) => {
    seed = (seed * 16807) % 2147483647
    return Math.floor((seed / 2147483647) * n)
  }
  const block = (x: number, y: number, w: number, h: number, f: string) => box(c, x, y, w, h, f)
  block(0, 0, 360, 404, '#100f2b')
  for (let y = -29; y < 425; y += 33) {
    for (let x = -6; x < 370; x += 31) {
      const w = 17 + roll(11)
      const h = 12 + roll(8)
      const left = x + roll(4)
      const top = y + roll(6)
      const hue = ['#553281', '#302969', '#433578', '#382556'][roll(4)]
      block(left - 1, top - 1, w + 2, h + 13, '#171332')
      block(left, top, w, h + 10, '#241a50')
      block(left, top, w, h, hue)
      block(left, top, w, 1, '#8262b9')
      block(left + 2, top + 2, w - 4, h - 4, '#292054')
      block(left + 3, top + 3, w - 6, h - 6, hue)
      block(left + 5, top + 5, 6, 6, '#201941')
      block(left + 5, top + 4, 6, 5, '#7561ad')
      block(left + 6, top + 5, 4, 3, '#4b3882')
      if (roll(3) === 0) block(left + w - 4, top + 3, 1, h - 5, pink)
      for (let m = 2; m < w - 3; m += 4) {
        for (let v = 2; v < 9; v += 4) {
          const light = ['#a659b1', '#fd7bc7', '#ffe184', '#64bfea', '#463478', '#332968'][roll(6)]
          block(left + m, top + h + v, 2, 2, light)
        }
      }
    }
  }
  // Flowering trees, in clusters along the outside and around the infield.
  for (const [x, y] of [
    [4, 98],
    [104, 96],
    [233, 85],
    [344, 153],
    [99, 193],
    [174, 193],
    [310, 184],
    [14, 307],
    [255, 305],
    [123, 302],
    [352, 372],
  ]) {
    for (let j = 0; j < 5; j++) {
      const tx = x + roll(27) - 13
      const ty = y + roll(24) - 12
      const w = 5 + roll(5)
      block(tx - w, ty - w + 4, w * 2, w * 2, '#351647')
      for (let u = -w; u <= w; u += 2) {
        for (let v = -w; v <= w; v += 2) {
          if (u * u + v * v > w * w + roll(18)) continue
          const index = Math.max(0, Math.min(4, Math.floor(2.4 - (u + v) / w + roll(3) - 1)))
          block(tx + u, ty + v, 3, 3, ['#591d67', '#902974', '#ce418e', '#f566aa', '#ffa2d3'][index])
        }
      }
    }
  }
  // Infield billboards.
  block(201, 168, 70, 40, '#1b1234')
  block(203, 170, 66, 36, pink)
  block(204, 171, 64, 34, '#331653')
  block(206, 173, 60, 30, '#1b103e')
  sprite(
    c,
    211,
    176,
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
    { p: '#fc70c5', d: '#41133b', w: '#fff8ef', b: mint },
    2,
  )
  for (let i = 0; i < 3; i++) {
    sprite(c, 239 + 8 * i, 181, ['xx..', '.xx.', '..xx', '.xx.', 'xx..'], { x: mint }, 2)
  }
  for (const [x, y] of [
    [143, 83],
    [156, 83],
    [169, 83],
    [181, 300],
    [194, 300],
    [207, 300],
  ]) {
    block(x - 1, y - 2, 14, 15, '#151337')
    sprite(
      c,
      x,
      y,
      ['.wwww.', 'wrrrrw', 'wrrrrw', 'wrrrrw', 'wrrrrw', '.wwww.'],
      { w: '#fea2dc', r: '#c43375' },
      2,
    )
    block(x + 5, y + 2, 2, 8, '#fffa8a')
  }
}

export function city() {
  const { canvas, pen: c } = sheet(360, 404, 2)
  backdrop(c)
  const shape = new Path2D(path)
  function line(width: number, color: string, dash: number[] = []) {
    c.strokeStyle = color
    c.lineWidth = width
    c.setLineDash(dash)
    c.stroke(shape)
  }
  line(68, '#140926')
  c.shadowBlur = 19
  c.shadowColor = '#ff189a'
  line(62, '#ff38ae')
  c.shadowBlur = 0
  line(60, '#382963')
  line(58, '#fff1ed', [8, 8])
  line(57, '#ff56b8', [7, 9])
  c.setLineDash([])
  for (let i = 0; i < 12; i++) {
    const p = locate(i / 12, 0)
    c.save()
    c.beginPath()
    c.arc(p.x, p.y, 37, 0, Math.PI * 2)
    c.clip()
    c.shadowBlur = 11
    c.shadowColor = mint
    line(61, mint)
    c.shadowBlur = 0
    line(58, '#297797')
    line(57, '#b8ffff', [7, 9])
    c.restore()
  }
  line(54, '#191735')
  line(52, '#32304e')
  line(48, '#24233f')
  line(33, '#23223e')
  line(0.65, '#65628a', [5, 7])
  c.setLineDash([])
  for (let i = 0; i < 14; i++) {
    for (let j = 0; j < 3; j++) {
      box(c, 22 + i * 3.75, 196 + j * 4, 3.75, 4, (i + j) % 2 ? '#f5efff' : '#121226')
    }
  }
  for (const t of [0.105, 0.257, 0.39, 0.615, 0.752, 0.93]) {
    const p = locate(t, 0)
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.angle)
    c.lineWidth = 2
    c.strokeStyle = '#65578c'
    for (let x = -6; x <= 6; x += 6) {
      c.beginPath()
      c.moveTo(x - 3, -6)
      c.lineTo(x + 1, 0)
      c.lineTo(x - 3, 6)
      c.stroke()
    }
    c.restore()
  }
  return canvas
}
