import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { bumpVersion, compareVersions, versionFromFile } from './semver.mjs'

const args = process.argv.slice(2)
const levels = args.filter((arg) => ['--patch', '--minor', '--major'].includes(arg))
if (levels.length > 1 || args.some((arg) => !['--patch', '--minor', '--major', '--bootstrap'].includes(arg))) {
  throw new Error('Use --patch, --minor ou --major, e --bootstrap somente na primeira publicação.')
}
const level = levels[0]?.slice(2) ?? 'patch'
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
if (git('status', '--porcelain')) throw new Error('Faça commit das alterações antes de publicar.')
const branch = git('branch', '--show-current')
if (!branch || branch === 'trunk' || branch === 'main') throw new Error('Publique a partir de um branch de entrega.')
const link = JSON.parse(readFileSync('.vercel/project.json', 'utf8'))
if (link.projectName !== 'placehub') throw new Error('O diretório deve estar vinculado ao projeto Vercel placehub.')

const current = versionFromFile(readFileSync('VERSION.md', 'utf8'))
const response = await fetch('https://casah.imb.br/version.json', { cache: 'no-store', redirect: 'error' })
let published
let bootstrap = false
if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
  published = (await response.json()).version
  if (!published) throw new Error('Resposta de versão de produção inválida.')
} else if (args.includes('--bootstrap') && (response.status === 404 || response.ok)) {
  // A primeira publicação com SemVer ainda não possui version.json.
  published = '0.0.3'
  bootstrap = true
} else {
  throw new Error('Não foi possível confirmar a versão em produção. Para a primeira publicação, use --bootstrap.')
}
if (compareVersions(current, published) < 0) throw new Error('A versão local está atrás da produção. Sincronize o branch.')
const next = bumpVersion(current, level)
writeFileSync('VERSION.md', 'version=' + next + '\n')
for (const path of ['package.json', 'package-lock.json']) {
  const json = JSON.parse(readFileSync(path, 'utf8'))
  json.version = next
  if (path === 'package-lock.json' && json.packages?.['']) json.packages[''].version = next
  writeFileSync(path, JSON.stringify(json, null, 2) + '\n')
}

const windows = process.platform === 'win32'
function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit', shell: windows })
  if (result.error || result.status !== 0) throw new Error('Falha ao executar ' + command + '. A versão local foi preservada para revisão.')
}
run('npm', ['run', 'build'])
git('add', '--', 'VERSION.md', 'package.json', 'package-lock.json')
git('commit', '-m', 'Release v' + next)
run('npx', ['--yes', 'vercel@69.5.1', 'deploy', '--prod', '--yes',
  '--build-env', 'PLACEHUB_RELEASE_VERSION=' + next,
  '--build-env', 'PLACEHUB_PREVIOUS_VERSION=' + published,
  '--build-env', 'PLACEHUB_RELEASE_BOOTSTRAP=' + (bootstrap ? '1' : '0')])

let confirmed = false
for (let attempt = 0; attempt < 12; attempt++) {
  try {
    const response = await fetch('https://casah.imb.br/version.json?release=' + encodeURIComponent(next), {
      cache: 'no-store', redirect: 'error',
    })
    if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
      const publishedVersion = (await response.json()).version
      const localVersion = versionFromFile(readFileSync('VERSION.md', 'utf8'))
      if (publishedVersion === next && localVersion === next) {
        confirmed = true
        break
      }
    }
  } catch {
    // O domínio pode levar alguns segundos para refletir a nova publicação.
  }
  await new Promise((resolve) => setTimeout(resolve, 5000))
}
if (!confirmed) throw new Error('Deploy enviado, mas a versão pública ainda não foi confirmada. Confira o domínio antes de repetir o release.')
console.log('Versão local e produção confirmadas em v' + next)
