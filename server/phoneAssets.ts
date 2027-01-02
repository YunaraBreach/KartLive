import { readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'

export type PhoneFiles = Map<string, { type: string; body: string | Uint8Array }>
const types = new Map([
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
])

// Build only the viewer, in memory, on demand. No dev server, file browser,
// project root, environment files or admin bundle are served on the LAN.
export async function buildPhone(): Promise<PhoneFiles> {
  const [{ build }, { default: vue }] = await Promise.all([import('vite'), import('@vitejs/plugin-vue')])
  const result = await build({
    configFile: false,
    envFile: false,
    plugins: [vue()],
    logLevel: 'error',
    define: { 'process.env.NODE_ENV': '"production"' },
    build: { write: false, copyPublicDir: false, rolldownOptions: { input: resolve('mobile.html') } },
  })
  const files: PhoneFiles = new Map()
  for (const bundle of Array.isArray(result) ? result : [result]) {
    if (!('output' in bundle)) throw new Error('Compilation mobile indisponible')
    for (const file of bundle.output) {
      const body = file.type === 'chunk' ? file.code : file.source
      if (file.fileName === 'mobile.html')
        files.set('/screen', { type: 'text/html; charset=utf-8', body })
      else {
        const type = types.get(extname(file.fileName))
        if (type && file.fileName.startsWith('assets/')) files.set('/' + file.fileName, { type, body })
      }
    }
  }
  if (!files.has('/screen')) throw new Error('Écran mobile absent')
  files.set('/audio/pixel-night.mp3', {
    type: 'audio/mpeg',
    body: await readFile('public/audio/pixel-night.mp3'),
  })
  files.set('/icon.svg', { type: 'image/svg+xml', body: await readFile('public/icon.svg') })
  return files
}
