import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Banknote,
  Building2,
  CalendarDays,
  Coins,
  Handshake,
  Percent,
  ReceiptText,
  Target,
  UserCheck,
  Users,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { PremiumStatTile as StatTile } from './premium-stat-tile'
import { DailyMessage } from './daily-message'
import { CommercialInsights } from './dashboard-insights'
import { comparison, previousPeriod } from './dashboard-insights-math'
import { useAnnouncements } from '@/features/announcements/api'
import { hasPermission, type Profile } from '@/features/auth/use-profile'
import { useDevelopments } from '@/features/developments/api'
import { useLeads } from '@/features/leads/api'
import { usePartners } from '@/features/partners/api'
import { useTenantUsers } from '@/features/tenant-users/api'
import { useTenantOutletContext } from '@/features/tenant/tenant-layout'
import {
  resolvePeriod,
  useBrokerRanking,
  useDashboardCommercialMetrics,
  useRecentActivity,
  useUpcomingContacts,
  type CommercialMetrics,
  type PeriodKey,
  type Period,
} from './dashboard-api'

function formatPrice(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

const PERIOD_OPTIONS: { key: PeriodKey; label: string }[] = [
  { key: 'current_month', label: 'Mês atual' },
  { key: 'previous_month', label: 'Mês anterior' },
  { key: 'current_year', label: 'Ano atual' },
  { key: 'custom', label: 'Personalizado' },
]


export function TenantDashboardPage() {
  const { tenant, profile } = useTenantOutletContext()
  const isBroker = profile.role === 'broker'

  const [periodKey, setPeriodKey] = useState<PeriodKey>('current_month')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const period = resolvePeriod(periodKey, customFrom, customTo)

  const { data: metrics, isLoading: metricsLoading, isError: metricsError } = useDashboardCommercialMetrics(tenant.id, period)
  const { data: previous } = useDashboardCommercialMetrics(tenant.id, previousPeriod(period))
  const { data: contacts } = useUpcomingContacts(tenant.id)
  const { data: activities } = useRecentActivity(tenant.id)
  const { data: ranking } = useBrokerRanking(tenant.id, period)
  const { data: leads } = useLeads(tenant.id)

  const leadName = (id: string) => leads?.find((l) => l.id === id)?.name ?? 'Lead'

  return (
    <div className="ws-dashboard">
      <section className="ws-dashboard-heading">
        <div>
          <div className="ws-eyebrow"><span /> Visão geral · {isBroker ? 'Corretor' : 'Gestão'}</div>
          <h1>{isBroker ? 'Meu painel' : 'Visão geral'}</h1>
          <p>{isBroker ? 'Acompanhe sua carteira e seus resultados comerciais.' : 'Acompanhe os resultados da operação imobiliária.'}</p>
        </div>
        <div className="ws-period">
          <label htmlFor="workspace-period" className="sr-only">Período</label>
          <select id="workspace-period" value={periodKey} onChange={(event) => setPeriodKey(event.target.value as PeriodKey)}>
            {PERIOD_OPTIONS.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
          </select>
          {periodKey === 'custom' ? <div className="ws-date-inputs">
            <Input aria-label="Data inicial" type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            <Input aria-label="Data final" type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
          </div> : <span><CalendarDays size={14} /> {period.label}</span>}
        </div>
      </section>
      <DailyMessage />
      {metricsLoading && (
        <div className="ws-stats-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="flex items-center gap-3">
                <Skeleton className="size-10 shrink-0 rounded-lg" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-6 w-16" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {metricsError && <Card><CardContent><p className="text-muted-foreground text-sm">Não foi possível carregar os indicadores comerciais.</p></CardContent></Card>}
      {metrics && (isBroker ? <BrokerOverview metrics={metrics} previous={previous} tenantId={tenant.id} profile={profile} period={period} /> : <ManagementOverview metrics={metrics} previous={previous} tenantId={tenant.id} profile={profile} period={period} />)}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="h-full">
          <CardHeader>
            <CardTitle className="text-base">Próximos contatos</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {(['overdue', 'today', 'upcoming'] as const).map((group) => {
              const label = { overdue: 'Atrasados', today: 'Hoje', upcoming: 'Em breve' }[group]
              const variant = group === 'overdue' ? 'destructive' : group === 'today' ? 'default' : 'outline'
              const items = contacts?.[group] ?? []
              if (items.length === 0) return null
              return (
                <div key={group} className="flex flex-col gap-1.5">
                  <Badge variant={variant} className="w-fit">
                    {label} ({items.length})
                  </Badge>
                  {items.slice(0, 5).map((item) => (
                    <Link
                      key={item.id}
                      to={`/negotiations/${item.id}`}
                      className="hover:bg-accent/70 flex items-center justify-between rounded-lg px-2 py-2 text-sm transition-colors"
                    >
                      <span>{leadName(item.lead_id)}</span>
                      <span className="text-muted-foreground text-xs">{formatDateTime(item.next_contact_at)}</span>
                    </Link>
                  ))}
                </div>
              )
            })}
            {contacts && contacts.overdue.length === 0 && contacts.today.length === 0 && contacts.upcoming.length === 0 && (
              <p className="text-muted-foreground text-sm">Nenhum contato agendado pros próximos dias.</p>
            )}
          </CardContent>
        </Card>

        <Card className="h-full">
          <CardHeader>
            <CardTitle className="text-base">Atividades recentes</CardTitle>
          </CardHeader>
          <CardContent>
            {!activities || activities.length === 0 ? (
              <p className="text-muted-foreground text-sm">Nenhuma atividade recente.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {activities.map((activity, idx) => (
                  <li key={idx}>
                    <Link to={activity.route} className="hover:bg-accent/70 flex flex-col rounded-lg px-2 py-2 transition-colors">
                      <span className="text-sm font-medium">{activity.title}</span>
                      <span className="text-muted-foreground text-xs">
                        {activity.description} · {formatDateTime(activity.when)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {!isBroker && ranking && ranking.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ranking de corretores</CardTitle>
          </CardHeader>
          <CardContent>
            {ranking.every((r) => r.salesAmount === 0) ? (
              <p className="text-muted-foreground text-sm">Nenhuma venda no período.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ranking} layout="vertical" margin={{ left: 24 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tickFormatter={(v) => formatPrice(v)} fontSize={12} />
                    <YAxis type="category" dataKey="name" width={140} fontSize={12} />
                    <Tooltip formatter={(v) => formatPrice(Number(v))} />
                    <Bar dataKey="salesAmount" fill="var(--color-chart-1)" radius={4} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function BrokerOverview({ metrics, previous, tenantId, profile, period }: { metrics: CommercialMetrics; previous?: CommercialMetrics; tenantId: string; profile: Profile; period: Period }) {
  return (
    <>
    <div className="ws-stats-grid">
      <StatTile label="Leads" value={metrics.totalLeads} icon={Users} accent="chart-1" hint={`${metrics.leadConversion}% convertidos`} comparison={previous && comparison(metrics.totalLeads, previous.totalLeads)} />
      <StatTile label="Negociações ativas" value={metrics.activeNegotiations} icon={Handshake} accent="chart-2" />
      <StatTile
        label="Propostas"
        value={metrics.totalProposals}
        icon={ReceiptText}
        accent="chart-3"
        hint={`${metrics.proposalConversion}% aceitas`}
      />
      <StatTile label="Vendas" value={metrics.salesCount} icon={Building2} accent="chart-4" hint={formatPrice(metrics.salesAmount)} comparison={previous && comparison(metrics.salesCount, previous.salesCount)} />
      <StatTile label="Sua comissão" value={metrics.commissionBroker} format="money" icon={Coins} accent="chart-5" comparison={previous && comparison(metrics.commissionBroker, previous.commissionBroker)} />
    </div>
    <CommercialInsights tenantId={tenantId} profile={profile} period={period} metrics={metrics} />
    </>
  )
}

function ManagementOverview({
  metrics,
  previous,
  tenantId,
  profile,
  period,
}: {
  metrics: CommercialMetrics
  previous?: CommercialMetrics
  tenantId: string
  profile: Profile
  period: Period
}) {
  const { data: announcements } = useAnnouncements(hasPermission(profile, 'announcements') ? tenantId : null)
  const { data: developments } = useDevelopments(hasPermission(profile, 'developments') ? tenantId : null)
  const { data: partners } = usePartners(hasPermission(profile, 'partners') ? tenantId : null)
  const { data: users } = useTenantUsers(hasPermission(profile, 'users') ? tenantId : null)

  const ticketMedio = metrics.salesCount > 0 ? metrics.salesAmount / metrics.salesCount : 0

  const catalogTiles = [
    hasPermission(profile, 'announcements') && { title: 'Anúncios', count: announcements?.length, to: '/announcements', icon: Building2 },
    hasPermission(profile, 'developments') && { title: 'Empreendimentos', count: developments?.length, to: '/developments', icon: Target },
    hasPermission(profile, 'partners') && { title: 'Parceiros', count: partners?.length, to: '/partners', icon: Handshake },
    hasPermission(profile, 'users') && {
      title: 'Usuários ativos',
      count: users?.filter((u) => u.is_active).length,
      to: '/users',
      icon: UserCheck,
    },
  ].filter((c): c is { title: string; count: number | undefined; to: string; icon: typeof Building2 } => !!c)

  return (
    <>
      <div className="ws-stats-grid">
        <StatTile label="Volume vendido" value={metrics.salesAmount} format="money" icon={Banknote} accent="chart-1" comparison={previous && comparison(metrics.salesAmount, previous.salesAmount)} />
        <StatTile label="Comissão total" value={metrics.commissionGross} format="money" icon={Coins} accent="chart-2" comparison={previous && comparison(metrics.commissionGross, previous.commissionGross)} />
        <StatTile label="Ticket médio" value={ticketMedio} format="money" icon={ReceiptText} accent="chart-3" comparison={previous && comparison(ticketMedio, previous.salesCount ? previous.salesAmount / previous.salesCount : 0)} />
        <StatTile label="Taxa de conversão" value={`${metrics.leadConversion}%`} icon={Percent} accent="chart-4" hint="lead → venda" comparison={previous && comparison(metrics.leadConversion, previous.leadConversion, true)} />
      </div>

      <CommercialInsights tenantId={tenantId} profile={profile} period={period} metrics={metrics} />

      {catalogTiles.length > 0 && (
        <div className="ws-catalog-grid">
          {catalogTiles.map((tile) => (
            <StatTile key={tile.title} label={tile.title} value={tile.count ?? '—'} icon={tile.icon} accent="chart-5" to={tile.to} size="sm" />
          ))}
        </div>
      )}
    </>
  )
}
