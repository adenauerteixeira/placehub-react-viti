import { describe, expect, it, vi } from 'vitest'
import { isPlatformShellHost, mergePublicHtml, publicSeoRequest, renderPublicPage } from '../../server/public-page.mjs'

const shell = '<!doctype html><html><head><meta charset="UTF-8"><title>PlaceHub</title><script type="module" src="/assets/app.js"></script></head><body><div id="root"></div></body></html>'
const seo = '<!doctype html><html><head><title>Casa | CASAH</title><link rel="canonical" href="https://casah.imb.br/anuncios/casa"></head><body><main><h1>Casa</h1></main></body></html>'

describe('páginas públicas para todos os visitantes', () => {
  it('resolve rotas públicas mesmo quando a URL original é preservada', () => {
    const url = new URL(publicSeoRequest(new Request('https://casah.imb.br/anuncios/casa-azul')).url)
    expect(url.searchParams.get('route')).toBe('announcement')
    expect(url.searchParams.get('slug')).toBe('casa-azul')
    const rewritten = publicSeoRequest(new Request('https://casah.imb.br/api/public-page?route=broker&slug=ana'))
    expect(new URL(rewritten.url).searchParams.get('slug')).toBe('ana')
  })

  it('preserva o aplicativo e insere o conteúdo e metadados públicos', () => {
    const html = mergePublicHtml(shell, seo)
    expect(html).toContain('<title>Casa | CASAH</title>')
    expect(html).toContain('rel="canonical"')
    expect(html).toContain('<script type="module" src="/assets/app.js">')
    expect(html).toContain('<div id="root"><div class="public-page-preview"><main><h1>Casa</h1>')
    expect(html).not.toContain('<title>PlaceHub</title>')
  })

  it('entrega o mesmo HTML e status a navegadores e rastreadores', async () => {
    const options = { loadShell: async () => shell, renderSeo: async () => new Response(seo) }
    const browser = await renderPublicPage(new Request('https://casah.imb.br/anuncios/casa', { headers: { 'User-Agent': 'Mozilla/5.0' } }), options)
    const bot = await renderPublicPage(new Request('https://casah.imb.br/anuncios/casa', { headers: { 'User-Agent': 'Googlebot' } }), options)
    expect(browser.status).toBe(200)
    expect(bot.status).toBe(200)
    expect(await browser.text()).toBe(await bot.text())
    expect(browser.headers.get('vary')).toBeNull()
  })

  it('mantém 404 e noindex para páginas inexistentes', async () => {
    const missing = '<html><head><title>Não encontrado</title></head><body><h1>Não encontrado</h1></body></html>'
    const result = await renderPublicPage(new Request('https://casah.imb.br/anuncios/inexistente'), {
      loadShell: async () => shell,
      renderSeo: async () => new Response(missing, { status: 404 }),
    })
    expect(result.status).toBe(404)
    expect(result.headers.get('x-robots-tag')).toBe('noindex')
    expect(await result.text()).toContain('Não encontrado')
  })

  it('preserva o shell da plataforma sem consultar o catálogo', async () => {
    const renderSeo = vi.fn()
    const result = await renderPublicPage(new Request('https://app.placehubapp.com.br/'), { loadShell: async () => shell, renderSeo })
    expect(await result.text()).toBe(shell)
    expect(renderSeo).not.toHaveBeenCalled()
    expect(isPlatformShellHost('casah.placehubapp.com.br')).toBe(false)
    expect(isPlatformShellHost('casah.imb.br')).toBe(false)
  })

  it('propaga falhas do serviço de dados sem indexar uma página vazia', async () => {
    const result = await renderPublicPage(new Request('https://casah.imb.br/'), {
      loadShell: async () => shell,
      renderSeo: async () => new Response('Falha', { status: 500, headers: { 'x-robots-tag': 'noindex' } }),
    })
    expect(result.status).toBe(500)
    expect(result.headers.get('x-robots-tag')).toBe('noindex')
  })
})