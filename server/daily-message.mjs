const references = ['Provérbios 3:5', 'Salmos 46:1', 'Filipenses 4:13', 'Isaías 41:10', 'Salmos 118:24', 'Josué 1:9', 'Romanos 12:12']
const reflections = [
  ['Siga com confiança e faça de hoje uma oportunidade de crescer.', 'Provérbios 3:5'],
  ['Nos dias difíceis, encontre força para continuar.', 'Salmos 46:1'],
  ['Cultive a esperança, a paciência e a perseverança.', 'Romanos 12:12'],
]
let cached
export async function getDailyMessage() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const part = (type) => Number(parts.find((p) => p.type === type).value)
  const index = Math.floor(Date.UTC(part('year'), part('month') - 1, part('day')) / 86400000)
  if (cached?.index === index && cached.expires > Date.now()) return cached.message
  const reference = references[index % references.length]
  try {
    const response = await fetch('https://bible-api.com/' + encodeURIComponent(reference) + '?translation=bpm', { signal: AbortSignal.timeout(2500) })
    if (!response.ok) throw new Error('API indisponível')
    const data = await response.json()
    const text = typeof data.text === 'string' ? data.text.replace(/\s+/g, ' ').trim() : ''
    if (!text || text.length > 280 || data.translation_id !== 'bpm' || data.translation_note !== 'Public Domain') throw new Error('Resposta inválida')
    const message = { text, reference, source: 'Bíblia Portuguesa Mundial' }
    cached = { index, message, expires: Date.now() + 3600000 }
    return message
  } catch {
    const [text, reference] = reflections[index % reflections.length]
    const message = { text, reference, source: 'Reflexão inspirada na passagem' }
    cached = { index, message, expires: Date.now() + 300000 }
    return message
  }
}
