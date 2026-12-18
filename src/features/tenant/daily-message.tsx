import { useEffect, useState } from 'react'
import { BookOpen } from 'lucide-react'

type Message = { text: string; reference: string; source: string }
const fallback: Message = {
  text: 'Cultive a esperança, a paciência e a perseverança.',
  reference: 'Romanos 12:12',
  source: 'Reflexão inspirada na passagem',
}

export function DailyMessage() {
  const [message, setMessage] = useState<Message>(fallback)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/daily-message', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data: Message | null) => {
        if (data && typeof data.text === 'string' && typeof data.reference === 'string' && typeof data.source === 'string') setMessage(data)
      }).catch(() => {})
    return () => controller.abort()
  }, [])
  return <aside className="ws-message" aria-label="Mensagem bíblica do dia">
    <span className="ws-message-icon"><BookOpen size={19} strokeWidth={1.7} /></span>
    <div><div className="ws-message-label">Mensagem do dia</div><p>{message.text}</p><small>{message.reference} · {message.source}</small></div>
  </aside>
}
