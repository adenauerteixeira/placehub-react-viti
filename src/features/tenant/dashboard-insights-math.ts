import { differenceInCalendarDays, startOfDay, subDays } from 'date-fns'
import type { Period } from './dashboard-api'

export function localDate(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

export function previousPeriod(period: Period): Period {
  const end = new Date(period.start.getFullYear(), period.start.getMonth(), period.start.getDate(), 23, 59, 59, 999)
  end.setDate(end.getDate() - 1)
  let start: Date
  if (period.key === 'current_year') {
    start = new Date(end.getFullYear(), 0, 1)
  } else if (period.key === 'current_month' || period.key === 'previous_month') {
    start = new Date(end.getFullYear(), end.getMonth(), 1)
  } else {
    const days = differenceInCalendarDays(period.end, period.start) + 1
    start = subDays(startOfDay(period.start), days)
  }
  return { key: 'custom', start, end, label: 'Período anterior' }
}

export function comparison(current: number, previous: number, points = false) {
  if (previous === 0 && !points) {
    return { label: current === 0 ? 'Sem movimento anterior' : 'Novo no período', tone: current === 0 ? 'neutral' : 'positive' } as const
  }
  const delta = points ? current - previous : ((current - previous) / Math.abs(previous)) * 100
  const value = Math.round(delta * 10) / 10
  const label = (value > 0 ? '+' : '') + value.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + (points ? ' p.p.' : '%')
  return { label, tone: value > 0 ? 'positive' : value < 0 ? 'negative' : 'neutral' } as const
}

export type SalePoint = { sold_at: string; amount: number }
export type TrendPoint = { month: string; label: string; amount: number; count: number }

export function salesTrend(end: Date, sales: SalePoint[]): TrendPoint[] {
  const points = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(end.getFullYear(), end.getMonth() - 5 + index, 1)
    return { month: localDate(date).slice(0, 7), label: new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', ''), amount: 0, count: 0 }
  })
  const byMonth = new Map(points.map((point) => [point.month, point]))
  for (const sale of sales) {
    const point = byMonth.get(sale.sold_at.slice(0, 7))
    if (point) {
      point.amount += Number(sale.amount)
      point.count += 1
    }
  }
  return points
}

export function trendStart(end: Date): Date {
  return new Date(end.getFullYear(), end.getMonth() - 5, 1)
}
