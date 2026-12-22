import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Printer } from 'lucide-react'
import { useTenantPlanLimits } from '@/features/billing/api'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ErrorState } from '@/components/list-state'
import { StatTile } from '@/components/stat-tile'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useBrokers } from '@/features/brokers/api'
import { COMMISSION_STATUS_LABELS, COMMISSION_STATUS_VARIANT } from '@/features/commissions/labels'
import { LEAD_SOURCE_LABELS, LEAD_STATUS_LABELS, LEAD_STATUS_VARIANT } from '@/features/leads/labels'
import { INSTALLMENT_STATUS_LABELS, SALE_STATUS_LABELS, SALE_STATUS_VARIANT } from '@/features/sales/labels'
import { useTenantOutletContext } from '@/features/tenant/tenant-layout'
import { useReportData, useReportOverview, type ReportFilters, type ReportType } from './api'

const ALL = '__all__'

const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  sales: 'Vendas',
  commissions: 'Comissões',
  receipts: 'Recebimentos',
  brokers: 'Corretores',
  leads: 'Leads',
}

const COLUMN_LABELS: Record<string, string> = {
  id: 'ID', sold_at: 'Data da venda', status: 'Status', amount: 'Valor', brokerName: 'Corretor',
  clientName: 'Cliente', announcementTitle: 'Imóvel', sale_id: 'ID da venda', saleId: 'ID da venda',
  gross_amount: 'Comissão bruta', broker_amount: 'Comissão do corretor', agency_amount: 'Comissão da imobiliária',
  due_date: 'Vencimento', number: 'Parcela', received_at: 'Recebido em', broker_id: 'ID do corretor',
  name: 'Nome', creci: 'CRECI', leadsCount: 'Leads', convertedLeads: 'Leads convertidos',
  salesCount: 'Vendas', salesAmount: 'Valor vendido', commissionAmount: 'Comissões',
  created_at: 'Criado em', phone: 'Telefone', email: 'E-mail', source: 'Origem',
}

