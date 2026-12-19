import { rename } from 'node:fs/promises'
import { resolve } from 'node:path'

// O nome index.html tem precedência no filesystem da Vercel. O shell com outro
// nome permite que a regra da home encaminhe rastreadores à página pública.
await rename(resolve('dist/index.html'), resolve('dist/app-shell.html'))
