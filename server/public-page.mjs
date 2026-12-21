import { isMarketingHost, marketingShell } from './marketing-shell.mjs'
import { renderPublicSeo } from '../api/public-seo.mjs'

// Os nomes dos arquivos de entrada são definidos em vite.config.ts.
export function readAppShell() {
  return `<!doctype html>
<html lang="pt-BR"><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link id="favicon" rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="stylesheet" href="/assets/placehub-entry.css">
<title>PlaceHub</title>
<script type="module" src="/assets/placehub-entry.js"></script>
</head><body><div id="root"></div></body></html>`
}

export function isPlatformShellHost(hostname) {
  const host = hostname.toLowerCase()
  return host === 'placehubapp.com.br' || host === 'app.placehubapp.com.br'
    || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.vercel.app')
}

// O HTML inicial contém o conteúdo público e os metadados. O React assume
// o mesmo elemento raiz ao carregar os arquivos compilados do Vite.
export function mergePublicHtml(shell, document) {
  const head = /<head[^>]*>([\s\S]*?)<\/head>/i.exec(document)?.[1]
  const body = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(document)?.[1]
  if (!head || body == null || !/<div id="root"><\/div>/.test(shell)) {
    throw new Error('HTML público ou shell inválido.')
  }
  const metadata = head
    .replace(/<meta charset="[^"]*"\s*\/?\s*>/gi, '')
    .replace(/<meta name="viewport"[^>]*>/gi, '')
  return shell
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace('</head>', () => `<style>
      .public-page-preview { max-width: 72rem; margin: 0 auto; padding: 2rem 1.25rem; font-family: system-ui, sans-serif; }
      .public-page-preview h1 { font-size: 2rem; font-weight: 700; margin: 1rem 0; }
      .public-page-preview h2 { font-size: 1.35rem; font-weight: 600; margin: 1rem 0; }
      .public-page-preview a { text-decoration: underline; }
      .public-page-preview img { max-width: 100%; height: auto; }
    </style>${metadata}</head>`)
    .replace('<div id="root"></div>', () => `<div id="root"><div class="public-page-preview">${body}</div></div>`)
}

// A Vercel pode expor a URL original ou a URL de destino da reescrita.
export function publicSeoRequest(request) {
  const url = new URL(request.url)
  if (url.searchParams.has('route') && url.pathname.startsWith('/api/')) return request
  const path = url.pathname.replace(/\/$/, '') || '/'
  const announcement = /^\/anuncios\/([^/]+)$/.exec(path)
  const broker = /^\/corretores\/([^/]+)$/.exec(path)
  const route = path === '/' ? 'home' : path === '/corretores' ? 'brokers'
    : announcement ? 'announcement' : broker ? 'broker' : null
  url.searchParams.set('route', route ?? 'unknown')
  if (announcement || broker) url.searchParams.set('slug', decodeURIComponent((announcement ?? broker)[1]))
  return new Request(url, { headers: request.headers })
}

export async function renderPublicPage(request, { loadShell = readAppShell, renderSeo = renderPublicSeo } = {}) {
  try {
    const url = new URL(request.url)
    const shell = await loadShell()
    if (isMarketingHost(url.hostname)) {
      return new Response(marketingShell(shell), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
    }
    if (isPlatformShellHost(url.hostname)) {
      return new Response(shell, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
    }
    const seo = await renderSeo(publicSeoRequest(request))
    if (seo.status !== 200 && seo.status !== 404) return seo
    const html = mergePublicHtml(shell, await seo.text())
    return new Response(html, {
      status: seo.status,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'x-robots-tag': seo.status === 200 ? 'index, follow' : 'noindex',
      },
    })
  } catch (error) {
    console.error('public-page:', error)
    return new Response('Não foi possível carregar a página pública.', {
      status: 503, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
    })
  }
}