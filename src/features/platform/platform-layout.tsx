import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ArrowLeft, Building2, ChevronDown, Palette, UsersRound, ScrollText, Settings2, ChevronRight, ReceiptText, LifeBuoy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AppFooter, AppShell } from '@/components/app-shell'
import { MobileNav, type MobileNavEntry } from '@/components/mobile-nav'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ThemeToggle } from '@/components/theme-toggle'
import { UserMenu } from '@/features/auth/user-menu'
import { useAuth } from '@/features/auth/auth-context'
import type { Profile } from '@/features/auth/use-profile'
import { PlaceHubBrand } from '@/features/platform-branding/placehub-brand'
import { AppVersion } from '@/components/app-version'
import { PlatformNotificationBell } from './platform-notification-bell'
import './platform-menu.css'
import './tenants-list-page.css'

export function PlatformLayout({ profile }: { profile: Profile }) {
  const { user } = useAuth()
  const location = useLocation()
  const isSecondaryPage = location.pathname !== '/tenants' && location.pathname !== '/notificacoes' && !location.pathname.startsWith('/cobrancas/planos/')
  const directoryStyle = location.pathname === '/tenants' || location.pathname.startsWith('/cobrancas')
  const adminItems = [
    { to: '/branding', label: 'Identidade visual', icon: Palette, description: 'Marca e apresentação da plataforma' },
    { to: '/platform-users', label: 'Usuários da plataforma', icon: UsersRound, description: 'Acessos e administradores' },
    { to: '/changelog', label: 'Histórico de versões', icon: ScrollText, description: 'Alterações da plataforma' },
  ]

  const mobileEntries: MobileNavEntry[] = [
    { type: 'link', to: '/tenants', label: 'Imobiliárias' },
    { type: 'link', to: '/cobrancas', label: 'Cobranças' },
    { type: 'link', to: '/notificacoes', label: 'Notificações' },
    { type: 'link', to: '/suporte', label: 'Suporte' },
    { type: 'group', label: 'Configurações', items: adminItems },
  ]

  return (
    <AppShell
      scopeClassName="placehub-platform-scope"
      headerClassName="platform-console-header"
      mainClassName={directoryStyle ? 'tenant-directory-main' : undefined}
      header={
        <>
          <div className="platform-header-start flex items-center gap-5">
            <div className="platform-mobile-nav"><MobileNav entries={mobileEntries} title="Console PlaceHub" premium /></div>
            <div className="flex items-center gap-2.5">
              <span className="brand-version-lockup"><PlaceHubBrand /><AppVersion /></span>
              <span className="platform-console-label">Console</span>
            </div>
            <nav className="platform-console-nav" aria-label="Navegação do console">
              <PlatformNavLink to="/tenants">Imobiliárias</PlatformNavLink>
              <PlatformNavLink to="/cobrancas" billing>Cobranças</PlatformNavLink>
              <PlatformNavLink to="/suporte" icon={LifeBuoy}>Suporte</PlatformNavLink>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className={cn('platform-nav-trigger', adminItems.some((item) => location.pathname.startsWith(item.to)) && 'is-active')}>
                    <Settings2 size={17} aria-hidden="true" /> Configurações <ChevronDown className="platform-nav-chevron" size={15} aria-hidden="true" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" sideOffset={10} className="platform-menu platform-settings-menu">
                  <div className="platform-menu-heading">Configurações</div>
                  {adminItems.map(({ to, label, icon: Icon, description }) => (
                    <DropdownMenuItem key={to} asChild>
                      <NavLink to={to} className="platform-menu-link">
                        <span className="platform-menu-icon"><Icon size={19} aria-hidden="true" /></span>
                        <span className="platform-menu-copy"><strong>{label}</strong><small>{description}</small></span>
                        <ChevronRight className="platform-menu-arrow" size={15} aria-hidden="true" />
                      </NavLink>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </nav>
          </div>
          <div className="platform-header-actions flex items-center gap-2">
            <PlatformNotificationBell />
            <ThemeToggle className="platform-theme-toggle" />
            <UserMenu name={profile.full_name} email={user?.email} platform />
          </div>
        </>
      }
      footer={<AppFooter className={cn('platform-footer', directoryStyle && 'tenant-directory-footer')}>
        <span className="platform-footer-line">© {new Date().getFullYear()} <span className="platform-footer-brand"><PlaceHubBrand /></span></span>
      </AppFooter>}
    >
      <div className="flex flex-col gap-4">
        {isSecondaryPage && (
          <NavLink
            to="/tenants"
            className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-1.5 text-sm transition-colors"
          >
            <ArrowLeft className="size-4" /> Voltar para Imobiliárias
          </NavLink>
        )}
        <Outlet />
      </div>
    </AppShell>
  )
}

function PlatformNavLink({ to, children, billing = false, icon }: { to: string; children: React.ReactNode; billing?: boolean; icon?: typeof LifeBuoy }) {
  const Icon = icon ?? (billing ? ReceiptText : Building2)
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'platform-nav-trigger',
          isActive && 'is-active',
        )
      }
    >
      <Icon size={17} aria-hidden="true" /> {children}
    </NavLink>
  )
}
