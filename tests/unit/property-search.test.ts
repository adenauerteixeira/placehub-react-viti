import { describe, expect, it } from 'vitest'
import { matchesPropertySearch, normalizePropertySearch } from '../../src/features/tenant/premium-home/property-search'

const property = {
  title: 'Parque das Águas', subtitle: null, description: 'Terreno residencial',
  reference_code: 'LT-123', city: 'Hidrolândia', neighborhood: 'Centro', property_type: 'lot' as const,
}

describe('busca pública de imóveis', () => {
  it('ignora acentos e diferenças de caixa', () => {
    expect(normalizePropertySearch(' ÁGUAS ')).toBe('aguas')
    expect(matchesPropertySearch(property, 'hidrolandia aguas')).toBe(true)
  })
  it('encontra código e tipo e exige todos os termos', () => {
    expect(matchesPropertySearch(property, 'lote LT-123')).toBe(true)
    expect(matchesPropertySearch(property, 'lote Goiânia')).toBe(false)
    expect(matchesPropertySearch(property, '  ')).toBe(true)
  })
})
