import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, BarChart3, FileText, Layers3, Palette, Save, Star } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ErrorState } from '@/components/list-state'
import { Skeleton } from '@/components/ui/skeleton'
import { supabase } from '@/lib/supabase'
import { useBillingSubmit, type BillingPlan } from './api'
import { formatReais, parseReais } from './billing-utils'
import { isCourtesyPlan } from './courtesy-types'
import { CourtesyPlanForm } from './courtesy-plan-form'
import './plan-editor-page.css'

const catalogPath = '/cobrancas?aba=planos'

export function PlanEditorPage() {
  const { planId } = useParams()
  const isNew = planId === 'novo'
  const plan = useQuery({
    queryKey: ['billing', 'plan', planId],
    enabled: !!planId && !isNew,
    queryFn: async (): Promise<BillingPlan | null> => {
      const { data, error } = await supabase.from('billing_plans').select('*').eq('id', planId!).maybeSingle()
      if (error) throw error
      return data as BillingPlan | null
    },
  })

  return <div className="tenant-directory billing-directory plan-editor-page">
    <Link className="plan-editor-back" to={catalogPath}><ArrowLeft size={16} /> Voltar aos planos</Link>
    {!isNew && plan.isLoading ? <Skeleton className="h-48 w-full" /> :
      !isNew && plan.isError ? <ErrorState onRetry={() => void plan.refetch()} /> :
      !isNew && !plan.data ? <p>Plano não encontrado.</p> :
      isCourtesyPlan(plan.data ?? undefined) && !isNew ?
        <CourtesyPlanForm key={planId} plan={plan.data!} /> :
        <PlanEditorForm key={planId} plan={isNew ? undefined : plan.data ?? undefined} />}
  </div>
}

function PlanEditorForm({ plan }: { plan?: BillingPlan }) {
  const navigate = useNavigate()
  const { run, pending } = useBillingSubmit()
  const [validation, setValidation] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidation('')
    const data = new FormData(event.currentTarget)
    const lines = (key: string) => String(data.get(key) ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    const included = lines('included')
    const excluded = lines('excluded')
    if (!included.length || [included, excluded].some((items) => items.length > 30 || items.some((item) => item.length > 200))) {
      setValidation('Informe ao menos um item incluído. Cada lista aceita até 30 itens de 200 caracteres.')
      return
    }
    const cents = plan?.monthly_cents ?? parseReais(String(data.get('amount') ?? ''))
    if (!cents) { toast.error('Informe uma mensalidade válida, como 199,90.'); return }
    const saved = await run('billing_save_plan_with_limits', {
      p_id: plan?.id ?? null, p_name: plan?.name ?? String(data.get('name')).trim(), p_cents: cents,
      p_description: String(data.get('description')).trim(), p_included: included, p_excluded: excluded,
      p_listings: Number(data.get('listings')), p_features: Number(data.get('features')),
      p_branding: data.get('branding'), p_reports: data.get('reports'), p_priority: data.has('priority'),
    })
    if (saved) navigate(catalogPath)
  }

  return <>
    <header className="plan-editor-heading">
      <div className="plan-editor-icon"><Layers3 size={24} /></div>
      <div><p className="plan-editor-eyebrow">Cobranças · Planos</p>
        <h1>{plan ? 'Editar plano ' + plan.name : 'Adicionar plano'}</h1>
        <p>Configure os benefícios e a apresentação comercial do plano.</p>
      </div>
    </header>
    <form className="plan-editor-form" onSubmit={submit}>
      <section className="plan-editor-section">
        <div className="plan-editor-section-title"><Layers3 size={20} /><div><h2>Dados do plano</h2><p>Identificação e mensalidade do catálogo.</p></div></div>
        {plan ? <div className="plan-editor-summary"><span>Nome <strong>{plan.name}</strong></span><span>Mensalidade <strong>{formatReais(plan.monthly_cents)}</strong></span></div> :
          <div className="plan-editor-grid">
            <label>Nome do plano<Input name="name" required maxLength={120} /></label>
            <label>Mensalidade em R$<Input name="amount" required inputMode="decimal" placeholder="199,90" /></label>
          </div>}
      </section>
      <section className="plan-editor-section">
        <div className="plan-editor-section-title"><BarChart3 size={20} /><div><h2>Limites e benefícios</h2><p>Valores usados para configurar os benefícios contratados.</p></div></div>
        <div className="plan-editor-grid">
          <label>Anúncios ativos<Input name="listings" type="number" min={0} step={1} required defaultValue={plan?.active_listing_limit ?? ''} />
            <small>Quantidade de anúncios ativos prevista para a imobiliária.</small></label>
          <label>Destaques por mês<Input name="features" type="number" min={0} step={1} required defaultValue={plan?.monthly_feature_limit ?? ''} />
            <small>Quantidade de vagas de destaque prevista a cada mês.</small></label>
        </div>
        <p className="plan-editor-note">O limite de 15 fotos por anúncio é igual para todos os planos. Os limites de anúncios e destaques ainda aguardam ativação dos bloqueios automáticos.</p>
      </section>
      <section className="plan-editor-section">
        <div className="plan-editor-section-title"><Palette size={20} /><div><h2>Recursos incluídos</h2><p>Classificação dos recursos oferecidos pelo plano.</p></div></div>
        <div className="plan-editor-grid">
          <label>Identidade visual<select name="branding" defaultValue={plan?.branding_level ?? 'basic'}><option value="basic">Básica</option><option value="full">Completa</option></select>
            <small>Define o nível de personalização previsto.</small></label>
          <label>Relatórios<select name="reports" defaultValue={plan?.reports_level ?? 'basic'}><option value="basic">Básicos</option><option value="extended">Ampliados</option></select>
            <small>Define o nível de relatórios previsto.</small></label>
        </div>
        <label className="plan-editor-check"><input type="checkbox" name="priority" defaultChecked={plan?.priority_support ?? false} /><span><strong><Star size={15} /> Atendimento prioritário</strong><small>Identifica planos que terão prioridade no atendimento.</small></span></label>
        <p className="plan-editor-note">A aplicação desses níveis e a fila de atendimento ainda serão implementadas.</p>
      </section>
      <section className="plan-editor-section">
        <div className="plan-editor-section-title"><FileText size={20} /><div><h2>Apresentação comercial</h2><p>Textos descritivos do plano, mantidos separadamente dos limites.</p></div></div>
        <label>Descrição do plano<Textarea name="description" required maxLength={1000} defaultValue={plan?.description ?? ''} placeholder="Para quem este plano é indicado?" /></label>
        <div className="plan-editor-grid">
          <label>O que está incluído<Textarea name="included" required maxLength={6000} defaultValue={plan?.included_items.join('\n') ?? ''} placeholder="Um item por linha" />
            <small>Até 30 itens, um por linha.</small></label>
          <label>O que não está incluído<Textarea name="excluded" maxLength={6000} defaultValue={plan?.excluded_items.join('\n') ?? ''} placeholder="Um item por linha" />
            <small>Até 30 itens, um por linha.</small></label>
        </div>
      </section>
      {validation && <p role="alert" className="text-destructive text-sm">{validation}</p>}
      <div className="plan-editor-actions"><Button asChild variant="outline"><Link to={catalogPath}>Cancelar</Link></Button>
        <Button disabled={pending}><Save size={16} /> {plan ? 'Salvar alterações' : 'Criar plano'}</Button></div>
    </form>
  </>
}
