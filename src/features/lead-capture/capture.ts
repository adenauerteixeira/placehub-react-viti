import { supabase } from '@/lib/supabase'
import { campaignFromSearch, type Campaign } from './campaign'
export { UTM_KEYS, type Campaign } from './campaign'

type CaptureSession = { id: string; campaign: Campaign }
const memory = new Map<string, CaptureSession>()

function randomId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-')
}

export function captureSession(tenantId: string): CaptureSession {
  const key = 'placehub:capture:' + tenantId
  let session = memory.get(key)
  try {
    const stored = sessionStorage.getItem(key)
    if (stored) {
      const parsed = JSON.parse(stored) as CaptureSession
      if (/^[0-9a-f-]{36}$/i.test(parsed.id) && parsed.campaign && typeof parsed.campaign === 'object') session = parsed
    }
  } catch { /* Usa a memória quando o armazenamento está indisponível. */ }
  const incoming = campaignFromSearch(window.location.search)
  session = { id: session?.id ?? randomId(), campaign: Object.keys(incoming).length ? incoming : session?.campaign ?? {} }
  memory.set(key, session)
  try { sessionStorage.setItem(key, JSON.stringify(session)) } catch { /* Mantém a sessão em memória. */ }
  return session
}

export function trackWhatsapp(tenantId: string, announcementId?: string | null, brokerId?: string | null) {
  const session = captureSession(tenantId)
  void Promise.resolve(supabase.rpc('portal_track_whatsapp', {
    p_tenant: tenantId, p_announcement: announcementId ?? null, p_broker: brokerId ?? null,
    p_session: session.id, p_campaign: session.campaign,
  })).catch(() => { /* O contato continua disponível se a medição falhar. */ })
}

export async function submitInterest(tenantId: string, announcementId: string | null, input: {
  name: string; phone: string; email: string; message: string
}) {
  const session = captureSession(tenantId)
  const { error } = await supabase.rpc('portal_submit_interest', {
    p_tenant: tenantId, p_announcement: announcementId, p_session: session.id,
    p_name: input.name, p_phone: input.phone, p_email: input.email, p_message: input.message, p_campaign: session.campaign,
  })
  if (error) throw error
}
