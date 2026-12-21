import { describe, expect, it } from 'vitest'
import { nextPlanSort, sortPlans } from '../../src/features/billing/plan-sort.js'

const plans = [
  { name: 'Premium', monthly_cents: 69990 },
  { name: 'Avançado', monthly_cents: 39990 },
  { name: 'Essencial', monthly_cents: 9990 },
  { name: 'Profissional', monthly_cents: 19990 },
]

describe('ordenação dos planos', () => {
  it('alterna a direção e inicia outra coluna em ordem crescente', () => {
    const initial = { key: 'name', direction: 'asc' } as const
    expect(nextPlanSort(initial, 'name')).toEqual({ key: 'name', direction: 'desc' })
    expect(nextPlanSort(initial, 'monthly_cents')).toEqual({ key: 'monthly_cents', direction: 'asc' })
  })
  it('ordena nomes em português e mensalidades numericamente sem alterar a origem', () => {
    expect(sortPlans(plans, { key: 'name', direction: 'asc' }).map((p) => p.name))
      .toEqual(['Avançado', 'Essencial', 'Premium', 'Profissional'])
    expect(sortPlans(plans, { key: 'monthly_cents', direction: 'desc' }).map((p) => p.monthly_cents))
      .toEqual([69990, 39990, 19990, 9990])
    expect(plans[0].name).toBe('Premium')
  })
})