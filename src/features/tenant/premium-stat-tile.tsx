import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { StatTileAccent } from '@/components/stat-tile'

export function PremiumStatTile({ label, value, format, icon: Icon, hint, to, comparison }: {
  label: string; value: string | number; format?: 'count' | 'money'; icon?: LucideIcon
  accent?: StatTileAccent; hint?: string; to?: string; size?: 'default' | 'sm'
  comparison?: { label: string; tone: 'positive' | 'negative' | 'neutral' }
}) {
  const formatted = typeof value === 'string' ? value : value.toLocaleString('pt-BR', format === 'money' ? { style: 'currency', currency: 'BRL' } : undefined)
  const content = <div className="ws-stat">
    <div className="ws-stat-label">{Icon && <span className="ws-stat-icon"><Icon size={19} strokeWidth={1.8} /></span>}<span>{label}</span></div>
    <strong>{formatted}</strong>
    {comparison && <small className={'ws-comparison ws-comparison-' + comparison.tone}><b>{comparison.label}</b> <span>vs. período anterior</span></small>}
    {hint && <small>{hint}</small>}
  </div>
  return to ? <Link to={to} className="ws-stat-link">{content}</Link> : content
}
