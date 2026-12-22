import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useConfirm } from '@/hooks/use-confirm'
import { useBillingSubmit, type BillingPlan, type BillingTenant, type Subscription } from './api'
import { formatBillingDate, formatReais, invoiceLabel, settingsPixCode, todayBrazil, validPixKey, type BillingInvoice, type PaymentSettings } from './billing-utils'
import { PixQr } from './pix-qr'
import { usePaymentReceipts } from './payment-api'
import { ReceiptPreview } from './receipt-preview'
import { isCourtesyPlan } from './courtesy-types'

export function SubscriptionForm({ tenants, plans, subscriptions }: {
  tenants: BillingTenant[]; plans: BillingPlan[]; subscriptions: Subscription[]
}) {
  const [tenantId, setTenantId] = useState('')
  const [planId, setPlanId] = useState('')
  const selected = tenantId || tenants[0]?.id || ''
  const subscription = subscriptions.find((s) => s.tenant_id === selected)
  const scheduled = subscription as (Subscription & { pending_plan_id?: string | null; pending_effective_date?: string | null }) | undefined
  const scheduledPlan = plans.find((plan) => plan.id === scheduled?.pending_plan_id)
  const { run, pending } = useBillingSubmit()
  const { confirm } = useConfirm()
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const plan = plans.find((item) => item.id === data.get('plan'))
    const current = plans.find((item) => item.id === subscription?.plan_id)
    if (isCourtesyPlan(plan) && plan.id !== current?.id) {
      if (!await confirm({ title: 'Ativar Cortesia Premium agora?',
        description: 'A cortesia entra em vigor imediatamente e não gera novas mensalidades. Faturas já emitidas permanecem no histórico e podem ser canceladas manualmente em Cobranças.',
        confirmLabel: 'Ativar cortesia' })) return
    } else if (plan && isCourtesyPlan(current) && plan.id !== current.id) {
      if (!await confirm({ title: 'Encerrar cortesia e ativar plano pago?',
        description: 'O plano pago entra em vigor agora. O valor proporcional será incluído na próxima mensalidade. Revise antes as faturas já emitidas deste ciclo.',
        confirmLabel: 'Ativar plano pago' })) return
    } else if (plan && current && plan.id !== current.id) {
      if (plan.monthly_cents === current.monthly_cents) {
        toast.error('Os planos têm a mesma mensalidade. Revise os preços antes de alterar o contrato.')
        return
      }
      const upgrade = plan.monthly_cents > current.monthly_cents
      if (!await confirm({
        title: upgrade ? 'Confirmar upgrade?' : 'Agendar mudança de plano?',
        description: upgrade
          ? 'O plano muda imediatamente. A diferença proporcional entra na cobrança aberta do ciclo ou na próxima mensalidade se a atual já estiver paga.'
          : 'O plano de menor mensalidade entra em vigor no próximo vencimento. Os dados existentes serão preservados.',
        confirmLabel: upgrade ? 'Confirmar upgrade' : 'Confirmar mudança',
      })) return
    }
    await run('billing_save_subscription', { p_tenant: selected, p_plan: data.get('plan'),
      p_active: data.has('active'), p_first_due: subscription ? null : data.get('due') })
  }
  return <div className="space-y-3">
    <label className="grid max-w-md gap-1 text-sm">Imobiliária
      <select className="rounded-lg border bg-background p-2" value={selected} onChange={(e) => { setTenantId(e.target.value); setPlanId('') }}>
        {tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}
      </select>
    </label>
    {selected && <form key={selected + ':' + subscription?.plan_id + ':' + subscription?.active + ':' + subscription?.next_due + ':' + scheduled?.pending_plan_id}
      onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm">Plano
        <select name="plan" required value={planId || subscription?.plan_id || ''} onChange={(e) => setPlanId(e.target.value)} className="rounded-lg border bg-background p-2">
          <option value="" disabled>Selecione</option>
          {plans.filter((p) => p.active || p.id === subscription?.plan_id).map((plan) =>
            <option key={plan.id} value={plan.id}>{plan.name} · {isCourtesyPlan(plan) ? 'Isento' : formatReais(plan.monthly_cents)}</option>)}
        </select>
      </label>
      {isCourtesyPlan(plans.find((p) => p.id === (planId || subscription?.plan_id))) ?
        <p className="text-sm text-muted-foreground">Sem novas mensalidades.</p> :
        subscription ? <p className="text-sm">Próximo vencimento a gerar · {formatBillingDate(subscription.next_due)}</p> :
        <label className="grid gap-1 text-sm">Primeiro vencimento<Input name="due" type="date" min={todayBrazil()} required /></label>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={subscription?.active ?? true} /> Ativo</label>
      <Button disabled={pending || !plans.length}>Salvar contrato</Button>
    </form>}
    {scheduledPlan && scheduled?.pending_effective_date && <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">
      <span>Downgrade para <strong>{scheduledPlan.name}</strong> em {formatBillingDate(scheduled.pending_effective_date)}.</span>
      <Button type="button" variant="outline" disabled={pending} onClick={() => void run('billing_cancel_scheduled_plan', { p_tenant: selected })}>Cancelar mudança</Button>
    </div>}
    <p className="text-sm text-muted-foreground">A cortesia entra em vigor imediatamente. Outras reduções de mensalidade entram no próximo ciclo. Upgrades têm cobrança proporcional.</p>
  </div>
}

