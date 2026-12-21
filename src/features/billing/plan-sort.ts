export type PlanSortKey = 'name' | 'monthly_cents'
export type PlanSort = { key: PlanSortKey; direction: 'asc' | 'desc' }

export function nextPlanSort(current: PlanSort, key: PlanSortKey): PlanSort {
  return { key, direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc' }
}

export function sortPlans<T extends { name: string; monthly_cents: number }>(plans: readonly T[], sort: PlanSort): T[] {
  const names = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true })
  const direction = sort.direction === 'asc' ? 1 : -1
  return [...plans].sort((a, b) => {
    const comparison = sort.key === 'name' ? names.compare(a.name, b.name) : a.monthly_cents - b.monthly_cents
    return comparison * direction || names.compare(a.name, b.name)
  })
}