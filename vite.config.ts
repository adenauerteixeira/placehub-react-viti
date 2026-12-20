import path from 'node:path'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { getDailyMessage } from './server/daily-message.mjs'
import { localTenantCertificatePlugin } from './server/local-tenant-certificate.mjs'

const versionFile = readFileSync(path.resolve(import.meta.dirname, 'VERSION.md'), 'utf8')
const appVersion = /^version=(.+)$/m.exec(versionFile)?.[1]?.trim()
if (!appVersion || !/^(0|[1-9]\d*)\.[0-9]\.[0-9]$/.test(appVersion)) throw new Error('VERSION.md deve conter uma versão SemVer válida')

const httpsDirectory = process.env.LOCALAPPDATA
  ? path.join(process.env.LOCALAPPDATA, 'PlaceHub', 'https')
  : undefined
const localHttps = process.env.PLACEHUB_HTTPS === '1'
if (localHttps && !httpsDirectory) throw new Error('LOCALAPPDATA não configurado.')

export default defineConfig({
  server: {
    https: localHttps && httpsDirectory ? {
      key: readFileSync(path.join(httpsDirectory, 'server.key')),
      cert: readFileSync(path.join(httpsDirectory, 'server.crt')),
    } : undefined,
  },
  build: {
    rollupOptions: {
      output: {
        entryFileNames: 'assets/placehub-entry.js',
        assetFileNames: (asset) => asset.names.includes('index.css')
          ? 'assets/placehub-entry.css' : 'assets/[name]-[hash][extname]',
      },
    },
  },
  plugins: [
    react(), tailwindcss(),
    ...(localHttps ? [localTenantCertificatePlugin(httpsDirectory)] : []),
    {
      name: 'placehub-version',
      configureServer(server) {
        server.middlewares.use('/version.json', (_request, response) => {
          const current = /^version=(.+)$/m.exec(readFileSync(path.resolve(import.meta.dirname, 'VERSION.md'), 'utf8'))?.[1]?.trim()
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          response.setHeader('Cache-Control', 'no-store')
          response.end(JSON.stringify({ version: current, scheme: 'semver' }))
        })
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: appVersion, scheme: 'semver' }) })
      },
    },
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
