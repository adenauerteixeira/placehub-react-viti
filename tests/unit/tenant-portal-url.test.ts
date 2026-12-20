import { afterEach, describe, expect, it, vi } from 'vitest'
import { tenantLocalPortalUrl, tenantPortalUrl, tenantProductionPortalUrl } from '../../src/lib/subdomain.js'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('tenantPortalUrl', () => {
  function location(hostname: string, protocol = 'https:', port = '') {
    vi.stubGlobal('window', { location: { hostname, protocol, port } })
  }

  it('uses a verified custom domain in production', () => {
    vi.stubEnv('DEV', false)
    location('app.placehubapp.com.br')
    expect(tenantPortalUrl({ slug: 'casah', custom_domain: 'casah.imb.br', custom_domain_status: 'verified' }))
      .toBe('https://casah.imb.br/')
  })

  it('opens the platform subdomain without a verified custom domain', () => {
    vi.stubEnv('DEV', false)
    location('app.placehubapp.com.br')
    expect(tenantPortalUrl({ slug: 'demo', custom_domain: null, custom_domain_status: 'not_configured' }))
      .toBe('https://demo.placehubapp.com.br/')
    expect(tenantPortalUrl({ slug: 'demo', custom_domain: 'pending.example', custom_domain_status: 'pending_dns' }))
      .toBe('https://demo.placehubapp.com.br/')
  })

  it('opens the local server for any tenant in development', () => {
    vi.stubEnv('DEV', true)
    location('192.168.1.2', 'https:', '5174')
    expect(tenantPortalUrl({ slug: 'casah', custom_domain: 'casah.imb.br', custom_domain_status: 'verified' }))
      .toBe('https://192.168.1.2:5174/?tenant=casah')
  })

  it('provides production and local links independently in development', () => {
    vi.stubEnv('DEV', true)
    location('app.localhost', 'https:', '5174')
    const tenant = { slug: 'casarossi', custom_domain: null, custom_domain_status: 'not_configured' }
    expect(tenantLocalPortalUrl(tenant)).toBe('https://casarossi.localhost:5174/')
    expect(tenantProductionPortalUrl(tenant)).toBe('https://casarossi.placehubapp.com.br/')
    expect(tenantProductionPortalUrl({ ...tenant, custom_domain: 'casah.imb.br', custom_domain_status: 'verified' }))
      .toBe('https://casah.imb.br/')
    expect(tenantProductionPortalUrl({ ...tenant, custom_domain: 'pending.example', custom_domain_status: 'pending_dns' }))
      .toBe('https://casarossi.placehubapp.com.br/')
  })

  it('hides local links outside development and rejects invalid production slugs', () => {
    vi.stubEnv('DEV', false)
    location('app.placehubapp.com.br')
    const tenant = { slug: '../other', custom_domain: null, custom_domain_status: 'not_configured' }
    expect(tenantLocalPortalUrl(tenant)).toBeNull()
    expect(tenantProductionPortalUrl(tenant)).toBeNull()
  })
  it('rejects unsafe slugs and ignores invalid custom domains', () => {
    vi.stubEnv('DEV', false)
    location('app.placehubapp.com.br')
    expect(tenantPortalUrl({ slug: '../other', custom_domain: null, custom_domain_status: 'not_configured' })).toBeNull()
    expect(tenantPortalUrl({ slug: 'demo', custom_domain: 'evil.example/path', custom_domain_status: 'verified' }))
      .toBe('https://demo.placehubapp.com.br/')
  })
})
