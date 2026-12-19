import { describe, expect, it } from 'vitest'
import { canonicalOrigin } from '../../api/public-seo.mjs'
import { renderRobots } from '../../api/robots.mjs'

describe('domínios públicos de SEO', () => {
  it('usa o domínio próprio verificado para canonical e sitemap', () => {
    expect(canonicalOrigin({ custom_domain: 'casah.imb.br', custom_domain_status: 'verified' }, 'https://casah.placehubapp.com.br')).toBe('https://casah.imb.br')
  })
  it('ignora domínio pendente ou inválido', () => {
    expect(canonicalOrigin({ custom_domain: 'casah.imb.br', custom_domain_status: 'pending_dns' }, 'https://fallback.example')).toBe('https://fallback.example')
    expect(canonicalOrigin({ custom_domain: 'evil.example/path', custom_domain_status: 'verified' }, 'https://fallback.example')).toBe('https://fallback.example')
  })
  it('anuncia o sitemap no domínio solicitado', async () => {
    const result = renderRobots(new Request('https://casah.imb.br/robots.txt'))
    expect(await result.text()).toContain('Sitemap: https://casah.imb.br/sitemap.xml')
  })
})
