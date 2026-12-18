import { describe, expect, it } from 'vitest'
import { comparison, localDate, previousPeriod, salesTrend } from '../../src/features/tenant/dashboard-insights-math'
import type { Period } from '../../src/features/tenant/dashboard-api'

describe('indicadores do dashboard', () => {
  it('compara meses na virada do ano', () => {
    const period: Period = { key: 'current_month', label: '', start: new Date(2026, 0, 1), end: new Date(2026, 0, 31) }
    const previous = previousPeriod(period)
    expect(localDate(previous.start)).toBe('2025-12-01')
    expect(localDate(previous.end)).toBe('2025-12-31')
  })
  it('compara períodos personalizados pela quantidade de dias', () => {
    const previous = previousPeriod({ key: 'custom', label: '', start: new Date(2026, 2, 9), end: new Date(2026, 2, 11, 23, 59) })
    expect(localDate(previous.start)).toBe('2026-03-06')
    expect(localDate(previous.end)).toBe('2026-03-08')
  })
  it('trata bases zeradas e pontos percentuais', () => {
    expect(comparison(5, 0).label).toBe('Novo no período')
    expect(comparison(0, 0).tone).toBe('neutral')
    expect(comparison(8, 10).label).toBe('-20%')
    expect(comparison(8.5, 6, true).label).toBe('+2,5 p.p.')
  })
  it('agrega vendas por mês e mantém meses sem movimento', () => {
    const points = salesTrend(new Date(2026, 11, 18), [
      { sold_at: '2026-12-01', amount: 100 }, { sold_at: '2026-12-10', amount: 200 },
      { sold_at: '2026-06-30', amount: 50 },
    ])
    expect(points).toHaveLength(6)
    expect(points[0].month).toBe('2026-07')
    expect(points[0].count).toBe(0)
    expect(points[5]).toMatchObject({ month: '2026-12', count: 2, amount: 300 })
  })
})
