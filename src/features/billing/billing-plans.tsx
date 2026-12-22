import { useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Check, CirclePause, CirclePlay, Layers3, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useConfirm } from '@/hooks/use-confirm'
import { useBillingSubmit, type BillingPlan, type Subscription } from './api'
import { formatReais, parseReais } from './billing-utils'
import { nextPlanSort, sortPlans, type PlanSort, type PlanSortKey } from './plan-sort'

function planDetails(data: FormData) {
  const lines = (name: string) => String(data.get(name) ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  return { p_description: String(data.get('description') ?? '').trim(), p_included: lines('included'), p_excluded: lines('excluded') }
}

function validPlanDetails(details: ReturnType<typeof planDetails>) {
  if (!details.p_description || !details.p_included.length
    || [details.p_included, details.p_excluded].some((items) => items.length > 30 || items.some((item) => item.length > 200))) {
    toast.error('Informe a descrição e os itens incluídos. Use até 30 itens de 200 caracteres por lista.')
    return false
  }
  return true
}

function PlanFields({ plan }: { plan?: BillingPlan }) {
  return <div className="grid gap-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1.5 text-sm font-medium">Anúncios ativos
        <Input name="listings" type="number" min={0} step={1} required defaultValue={plan?.active_listing_limit ?? ''} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Destaques por mês
        <Input name="features" type="number" min={0} step={1} required defaultValue={plan?.monthly_feature_limit ?? ''} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Identidade visual
        <select name="branding" className="rounded-md border bg-background p-2" defaultValue={plan?.branding_level ?? 'basic'}>
          <option value="basic">Básica</option><option value="full">Completa</option>
        </select>
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Relatórios
        <select name="reports" className="rounded-md border bg-background p-2" defaultValue={plan?.reports_level ?? 'basic'}>
          <option value="basic">Básicos</option><option value="extended">Ampliados</option>
        </select>
      </label>
    </div>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="priority" defaultChecked={plan?.priority_support ?? false} /> Atendimento prioritário</label>
    <p className="text-sm text-muted-foreground">Limite atual de fotos para todos os planos · 15 por anúncio.</p>
    <label className="grid gap-1.5 text-sm font-medium">Descrição do plano
      <Textarea name="description" required maxLength={1000} defaultValue={plan?.description ?? ''} placeholder="Para quem este plano é indicado?" />
    </label>
    <label className="grid gap-1.5 text-sm font-medium">O que está incluído
      <Textarea name="included" required maxLength={6000} defaultValue={plan?.included_items.join('\n') ?? ''} placeholder={'Um item por linha\nEx.: Até 30 anúncios ativos'} />
      <span className="text-xs font-normal text-muted-foreground">Um item por linha, até 30 itens.</span>
    </label>
    <label className="grid gap-1.5 text-sm font-medium">O que não está incluído
      <Textarea name="excluded" maxLength={6000} defaultValue={plan?.excluded_items.join('\n') ?? ''} placeholder="Um item por linha" />
      <span className="text-xs font-normal text-muted-foreground">Até 30 itens de 200 caracteres.</span>
    </label>
  </div>
}

function PlanEditor({ open, plan, onClose }: { open: boolean; plan: BillingPlan | null; onClose: () => void }) {
  const { run, pending } = useBillingSubmit()
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const details = planDetails(data)
    if (!validPlanDetails(details)) return
    const cents = plan?.monthly_cents ?? parseReais(String(data.get('amount') ?? ''))
    if (!cents) { toast.error('Informe uma mensalidade válida, como 199,90.'); return }
    if (await run('billing_save_plan_with_limits', {
      p_id: plan?.id ?? null, p_name: plan?.name ?? String(data.get('name')).trim(), p_cents: cents, ...details,
      p_listings: Number(data.get('listings')), p_features: Number(data.get('features')),
      p_branding: data.get('branding'), p_reports: data.get('reports'), p_priority: data.has('priority'),
    })) onClose()
  }
  return <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
    {open && <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{plan ? 'Editar detalhes · ' + plan.name : 'Adicionar plano'}</DialogTitle>
        <DialogDescription>{plan ? 'Atualize a apresentação comercial do plano.' : 'Defina a mensalidade e os benefícios do novo plano.'}</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="grid gap-5">
        {!plan && <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">Nome do plano<Input name="name" required maxLength={120} /></label>
          <label className="grid gap-1.5 text-sm font-medium">Mensalidade em R$<Input name="amount" placeholder="199,90" required inputMode="decimal" /></label>
        </div>}
        <PlanFields plan={plan ?? undefined} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={pending}>{plan ? 'Salvar detalhes' : 'Criar plano'}</Button>
        </div>
      </form>
    </DialogContent>}
  </Dialog>
}

