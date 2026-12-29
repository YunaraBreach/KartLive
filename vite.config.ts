import { Server } from 'node:http'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { attachRace } from './server/live.ts'

const local = { host: 'localhost', port: 5173, strictPort: true }

export default defineConfig({
  server: local,
  preview: local,
  plugins: [
    vue(),
    {
      name: 'kartlive-local',
      configureServer({ httpServer }) {
        if (httpServer instanceof Server) attachRace(httpServer)
      },
      configurePreviewServer({ httpServer }) {
        if (httpServer instanceof Server) attachRace(httpServer)
      },
    },
  ],
})
