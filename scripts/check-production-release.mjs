import { readFileSync } from 'node:fs'
import { compareVersions, versionFromFile } from './semver.mjs'

if (process.env.VERCEL_ENV === 'production') {
  const version = versionFromFile(readFileSync('VERSION.md', 'utf8'))
  const previous = process.env.PLACEHUB_PREVIOUS_VERSION
  if (process.env.PLACEHUB_RELEASE_VERSION !== version || !previous || compareVersions(version, previous) <= 0) {
    throw new Error('Publicação de produção exige incremento de versão. Use npm run release:production.')
  }

  const response = await fetch('https://casah.imb.br/version.json', { cache: 'no-store', redirect: 'error' })
  if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
    const published = (await response.json()).version
    if (!published || compareVersions(version, published) <= 0) {
      throw new Error('A versão precisa ser superior à publicada em produção.')
    }
  } else if (process.env.PLACEHUB_RELEASE_BOOTSTRAP !== '1' || previous !== '0.0.3' || !(response.ok || response.status === 404)) {
    throw new Error('Não foi possível confirmar a versão publicada.')
  }
}
