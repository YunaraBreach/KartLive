import { halo, sheet, sprite } from './art'
import { itemColors } from '../../shared/items'

type Icon = Exclude<keyof typeof itemColors, 'turbo'>

// Shared pixel stamps keep the track, broadcast and control room consistent.
const art: Record<Icon, string[]> = {
  shell: [
    '.......dddddd.......',
    '.....ddwwwwwwdd.....',
    '....dwccllbbblwd....',
    '...dwccdllllbdlwd...',
    '..dwcllcddddccblwd..',
    '..dcccdwwllbbdcccd..',
    '.dwlbdwwclllbbdbbld.',
    '.dcbldwcllllbbdbbld.',
    '.dcbldcllllbbbdblld.',
    '.dlbblcccllbbdbblld.',
    '.dlbbddccbbbdcddbbd.',
    '.dbbdcbdcccdbblldbd.',
    'dwwdccbbdddbbbbldwwd',
    'dwcwwccccllllllwwcld',
    'dcccccwwwwwwwwccclbd',
    '.ddlllllccccclllbdd.',
    '...ddbbbbbbbbbbdd...',
    '.....dddddddddd.....',
  ],
  swap: [
    '.........dd.........',
    '........dwwd........',
    '........dyyd........',
    '.dd....doyyod....dd.',
    'dwwd...doyyod...dwwd',
    'dwyyd.doyyyyod.dyywd',
    '.dyoydoyyyyyyodoyyd.',
    '.dyoyyyyywwyyyyyoyd.',
    '..dyyyyywppryyyyyd..',
    '..doyyyywprryyyyod..',
    '..doyyyyyrroyyyyod..',
    '...dooyyyyyyyyood...',
    '...dddddddddddddd...',
    '...dwwyyyyyyyyyod...',
    '...doyyoyyyoyyyod...',
    '...dddddddddddddd...',
  ],
  trap: [
    '..dddddddddddddddd..',
    '.dyyyyddyyddyyddyyd.',
    'dyyooodooodooodooyyd',
    'dooddddddddddddddoed',
    'dydrrrrrrrrrrrrrrdyd',
    'dedrhhhhhhhhhhhhrded',
    'dydrhhhhwwwwhhhhrdyd',
    'dedrhhhhwwwwhhhhrded',
    'dydrhhhhwwwwhhhhrdyd',
    'dedrhhhhwwwwhhhhrded',
    'dydrhhhhhoohhhhhrdyd',
    'dedrhhhhhhhhhhhhrded',
    'dydrhhhhwwwwhhhhrdyd',
    'dedrhhhhwwwwhhhhrded',
    'dydrrrrrrrrrrrrrrdyd',
    'dooddddddddddddddoed',
    'dyyddyyddyyddyyddyyd',
    '.dooodooodooodooodd.',
    '..dddddddddddddddd..',
  ],
  shield: [
    '.........dd.........',
    '.......ddwwdd.......',
    '....dddwwggwwddd....',
    '.dddwwwggggggwwwddd.',
    '.dwggggggggggggggad.',
    '.dwggaaaaaaaaaaggad.',
    '.dwggaggggaaaawggad.',
    '.dwggagggaaawwwggad.',
    '.dwggaggaaawwwaggad.',
    '.dwggawgaawwwaaggad.',
    '..dggawwwwwwaaggad..',
    '..dggagwwwwaaaggad..',
    '...dggagwwaaaggad...',
    '...dwggaaaaaggagd...',
    '....dwggggggggad....',
    '.....ddwggggadd.....',
    '.......ddggdd.......',
    '.........dd.........',
  ],
  magnet: [
    '.ddddddd....ddddddd.',
    '.dwwwwwd....dwwwwwd.',
    '.dwwwwwd....dwwwwwd.',
    '.dccclld....dccclld.',
    '.ddddddd....ddddddd.',
    '.dwppvvd....dwppvvd.',
    '.dwppvvd....dwppvvd.',
    '.dwppvvd....dwppvvd.',
    '.dwppvvd....dwppvvd.',
    '.dwppvvdd..ddwppvvd.',
    '.dwpppvvddddwpppvvd.',
    '..dwpppvvvvvpppvvd..',
    '..dwpppppppppppvvd..',
    '...dwwppppppppvvd...',
    '....ddwpppppvvdd....',
    '......ddvvvvdd......',
    '........dddd........',
  ],
}

const palette = {
  d: '#160e32',
  w: '#f7ffff',
  c: '#7afcff',
  l: '#28a8ff',
  b: '#2753df',
  y: '#ffdb44',
  o: '#ee902a',
  p: '#ea9bff',
  v: '#883bdc',
  g: '#50ffbd',
  a: '#047f81',
  r: '#ff4f52',
  h: '#bc1640',
  e: '#381930',
}
export function itemArt(kind: Icon, glow = true) {
  const n = glow ? 36 : 22
  const { canvas, pen } = sheet(n, n, 3)
  if (glow) halo(pen, n / 2, n / 2, n / 2, itemColors[kind] + 'b5')
  sprite(pen, (n - 20) / 2, Math.floor((n - art[kind].length) / 2), art[kind], palette)
  return canvas
}

const icons = new Map<Icon, string>()
export function iconUrl(kind: Icon) {
  if (!icons.has(kind)) icons.set(kind, itemArt(kind, false).toDataURL())
  return icons.get(kind)!
}
