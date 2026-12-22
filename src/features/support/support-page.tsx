import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LifeBuoy, MessageSquare, Plus, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ErrorState } from '@/components/list-state'
import { supabase } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'

type Ticket = { id: string; tenant_id: string; subject: string; priority: boolean; status: 'open' | 'in_progress' | 'resolved'; created_at: string; tenants?: { name: string } | null }
type Message = { id: string; author_role: 'tenant' | 'platform'; body: string; created_at: string }
const statuses = { open: 'Aberto', in_progress: 'Em atendimento', resolved: 'Resolvido' }
const date = (value: string) => new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

function SupportLoadError({ error, platform, onRetry }: { error: unknown; platform: boolean; onRetry: () => void }) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : null
  if (code === 'PGRST205' || code === '42P01') {
    return <div role="alert" className="space-y-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-4 text-sm">
      <p className="font-medium">O suporte ainda não está disponível neste ambiente.</p>
      <p className="text-muted-foreground">{platform
        ? 'Atualize o banco com a migration de suporte prioritário para habilitar a fila de chamados.'
        : 'A administração da PlaceHub precisa concluir a atualização do serviço.'}</p>
      <Button type="button" size="sm" variant="outline" onClick={onRetry}>Tentar novamente</Button>
    </div>
  }
  return <ErrorState title="Não foi possível carregar os chamados." onRetry={onRetry} />
}

export function SupportPage({ platform = false, tenantId }: { platform?: boolean; tenantId?: string }) {
  const client = useQueryClient()
  const [selected, setSelected] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [reply, setReply] = useState('')
  const [filter, setFilter] = useState('active')
  const tickets = useQuery({
    queryKey: ['support', platform ? 'platform' : tenantId],
    queryFn: async (): Promise<Ticket[]> => {
      let query = supabase.from('support_tickets').select(platform ? '*, tenants(name)' : '*')
      if (!platform && tenantId) query = query.eq('tenant_id', tenantId)
      const { data, error } = await query.order('priority', { ascending: false }).order('created_at', { ascending: true })
      if (error) throw error
      return data as unknown as Ticket[]
    },
    enabled: platform || !!tenantId,
  })
  const messages = useQuery({
    queryKey: ['support', 'messages', selected],
    enabled: !!selected,
    queryFn: async (): Promise<Message[]> => {
      const { data, error } = await supabase.from('support_messages').select('*').eq('ticket_id', selected!).order('created_at')
      if (error) throw error
      return data as Message[]
    },
  })
  const action = useMutation({
    mutationFn: async ({ name, args }: { name: string; args: Record<string, unknown> }) => {
      const { data, error } = await supabase.rpc(name, args)
      if (error) throw error
      return data as unknown
    },
    onSuccess: () => { void client.invalidateQueries({ queryKey: ['support'] }) },
    onError: (error) => toast.error(errorMessage(error)),
  })
  const ticket = tickets.data?.find((item) => item.id === selected)
  const visible = tickets.data?.filter((item) => filter === 'all' || (filter === 'active' ? item.status !== 'resolved' : item.status === 'resolved'))
  async function create() {
    try {
      const id = await action.mutateAsync({ name: 'support_create_ticket', args: { p_subject: subject, p_body: body } })
      setCreating(false); setSubject(''); setBody(''); setFilter('active'); setSelected(String(id))
      toast.success('Chamado aberto.')
    } catch { /* A mensagem é exibida pela operação. */ }
  }
  async function send() {
    if (!selected) return
    try {
      await action.mutateAsync({ name: 'support_reply', args: { p_ticket: selected, p_body: reply } })
      setReply('')
    } catch { /* A mensagem é exibida pela operação. */ }
  }
  return <section className="space-y-5">
    <header className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 to-emerald-500/10 p-5">
      <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground"><LifeBuoy size={23} /></span>
      <div className="flex-1"><h1 className="text-xl font-semibold">Suporte PlaceHub</h1>
        <p className="text-sm text-muted-foreground">{platform ? 'Fila de chamados das imobiliárias, com prioridade por plano.' : 'Abra chamados e acompanhe as respostas da PlaceHub.'}</p></div>
      {!platform && <Button onClick={() => setCreating(true)}><Plus size={16} /> Abrir chamado</Button>}
    </header>
    <Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
      <SelectContent><SelectItem value="active">Em aberto</SelectItem><SelectItem value="resolved">Resolvidos</SelectItem><SelectItem value="all">Todos</SelectItem></SelectContent>
    </Select>
    {tickets.isLoading && <p>Carregando chamados…</p>}
    {tickets.isError && <SupportLoadError error={tickets.error} platform={platform} onRetry={() => void tickets.refetch()} />}
    {visible?.length === 0 && <p className="rounded-xl border p-5 text-sm">Nenhum chamado nesta lista.</p>}
    {visible?.map((item) => <Card key={item.id}><CardContent className="flex flex-wrap items-center gap-3 pt-5">
      <MessageSquare className="text-primary" size={20} />
      <div className="min-w-0 flex-1"><p className="font-semibold">{item.subject}</p>
        <p className="text-sm text-muted-foreground">{platform && (item.tenants?.name ?? 'Imobiliária') + ' · '}{date(item.created_at)}</p></div>
      {item.priority && <Badge>Prioritário</Badge>}<Badge variant="outline">{statuses[item.status]}</Badge>
      <Button variant="outline" onClick={() => { setReply(''); setSelected(item.id) }}>Ver chamado</Button>
    </CardContent></Card>)}
    <Dialog open={creating} onOpenChange={setCreating}><DialogContent>
      <DialogHeader><DialogTitle>Abrir chamado</DialogTitle></DialogHeader>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void create() }}>
        <label className="block space-y-1 text-sm">Assunto<Input value={subject} onChange={(e) => setSubject(e.target.value)} minLength={3} maxLength={160} required /></label>
        <label className="block space-y-1 text-sm">Mensagem<Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} required /></label>
        <Button disabled={action.isPending}>Enviar chamado</Button>
      </form>
    </DialogContent></Dialog>
    <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null) }}><DialogContent className="sm:max-w-xl">
      <DialogHeader><DialogTitle>{ticket?.subject ?? 'Chamado'}</DialogTitle></DialogHeader>
      {ticket && platform && <Select value={ticket.status} onValueChange={(value) => {
        action.mutate({ name: 'support_set_status', args: { p_ticket: ticket.id, p_status: value } })
      }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
        {Object.entries(statuses).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}
      </SelectContent></Select>}
      {messages.isLoading && <p>Carregando mensagens…</p>}
      {messages.isError && <SupportLoadError error={messages.error} platform={platform} onRetry={() => void messages.refetch()} />}
      <div className="max-h-72 space-y-2 overflow-y-auto">
        {messages.data?.map((message) => <div key={message.id} className="rounded-xl border bg-muted/30 p-3">
          <p className="text-xs text-muted-foreground">{message.author_role === 'platform' ? 'PlaceHub' : 'Imobiliária'} · {date(message.created_at)}</p>
          <p className="whitespace-pre-wrap text-sm">{message.body}</p>
        </div>)}
      </div>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void send() }}>
        <label className="block space-y-1 text-sm">Resposta<Textarea value={reply} onChange={(e) => setReply(e.target.value)} maxLength={5000} required /></label>
        <Button disabled={action.isPending || !reply.trim()}><Send size={16} /> Enviar resposta</Button>
      </form>
    </DialogContent></Dialog>
  </section>
}
