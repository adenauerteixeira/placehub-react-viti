const origin = 'https://www.placehubapp.com.br'
const title = 'PlaceHub | Central tecnológica imobiliária'
const description = 'O PlaceHub conecta sua imobiliária aos clientes e às oportunidades, reunindo vitrine de imóveis, relacionamento e gestão comercial em um ambiente próprio.'

export function isMarketingHost(hostname) {
  return hostname.toLowerCase() === 'www.placehubapp.com.br'
}

// Conteúdo inicial legível para mecanismos de busca e visitantes sem JavaScript.
export function marketingShell(shell) {
  const head = `<meta name="description" content="${description}">
<link rel="canonical" href="${origin}/">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${origin}/">
<meta property="og:image" content="${origin}/marketing/placehub-agency-hero-v2.webp">
<meta name="twitter:card" content="summary_large_image">`
  const body = `<div style="background:#17447e;color:#ffffff;padding:clamp(24px,6vw,90px);font-family:system-ui">
<header><img src="/placehub-header-logo.png" alt="PlaceHub" width="168" style="filter:drop-shadow(0 0 2px #fff) drop-shadow(0 0 8px #ffffff94)"></header>
<main><p>Central tecnológica imobiliária</p><h1>Sua imobiliária. Seus clientes. Mais oportunidades.</h1>
<p>${description}</p><a style="color:#00b989" href="https://wa.me/5562982107150?text=${encodeURIComponent('Olá! Conheci o PlaceHub e gostaria de saber mais sobre a plataforma.')}">Falar pelo WhatsApp</a>
<a style="color:#fff" href="https://app.placehubapp.com.br/login">Acessar plataforma</a>
<h2>Uma central para a operação imobiliária</h2><p>Vitrine de imóveis, relacionamento e gestão comercial.</p></main></div>`
  return shell.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>${head}`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`)
}

export function marketingSitemap() {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>`, {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, s-maxage=3600' },
  })
}
