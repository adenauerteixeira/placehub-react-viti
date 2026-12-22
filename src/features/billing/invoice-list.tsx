import { useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/list-state'
import { Skeleton } from '@/components/ui/skeleton'
import { useBillingInvoices, type BillingFilter, type BillingTenant } from './api'
import { formatBillingDate, formatReais, invoiceLabel, invoicePixCode, type BillingInvoice, type PaymentSettings } from './billing-utils'

export function InvoiceList({ tenantId, platform = false, tenants = [], settings = null, onSelect }: {
  tenantId?: string; platform?: boolean; tenants?: BillingTenant[]; settings?: PaymentSettings | null
  onSelect?: (invoice: BillingInvoice) => void
}) {
  const [page, setPage] = useState(0)
  const [filter, setFilter] = useState<BillingFilter>('all')
  const query = useBillingInvoices(page, filter, tenantId, platform)
  const names = new Map(tenants.map((tenant) => [tenant.id, tenant.name]))

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code)
      toast.success('Pix copiado.')
    } catch {
      toast.error('Selecione e copie o código no campo Pix.')
    }
  }

  return <Card>
    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
      <CardTitle>Cobranças</CardTitle>
      <label className="text-sm">Situação{' '}
        <select className="rounded-lg border bg-background px-3 py-2" value={filter}
          onChange={(e) => { setFilter(e.target.value as BillingFilter); setPage(0) }}>
          <option value="all">Todas</option><option value="open">Em aberto</option>
          <option value="overdue">Vencidas</option><option value="paid">Recebidas</option>
          <option value="cancelled">Canceladas</option>
        </select>
      </label>
    </CardHeader>
    <CardContent>
      {query.isLoading && <Skeleton className="h-28 w-full" />}
      {query.isError && <ErrorState onRetry={() => void query.refetch()} />}
      {query.data && (query.data.rows.length === 0 ? <EmptyState title="Nenhuma cobrança encontrada" /> :
        <div className="space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground"><tr>
                {platform && <th className="p-2">Imobiliária</th>}
                <th className="p-2">Plano</th><th className="p-2">Vencimento</th>
                <th className="p-2">Valor</th><th className="p-2">Situação</th>{platform && <th className="p-2">Ação</th>}
              </tr></thead>
              <tbody>{query.data.rows.map((invoice) => {
                const status = invoiceLabel(invoice)
                return <tr key={invoice.id} className="border-t">
                  {platform && <td className="p-2">{names.get(invoice.tenant_id) ?? invoice.tenant_id}</td>}
                  <td className="p-2">{invoice.plan_name}
                    {invoice.adjustment_description && <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">{invoice.adjustment_description}</p>}
                  </td><td className="p-2">{formatBillingDate(invoice.due_date)}</td>
                  <td className="whitespace-nowrap p-2">{formatReais(invoice.amount_cents)}</td>
                  <td className="p-2"><Badge variant={status === 'Vencida' ? 'destructive' : 'secondary'}>{status}</Badge></td>
                  {platform && <td className="p-2"><Button size="sm" variant="outline" onClick={() => onSelect?.(invoice)}>Abrir</Button></td>}
                </tr>
              })}</tbody>
            </table>
          </div>
          {!platform && query.data.rows.map((invoice) => {
            const code = invoicePixCode(invoice, settings)
            if (!code) return null
            return <details key={invoice.id} className="rounded-lg border p-3">
              <summary className="cursor-pointer font-medium">Pix · {formatBillingDate(invoice.due_date)} · {formatReais(invoice.amount_cents)}</summary>
              <p className="my-2 text-sm text-muted-foreground">Confira o beneficiário no aplicativo do banco.</p>
              <textarea readOnly value={code} aria-label="Pix copia e cola" className="w-full rounded border p-2 text-xs" onFocus={(e) => e.target.select()} />
              <Button size="sm" className="mt-2" onClick={() => void copy(code)}>Copiar Pix</Button>
            </details>
          })}
        </div>)}
      {query.data && query.data.count > 20 && <div className="mt-4 flex items-center justify-end gap-3">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</Button>
        <span className="text-sm">Página {page + 1}</span>
        <Button variant="outline" size="sm" disabled={(page + 1) * 20 >= query.data.count} onClick={() => setPage(page + 1)}>Próxima</Button>
      </div>}
    </CardContent>
  </Card>
}
