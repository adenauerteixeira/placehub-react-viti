import { describe, expect, it, vi } from 'vitest'
import { localTenantSelection, resolveSubdomainContext } from '../../src/lib/subdomain.js'
import { isLocalNetworkHost } from '../../src/lib/hostname.js'

describe('resolveSubdomainContext', () => {
  it('keeps the platform wildcard routing for platform and tenant hosts', () => {
    expect(resolveSubdomainContext('www.placehubapp.com.br')).toEqual({ kind: 'marketing' })
    expect(resolveSubdomainContext('www.localhost')).toEqual({ kind: 'marketing' })
    expect(resolveSubdomainContext('app.placehubapp.com.br')).toEqual({ kind: 'platform' })
    expect(resolveSubdomainContext('casah.placehubapp.com.br')).toEqual({ kind: 'tenant', slug: 'casah' })
    expect(resolveSubdomainContext('app.localhost')).toEqual({ kind: 'platform' })
    expect(resolveSubdomainContext('casah.localhost')).toEqual({ kind: 'tenant', slug: 'casah' })
  })

  it('opens the platform on a private IP during development', () => {
    expect(resolveSubdomainContext('192.168.1.2')).toEqual({ kind: 'platform' })
    expect(resolveSubdomainContext('172.16.0.1')).toEqual({ kind: 'platform' })
    expect(isLocalNetworkHost('172.32.0.1')).toBe(false)
    expect(isLocalNetworkHost('192.168.999.1')).toBe(false)
    vi.stubEnv('DEV', false)
    try {
      expect(resolveSubdomainContext('192.168.1.2').kind).toBe('custom-domain')
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('preserves the selected local tenant and allows returning to the platform', () => {
    expect(localTenantSelection('?tenant=casah', null)).toBe('casah')
    expect(localTenantSelection('', 'casah')).toBe('casah')
    expect(localTenantSelection('?tenant=platform', 'casah')).toBeNull()
    expect(localTenantSelection('?tenant=../other', 'casah')).toBeNull()
  })

  it('routes an external hostname through the database-backed custom-domain lookup', () => {
    expect(resolveSubdomainContext('Casah.Imb.Br')).toEqual({ kind: 'custom-domain', hostname: 'casah.imb.br' })
  })
})