export function PaymentSettingsForm({ settings }: { settings: PaymentSettings }) {
  const { run, pending } = useBillingSubmit()
  const [preview, setPreview] = useState(settings)
  const code = settingsPixCode(preview)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const key = String(data.get('key') ?? '').trim()
    if (key && !validPixKey(key)) { toast.error('Informe uma chave Pix válida.'); return }
    await run('billing_save_settings', { p_key: key, p_name: data.get('name'), p_city: data.get('city'), p_instructions: data.get('instructions') })
  }
  return <form key={JSON.stringify(settings)} onSubmit={submit} onChange={(event) => {
    const data = new FormData(event.currentTarget)
    setPreview({ pix_key: String(data.get('key') ?? ''), beneficiary: String(data.get('name') ?? ''),
      pix_city: String(data.get('city') ?? ''), bank_instructions: String(data.get('instructions') ?? '') })
  }} className="grid items-start gap-6 md:grid-cols-2">
    <div className="grid gap-3">
      <label className="grid gap-1 text-sm">Chave Pix<Input name="key" defaultValue={settings.pix_key ?? ''} maxLength={77} /></label>
      <label className="grid gap-1 text-sm">Beneficiário<Input name="name" defaultValue={settings.beneficiary ?? ''} maxLength={120} /></label>
      <label className="grid gap-1 text-sm">Cidade do beneficiário<Input name="city" defaultValue={settings.pix_city ?? ''} maxLength={80} /></label>
      <label className="grid gap-1 text-sm">Dados bancários adicionais
        <Textarea name="instructions" defaultValue={settings.bank_instructions ?? ''} maxLength={1000} />
      </label>
      <div><Button disabled={pending}>Salvar dados de pagamento</Button></div>
    </div>
    <div className="space-y-2 md:border-l md:pl-6">
      <h3 className="font-medium">Gerador de QR Code Pix</h3>
      <p className="text-sm text-muted-foreground">A prévia usa a chave, o beneficiário e a cidade informados. O QR da fatura inclui o valor correspondente.</p>
      {code ? <PixQr code={code} downloadable /> : <p className="text-sm">Preencha os dados válidos do Pix para gerar a prévia.</p>}
    </div>
  </form>
}

