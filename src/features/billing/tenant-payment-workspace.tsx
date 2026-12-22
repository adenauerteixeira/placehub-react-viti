import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { supabase } from '@/lib/supabase'
import { formatBillingDate, formatReais, invoiceLabel, invoicePixCode, type BillingInvoice, type PaymentSettings } from './billing-utils'
import { InvoiceList } from './invoice-list'
import { PixQr } from './pix-qr'
import { openPaymentReceipt, usePaymentReceipts, useSubmitReceipt, type PaymentReceipt } from './payment-api'
import { BillingLoadError } from './billing-load-error'

function OpenPayment({ invoice, settings, receipts }: {
  invoice: BillingInvoice; settings: PaymentSettings | null; receipts: PaymentReceipt[]
}) {
  const [file, setFile] = useState<File | null>(null)
  const submitReceipt = useSubmitReceipt()
  const code = invoicePixCode(invoice, settings)
  const history = receipts.filter((receipt) => receipt.invoice_id === invoice.id)
  const pending = history.some((receipt) => receipt.status === 'pending')
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file) return
    const form = event.currentTarget
    try {
      await submitReceipt.mutateAsync({ tenantId: invoice.tenant_id, invoiceId: invoice.id, file })
      setFile(null)
      form.reset()
    } catch { /* A mensagem é exibida pela operação. */ }
  }
  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); toast.success('Copiado.') }
    catch { toast.error('Não foi possível copiar. Selecione o código manualmente.') }
  }
  return <article className="space-y-4 rounded-xl border bg-card p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="font-semibold">{invoice.plan_name} · {formatReais(invoice.amount_cents)}</h3>
        <p className="text-sm text-muted-foreground">Vencimento · {formatBillingDate(invoice.due_date)} · {invoiceLabel(invoice)}</p></div>
    </div>
    {invoice.adjustment_description && <p className="whitespace-pre-line text-sm text-muted-foreground">{invoice.adjustment_description}</p>}
    {code ? <div className="flex flex-wrap items-center gap-5">
      <PixQr code={code} />
      <div className="min-w-0 flex-1 space-y-2 text-sm">
        <p>Beneficiário · {settings?.beneficiary}</p>
        <p className="break-all">Chave Pix · {settings?.pix_key}</p>
        <label className="grid gap-1">Pix Copia e Cola
          <textarea readOnly value={code} className="min-h-16 w-full rounded-lg border bg-background p-2 text-xs" onFocus={(e) => e.target.select()} />
        </label>
        <Button type="button" size="sm" onClick={() => void copy(code)}>Copiar Pix</Button>
      </div>
    </div> : <p className="text-sm text-muted-foreground">Os dados Pix ainda não estão disponíveis. Consulte a administração da PlaceHub.</p>}
    <div className="space-y-2 border-t pt-3">
      <h4 className="text-sm font-medium">Comprovante de pagamento</h4>
      {history.map((receipt) => <div key={receipt.id} className="flex flex-wrap items-center gap-2 text-sm">
        <span>{formatBillingDate(receipt.submitted_at)} · {receipt.status === 'pending' ? 'Aguardando confirmação da PlaceHub' : receipt.status === 'rejected' ? 'Recusado' : 'Aceito'}</span>
        <Button type="button" size="sm" variant="outline" onClick={() => void openPaymentReceipt(receipt.object_path)}>Ver</Button>
        {receipt.review_reason && <span className="text-muted-foreground">{receipt.review_reason}</span>}
      </div>)}
      {!pending && <form onSubmit={upload} className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">PDF, PNG ou JPEG até 5 MB
          <Input type="file" accept="application/pdf,image/png,image/jpeg" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <Button disabled={!file || submitReceipt.isPending}>Enviar comprovante</Button>
      </form>}
      <p className="text-xs text-muted-foreground">O envio é opcional. A fatura será quitada após a PlaceHub confirmar o crédito.</p>
    </div>
  </article>
}

export function TenantPaymentWorkspace({ tenantId, settings }: { tenantId: string; settings: PaymentSettings | null }) {
  const [page, setPage] = useState(0)
  const invoices = useQuery({
    queryKey: ['billing', 'open-payment-invoices', tenantId, page],
    refetchInterval: 60_000,
    queryFn: async (): Promise<{ rows: BillingInvoice[]; count: number }> => {
      const { data, error, count } = await supabase.from('tenant_billing_invoices').select('*', { count: 'exact' })
        .eq('tenant_id', tenantId).eq('status', 'open').order('due_date').range(page * 20, page * 20 + 19)
      if (error) throw error
      return { rows: data as BillingInvoice[], count: count ?? 0 }
    },
  })
  const receipts = usePaymentReceipts(tenantId)
  return <Tabs defaultValue="open">
    <TabsList><TabsTrigger value="open">Faturas em aberto</TabsTrigger><TabsTrigger value="history">Histórico de pagamentos</TabsTrigger></TabsList>
    <TabsContent value="open" className="space-y-4">
      {invoices.isLoading && <p className="text-sm">Carregando faturas…</p>}
      {invoices.isError && <BillingLoadError error={invoices.error} onRetry={() => void invoices.refetch()} />}
      {receipts.isError && !!invoices.data?.rows.length && <BillingLoadError error={receipts.error} onRetry={() => void receipts.refetch()} />}
      {invoices.data?.count === 0 && <p className="rounded-xl border p-5 text-sm">Nenhuma fatura em aberto.</p>}
      {invoices.data?.rows.map((invoice) => <OpenPayment key={invoice.id} invoice={invoice} settings={settings} receipts={receipts.data ?? []} />)}
      {invoices.data && invoices.data.count > 20 && <div className="flex items-center gap-3">
        <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Anterior</Button>
        <span>Página {page + 1}</span>
        <Button variant="outline" disabled={(page + 1) * 20 >= invoices.data.count} onClick={() => setPage(page + 1)}>Próxima</Button>
      </div>}
    </TabsContent>
    <TabsContent value="history"><InvoiceList tenantId={tenantId} initialFilter="paid" /></TabsContent>
  </Tabs>
}
