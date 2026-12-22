import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { CheckCircle2, MessageSquarePlus, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { usePublicTenant } from '@/features/tenants/api'
import { errorMessage } from '@/lib/errors'
import { captureSession, submitInterest } from './capture'

export function PublicInterestButton({ tenantId, announcementId = null, floating = false }: {
  tenantId: string; announcementId?: string | null; floating?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [values, setValues] = useState({ name: '', phone: '', email: '', message: '' })
  function change(key: keyof typeof values, value: string) { setValues((old) => ({ ...old, [key]: value })) }
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      await submitInterest(tenantId, announcementId, values)
      setSent(true)
    } catch (err) { setError(errorMessage(err)) }
    finally { setBusy(false) }
  }
  function setDialogOpen(value: boolean) {
    setOpen(value)
    if (!value) { setSent(false); setError(''); setValues({ name: '', phone: '', email: '', message: '' }) }
  }
  return <>
    <Button type="button" className={floating ? 'fixed bottom-5 left-5 z-40 shadow-lg' : undefined} onClick={() => setDialogOpen(true)}>
      <MessageSquarePlus size={17} /> Tenho interesse
    </Button>
    <Dialog open={open} onOpenChange={setDialogOpen}><DialogContent>
      <DialogHeader><DialogTitle>Tenho interesse</DialogTitle>
        <DialogDescription>Informe seus dados para a imobiliária entrar em contato.</DialogDescription>
      </DialogHeader>
      {sent ? <div role="status" className="space-y-3 py-3">
        <CheckCircle2 className="text-emerald-500" size={28} />
        <p>Interesse enviado. A imobiliária poderá entrar em contato.</p>
        <Button onClick={() => setDialogOpen(false)}>Fechar</Button>
      </div> : <form className="space-y-3" onSubmit={(e) => void submit(e)}>
        <label className="block space-y-1 text-sm">Nome<Input value={values.name} onChange={(e) => change('name', e.target.value)} required minLength={2} maxLength={120} autoComplete="name" /></label>
        <label className="block space-y-1 text-sm">Telefone com DDD<Input type="tel" value={values.phone} onChange={(e) => change('phone', e.target.value)} required maxLength={25} autoComplete="tel" /></label>
        <label className="block space-y-1 text-sm">E-mail (opcional)<Input type="email" value={values.email} onChange={(e) => change('email', e.target.value)} maxLength={254} autoComplete="email" /></label>
        <label className="block space-y-1 text-sm">Mensagem (opcional)<Textarea value={values.message} onChange={(e) => change('message', e.target.value)} maxLength={1000} /></label>
        <p className="text-xs text-muted-foreground">Ao enviar, seus dados serão compartilhados com a imobiliária para responder ao interesse.</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button disabled={busy}><Send size={16} /> {busy ? 'Enviando…' : 'Enviar interesse'}</Button>
      </form>}
    </DialogContent></Dialog>
  </>
}

export function PublicCaptureEntry({ slug }: { slug: string }) {
  const { data: tenant } = usePublicTenant(slug)
  const location = useLocation()
  useEffect(() => {
    if (tenant) captureSession(tenant.id)
  }, [tenant?.id, location.search]) // eslint-disable-line react-hooks/exhaustive-deps
  return tenant && location.pathname === '/' ? <PublicInterestButton tenantId={tenant.id} floating /> : null
}
