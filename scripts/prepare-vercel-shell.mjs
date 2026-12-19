import { rename } from 'node:fs/promises'
import { resolve } from 'node:path'

// O nome index.html tem precedência na Vercel. O shell renomeado permite
// encaminhar as páginas públicas ao renderizador para qualquer visitante.
await rename(resolve('dist/index.html'), resolve('dist/app-shell.html'))
