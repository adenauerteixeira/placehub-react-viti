import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ErrorState } from '@/components/list-state'
import { Skeleton } from '@/components/ui/skeleton'
import { supabase } from '@/lib/supabase'
import { useBillingSubmit, type BillingPlan } from './api'
import { type CourtesyOverrides, type CourtesyPlan } from './courtesy-types'

const fields = [
  ['active_listing_limit', 'Anúncios ativos'], ['monthly_feature_limit', 'Destaques por mês'],
  ['branding_level', 'Identidade visual'], ['reports_level', 'Relatórios'], ['priority_support', 'Atendimento prioritário'],
] as const

export function CourtesyPlanForm({ plan }: { plan: CourtesyPlan }) {
  const navigate = useNavigate()
  const { run, pending } = useBillingSubmit()
  const [overrides, setOverrides] = useState<CourtesyOverrides>(plan.benefit_overrides ?? {})
  const [numericDrafts, setNumericDrafts] = useState<Partial<Record<'active_listing_limit' | 'monthly_feature_limit', string>>>({})
  const [description, setDescription] = useState<string | null>(
    plan.description === 'Cortesia concedida pela PlaceHub, com benefícios do Premium.' ? null : plan.description,
  )
  const [included, setIncluded] = useState(plan.included_items.join('\n'))
  const [excluded, setExcluded] = useState(plan.excluded_items.join('\n'))
  const source = useQuery({
    queryKey: ['billing', 'plan', plan.benefits_source_plan_id],
    enabled: !!plan.benefits_source_plan_id,
    queryFn: async (): Promise<BillingPlan> => {
      const { data, error } = await supabase.from('billing_plans').select('*').eq('id', plan.benefits_source_plan_id!).single()
      if (error) throw error
      return data as BillingPlan
    },
  })
  const descriptionValue = description ?? (source.data?.description || plan.description)
  function resetBenefit(key: keyof CourtesyOverrides) {
    setOverrides((old) => {
      const next = { ...old }
      delete next[key]
      return next
    })
    if (key === 'active_listing_limit' || key === 'monthly_feature_limit') {
      setNumericDrafts((old) => { const next = { ...old }; delete next[key]; return next })
    }
  }
  function setValue(key: keyof CourtesyOverrides, value: string | number | boolean) {
    if (value === source.data?.[key]) { resetBenefit(key); return }
    setOverrides((old) => ({ ...old, [key]: value }))
  }
  function restorePresentation() {
    if (!source.data) return
    setDescription(source.data.description || 'Cortesia concedida pela PlaceHub.')
    setIncluded(source.data.included_items.join('\n'))
    setExcluded(source.data.excluded_items.join('\n'))
  }
  async function save(e: React.FormEvent) {
    e.preventDefault()
    const lines = (s: string) => s.split(/\r?\n/).map((v) => v.trim()).filter(Boolean)
    if (await run('billing_save_courtesy_benefits', { p_id: plan.id, p_overrides: overrides,
      p_description: descriptionValue, p_included: lines(included), p_excluded: lines(excluded) })) {
      navigate('/cobrancas?aba=planos')
    }
  }
  if (source.isLoading) return <Skeleton className="h-48 w-full" />
  if (source.isError || !source.data) return <ErrorState title="Não foi possível consultar o Premium." onRetry={() => void source.refetch()} />
  return <form className="plan-editor-form" onSubmit={(e) => void save(e)}>
    <header className="plan-editor-heading"><div><h1>Editar {plan.name}</h1>
      <p>Mensalidade isenta. Os benefícios começam com os valores de {source.data.name}. Você pode editá-los diretamente.</p></div></header>
    <section className="plan-editor-section"><h2 className="text-lg font-semibold">Benefícios</h2>
      <div className="grid gap-4">
        {fields.map(([key, label]) => {
          const custom = Object.hasOwn(overrides, key)
          const value = custom ? overrides[key] : source.data[key]
          return <div key={key} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
            <div><strong>{label}</strong><p className="text-sm text-muted-foreground">{custom ? 'Ajuste personalizado' : 'Acompanha o Premium'}</p>
              {custom && <button type="button" className="text-sm text-primary underline" onClick={() => resetBenefit(key)}>Restaurar do Premium</button>}
            </div>
            {key === 'priority_support' ? <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" aria-label={label} checked={value === true} onChange={(e) => setValue(key, e.target.checked)} /> Prioritário
            </label> : key === 'branding_level' || key === 'reports_level' ?
              <select aria-label={label} value={String(value ?? 'basic')} className="rounded-lg border bg-background p-2"
                onChange={(e) => setValue(key, e.target.value)}>
                <option value="basic">{key === 'branding_level' ? 'Básica' : 'Básicos'}</option><option value={key === 'branding_level' ? 'full' : 'extended'}>
                  {key === 'branding_level' ? 'Completa' : 'Ampliados'}
                </option>
              </select> :
              <Input aria-label={label} type="number" min={0} max={2147483647} step={1} required value={numericDrafts[key] ?? (typeof value === 'number' ? value : '')}
                onChange={(e) => {
                  const raw = e.target.value
                  setNumericDrafts((old) => ({ ...old, [key]: raw }))
                  if (raw !== '') setValue(key, Number(raw))
                }} />}
          </div>
        })}
      </div>
    </section>
    <section className="plan-editor-section space-y-3"><h2 className="text-lg font-semibold">Apresentação comercial</h2>
      <Button type="button" variant="outline" onClick={restorePresentation}>Copiar apresentação do Premium</Button>
      <label className="grid gap-1">Descrição<Textarea required maxLength={1000} value={descriptionValue} onChange={(e) => setDescription(e.target.value)} /></label>
      <label className="grid gap-1">Itens incluídos, um por linha<Textarea required value={included} onChange={(e) => setIncluded(e.target.value)} /></label>
      <label className="grid gap-1">Itens excluídos, um por linha<Textarea value={excluded} onChange={(e) => setExcluded(e.target.value)} /></label>
    </section>
    <div className="flex gap-2"><Button disabled={pending}>Salvar cortesia</Button>
      <Button variant="outline" asChild><Link to="/cobrancas?aba=planos">Voltar</Link></Button></div>
  </form>
}
