import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Copy, Link2, MousePointerClick, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ErrorState } from '@/components/list-state'
import { usePublicAnnouncements } from '@/features/announcements/api'
import { useTenantOutletContext } from '@/features/tenant/tenant-layout'
import { tenantPortalUrl } from '@/lib/subdomain'
import { supabase } from '@/lib/supabase'
import { UTM_KEYS, type Campaign } from './capture'

type Summary = { campaign: Campaign; interest_count: number; lead_count: number; whatsapp_count: number }
const labels: Record<(typeof UTM_KEYS)[number], string> = {
  utm_source: 'Origem', utm_medium: 'Meio', utm_campaign: 'Campanha', utm_content: 'Conteúdo', utm_term: 'Termo',
}
export function CampaignLabel({ campaign }: { campaign: Campaign | null | undefined }) {
  const entries = UTM_KEYS.filter((key) => campaign?.[key])
  if (!entries.length) return <span className="text-muted-foreground">Direto / sem campanha</span>
  return <span>{entries.map((key) => labels[key] + ': ' + campaign![key]).join(' · ')}</span>
}

export function CampaignsPanel() {
  const { tenant } = useTenantOutletContext()
  const [days, setDays] = useState('30')
  const [destination, setDestination] = useState('home')
  const [fields, setFields] = useState<Campaign>({})
  const [generated, setGenerated] = useState('')
  const { data: announcements } = usePublicAnnouncements(tenant.id)
  const summary = useQuery({
    queryKey: ['capture-summary', tenant.id, days],
    queryFn: async (): Promise<Summary[]> => {
      const since = new Date(Date.now() - Number(days) * 86400000).toISOString()
      const { data, error } = await supabase.rpc('tenant_capture_summary', { p_since: since })
      if (error) throw error
      return data as Summary[]
    },
  })
  const totals = useMemo(() => (summary.data ?? []).reduce((a, b) => ({
    interests: a.interests + Number(b.interest_count), clicks: a.clicks + Number(b.whatsapp_count),
  }), { interests: 0, clicks: 0 }), [summary.data])
  function generate(e: React.FormEvent) {
    e.preventDefault()
    const base = tenantPortalUrl(tenant)
    const item = announcements?.find((a) => a.id === destination)
    if (!base || (destination !== 'home' && !item)) { toast.error('Destino indisponível.'); return }
    const url = new URL(base)
    if (item) url.pathname = '/anuncios/' + encodeURIComponent(item.slug)
    for (const key of UTM_KEYS) if (fields[key]?.trim()) url.searchParams.set(key, fields[key]!.trim())
    setGenerated(url.toString())
  }
  async function copy() {
    try { await navigator.clipboard.writeText(generated); toast.success('Link copiado.') }
    catch { toast.error('Selecione e copie o link exibido.') }
  }
  return <div className="space-y-5">
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Link2 size={19} /> Gerador de links de campanha</CardTitle></CardHeader>
      <CardContent>
        <form className="space-y-3" onSubmit={generate}>
          <label className="block space-y-1 text-sm">Destino
            <Select value={destination} onValueChange={(v) => { setDestination(v); setGenerated('') }}>
              <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
                <SelectItem value="home">Página inicial do portal</SelectItem>
                {announcements?.map((a) => <SelectItem key={a.id} value={a.id}>{a.title}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            {UTM_KEYS.map((key, i) => <label key={key} className="space-y-1 text-sm">
              {labels[key]} {i < 3 ? '*' : '(opcional)'}
              <Input value={fields[key] ?? ''} required={i < 3} maxLength={120}
                placeholder={['instagram', 'cpc', 'lancamento', 'banner-a', 'apartamento'][i]}
                onChange={(e) => { setFields((old) => ({ ...old, [key]: e.target.value })); setGenerated('') }} />
            </label>)}
          </div>
          <Button>Gerar link</Button>
        </form>
        {generated && <div className="mt-3 flex gap-2"><Input aria-label="Link gerado" value={generated} readOnly onFocus={(e) => e.target.select()} />
          <Button variant="outline" onClick={() => void copy()}><Copy size={16} /> Copiar</Button></div>}
      </CardContent>
    </Card>
    <Card><CardHeader><CardTitle>Resultados por campanha</CardTitle></CardHeader><CardContent className="space-y-4">
      <Select value={days} onValueChange={setDays}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
        <SelectContent>{['7','30','90'].map((d) => <SelectItem key={d} value={d}>Últimos {d} dias</SelectItem>)}</SelectContent></Select>
      <div className="flex flex-wrap gap-3">
        <span className="flex items-center gap-2 rounded-lg border p-3"><Users size={17} /> {totals.interests} interesses</span>
        <span className="flex items-center gap-2 rounded-lg border p-3"><MousePointerClick size={17} /> {totals.clicks} cliques no WhatsApp</span>
      </div>
      {summary.isLoading && <p>Carregando resultados…</p>}
      {summary.isError && <ErrorState onRetry={() => void summary.refetch()} />}
      {summary.data?.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma atividade no período.</p>}
      {summary.data?.map((row) => <div key={JSON.stringify(row.campaign)} className="rounded-xl border p-3 text-sm">
        <p className="font-medium"><CampaignLabel campaign={row.campaign} /></p>
        <p className="text-muted-foreground">{row.interest_count} interesses · {row.lead_count} leads distintos · {row.whatsapp_count} cliques</p>
      </div>)}
    </CardContent></Card>
  </div>
}

type InterestEvent = { id: string; campaign: Campaign; message: string | null; created_at: string }
export function LeadCaptureHistory({ leadId, campaign }: { leadId: string; campaign: Campaign | null }) {
  const events = useQuery({
    queryKey: ['lead-capture-history', leadId],
    queryFn: async (): Promise<InterestEvent[]> => {
      const { data, error } = await supabase.from('portal_capture_events').select('id,campaign,message,created_at')
        .eq('lead_id', leadId).eq('kind', 'interest').order('created_at', { ascending: false })
      if (error) throw error
      return data as InterestEvent[]
    },
  })
  if (!events.data?.length && !campaign) return null
  return <Card><CardHeader><CardTitle className="text-base">Origem e interesses no portal</CardTitle></CardHeader>
    <CardContent className="space-y-3 text-sm">
      <p><strong>Campanha inicial</strong> · <CampaignLabel campaign={campaign} /></p>
      {events.isError && <ErrorState onRetry={() => void events.refetch()} />}
      {events.data?.map((event) => <div key={event.id} className="rounded-lg border p-3">
        <p className="text-muted-foreground">{new Date(event.created_at).toLocaleString('pt-BR')} · <CampaignLabel campaign={event.campaign} /></p>
        {event.message && <p className="whitespace-pre-wrap">{event.message}</p>}
      </div>)}
    </CardContent>
  </Card>
}
