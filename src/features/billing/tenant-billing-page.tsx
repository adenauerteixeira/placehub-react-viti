import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useTenantOutletContext } from '@/features/tenant/tenant-layout'
import { useBillingSettings, useTenantPlanLimits } from './api'
import { TenantPaymentWorkspace } from './tenant-payment-workspace'
import { formatBillingDate } from './billing-utils'
import { BillingLoadError } from './billing-load-error'
import { ContractDetails, PaymentDetailsPanel } from './tenant-billing-details'
import { useTenantPaymentDetails } from './payment-api'

export function TenantBillingPage() {
  const { tenant } = useTenantOutletContext()
  const settings = useBillingSettings()
  const plan = useTenantPlanLimits(tenant.id)
  const details = useTenantPaymentDetails(tenant.id)
  const scheduled = useQuery({
    queryKey: ['billing', 'scheduled-plan', tenant.id],
    queryFn: async (): Promise<{ plan_name: string; effective_date: string; listing_limit: number | null; photo_limit: number } | null> => {
      const { data, error } = await supabase.rpc('current_tenant_scheduled_plan')
      if (error) throw error
      return data?.[0] ?? null
    },
  })
  return <div className="flex flex-col gap-5">
    <TenantPaymentWorkspace tenantId={tenant.id} settings={settings.data ?? null} />
    {plan.data ? <ContractDetails plan={plan.data} monthly={details.data?.monthly_cents ?? null} /> :
      <Card><CardHeader><CardTitle>Plano contratado</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm">
        {plan.isError && <BillingLoadError error={plan.error} onRetry={() => void plan.refetch()} />}
        {plan.isSuccess && !plan.data && <p>Nenhum contrato ativo vinculado.</p>}
        {plan.isLoading && <p>Carregando contrato…</p>}
      </CardContent>
    </Card>}
    {scheduled.data && <Card><CardHeader><CardTitle>Mudança de plano agendada</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>O plano <strong>{scheduled.data.plan_name}</strong> entra em vigor em {formatBillingDate(scheduled.data.effective_date)}.</p>
        <p>Novos limites · {scheduled.data.listing_limit ?? 'A definir'} anúncios e {scheduled.data.photo_limit} fotos por anúncio.</p>
        <p className="text-muted-foreground">Revise seus anúncios e faça uma cópia dos dados que desejar. Os dados existentes serão preservados.</p>
      </CardContent>
    </Card>}
    {details.data ? <PaymentDetailsPanel details={details.data} settings={settings.data ?? null} /> :
      <Card><CardHeader><CardTitle>Dados para pagamento</CardTitle></CardHeader><CardContent>
        {details.isLoading && <p className="text-sm">Carregando dados…</p>}
        {details.isError && <BillingLoadError error={details.error} onRetry={() => void details.refetch()} />}
      </CardContent></Card>}
    {settings.isError && <BillingLoadError error={settings.error} onRetry={() => void settings.refetch()} />}
  </div>
}
