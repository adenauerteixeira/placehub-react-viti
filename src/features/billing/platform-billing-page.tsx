import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { ReceiptText } from 'lucide-react'
import './billing-directory.css'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ErrorState } from '@/components/list-state'
import { Skeleton } from '@/components/ui/skeleton'
import { useConfirm } from '@/hooks/use-confirm'
import { useBillingCatalog, useBillingSettings, useBillingSubmit } from './api'
import { formatBillingDate, type BillingInvoice } from './billing-utils'
import { InvoiceDialog, PaymentSettingsForm, SubscriptionForm } from './billing-forms'
import { InvoiceList } from './invoice-list'
import { PlanCatalog } from './billing-plans'

const eventLabels: Record<string, string> = {
  plan_created: 'Plano criado', plan_deleted: 'Plano excluído', plan_details_saved: 'Detalhes do plano salvos', plan_limits_saved: 'Limites do plano salvos', plan_availability: 'Disponibilidade alterada', subscription_saved: 'Contrato salvo',
  invoice_generated: 'Cobrança gerada', receive: 'Recebimento registrado', cancel: 'Cobrança cancelada',
  reverse: 'Baixa estornada', settings_saved: 'Dados de pagamento atualizados',
  plan_downgrade_scheduled: 'Downgrade agendado', plan_downgrade_cancelled: 'Downgrade cancelado',
  plan_downgrade_applied: 'Downgrade aplicado', invoice_plan_adjusted: 'Cobrança ajustada ao plano',
  unpublished_limit_saved: 'Limite de não publicados atualizado', plan_upgrade_applied: 'Upgrade aplicado',
  invoice_adjustment_applied: 'Diferença proporcional aplicada',
  receipt_submitted: 'Comprovante recebido', receipt_rejected: 'Comprovante recusado',
  courtesy_created: 'Cortesia criada', courtesy_benefits_saved: 'Benefícios da cortesia salvos',
  courtesy_granted: 'Cortesia ativada', courtesy_ended: 'Cortesia encerrada',
}

export function PlatformBillingPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabNames: Record<string, string> = { cobrancas: 'invoices', contratos: 'contracts', planos: 'plans', pagamento: 'settings', atividade: 'activity' }
  const tab = tabNames[searchParams.get('aba') ?? ''] ?? 'invoices'
  const catalog = useBillingCatalog()
  const settings = useBillingSettings()
  const [invoice, setInvoice] = useState<BillingInvoice | null>(null)
  const invoiceId = searchParams.get('fatura')
  const linkedInvoice = useQuery({
    queryKey: ['billing', 'linked-invoice', invoiceId],
    enabled: !!invoiceId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(invoiceId),
    queryFn: async (): Promise<BillingInvoice | null> => {
      const { data, error } = await supabase.from('tenant_billing_invoices').select('*').eq('id', invoiceId!).maybeSingle()
      if (error) throw error
      return data as BillingInvoice | null
    },
  })
  const selectedInvoice = invoice ?? linkedInvoice.data ?? null
  function closeInvoice() {
    setInvoice(null)
    if (invoiceId) {
      const next = new URLSearchParams(searchParams)
      next.delete('fatura')
      setSearchParams(next, { replace: true })
    }
  }
  const { run, pending } = useBillingSubmit()
  const { confirm } = useConfirm()
  async function generate() {
    if (await confirm({ title: 'Gerar cobranças previstas?', description: 'Serão incluídos vencimentos dos próximos 7 dias e períodos pendentes.' })) {
      await run('billing_generate')
    }
  }
  if (catalog.isLoading) return <Skeleton className="h-48 w-full" />
  if (catalog.isError || !catalog.data) return <ErrorState onRetry={() => void catalog.refetch()} />
  const { plans, tenants, subscriptions, events } = catalog.data
  return <div className="tenant-directory billing-directory flex flex-col gap-6">
    <section className="tenant-directory-hero">
      <div className="tenant-directory-heading">
        <span className="tenant-eyebrow"><ReceiptText size={15} aria-hidden="true" /> Console da plataforma</span>
        <h1>Cobranças</h1>
        <p>Gerencie planos, contratos e recebimentos das imobiliárias.</p>
      </div>
    </section>
    <Tabs value={tab} onValueChange={(value) => {
      const name = Object.keys(tabNames).find((key) => tabNames[key] === value) ?? 'cobrancas'
      setSearchParams({ aba: name }, { replace: true })
    }}>
      <TabsList className="h-auto flex-wrap">
        <TabsTrigger value="invoices">Cobranças</TabsTrigger><TabsTrigger value="contracts">Contratos</TabsTrigger>
        <TabsTrigger value="plans">Planos</TabsTrigger><TabsTrigger value="settings">Pagamento</TabsTrigger>
        <TabsTrigger value="activity">Atividade</TabsTrigger>
      </TabsList>
      <TabsContent value="invoices" className="space-y-4">
        <Button variant="outline" disabled={pending} onClick={() => void generate()}>Gerar cobranças previstas</Button>
        <p className="text-sm text-muted-foreground">A geração diária também ocorre pelo agendador do Supabase.</p>
        <InvoiceList platform tenants={tenants} onSelect={setInvoice} />
      </TabsContent>
      <TabsContent value="contracts"><Card><CardHeader><CardTitle>Contratos mensais</CardTitle></CardHeader>
        <CardContent><SubscriptionForm tenants={tenants} plans={plans} subscriptions={subscriptions} /></CardContent>
      </Card></TabsContent>
      <TabsContent value="plans"><PlanCatalog plans={plans} subscriptions={subscriptions} /></TabsContent>
      <TabsContent value="settings"><Card><CardHeader><CardTitle>Dados para recebimento</CardTitle>
        <CardDescription>Configure a conta recebedora da plataforma. O Pix é gerado localmente.</CardDescription>
      </CardHeader><CardContent>
        {settings.isLoading && <Skeleton className="h-24" />}
        {settings.isError && <ErrorState onRetry={() => void settings.refetch()} />}
        {settings.data && <PaymentSettingsForm settings={settings.data} />}
      </CardContent></Card></TabsContent>
      <TabsContent value="activity"><Card><CardHeader><CardTitle>Atividade recente</CardTitle></CardHeader>
        <CardContent className="divide-y">{events.map((event) => <div key={event.id} className="py-3 text-sm">
          <p className="font-medium">{eventLabels[event.action] ?? event.action} · {tenants.find((t) => t.id === event.tenant_id)?.name ?? 'Plataforma'}</p>
          <p className="text-muted-foreground">{formatBillingDate(event.created_at)} · {event.actor_id ? 'Usuário ' + event.actor_id : 'Sistema'}</p>
          {typeof event.details.reason === 'string' && <p>Motivo · {event.details.reason}</p>}
        </div>)}
          {!events.length && <p className="text-sm text-muted-foreground">Nenhuma atividade registrada.</p>}
        </CardContent></Card></TabsContent>
    </Tabs>
    {linkedInvoice.isError && <p className="text-sm text-destructive">Não foi possível abrir a cobrança da notificação.</p>}
    <InvoiceDialog key={selectedInvoice?.id ?? 'closed'} invoice={selectedInvoice}
      tenantName={tenants.find((t) => t.id === selectedInvoice?.tenant_id)?.name ?? 'Imobiliária'} onClose={closeInvoice} />
  </div>
}