export function PlanCatalog({ plans, subscriptions }: { plans: BillingPlan[]; subscriptions: Subscription[] }) {
  const [sort, setSort] = useState<PlanSort>({ key: 'name', direction: 'asc' })
  const [editor, setEditor] = useState<{ plan: BillingPlan | null } | null>(null)
  const { run, pending } = useBillingSubmit()
  const { confirm } = useConfirm()
  async function toggle(plan: BillingPlan) {
    if (await confirm({ title: plan.active ? 'Desabilitar plano?' : 'Habilitar plano?',
      description: 'A disponibilidade para novas adesões será alterada. Contratos existentes serão preservados.',
      confirmLabel: plan.active ? 'Desabilitar' : 'Habilitar' })) {
      await run('billing_toggle_plan', { p_id: plan.id })
    }
  }
  async function remove(plan: BillingPlan) {
    if (await confirm({ title: 'Excluir ' + plan.name + '?',
      description: 'A exclusão é permanente e só é permitida para planos sem vínculo ou histórico de cobrança.',
      confirmLabel: 'Excluir plano', variant: 'destructive' })) {
      await run('billing_delete_plan', { p_id: plan.id })
    }
  }
  function sortHeading(key: PlanSortKey, label: string) {
    const selected = sort.key === key
    const Icon = !selected ? ArrowUpDown : sort.direction === 'asc' ? ArrowUp : ArrowDown
    return <TableHead aria-sort={selected ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className={'plan-sort-button' + (selected ? ' is-sorted' : '')}
        onClick={() => setSort((current) => nextPlanSort(current, key))}>
        {label}<Icon size={14} aria-hidden="true" />
      </button>
    </TableHead>
  }
  const active = plans.filter((plan) => plan.active).length
  return <section className="plan-catalog">
    <header className="plan-catalog-header">
      <div className="plan-catalog-heading">
        <span className="plan-catalog-icon"><Layers3 size={22} aria-hidden="true" /></span>
        <div><p className="plan-catalog-eyebrow">Catálogo comercial</p><h2>Planos da plataforma</h2></div>
      </div>
      <Button onClick={() => setEditor({ plan: null })}><Plus size={17} /> Adicionar plano</Button>
    </header>
    <div className="plan-catalog-meta">
      <p>Gerencie preços, benefícios e disponibilidade dos planos.</p>
      <span><i /> {active} de {plans.length} disponíveis</span>
    </div>
    <div className="plan-table-wrap">
      <Table className="plan-table">
        <TableHeader><TableRow>
          {sortHeading('name', 'Plano')}{sortHeading('monthly_cents', 'Mensalidade')}<TableHead>Benefícios</TableHead><TableHead>Status</TableHead>
          <TableHead>Editar</TableHead><TableHead>Habilitar / desabilitar</TableHead><TableHead>Excluir</TableHead>
        </TableRow></TableHeader>
        <TableBody>
          {sortPlans(plans, sort).map((plan) => {
            const linked = subscriptions.some((subscription) => subscription.plan_id === plan.id)
            return <TableRow key={plan.id}>
              <TableCell><div className="plan-name-cell"><span className="plan-monogram">{plan.name.charAt(0).toLocaleUpperCase('pt-BR')}</span>
                <div><strong>{plan.name}</strong>{plan.description && <small>{plan.description}</small>}</div></div></TableCell>
              <TableCell><strong>{formatReais(plan.monthly_cents)}</strong><small className="plan-period">por mês</small></TableCell>
              <TableCell><button type="button" className="plan-benefit-link" onClick={() => setEditor({ plan })}>
                {plan.included_items.length ? plan.included_items.length + ' incluídos' : 'Adicionar detalhes'}
              </button>{plan.excluded_items.length > 0 && <small className="plan-period">{plan.excluded_items.length} excluídos</small>}</TableCell>
              <TableCell><span className={'plan-status ' + (plan.active ? 'is-active' : 'is-inactive')}>
                {plan.active && <Check size={13} aria-hidden="true" />}{plan.active ? 'Disponível' : 'Desabilitado'}</span></TableCell>
              <TableCell><Button size="icon" variant="outline" aria-label={'Editar ' + plan.name} title="Editar detalhes" onClick={() => setEditor({ plan })}><Pencil size={15} /></Button></TableCell>
              <TableCell><Button size="icon" variant="outline" disabled={pending} aria-label={(plan.active ? 'Desabilitar ' : 'Habilitar ') + plan.name}
                title={plan.active ? 'Desabilitar' : 'Habilitar'} onClick={() => void toggle(plan)}>
                {plan.active ? <CirclePause size={16} /> : <CirclePlay size={16} />}</Button></TableCell>
              <TableCell><Button size="icon" variant="outline" className="plan-delete" disabled={pending || linked}
                aria-label={'Excluir ' + plan.name} title={linked ? 'Plano vinculado a contrato' : 'Excluir plano'} onClick={() => void remove(plan)}><Trash2 size={15} /></Button></TableCell>
            </TableRow>
          })}
          {!plans.length && <TableRow><TableCell colSpan={7} className="plan-empty">Nenhum plano cadastrado. Adicione o primeiro plano.</TableCell></TableRow>}
        </TableBody>
      </Table>
    </div>
    <PlanEditor key={editor?.plan?.id ?? (editor ? 'new' : 'closed')} open={!!editor} plan={editor?.plan ?? null} onClose={() => setEditor(null)} />
  </section>
}
