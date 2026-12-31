import type { Driver } from '../shared/protocol.ts'

// Stable pairs keep each of the original 30 drivers' results under its new handle.
// The extra numbered drivers are only used by the fixed test grids.
const names = [
  ['Nox', 'nox_7'],
  ['Mimi', 'mimi.lou'],
  ['Sora', 'SoraFPS'],
  ['Axel', 'axl_59'],
  ['Mochi', 'mochi.zip'],
  ['Yuki', 'yuki_irl'],
  ['Maxou', 'Maxou51'],
  ['Kyo', 'Ky0zen'],
  ['Zoé', 'zoe.bzh'],
  ['Nova', 'Novaa_'],
  ['Luna', 'luna.exe'],
  ['Sky', 'SkyRift'],
  ['Jade', 'jade_dlv'],
  ['Iris', 'iris.mp4'],
  ['Jin', 'jinxou'],
  ['Lou', 'lou_naa'],
  ['Milo', 'MiloV8'],
  ['Tao', 'tao.93'],
  ['Riko', 'rikooo'],
  ['Kira', 'KiraFox'],
  ['Zig', 'ZigZag64'],
  ['Lola', 'lolaa.m'],
  ['Romy', 'romy_13'],
  ['Nina', 'nina.jpg'],
  ['Lynx', 'LynxRush'],
  ['Noa', 'noa.qrt'],
  ['Vic', 'vic_du_69'],
  ['Koi', 'KoiKoi'],
  ['Fox', 'foxy.fr'],
  ['Pixel', 'Pixelou'],
] as const

const renamed = new Map<string, string>(names.map(([old, name]) => [old.toLowerCase(), name]))

export function botHandle(name: string) {
  return renamed.get(name.toLowerCase()) ?? name
}

export function bot(index: number): Driver {
  const [base, handle] = names[index % names.length]
  const series = Math.floor(index / names.length)
  return { name: series ? base + series : handle, bot: true, color: 1 + ((index * 7) % 9) }
}
