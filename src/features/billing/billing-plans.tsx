import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, ArrowUpDown, Check, CirclePause, CirclePlay, Layers3, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useConfirm } from '@/hooks/use-confirm'
import { useBillingSubmit, type BillingPlan, type Subscription } from './api'
import { formatReais } from './billing-utils'
import { nextPlanSort, sortPlans, type PlanSort, type PlanSortKey } from './plan-sort'
import { UnpublishedLimitSettings } from './unpublished-limit-settings'
import { isCourtesyPlan } from './courtesy-types'

export function PlanCatalog({ plans, subscriptions }: { plans: BillingPlan[]; subscriptions: Subscription[] }) {
  const [sort, setSort] = useState<PlanSort>({ key: 'name', direction: 'asc' })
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
  const courtesy = plans.find(isCourtesyPlan)
  const premium = plans.find((plan) => plan.active && !isCourtesyPlan(plan) && plan.name.trim().toLowerCase() === 'premium')
  return <><UnpublishedLimitSettings /><section className="plan-catalog">
    <header className="plan-catalog-header">
      <div className="plan-catalog-heading">
        <span className="plan-catalog-icon"><Layers3 size={22} aria-hidden="true" /></span>
        <div><p className="plan-catalog-eyebrow">Catálogo comercial</p><h2>Planos da plataforma</h2></div>
      </div>
      <div className="flex flex-wrap gap-2">
        {!courtesy && <Button variant="outline" disabled={pending || !premium} onClick={async () => {
          if (await confirm({ title: 'Criar Cortesia Premium?', description: 'A cortesia terá mensalidade zero e herdará os benefícios do Premium.',
            confirmLabel: 'Criar cortesia' })) await run('billing_create_premium_courtesy')
        }}>Criar Cortesia Premium</Button>}
        <Button asChild><Link to="/cobrancas/planos/novo"><Plus size={17} /> Adicionar plano</Link></Button>
      </div>
    </header>
    <div className="plan-catalog-meta">
      <p>{!courtesy && !premium ? 'Habilite um plano chamado Premium para criar a cortesia.' : 'Gerencie preços, benefícios e disponibilidade dos planos.'}</p>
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
                <div><strong>{plan.name}</strong>{isCourtesyPlan(plan) && <small>Cortesia · benefícios herdados</small>}{plan.description && <small>{plan.description}</small>}</div></div></TableCell>
              <TableCell><strong>{isCourtesyPlan(plan) ? 'Isento' : formatReais(plan.monthly_cents)}</strong><small className="plan-period">por mês</small></TableCell>
              <TableCell><Link className="plan-benefit-link" to={'/cobrancas/planos/' + plan.id}>
                {plan.included_items.length ? plan.included_items.length + ' incluídos' : 'Adicionar detalhes'}
              </Link>{plan.excluded_items.length > 0 && <small className="plan-period">{plan.excluded_items.length} excluídos</small>}</TableCell>
              <TableCell><span className={'plan-status ' + (plan.active ? 'is-active' : 'is-inactive')}>
                {plan.active && <Check size={13} aria-hidden="true" />}{plan.active ? 'Disponível' : 'Desabilitado'}</span></TableCell>
              <TableCell><Button asChild size="icon" variant="outline"><Link to={'/cobrancas/planos/' + plan.id} aria-label={'Editar ' + plan.name} title="Editar detalhes"><Pencil size={15} /></Link></Button></TableCell>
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
  </section></>
}
