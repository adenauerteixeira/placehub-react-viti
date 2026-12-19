import path from 'node:path'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { getDailyMessage } from './server/daily-message.mjs'

const versionFile = readFileSync(path.resolve(import.meta.dirname, 'VERSION.md'), 'utf8')
const appVersion = /^version=(.+)$/m.exec(versionFile)?.[1]?.trim()
if (!appVersion) throw new Error('VERSION.md deve conter uma linha version=0.0.01')

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        entryFileNames: 'assets/placehub-entry.js',
        assetFileNames: (asset) => asset.names.includes('index.css')
          ? 'assets/placehub-entry.css' : 'assets/[name]-[hash][extname]',
      },
    },
  },
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  plugins: [
    react(), tailwindcss(),
    {
      name: 'local-daily-message',
      configureServer(server) {
        server.middlewares.use('/api/daily-message', async (_request, response) => {
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          response.end(JSON.stringify(await getDailyMessage()))
        })
      },
    },
  ],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
})
