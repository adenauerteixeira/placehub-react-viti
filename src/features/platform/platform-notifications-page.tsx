import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, FileCheck2, ReceiptText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/list-state'
import { formatBillingDate, formatReais } from '@/features/billing/billing-utils'
import { usePlatformNotificationCount, usePlatformNotifications, useReadPlatformNotification, type PlatformPaymentNotification } from './platform-notifications-api'

export function PlatformNotificationsPage() {
  const notifications = usePlatformNotifications()
  const count = usePlatformNotificationCount()
  const read = useReadPlatformNotification()
  const navigate = useNavigate()
  async function open(item: PlatformPaymentNotification) {
    try {
      if (!item.read_at) await read.mutateAsync(item.event_id)
      if (item.invoice_id) navigate('/cobrancas?aba=cobrancas&fatura=' + encodeURIComponent(item.invoice_id))
    } catch { /* A operação informa a falha. */ }
  }
  return <section className="space-y-5">
    <header className="rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 to-emerald-500/10 p-5 backdrop-blur-xl">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground"><Bell size={23} /></span>
        <div><p className="text-xs text-muted-foreground">Console PlaceHub</p><h1 className="text-xl font-bold">Notificações</h1></div>
        <span className="ml-auto rounded-full border border-primary/30 px-3 py-1 text-xs">{count.data ?? 0} não lidas</span>
      </div>
      <p className="text-sm text-muted-foreground">Comprovantes enviados pelas imobiliárias e recebimentos confirmados pela PlaceHub.</p>
    </header>
    <div className="flex justify-end">
      <Button variant="outline" disabled={read.isPending || !count.data} onClick={() => read.mutate(null)}>
        <CheckCheck size={17} /> Marcar todas como lidas
      </Button>
    </div>
    {notifications.isLoading && <p className="text-sm">Carregando notificações…</p>}
    {notifications.isError && <ErrorState onRetry={() => void notifications.refetch()} />}
    {notifications.data?.length === 0 && <p className="rounded-xl border p-5 text-sm">Nenhuma notificação de pagamento.</p>}
    <div className="space-y-3">
      {notifications.data?.map((item) => {
        const Icon = item.action === 'receipt_submitted' ? ReceiptText : FileCheck2
        return <article key={item.event_id} className={'flex flex-wrap items-center gap-3 rounded-xl border p-4 ' + (item.read_at ? 'bg-card' : 'border-primary/50 bg-primary/5')}>
          <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary"><Icon size={20} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{item.action === 'receipt_submitted' ? 'Comprovante recebido' : 'Pagamento confirmado'} · {item.tenant_name ?? 'Imobiliária'}</p>
            <p className="text-sm text-muted-foreground">{formatBillingDate(item.created_at)}{item.amount_cents !== null ? ' · ' + formatReais(item.amount_cents) : ''}{!item.read_at ? ' · Não lida' : ''}</p>
          </div>
          <Button size="sm" variant="outline" disabled={read.isPending} onClick={() => void open(item)}>Ver cobrança</Button>
        </article>
      })}
    </div>
    {notifications.data?.length === 100 && <p className="text-xs text-muted-foreground">Exibindo as 100 notificações mais recentes.</p>}
  </section>
}
