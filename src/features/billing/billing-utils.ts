export type InvoiceStatus = 'open' | 'paid' | 'cancelled'
export type PaymentSettings = {
  pix_key: string | null
  beneficiary: string | null
  pix_city: string | null
  bank_instructions: string | null
}
export type BillingInvoice = {
  id: string
  tenant_id: string
  subscription_id: string
  plan_name: string
  amount_cents: number
  adjustment_cents: number
  adjustment_description: string | null
  due_date: string
  status: InvoiceStatus
  paid_date: string | null
  payment_method: string | null
  payment_reference: string | null
}

export function parseReais(value: string): number | null {
  const match = /^(\d{1,8})(?:[.,](\d{1,2}))?$/.exec(value.trim())
  if (!match) return null
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return cents > 0 ? cents : null
}

export function todayBrazil(now = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)
}

export function invoiceLabel(invoice: Pick<BillingInvoice, 'status' | 'due_date'>, today = todayBrazil()): string {
  if (invoice.status === 'paid') return 'Recebida'
  if (invoice.status === 'cancelled') return 'Cancelada'
  return invoice.due_date < today ? 'Vencida' : 'Em aberto'
}

export function formatReais(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
}

export function formatBillingDate(date: string | null): string {
  if (!date) return '—'
  const [year, month, day] = date.slice(0, 10).split('-')
  return year && month && day ? day + '/' + month + '/' + year : '—'
}

export function pixCrc16(input: string): string {
  let crc = 0xffff
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = ((crc & 0x8000) ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

function pixField(id: string, value: string): string {
  return id + String(value.length).padStart(2, '0') + value
}

function merchantField(value: string | null, length: number): string {
  return (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, length)
}

export function validPixKey(key: string): boolean {
  if (!key || key.length > 77 || !/^[\x21-\x7e]+$/.test(key)) return false
  return (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key) && key === key.toLowerCase())
    || /^\+[1-9]\d{7,14}$/.test(key)
    || /^(?:\d{11}|[A-Z0-9]{12}\d{2})$/.test(key)
    || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)
}

function pixCode(settings: PaymentSettings | null, txid: string, cents?: number): string | null {
  const key = settings?.pix_key?.trim() ?? ''
  const name = merchantField(settings?.beneficiary ?? null, 25)
  const city = merchantField(settings?.pix_city ?? null, 15)
  if (!validPixKey(key) || !name || !city) return null
  if (cents !== undefined && (!Number.isSafeInteger(cents) || cents < 1 || cents > 9999999999)) return null
  const amount = cents === undefined ? '' : pixField('54', Math.floor(cents / 100) + '.' + String(cents % 100).padStart(2, '0'))
  const account = pixField('00', 'br.gov.bcb.pix') + pixField('01', key)
  const payload = pixField('00', '01') + pixField('26', account) + pixField('52', '0000')
    + pixField('53', '986') + amount + pixField('58', 'BR')
    + pixField('59', name) + pixField('60', city) + pixField('62', pixField('05', txid)) + '6304'
  return payload + pixCrc16(payload)
}

export function settingsPixCode(settings: PaymentSettings | null): string | null {
  return pixCode(settings, '***')
}

export function invoicePixCode(invoice: Pick<BillingInvoice, 'id' | 'status' | 'amount_cents'>, settings: PaymentSettings | null): string | null {
  if (invoice.status !== 'open' || !/^[0-9a-f-]{36}$/i.test(invoice.id)) return null
  // UUID em base 36 preserva a identidade em até 25 caracteres.
  const txid = BigInt('0x' + invoice.id.replace(/-/g, '')).toString(36).toUpperCase()
  return pixCode(settings, txid, invoice.amount_cents)
}
