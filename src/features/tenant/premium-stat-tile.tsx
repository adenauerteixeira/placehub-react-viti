import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { StatTileAccent } from '@/components/stat-tile'

export function PremiumStatTile({ label, value, format, icon: Icon, hint, to }: {
  label: string; value: string | number; format?: 'count' | 'money'; icon?: LucideIcon
  accent?: StatTileAccent; hint?: string; to?: string; size?: 'default' | 'sm'
}) {
  const formatted = typeof value === 'string' ? value : value.toLocaleString('pt-BR', format === 'money' ? { style: 'currency', currency: 'BRL' } : undefined)
  const content = <div className="ws-stat">
    <div className="ws-stat-label">{Icon && <span className="ws-stat-icon"><Icon size={19} strokeWidth={1.8} /></span>}<span>{label}</span></div>
    <strong>{formatted}</strong>{hint && <small>{hint}</small>}
  </div>
  return to ? <Link to={to} className="ws-stat-link">{content}</Link> : content
}
