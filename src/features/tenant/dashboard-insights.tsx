import { useQuery } from '@tanstack/react-query'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { supabase } from '@/lib/supabase'
import { hasPermission, type Profile } from '@/features/auth/use-profile'
import type { CommercialMetrics, Period } from './dashboard-api'
import { localDate, salesTrend, trendStart, type SalePoint } from './dashboard-insights-math'

const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const compactMoney = (value: number) => 'R$ ' + Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(value)

function useSalesTrend(tenantId: string, profileId: string, end: Date, enabled: boolean) {
  const endDate = localDate(end)
  const startDate = localDate(trendStart(end))
  return useQuery({
    queryKey: ['dashboard-sales-trend', tenantId, profileId, startDate, endDate],
    enabled,
    queryFn: async () => {
      const rows: SalePoint[] = []
      const pageSize = 1000
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await supabase.from('sales').select('id, sold_at, amount')
          .eq('tenant_id', tenantId).eq('status', 'completed')
          .gte('sold_at', startDate).lte('sold_at', endDate)
          .order('sold_at').order('id').range(offset, offset + pageSize - 1)
        if (error) throw error
        rows.push(...data)
        if (data.length < pageSize) break
      }
      return salesTrend(end, rows)
    },
  })
}

export function CommercialInsights({ tenantId, profile, period, metrics }: {
  tenantId: string; profile: Profile; period: Period; metrics: CommercialMetrics
}) {
  const end = new Date(Math.min(period.end.getTime(), Date.now()))
  const canSeeSales = hasPermission(profile, 'sales')
  const trend = useSalesTrend(tenantId, profile.id, end, canSeeSales)
  const stages = [
    { label: 'Leads', count: metrics.totalLeads, permission: 'leads' },
    { label: 'Negociações', count: metrics.totalNegotiations, permission: 'negotiations' },
    { label: 'Propostas', count: metrics.totalProposals, permission: 'proposals' },
    { label: 'Vendas', count: metrics.salesCount, permission: 'sales' },
  ].filter((stage) => hasPermission(profile, stage.permission))
  const max = Math.max(1, ...stages.map((stage) => stage.count))
  const hasMovement = trend.data?.some((point) => point.count > 0)

  return <div className={'ws-insights-grid' + (!canSeeSales ? ' ws-insights-single' : '')}>
    {canSeeSales && <Card className="ws-trend-card">
      <CardHeader>
        <CardTitle>Evolução comercial</CardTitle>
        <p className="ws-insight-caption">Vendas concluídas · últimos 6 meses até {end.toLocaleDateString('pt-BR')}</p>
      </CardHeader>
      <CardContent>
        {trend.isPending ? <p className="ws-insight-empty">Carregando evolução comercial…</p>
          : trend.isError ? <p className="ws-insight-empty">Não foi possível carregar a evolução. <button type="button" onClick={() => void trend.refetch()}>Tentar novamente</button></p>
          : <>
            <div className="ws-chart-legend"><span><i /> Volume vendido</span><span><i /> Vendas</span></div>
            <div className="ws-trend-chart" role="img" aria-label="Evolução mensal do volume vendido e da quantidade de vendas">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend.data} margin={{ top: 12, right: 2, bottom: 4, left: 0 }}>
                  <CartesianGrid stroke="var(--ws-line)" strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--ws-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="amount" tickFormatter={compactMoney} width={70} tick={{ fontSize: 11, fill: 'var(--ws-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="count" orientation="right" allowDecimals={false} width={27} tick={{ fontSize: 11, fill: 'var(--ws-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: 'var(--ws-surface)', border: '1px solid var(--ws-line)', borderRadius: 10 }} formatter={(value, name) => name === 'Volume vendido' ? money(Number(value)) : Number(value).toLocaleString('pt-BR')} />
                  <Line yAxisId="amount" type="monotone" dataKey="amount" name="Volume vendido" stroke="#557aa8" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line yAxisId="count" type="monotone" dataKey="count" name="Vendas" stroke="#b99550" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            {!hasMovement && <p className="ws-insight-caption">Nenhuma venda concluída neste intervalo.</p>}
          </>}
      </CardContent>
    </Card>}
    {stages.length > 0 && <Card>
      <CardHeader><CardTitle>Funil comercial</CardTitle><p className="ws-insight-caption">Volume por etapa no período selecionado</p></CardHeader>
      <CardContent className="ws-funnel">
        {stages.map((stage) => <div className="ws-funnel-stage" key={stage.label}>
          <div><span>{stage.label}</span><strong>{stage.count.toLocaleString('pt-BR')}</strong></div>
          <div className="ws-funnel-track"><span style={{ width: (stage.count / max * 100) + '%' }} /></div>
        </div>)}
        <p className="ws-insight-caption">Cada etapa considera seus próprios registros no período.</p>
      </CardContent>
    </Card>}
  </div>
}
