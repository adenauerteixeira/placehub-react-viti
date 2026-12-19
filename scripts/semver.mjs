export function parseVersion(value) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value)) {
    throw new Error('Versão SemVer inválida: ' + value)
  }
  const parts = value.split('.').map(Number)
  if (parts.some((part) => !Number.isSafeInteger(part))) throw new Error('Versão fora do intervalo seguro')
  return parts
}

export function compareVersions(left, right) {
  const a = parseVersion(left)
  const b = parseVersion(right)
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1
  }
  return 0
}

export function bumpVersion(version, level = 'patch') {
  const [major, minor, patch] = parseVersion(version)
  if (level === 'major') return [major + 1, 0, 0].join('.')
  if (level === 'minor') return [major, minor + 1, 0].join('.')
  if (level === 'patch') return [major, minor, patch + 1].join('.')
  throw new Error('Use patch, minor ou major')
}

export function versionFromFile(content) {
  const value = /^version=(.+)$/m.exec(content)?.[1]?.trim()
  parseVersion(value)
  return value
}