function CreditFields({ tenantName, receiptDate }: { tenantName: string; receiptDate?: string }) {
  const [creditDate, setCreditDate] = useState(todayBrazil())
  const [method, setMethod] = useState('pix')
  const [editedReference, setEditedReference] = useState<string | null>(null)
  const methodLabels: Record<string, string> = {
    pix: 'Pix recebido', transfer: 'Transferência recebida', cash: 'Dinheiro recebido', other: 'Pagamento recebido',
  }
  const methodLabel = methodLabels[method] ?? 'Pagamento recebido'
  const referenceDate = receiptDate ? todayBrazil(new Date(receiptDate)) : creditDate
  const formattedDate = formatBillingDate(referenceDate)
  const nameLimit = Math.max(0, 120 - methodLabel.length - formattedDate.length - 7)
  const suggestedReference = methodLabel + ' de ' + tenantName.slice(0, nameLimit) + ' em ' + formattedDate
  return <>
    <label className="grid gap-1 text-sm">Data do crédito
      <Input name="date" type="date" value={creditDate} onChange={(e) => setCreditDate(e.target.value)} max={todayBrazil()} required />
    </label>
    <label className="grid gap-1 text-sm">Meio
      <select name="method" className="rounded-lg border bg-background p-2" value={method} onChange={(e) => setMethod(e.target.value)}>
        <option value="pix">Pix</option><option value="transfer">Transferência</option><option value="cash">Dinheiro</option><option value="other">Outro</option>
      </select>
    </label>
    <label className="grid gap-1 text-sm">Referência do crédito
      <Input name="reference" value={editedReference ?? suggestedReference} onChange={(e) => setEditedReference(e.target.value)} required maxLength={120} />
      <span className="text-xs text-muted-foreground">Sugestão editável. Você pode informar o ID da transação do banco.</span>
    </label>
  </>
}

export function InvoiceDialog({ invoice, tenantName, onClose }: { invoice: BillingInvoice | null; tenantName: string; onClose: () => void }) {
  const { run, pending } = useBillingSubmit()
  const { confirmWithReason } = useConfirm()
  const receipts = usePaymentReceipts(undefined, invoice?.id)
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
  async function rejectReceipt(id: string) {
    const reason = await confirmWithReason({ title: 'Recusar comprovante?', description: 'A fatura continuará aberta para novo envio.',
      reasonRequired: true, confirmLabel: 'Recusar comprovante', variant: 'destructive' })
    if (reason) await run('billing_reject_receipt', { p_receipt: id, p_reason: reason })
  }
  return <Dialog open={!!invoice} onOpenChange={(open) => !open && onClose()}>
    {invoice && <DialogContent className="sm:max-w-md">
      <DialogHeader><DialogTitle>Cobrança · {tenantName}</DialogTitle>
        <DialogDescription>{invoice.plan_name} · {formatReais(invoice.amount_cents)} · {formatBillingDate(invoice.due_date)} · {invoiceLabel(invoice)}</DialogDescription>
      </DialogHeader>
      {invoice.adjustment_description && <div className="rounded-lg border p-3 text-sm">
        <p className="font-medium">Diferença proporcional · {formatReais(invoice.adjustment_cents)}</p>
        <p className="mt-1 whitespace-pre-line text-muted-foreground">{invoice.adjustment_description}</p>
      </div>}
      {receipts.isError && <p className="text-sm text-destructive">Não foi possível carregar os comprovantes.</p>}
      {receipts.data?.map((receipt) => <div key={receipt.id} className="space-y-2 rounded-lg border p-3 text-sm">
        <p>Comprovante · {formatBillingDate(receipt.submitted_at)} · {receipt.status === 'pending' ? 'Aguardando análise' : receipt.status === 'accepted' ? 'Aceito' : 'Recusado'}</p>
        {receipt.review_reason && <p>{receipt.review_reason}</p>}
        <div className="flex flex-wrap gap-2">
          <ReceiptPreview path={receipt.object_path} />
          {receipt.status === 'pending' && <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => void rejectReceipt(receipt.id)}>Recusar</Button>}
        </div>
      </div>)}
      {invoice.status === 'open' && <form onSubmit={receive} className="grid gap-3">
        <p className="text-sm text-muted-foreground">Confira o crédito no extrato antes de confirmar o recebimento integral.</p>
        <CreditFields tenantName={tenantName} receiptDate={receipts.data?.find((receipt) => receipt.status === 'pending')?.submitted_at} />
        <Button disabled={pending}>Confirmar recebimento</Button>
      </form>}
      {invoice.status === 'paid' && <p className="text-sm">Recebida em {formatBillingDate(invoice.paid_date)} · {invoice.payment_method} · {invoice.payment_reference}</p>}
      {invoice.status !== 'cancelled' && <Button variant="outline" disabled={pending} onClick={() => void change(invoice.status === 'paid' ? 'reverse' : 'cancel')}>
        {invoice.status === 'paid' ? 'Estornar baixa' : 'Cancelar cobrança'}
      </Button>}
    </DialogContent>}
  </Dialog>
}
