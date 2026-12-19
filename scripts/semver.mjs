export function parseVersion(value) {
  const match = typeof value === 'string' && /^(0|[1-9]\d*)\.([0-9])\.([0-9])$/.exec(value)
  if (!match) throw new Error('Versão inválida: ' + value)
  return [BigInt(match[1]), Number(match[2]), Number(match[3])]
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
  if (level === 'major') return [major + 1n, 0, 0].join('.')
  if (level === 'minor') return minor === 9
    ? [major + 1n, 0, 0].join('.')
    : [major, minor + 1, 0].join('.')
  if (level === 'patch') {
    if (patch < 9) return [major, minor, patch + 1].join('.')
    return bumpVersion(version, 'minor')
  }
  throw new Error('Use patch, minor ou major')
}

export function versionFromFile(content) {
  const value = /^version=(.+)$/m.exec(content)?.[1]?.trim()
  parseVersion(value)
  return value
}
