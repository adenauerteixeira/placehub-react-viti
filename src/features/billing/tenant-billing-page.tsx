import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useTenantOutletContext } from '@/features/tenant/tenant-layout'
import { useBillingSettings } from './api'
import { InvoiceList } from './invoice-list'
import { ErrorState } from '@/components/list-state'

export function TenantBillingPage() {
  const { tenant } = useTenantOutletContext()
  const settings = useBillingSettings()
  return <div className="flex flex-col gap-5">
    <Card><CardHeader><CardTitle>Dados para pagamento</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm">
        {settings.isError && <ErrorState onRetry={() => void settings.refetch()} />}
        {settings.data?.beneficiary && <p>Beneficiário · {settings.data.beneficiary}</p>}
        {settings.data?.pix_key && <p>Chave Pix · {settings.data.pix_key}</p>}
        {settings.data?.bank_instructions && <p className="whitespace-pre-line">{settings.data.bank_instructions}</p>}
        {settings.data && !settings.data.pix_key && !settings.data.bank_instructions && <p>Solicite os dados de pagamento à administração do PlaceHub.</p>}
        <p className="text-muted-foreground">A baixa ocorre após conferência do crédito pela plataforma.</p>
      </CardContent>
    </Card>
    <InvoiceList tenantId={tenant.id} settings={settings.data ?? null} />
  </div>
}
