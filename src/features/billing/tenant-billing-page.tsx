import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useTenantOutletContext } from '@/features/tenant/tenant-layout'
import { useBillingSettings, useTenantPlanLimits } from './api'
import { TenantPaymentWorkspace } from './tenant-payment-workspace'
import { ErrorState } from '@/components/list-state'
import { formatBillingDate, settingsPixCode } from './billing-utils'
import { PixQr } from './pix-qr'
import { BillingLoadError } from './billing-load-error'

export function TenantBillingPage() {
  const { tenant } = useTenantOutletContext()
  const settings = useBillingSettings()
  const pixCode = settingsPixCode(settings.data ?? null)
  const plan = useTenantPlanLimits(tenant.id)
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
    <Card><CardHeader><CardTitle>Plano contratado</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm">
        {plan.isError && <BillingLoadError error={plan.error} onRetry={() => void plan.refetch()} />}
        {plan.data && <>
          <p className="font-medium">{plan.data.plan_name}</p>
          <p>Anúncios ativos · {plan.data.active_listing_limit ?? 'A definir'}</p>
          <p>Fotos por anúncio · {plan.data.photo_limit}</p>
          <p>Destaques por mês · {plan.data.monthly_feature_limit ?? 'A definir'}</p>
          <p>Identidade visual · {plan.data.branding_level === 'full' ? 'Completa' : plan.data.branding_level === 'basic' ? 'Básica' : 'A definir'}</p>
          <p>Relatórios · {plan.data.reports_level === 'extended' ? 'Ampliados' : plan.data.reports_level === 'basic' ? 'Básicos' : 'A definir'}</p>
          <p>Atendimento prioritário · {plan.data.priority_support === null ? 'A definir' : plan.data.priority_support ? 'Sim' : 'Não'}</p>
        </>}
        {plan.isSuccess && !plan.data && <p>Nenhum contrato ativo vinculado.</p>}
      </CardContent>
    </Card>
    {scheduled.data && <Card><CardHeader><CardTitle>Mudança de plano agendada</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>O plano <strong>{scheduled.data.plan_name}</strong> entra em vigor em {formatBillingDate(scheduled.data.effective_date)}.</p>
        <p>Novos limites · {scheduled.data.listing_limit ?? 'A definir'} anúncios e {scheduled.data.photo_limit} fotos por anúncio.</p>
        <p className="text-muted-foreground">Revise seus anúncios e faça uma cópia dos dados que desejar. Os dados existentes serão preservados.</p>
      </CardContent>
    </Card>}
    <Card><CardHeader><CardTitle>Dados para pagamento</CardTitle></CardHeader>
      <CardContent className="grid items-start gap-5 text-sm md:grid-cols-2">
        <div className="space-y-2">
          {settings.isError && <ErrorState onRetry={() => void settings.refetch()} />}
          {settings.data?.beneficiary && <p>Beneficiário · {settings.data.beneficiary}</p>}
          {settings.data?.pix_key && <p>Chave Pix · {settings.data.pix_key}</p>}
          {settings.data?.bank_instructions && <p className="whitespace-pre-line">{settings.data.bank_instructions}</p>}
          {settings.data && !settings.data.pix_key && !settings.data.bank_instructions && <p>Solicite os dados de pagamento à administração do PlaceHub.</p>}
          <p className="text-muted-foreground">A baixa ocorre após conferência do crédito pela plataforma.</p>
        </div>
        {pixCode && <div className="space-y-2">
          <p className="font-medium">QR Code da chave Pix</p>
          <PixQr code={pixCode} />
          <p className="text-muted-foreground">Este QR Code não inclui valor. Para pagar uma fatura, use o QR Code da própria fatura.</p>
        </div>}
      </CardContent>
    </Card>
  </div>
}
