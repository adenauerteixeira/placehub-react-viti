import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import ts from 'typescript'
import { chromium } from '@playwright/test'

// O material usa o mesmo catálogo da apresentação.
const source = await readFile('src/features/marketing/placehub-commercial-catalog.ts', 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText
const { commercialPlans } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))
const logo = 'data:image/webp;base64,' + (await readFile('public/placehub-horizontal.webp')).toString('base64')
const phone = '5562982107150'
const escapeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const slug = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const contact = plan => 'https://wa.me/' + phone + '?text=' + encodeURIComponent('Olá! Tenho interesse no plano ' + plan.name + ' do PlaceHub. Gostaria de saber como aderir.')
const pdfDirectory = resolve('output/pdf')
const textDirectory = resolve('output/commercial')
await mkdir(pdfDirectory, { recursive: true })
await mkdir(textDirectory, { recursive: true })

function planHtml(plan) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
  @page { size: A4; margin: 0 }
  * { box-sizing: border-box }
  body { margin:0; font-family: "Segoe UI", Arial, sans-serif; color:#17447e; background:#f1f6fa; print-color-adjust:exact; -webkit-print-color-adjust:exact }
  .sheet { width:210mm; min-height:297mm; position:relative; padding:15mm 16mm 13mm; background:linear-gradient(150deg,#fff,#edf5f8) }
  .hero { position:relative; overflow:hidden; border-radius:7mm; padding:10mm; background:linear-gradient(125deg,#102b4c,#17447e); color:white }
  .hero:after { content:""; position:absolute; width:65mm; height:65mm; right:-29mm; top:10mm; border:1.2mm solid #00b989; opacity:.25; transform:rotate(45deg); border-radius:8mm }
  .logo { display:inline-flex; background:white; border-radius:3mm; padding:2mm 3mm; margin-bottom:7mm }
  .logo img { width:43mm; height:auto; display:block }
  .eyebrow { color:#00dfab; font-size:9pt; font-weight:700; letter-spacing:1.5px; text-transform:uppercase }
  h1 { margin:2mm 0 1mm; font-size:34pt; letter-spacing:-1.5px; line-height:1.1 }
  .description { font-size:13pt; line-height:1.4; max-width:145mm; margin:2mm 0 5mm; color:#e0ebf6 }
  .price { font-size:24pt; font-weight:700; color:#fff }
  .price small { font-size:11pt; font-weight:400; color:#cce0ef }
  h2 { font-size:19pt; margin:8mm 0 3mm; letter-spacing:-.5px }
  .benefits { display:grid; gap:2mm; margin:0; padding:0; list-style:none }
  .benefits li { display:flex; align-items:center; gap:3mm; padding:3mm 4mm; background:#fff; border:1px solid #d0e1ee; border-radius:3mm; font-size:11pt; font-weight:600 }
  .check { display:inline-grid; place-items:center; flex:none; width:6mm; height:6mm; color:#087859; background:#dff6ee; border-radius:50%; font-size:11pt }
  .note { font-size:9pt; line-height:1.45; color:#395b79; margin:4mm 0 }
  .contact { margin-top:6mm; border-radius:4mm; padding:5mm; background:#17447e; color:white; display:flex; align-items:center; justify-content:space-between; gap:3mm }
  .contact strong { font-size:15pt; display:block }
  .contact span { font-size:10pt; color:#d9e7f2 }
  .contact a { background:#00b989; color:#102b4c; border-radius:8mm; padding:3mm 5mm; font-weight:700; font-size:10pt; text-decoration:none; white-space:nowrap }
  footer { margin-top:5mm; border-top:1px solid #cfdeea; padding-top:3mm; font-size:8pt; color:#395b79; display:flex; justify-content:space-between }
  </style></head><body><main class="sheet">
  <section class="hero"><div class="logo"><img src="${logo}" alt="PlaceHub"></div>
  <div class="eyebrow">Planos para imobiliárias</div><h1>Plano ${escapeHtml(plan.name)}</h1>
  <p class="description">${escapeHtml(plan.description)}</p>
  <div class="price">R$ ${escapeHtml(plan.price)} <small>/ mês</small></div></section>
  <h2>O que está no plano</h2>
  <ul class="benefits">${plan.included.map(item => '<li><span class="check">✓</span>' + escapeHtml(item) + '</li>').join('')}</ul>
  <p class="note">As cotas e os recursos comerciais previstos dependem de habilitação operacional. Consulte a equipe para confirmar a disponibilidade e as condições de adesão.</p>
  <section class="contact"><div><strong>Fale com o PlaceHub</strong><span>WhatsApp comercial · +55 62 98210-7150</span></div><a href="${escapeHtml(contact(plan))}">Tenho interesse</a></section>
  <footer><span>PlaceHub · Central tecnológica imobiliária</span><span>Plano ${escapeHtml(plan.name)}</span></footer>
  </main></body></html>`
}

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  for (const plan of commercialPlans) {
    await page.setContent(planHtml(plan), { waitUntil: 'load' })
    await page.pdf({ path: resolve(pdfDirectory, 'placehub-plano-' + slug(plan.name) + '.pdf'), printBackground: true, preferCSSPageSize: true })
  }
} finally {
  await browser.close()
}

const messages = commercialPlans.map(plan => [
  '## Plano ' + plan.name,
  '',
  'Olá! Seguem os detalhes do plano ' + plan.name + ' do PlaceHub.',
  '',
  plan.description,
  '',
  '*R$ ' + plan.price + ' por mês*',
  '',
  '*O que está no plano*',
  ...plan.included.map(item => '• ' + item),
  '',
  'As cotas e os recursos previstos dependem de habilitação operacional. Podemos confirmar a disponibilidade e as condições de adesão com a nossa equipe.',
  '',
  'Quer seguir com a adesão?',
].join('\n')).join('\n\n---\n\n')
await writeFile(resolve(textDirectory, 'whatsapp-placehub.md'), '# Mensagens comerciais PlaceHub\n\n' + messages + '\n', 'utf8')
