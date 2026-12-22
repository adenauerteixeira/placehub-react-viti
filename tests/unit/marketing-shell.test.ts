import { describe, expect, it, vi } from 'vitest'
import { isMarketingHost, marketingShell, marketingSitemap } from '../../server/marketing-shell.mjs'
import { renderPublicPage } from '../../server/public-page.mjs'

const shell = '<html><head><title>PlaceHub</title></head><body><div id="root"></div></body></html>'

describe('apresentação institucional', () => {
  it('reserva apenas o host institucional', () => {
    expect(isMarketingHost('www.placehubapp.com.br')).toBe(true)
    expect(isMarketingHost('app.placehubapp.com.br')).toBe(false)
    expect(isMarketingHost('casah.placehubapp.com.br')).toBe(false)
  })
  it('entrega conteúdo e metadados sem consultar imobiliárias', async () => {
    const renderSeo = vi.fn()
    const response = await renderPublicPage(new Request('https://www.placehubapp.com.br/'), { loadShell: () => shell, renderSeo })
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(html).toContain('Central tecnológica imobiliária')
    expect(html).toContain('rel="canonical" href="https://www.placehubapp.com.br/"')
    expect(html).toContain('placehub-agency-hero-v3.webp')
    expect(renderSeo).not.toHaveBeenCalled()
    expect(marketingShell(shell)).toContain('Sua imobiliária. Seus clientes. Mais oportunidades.')
    expect(await marketingSitemap().text()).toContain('https://www.placehubapp.com.br/')
  })
})