function exportReport(rows: object[], type: ReportType) {
  if (!rows.length) return
  const keys = Object.keys(rows[0])
  const escape = (value: unknown) => {
    const text = String(value ?? '')
    const safe = /^[\s]*[=+\-@]/.test(text) || /^[\t\r]/.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }
  const csv = [keys.map((key) => escape(COLUMN_LABELS[key] ?? key)).join(';'), ...rows.map((row) =>
    keys.map((key) => escape((row as Record<string, unknown>)[key])).join(';'))].join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `relatorio-${type}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function formatPrice(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDate(value: string | null) {
  if (!value) return '—'
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('pt-BR')
}

function formatDateTime(value: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

function defaultRange() {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  const toInput = (d: Date) => d.toISOString().slice(0, 10)
  return { startDate: toInput(start), endDate: toInput(end) }
}

export function ReportsPage() {
  const { tenant, profile } = useTenantOutletContext()
  const plan = useTenantPlanLimits(tenant.id)
  const basic = plan.data?.reports_level === 'basic'
  const isBroker = profile.role === 'broker'
  const { data: brokers } = useBrokers(isBroker || !plan.isSuccess || basic ? null : tenant.id)

  const [type, setType] = useState<ReportType>('sales')
  const [{ startDate, endDate }, setRange] = useState(defaultRange)
  const [brokerId, setBrokerId] = useState(ALL)
  const [status, setStatus] = useState(ALL)

  const filters: ReportFilters = useMemo(
    () => ({
      type,
      startDate,
      endDate,
      brokerId: basic || brokerId === ALL ? null : brokerId,
      status: basic || status === ALL ? null : status,
    }),
    [type, startDate, endDate, brokerId, status, basic],
  )

  const detail = useReportData(tenant.id, filters, plan.isSuccess && !basic)
  const overview = useReportOverview(tenant.id, filters, plan.isSuccess && basic)
  const { data: result, isLoading, isError, refetch } = basic ? overview : detail

  function handleTypeChange(value: ReportType) {
    setType(value)
    setStatus(ALL)
  }

  const statusOptions = basic ? null :
    type === 'sales'
      ? SALE_STATUS_LABELS
      : type === 'commissions'
        ? COMMISSION_STATUS_LABELS
        : type === 'receipts'
          ? INSTALLMENT_STATUS_LABELS
          : type === 'leads'
            ? LEAD_STATUS_LABELS
            : null

  if (plan.isLoading) return <Skeleton className="h-64 w-full" />
  if (plan.isError) return <ErrorState title="Não foi possível consultar o plano." onRetry={() => plan.refetch()} />

  return (
    <div className="flex flex-col gap-6">
      <Card className="print:hidden">
        <CardHeader>
          <CardTitle>Relatórios</CardTitle>
          {!basic && <CardAction className="flex gap-2">
            <Button variant="outline" disabled={!result?.rows.length} onClick={() => result && exportReport(result.rows, result.type)}>
              <Download className="size-4" /> Exportar CSV
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="size-4" /> Imprimir
            </Button>
          </CardAction>}
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>Tipo</Label>
              <Select value={type} onValueChange={(v) => handleTypeChange(v as ReportType)}>
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(REPORT_TYPE_LABELS) as ReportType[]).map((t) => (
                    <SelectItem key={t} value={t}>
                      {REPORT_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Início</Label>
              <Input
                type="date"
                className="w-40"
                value={startDate}
                onChange={(e) => setRange((r) => ({ ...r, startDate: e.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Fim</Label>
              <Input
                type="date"
                className="w-40"
                value={endDate}
                onChange={(e) => setRange((r) => ({ ...r, endDate: e.target.value }))}
              />
            </div>
            {!basic && !isBroker && (
              <div className="flex flex-col gap-1.5">
                <Label>Corretor</Label>
                <Select value={brokerId} onValueChange={setBrokerId}>
                  <SelectTrigger className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Todos os corretores</SelectItem>
                    {brokers?.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {statusOptions && (
              <div className="flex flex-col gap-1.5">
                <Label>Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Todos os status</SelectItem>
                    {Object.entries(statusOptions).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="hidden flex-col gap-1 print:flex">
        <h1 className="text-xl font-semibold">
          Relatório de {REPORT_TYPE_LABELS[type]} — {tenant.name}
        </h1>
        <p className="text-muted-foreground text-sm">
          {formatDate(startDate)} a {formatDate(endDate)}
        </p>
      </div>

      {isLoading && <Skeleton className="h-64 w-full" />}
      {isError && <ErrorState title="Não foi possível carregar o relatório." onRetry={() => refetch()} />}

      {result && (
        <>
          {basic && <p className="text-sm text-muted-foreground">Visão comercial geral do período. O detalhamento e a exportação estão disponíveis no plano com relatórios ampliados.</p>}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {result.summary.map((item) => (
              <StatTile key={item.label} label={item.label} value={item.value} format={item.format} />
            ))}
          </div>

          {!basic && <Card>
            <CardContent className="overflow-x-auto pt-6">
              {result.type === 'sales' && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Cliente / imóvel</TableHead>
                      <TableHead>Corretor</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.rows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-muted-foreground text-center">
                          Nenhuma venda encontrada.
                        </TableCell>
                      </TableRow>
                    )}
                    {result.rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{formatDate(row.sold_at)}</TableCell>
                        <TableCell>
                          <Link to={`/sales/${row.id}`} className="font-medium hover:underline print:no-underline">
                            {row.clientName}
                          </Link>
                          <div className="text-muted-foreground text-xs">{row.announcementTitle}</div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{row.brokerName}</TableCell>
                        <TableCell>
                          <Badge variant={SALE_STATUS_VARIANT[row.status]}>{SALE_STATUS_LABELS[row.status]}</Badge>
                        </TableCell>
                        <TableCell className="text-right">{formatPrice(row.amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              {result.type === 'commissions' && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Corretor</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Bruta</TableHead>
                      <TableHead className="text-right">Corretor</TableHead>
                      <TableHead className="text-right">Imobiliária</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.rows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-muted-foreground text-center">
                          Nenhuma comissão encontrada.
                        </TableCell>
                      </TableRow>
                    )}
                    {result.rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{formatDate(row.sold_at)}</TableCell>
                        <TableCell>
                          <Link
                            to={`/commissions/${row.id}`}
                            className="font-medium hover:underline print:no-underline"
                          >
                            {row.clientName}
                          </Link>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{row.brokerName}</TableCell>
                        <TableCell>
                          <Badge variant={COMMISSION_STATUS_VARIANT[row.status]}>
                            {COMMISSION_STATUS_LABELS[row.status]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">{formatPrice(row.gross_amount)}</TableCell>
                        <TableCell className="text-right">{formatPrice(row.broker_amount)}</TableCell>
                        <TableCell className="text-right">{formatPrice(row.agency_amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              {result.type === 'receipts' && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Vencimento</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Corretor</TableHead>
                      <TableHead>Parcela</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Recebido em</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.rows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-muted-foreground text-center">
                          Nenhum recebimento encontrado.
                        </TableCell>
                      </TableRow>
                    )}
                    {result.rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{formatDate(row.due_date)}</TableCell>
                        <TableCell>
                          <Link
                            to={`/sales/${row.saleId}`}
                            className="font-medium hover:underline print:no-underline"
                          >
                            {row.clientName}
                          </Link>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{row.brokerName}</TableCell>
                        <TableCell>{row.number}</TableCell>
                        <TableCell>{INSTALLMENT_STATUS_LABELS[row.status]}</TableCell>
                        <TableCell className="text-muted-foreground">{formatDateTime(row.received_at)}</TableCell>
                        <TableCell className="text-right">{formatPrice(row.amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              {result.type === 'brokers' && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Corretor</TableHead>
                      <TableHead>CRECI</TableHead>
                      <TableHead className="text-right">Leads</TableHead>
                      <TableHead className="text-right">Convertidos</TableHead>
                      <TableHead className="text-right">Vendas</TableHead>
                      <TableHead className="text-right">Valor vendido</TableHead>
                      <TableHead className="text-right">Comissão</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.rows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-muted-foreground text-center">
                          Nenhum corretor encontrado.
                        </TableCell>
                      </TableRow>
                    )}
                    {result.rows.map((row) => (
                      <TableRow key={row.broker_id}>
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell className="text-muted-foreground">{row.creci}</TableCell>
                        <TableCell className="text-right">{row.leadsCount}</TableCell>
                        <TableCell className="text-right">{row.convertedLeads}</TableCell>
                        <TableCell className="text-right">{row.salesCount}</TableCell>
                        <TableCell className="text-right">{formatPrice(row.salesAmount)}</TableCell>
                        <TableCell className="text-right">{formatPrice(row.commissionAmount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              {result.type === 'leads' && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Lead</TableHead>
                      <TableHead>Origem</TableHead>
                      <TableHead>Corretor</TableHead>
                      <TableHead>Anúncio</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.rows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-muted-foreground text-center">
                          Nenhum lead encontrado.
                        </TableCell>
                      </TableRow>
                    )}
                    {result.rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{formatDateTime(row.created_at)}</TableCell>
                        <TableCell>
                          <Link to={`/leads/${row.id}`} className="font-medium hover:underline print:no-underline">
                            {row.name}
                          </Link>
                          <div className="text-muted-foreground text-xs">{row.phone || row.email || '—'}</div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{LEAD_SOURCE_LABELS[row.source]}</TableCell>
                        <TableCell className="text-muted-foreground">{row.brokerName}</TableCell>
                        <TableCell className="text-muted-foreground">{row.announcementTitle}</TableCell>
                        <TableCell>
                          <Badge variant={LEAD_STATUS_VARIANT[row.status]}>{LEAD_STATUS_LABELS[row.status]}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>}
        </>
      )}
    </div>
  )
}
