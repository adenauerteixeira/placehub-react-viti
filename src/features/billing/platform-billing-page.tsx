import { useState } from 'react'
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
import { InvoiceDialog, PaymentSettingsForm, PlanForm, PlanList, SubscriptionForm } from './billing-forms'
import { InvoiceList } from './invoice-list'

const eventLabels: Record<string, string> = {
  plan_created: 'Plano criado', plan_details_saved: 'Detalhes do plano salvos', plan_availability: 'Disponibilidade alterada', subscription_saved: 'Contrato salvo',
  invoice_generated: 'Cobrança gerada', receive: 'Recebimento registrado', cancel: 'Cobrança cancelada',
  reverse: 'Baixa estornada', settings_saved: 'Dados de pagamento atualizados',
}

export function PlatformBillingPage() {
  const catalog = useBillingCatalog()
  const settings = useBillingSettings()
  const [invoice, setInvoice] = useState<BillingInvoice | null>(null)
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
    <Tabs defaultValue="invoices">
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
      <TabsContent value="plans"><Card><CardHeader><CardTitle>Planos</CardTitle>
        <CardDescription>Cadastre os benefícios e as exclusões de cada plano. Para mudar preços, crie um plano e altere o contrato. Cobranças emitidas preservam o valor.</CardDescription>
      </CardHeader><CardContent className="space-y-4"><PlanForm /><PlanList plans={plans} /></CardContent></Card></TabsContent>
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
    <InvoiceDialog key={invoice?.id ?? 'closed'} invoice={invoice}
      tenantName={tenants.find((t) => t.id === invoice?.tenant_id)?.name ?? 'Imobiliária'} onClose={() => setInvoice(null)} />
  </div>
}
