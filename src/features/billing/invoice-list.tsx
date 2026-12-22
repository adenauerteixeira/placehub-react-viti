import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/list-state'
import { Skeleton } from '@/components/ui/skeleton'
import { useBillingInvoices, type BillingFilter, type BillingTenant } from './api'
import { formatBillingDate, formatReais, invoiceLabel, type BillingInvoice } from './billing-utils'
import { openPaymentReceipt, usePaymentReceipts, usePendingReceipts } from './payment-api'

export function InvoiceList({ tenantId, platform = false, tenants = [], initialFilter = 'all', onSelect }: {
  tenantId?: string; platform?: boolean; tenants?: BillingTenant[]; initialFilter?: BillingFilter
  onSelect?: (invoice: BillingInvoice) => void
}) {
  const [page, setPage] = useState(0)
  const [filter, setFilter] = useState<BillingFilter>(initialFilter)
  const query = useBillingInvoices(page, filter, tenantId, platform)
  const pendingReceipts = usePendingReceipts(platform)
  const receipts = usePaymentReceipts(tenantId)
  const names = new Map(tenants.map((tenant) => [tenant.id, tenant.name]))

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
                  <td className="p-2"><Badge variant={status === 'Vencida' ? 'destructive' : 'secondary'}>{status}</Badge>
                    {platform && pendingReceipts.data?.includes(invoice.id) && <Badge className="ml-1" variant="outline">Comprovante recebido</Badge>}
                    {!platform && receipts.data?.filter((receipt) => receipt.invoice_id === invoice.id).map((receipt) =>
                      <div key={receipt.id} className="mt-1 text-xs">
                        Comprovante · {receipt.status === 'accepted' ? 'Aceito' : receipt.status === 'rejected' ? 'Recusado' : 'Em análise'}{' '}
                        <button type="button" className="underline" onClick={() => void openPaymentReceipt(receipt.object_path)}>Ver</button>
                      </div>)}
                  </td>
                  {platform && <td className="p-2"><Button size="sm" variant="outline" onClick={() => onSelect?.(invoice)}>Abrir</Button></td>}
                </tr>
              })}</tbody>
            </table>
          </div>
        </div>)}
      {query.data && query.data.count > 20 && <div className="mt-4 flex items-center justify-end gap-3">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</Button>
        <span className="text-sm">Página {page + 1}</span>
        <Button variant="outline" size="sm" disabled={(page + 1) * 20 >= query.data.count} onClick={() => setPage(page + 1)}>Próxima</Button>
      </div>}
    </CardContent>
  </Card>
}
