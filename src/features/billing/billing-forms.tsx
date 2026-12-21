import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useConfirm } from '@/hooks/use-confirm'
import { useBillingSubmit, type BillingPlan, type BillingTenant, type Subscription } from './api'
import { formatBillingDate, formatReais, invoiceLabel, parseReais, todayBrazil, validPixKey, type BillingInvoice, type PaymentSettings } from './billing-utils'

function planDetails(data: FormData) {
  const lines = (name: string) => String(data.get(name) ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  return { p_description: String(data.get('description') ?? '').trim(), p_included: lines('included'), p_excluded: lines('excluded') }
}

function PlanDetailsFields({ plan }: { plan?: BillingPlan }) {
  return <div className="grid gap-3">
    <label className="grid gap-1 text-sm">Descrição do plano
      <Textarea name="description" required maxLength={1000} defaultValue={plan?.description ?? ''} placeholder="Explique para quem este plano é indicado." />
    </label>
    <label className="grid gap-1 text-sm">O que está incluído
      <Textarea name="included" required maxLength={6000} defaultValue={plan?.included_items.join('\n') ?? ''} placeholder={'Um item por linha\nEx.: Até 30 anúncios ativos'} />
      <span className="text-xs text-muted-foreground">Um item por linha, até 30 itens de 200 caracteres.</span>
    </label>
    <label className="grid gap-1 text-sm">O que não está incluído
      <Textarea name="excluded" maxLength={6000} defaultValue={plan?.excluded_items.join('\n') ?? ''} placeholder={'Um item por linha\nEx.: Destaques adicionais'} />
      <span className="text-xs text-muted-foreground">Um item por linha, até 30 itens de 200 caracteres.</span>
    </label>
  </div>
}

function validPlanDetails(details: ReturnType<typeof planDetails>) {
  if (!details.p_description || !details.p_included.length
    || [details.p_included, details.p_excluded].some((items) => items.length > 30 || items.some((item) => item.length > 200))) {
    toast.error('Informe a descrição e os itens incluídos. Use até 30 itens de 200 caracteres por lista.')
    return false
  }
  return true
}

export function PlanForm() {
  const { run, pending } = useBillingSubmit()
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    const cents = parseReais(String(data.get('amount') ?? ''))
    const details = planDetails(data)
    if (!cents) { toast.error('Informe uma mensalidade válida, como 199,90.'); return }
    if (!validPlanDetails(details)) return
    if (await run('billing_create_plan_with_details', { p_name: String(data.get('name')).trim(), p_cents: cents, ...details })) form.reset()
  }
  return <form onSubmit={submit} className="grid gap-4">
    <div className="flex flex-wrap gap-3">
      <label className="grid gap-1 text-sm">Nome do plano<Input name="name" required maxLength={120} /></label>
      <label className="grid gap-1 text-sm">Mensalidade em R$<Input name="amount" placeholder="199,90" required inputMode="decimal" /></label>
    </div>
    <PlanDetailsFields />
    <div><Button disabled={pending}>Criar plano</Button></div>
  </form>
}

function PlanDetailsDialog({ plan, onClose }: { plan: BillingPlan | null; onClose: () => void }) {
  const { run, pending } = useBillingSubmit()
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!plan) return
    const details = planDetails(new FormData(e.currentTarget))
    if (!validPlanDetails(details)) return
    if (await run('billing_save_plan_details', { p_id: plan.id, ...details })) onClose()
  }
  return <Dialog open={!!plan} onOpenChange={(open) => !open && onClose()}>
    {plan && <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader><DialogTitle>Detalhes · {plan.name}</DialogTitle>
        <DialogDescription>Descreva os benefícios e as exclusões deste plano.</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="grid gap-4">
        <PlanDetailsFields plan={plan} />
        <Button disabled={pending}>Salvar detalhes</Button>
      </form>
    </DialogContent>}
  </Dialog>
}

