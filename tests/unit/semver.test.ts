import { describe, expect, it } from 'vitest'
import { bumpVersion, compareVersions, parseVersion, versionFromFile } from '../../scripts/semver.mjs'

describe('SemVer', () => {
  it('increments each level and resets lower levels', () => {
    expect(bumpVersion('1.2.3')).toBe('1.2.4')
    expect(bumpVersion('1.2.3', 'minor')).toBe('1.3.0')
    expect(bumpVersion('1.2.3', 'major')).toBe('2.0.0')
  })
  it('compares numerically and rejects leading zeros', () => {
    expect(compareVersions('0.0.10', '0.0.9')).toBe(1)
    expect(compareVersions('1.2.3', '1.2.3')).toBe(0)
    expect(() => parseVersion('0.0.03')).toThrow()
    expect(versionFromFile('version=0.0.3\n')).toBe('0.0.3')
  })
})
