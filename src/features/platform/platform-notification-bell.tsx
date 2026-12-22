import { NavLink } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { usePlatformNotificationCount } from './platform-notifications-api'

export function PlatformNotificationBell() {
  const count = usePlatformNotificationCount()
  return <NavLink to="/notificacoes" aria-label={'Notificações' + (count.data ? ' · ' + count.data + ' não lidas' : '')}
    className="platform-notification-bell">
    <Bell size={19} aria-hidden="true" />
    {!!count.data && <span>{count.data > 99 ? '99+' : count.data}</span>}
  </NavLink>
}