export function PlanList({ plans }: { plans: BillingPlan[] }) {
  const { run, pending } = useBillingSubmit()
  const { confirm } = useConfirm()
  const [editing, setEditing] = useState<BillingPlan | null>(null)
  async function toggle(plan: BillingPlan) {
    if (!await confirm({ title: plan.active ? 'Retirar plano de novas adesões?' : 'Disponibilizar plano?',
      description: 'Os contratos existentes serão preservados.' })) return
    await run('billing_toggle_plan', { p_id: plan.id })
  }
  return <div className="divide-y">
    {plans.map((plan) => <div key={plan.id} className="grid gap-3 py-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>{plan.name} · {formatReais(plan.monthly_cents)} · {plan.active ? 'Disponível' : 'Indisponível'}</strong>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing(plan)}>Editar detalhes</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => void toggle(plan)}>{plan.active ? 'Retirar de novas adesões' : 'Disponibilizar'}</Button>
        </div>
      </div>
      {plan.description && <p className="whitespace-pre-line">{plan.description}</p>}
      {plan.included_items.length > 0 ? <div><p className="font-medium">Incluído</p>
        <ul className="list-disc pl-5">{plan.included_items.map((item, index) => <li key={index}>{item}</li>)}</ul></div> :
        <p className="text-muted-foreground">Detalhes ainda não cadastrados.</p>}
      {plan.excluded_items.length > 0 && <div><p className="font-medium">Não incluído</p>
        <ul className="list-disc pl-5">{plan.excluded_items.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
    </div>)}
    {!plans.length && <p className="py-3 text-sm text-muted-foreground">Nenhum plano cadastrado.</p>}
    <PlanDetailsDialog key={editing?.id ?? 'closed'} plan={editing} onClose={() => setEditing(null)} />
  </div>
}
export function SubscriptionForm({ tenants, plans, subscriptions }: {
  tenants: BillingTenant[]; plans: BillingPlan[]; subscriptions: Subscription[]
}) {
  const [tenantId, setTenantId] = useState('')
  const selected = tenantId || tenants[0]?.id || ''
  const subscription = subscriptions.find((s) => s.tenant_id === selected)
  const { run, pending } = useBillingSubmit()
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    await run('billing_save_subscription', { p_tenant: selected, p_plan: data.get('plan'),
      p_active: data.has('active'), p_first_due: subscription ? null : data.get('due') })
  }
  return <div className="space-y-3">
    <label className="grid max-w-md gap-1 text-sm">Imobiliária
      <select className="rounded-lg border bg-background p-2" value={selected} onChange={(e) => setTenantId(e.target.value)}>
        {tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}
      </select>
    </label>
    {selected && <form key={selected + ':' + subscription?.plan_id + ':' + subscription?.active + ':' + subscription?.next_due}
      onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm">Plano
        <select name="plan" required defaultValue={subscription?.plan_id ?? ''} className="rounded-lg border bg-background p-2">
          <option value="" disabled>Selecione</option>
          {plans.filter((p) => p.active || p.id === subscription?.plan_id).map((plan) =>
            <option key={plan.id} value={plan.id}>{plan.name} · {formatReais(plan.monthly_cents)}</option>)}
        </select>
      </label>
      {subscription ? <p className="text-sm">Próximo vencimento a gerar · {formatBillingDate(subscription.next_due)}</p> :
        <label className="grid gap-1 text-sm">Primeiro vencimento<Input name="due" type="date" min={todayBrazil()} required /></label>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={subscription?.active ?? true} /> Ativo</label>
      <Button disabled={pending || !plans.length}>Salvar contrato</Button>
    </form>}
    <p className="text-sm text-muted-foreground">A troca vale para cobranças ainda não geradas. Pausar interrompe novas cobranças.</p>
  </div>
}

export function PaymentSettingsForm({ settings }: { settings: PaymentSettings }) {
  const { run, pending } = useBillingSubmit()
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const key = String(data.get('key') ?? '').trim()
    if (key && !validPixKey(key)) { toast.error('Informe uma chave Pix válida.'); return }
    await run('billing_save_settings', { p_key: key, p_name: data.get('name'), p_city: data.get('city'), p_instructions: data.get('instructions') })
  }
  return <form key={JSON.stringify(settings)} onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
    <label className="grid gap-1 text-sm">Chave Pix<Input name="key" defaultValue={settings.pix_key ?? ''} maxLength={77} /></label>
    <label className="grid gap-1 text-sm">Beneficiário<Input name="name" defaultValue={settings.beneficiary ?? ''} maxLength={120} /></label>
    <label className="grid gap-1 text-sm">Cidade do beneficiário<Input name="city" defaultValue={settings.pix_city ?? ''} maxLength={80} /></label>
    <label className="grid gap-1 text-sm sm:col-span-2">Dados bancários adicionais
      <Textarea name="instructions" defaultValue={settings.bank_instructions ?? ''} maxLength={1000} />
    </label>
    <div><Button disabled={pending}>Salvar dados de pagamento</Button></div>
  </form>
}

export function InvoiceDialog({ invoice, tenantName, onClose }: { invoice: BillingInvoice | null; tenantName: string; onClose: () => void }) {
  const { run, pending } = useBillingSubmit()
  const { confirmWithReason } = useConfirm()
  async function receive(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!invoice) return
    const data = new FormData(e.currentTarget)
    if (await run('billing_invoice_action', { p_id: invoice.id, p_action: 'receive', p_paid_date: data.get('date'),
      p_method: data.get('method'), p_reference: String(data.get('reference')).trim() })) onClose()
  }
  async function change(action: 'cancel' | 'reverse') {
    if (!invoice) return
    const reason = await confirmWithReason({ title: action === 'cancel' ? 'Cancelar cobrança?' : 'Estornar baixa?',
      description: 'A alteração ficará registrada no histórico.', reasonRequired: true,
      confirmLabel: action === 'cancel' ? 'Cancelar cobrança' : 'Estornar baixa', variant: 'destructive' })
    if (reason && await run('billing_invoice_action', { p_id: invoice.id, p_action: action, p_reason: reason })) onClose()
  }
  return <Dialog open={!!invoice} onOpenChange={(open) => !open && onClose()}>
    {invoice && <DialogContent className="sm:max-w-md">
      <DialogHeader><DialogTitle>Cobrança · {tenantName}</DialogTitle>
        <DialogDescription>{invoice.plan_name} · {formatReais(invoice.amount_cents)} · {formatBillingDate(invoice.due_date)} · {invoiceLabel(invoice)}</DialogDescription>
      </DialogHeader>
      {invoice.status === 'open' && <form onSubmit={receive} className="grid gap-3">
        <p className="text-sm text-muted-foreground">Confira o crédito no extrato antes de confirmar o recebimento integral.</p>
        <label className="grid gap-1 text-sm">Data do crédito<Input name="date" type="date" defaultValue={todayBrazil()} max={todayBrazil()} required /></label>
        <label className="grid gap-1 text-sm">Meio
          <select name="method" className="rounded-lg border bg-background p-2">
            <option value="pix">Pix</option><option value="transfer">Transferência</option><option value="cash">Dinheiro</option><option value="other">Outro</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">Referência do crédito<Input name="reference" required maxLength={120} /></label>
        <Button disabled={pending}>Confirmar recebimento</Button>
      </form>}
      {invoice.status === 'paid' && <p className="text-sm">Recebida em {formatBillingDate(invoice.paid_date)} · {invoice.payment_method} · {invoice.payment_reference}</p>}
      {invoice.status !== 'cancelled' && <Button variant="outline" disabled={pending} onClick={() => void change(invoice.status === 'paid' ? 'reverse' : 'cancel')}>
        {invoice.status === 'paid' ? 'Estornar baixa' : 'Cancelar cobrança'}
      </Button>}
    </DialogContent>}
  </Dialog>
}
