export type Pen = CanvasRenderingContext2D

export function sheet(w: number, h: number, scale = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = w * scale
  canvas.height = h * scale
  const pen = canvas.getContext('2d')!
  pen.scale(scale, scale)
  return { canvas, pen }
}

export function box(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

export function sprite(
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

export function halo(c: Pen, x: number, y: number, radius: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
}

// All karts face east. Render at 2x so helmets, wheels and spoilers stay
// legible when the camera drops down to a single driver.
export function kart(color: string, model: number) {
  const { canvas, pen: c } = sheet(64, 28, 2)
  c.translate(18, 4)
  // Paint headlamps into the sprite once, not as 400 per-frame gradients.
  const beams = c.createLinearGradient(22, 0, 45, 0)
  beams.addColorStop(0, '#e1faff7a')
  beams.addColorStop(1, '#b3e8ff00')
  c.fillStyle = beams
  for (const y of [7, 13]) {
    c.beginPath()
    c.moveTo(24, y - 1)
    c.lineTo(45, y - 5)
    c.lineTo(45, y + 5)
    c.lineTo(24, y + 1)
    c.fill()
  }
  halo(c, 12, 10, 14, color + '63')
  const r = (x: number, y: number, w: number, h: number, f: string) => box(c, x, y, w, h, f)
  const black = '#08081a',
    white = '#f6ffff'
  const dark = '#10092c72'
  const speedster = model === 1
  const wide = model === 2
  r(2, 5, 24, 12, '#07061890')
  r(4, 17, 19, 2, '#07061877')
  r(4, 5, 20, 10, black)
  for (const y of [1, 13]) {
    for (const x of [4, 18]) {
      r(x, y, 6, 6, black)
      r(x + 1, y + 1, 4, 4, '#282943')
      r(x + 1, y + 1, 4, 1, '#595875')
      r(x + 2, y, 1, 6, '#0e122799')
      r(x + 3, y + 3, 2, 1, '#111122')
    }
  }
  // Bodywork and two side pods.
  r(3, 6, 21, 8, color)
  r(5, 12, 17, 2, dark)
  for (const y of [3, 14]) {
    r(9, y - 1, 9, 4, black)
    r(9, y, 9, 3, color)
    r(9, y, 8, 1, '#ffffff8a')
    r(9, y + 2, 9, 1, dark)
    r(11, y, 1, 2, white)
    if (wide) r(13, y, 1, 2, white)
  }
  r(2, wide ? 1 : 3, 3, wide ? 18 : 14, black)
  r(2, wide ? 1 : 3, 2, wide ? 18 : 14, color)
  r(2, 4, 1, 12, white)
  for (const y of [5, 13]) {
    r(3, y, 2, 2, '#ff3159')
    r(3, y, 1, 1, '#ffead3')
  }
  if (speedster) {
    r(22, 4, 3, 12, black)
    r(23, 4, 2, 12, color)
    r(17, 9, 10, 2, white)
  } else {
    r(22, 5, 4, 10, black)
    r(22, 6, 4, 8, color)
    r(24, 7, 3, 6, color)
    r(18, 9, 8, wide ? 3 : 2, wide ? black : white)
  }
  r(23, 6, 2, 2, white)
  r(23, 12, 2, 2, white)
  r(7, 6, 12, 8, black)
  r(6, 7, 3, 6, '#3f465f')
  r(6, 8, 3, 1, black)
  r(6, 11, 3, 1, black)
  sprite(
    c,
    9,
    5,
    [
      '...bbb....',
      '..bwwwcb..',
      '.bwcccpcb.',
      'bwccccbbcb',
      'bcccccbvbb',
      'bccpccbvbb',
      'bcccccbbcb',
      '.bdccccdb.',
      '..bddddb..',
      '...bbbb...',
    ],
    { b: black, w: white, c: color, d: '#54587b', v: '#94efff', p: wide ? '#10213b' : white },
  )
  for (const y of [6, 14]) {
    halo(c, 25, y, 4, '#e4faff9d')
    halo(c, 2, y, 4, '#ff154a9d')
  }
  return canvas
}

export function crate() {
  const { canvas, pen: c } = sheet(32, 32, 2)
  halo(c, 16, 16, 15, '#ffd728ad')
  sprite(
    c,
    8,
    8,
    [
      '..pwwwwwwwwwwp..',
      '.pwyyyyyyyyyyyw.',
      'pwywwyyyydddyyyp',
      'wyyyyyyydddyyyyo',
      'wyyyyyydddyyyyyo',
      'wyyyyydddyyyyyyo',
      'wyyyyddddddddyyo',
      'wyyyddddddddyyyo',
      'wyyyyyyydddyyyyo',
      'wyyyyyydddyyyyyo',
      'wyyyyydddyyyyyyo',
      'wyyyydddyyyyyyyo',
      'wyyyddyyyyyywwyo',
      'pyyyyyyyyyyyyyop',
      '.poooooooooooop.',
      '..pppppppppppp..',
    ],
    { w: '#fffde1', y: '#ffdf2d', o: '#ff8b23', p: '#822f4a', d: '#571844' },
  )
  return canvas
}

export function trail(color: string) {
  const { canvas, pen: c } = sheet(64, 22, 2)
  const g = c.createLinearGradient(0, 0, 60, 0)
  g.addColorStop(0, color + '00')
  g.addColorStop(0.7, color + 'c0')
  g.addColorStop(1, '#f3ffff')
  c.fillStyle = g
  for (const y of [7, 15]) {
    c.fillRect(1, y, 60, 1)
    c.fillRect(13, y - 1, 48, 3)
    c.fillRect(39, y - 2, 22, 5)
    box(c, 49, y - 1, 13, 2, '#fff')
  }
  halo(c, 51, 11, 12, color + 'ab')
  return canvas
}
