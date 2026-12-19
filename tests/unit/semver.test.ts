import { describe, expect, it } from 'vitest'
import { bumpVersion, compareVersions, parseVersion, versionFromFile } from '../../scripts/semver.mjs'

describe('Versionamento', () => {
  it('increments each level and resets lower levels', () => {
    expect(bumpVersion('1.2.3')).toBe('1.2.4')
    expect(bumpVersion('1.2.3', 'minor')).toBe('1.3.0')
    expect(bumpVersion('1.2.3', 'major')).toBe('2.0.0')
  })
  it('carries at nine', () => {
    expect(bumpVersion('0.0.9')).toBe('0.1.0')
    expect(bumpVersion('0.9.9')).toBe('1.0.0')
    expect(bumpVersion('3.9.2', 'minor')).toBe('4.0.0')
    expect(bumpVersion('3.8.9')).toBe('3.9.0')
  })
  it('supports arbitrary major values and validates components', () => {
    expect(bumpVersion('999999999999999999999.9.9')).toBe('1000000000000000000000.0.0')
    expect(compareVersions('10.0.0', '9.9.9')).toBe(1)
    expect(compareVersions('1.2.3', '1.2.3')).toBe(0)
    expect(() => parseVersion('0.0.10')).toThrow()
    expect(() => parseVersion('0.10.0')).toThrow()
    expect(() => parseVersion('0.0.03')).toThrow()
    expect(versionFromFile('version=0.0.6\n')).toBe('0.0.6')
  })
})
