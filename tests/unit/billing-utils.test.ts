import { describe, expect, it } from 'vitest'
import {
  formatBillingDate, invoiceLabel, invoicePixCode, parseReais, pixCrc16, todayBrazil, validPixKey,
  type BillingInvoice,
} from '../../src/features/billing/billing-utils.js'

const invoice: BillingInvoice = {
  id: '20000000-0000-0000-0000-000000000001', tenant_id: '10000000-0000-0000-0000-000000000001',
  subscription_id: '30000000-0000-0000-0000-000000000001', plan_name: 'Mensal',
  amount_cents: 19990, due_date: '2026-12-20', status: 'open',
  paid_date: null, payment_method: null, payment_reference: null,
}
const settings = { pix_key: 'teste@example.com', beneficiary: 'Place Hub', pix_city: 'Goiânia', bank_instructions: null }

describe('cobranças', () => {
  it('converts reais to integer cents without accepting ambiguous amounts', () => {
    expect(parseReais('199,90')).toBe(19990)
    expect(parseReais('1.5')).toBe(150)
    expect(parseReais('1.234,56')).toBeNull()
    expect(parseReais('0')).toBeNull()
    expect(parseReais('-1')).toBeNull()
  })
  it('uses Brazil dates and derives overdue status', () => {
    expect(todayBrazil(new Date('2026-12-21T01:00:00Z'))).toBe('2026-12-20')
    expect(invoiceLabel(invoice, '2026-12-21')).toBe('Vencida')
    expect(invoiceLabel({ ...invoice, status: 'paid' }, '2026-12-21')).toBe('Recebida')
    expect(formatBillingDate(invoice.due_date)).toBe('20/12/2026')
  })
  it('matches the Banco Central CRC example', () => {
    const payload = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304'
    expect(pixCrc16(payload)).toBe('1D3D')
  })
  it('creates an invoice-specific Pix only for open invoices with payment settings', () => {
    const code = invoicePixCode(invoice, settings)!
    expect(code).toContain('5406199.90')
    expect(code).toContain('6007GOIANIA')
    expect(code.slice(-4)).toBe(pixCrc16(code.slice(0, -4)))
    expect(invoicePixCode({ ...invoice, status: 'paid' }, settings)).toBeNull()
    expect(invoicePixCode(invoice, null)).toBeNull()
    expect(validPixKey('+5562999999999')).toBe(true)
    expect(validPixKey('chave inválida')).toBe(false)
  })
})
