import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useProfileAvatarUrl } from '@/features/auth/profile-avatar'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useOutletContext } from 'react-router-dom'
import {
  BarChart3, BookOpen, Building2, ChevronLeft, ClipboardList,
  Handshake, LayoutDashboard, Menu, Palette, Settings2, ShieldCheck, Users, UserRound, Wallet,
  AlertCircle, Bookmark, Megaphone, Target, RotateCcw, ScrollText, LifeBuoy, type LucideIcon,
} from 'lucide-react'
import { ThemeScopeProvider } from '@/lib/theme-scope'
import { useTheme } from '@/lib/theme-provider'
import { ThemeToggle } from '@/components/theme-toggle'
import { UserMenu } from '@/features/auth/user-menu'
import { useAuth } from '@/features/auth/auth-context'
import { hasPermission, type Profile } from '@/features/auth/use-profile'
import { tenantThemeVars } from '@/features/tenant-branding/apply-tenant-theme'
import { useTenantLogo } from '@/features/tenant-branding/tenant-brand'
import { useTenantFavicon } from '@/features/tenant-branding/use-tenant-favicon'
import { useTenantTitle } from '@/features/tenant-branding/use-tenant-title'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import type { Tenant } from '@/features/tenants/api'
import { useTenantPaymentSummary } from '@/features/billing/payment-api'
import { PublicationRestrictionNotice } from '@/features/billing/publication-restriction-notice'
import './workspace.css'

export type TenantOutletContext = { tenant: Tenant; profile: Profile }
export function useTenantOutletContext() { return useOutletContext<TenantOutletContext>() }

type Entry = { to: string; label: string; icon: LucideIcon; permission?: string; admin?: boolean; training?: boolean }
const groups: { label: string; entries: Entry[] }[] = [
  { label: 'Visão geral', entries: [
    { to: '/dashboard', label: 'Painel', icon: LayoutDashboard },
  ] },
  { label: 'Imóveis', entries: [
    { to: '/announcements', label: 'Anúncios', icon: Megaphone, permission: 'announcements' },
    { to: '/developments', label: 'Empreendimentos', icon: Building2, permission: 'developments' },
    { to: '/owners', label: 'Proprietários', icon: UserRound, permission: 'owners' },
  ] },
  { label: 'Comercial', entries: [
    { to: '/leads', label: 'Leads', icon: Target, permission: 'leads' },
    { to: '/reservations', label: 'Reservas', icon: Bookmark, permission: 'reservations' },
    { to: '/negotiations', label: 'Negociações', icon: Handshake, permission: 'negotiations' },
    { to: '/sales', label: 'Vendas', icon: BarChart3, permission: 'sales' },
    { to: '/commissions', label: 'Comissões', icon: Wallet, permission: 'commissions' },
    { to: '/reports', label: 'Relatórios', icon: ClipboardList, permission: 'reports' },
  ] },
  { label: 'Gestão', entries: [
    { to: '/brokers', label: 'Corretores', icon: Users, permission: 'brokers' },
    { to: '/partners', label: 'Parceiros', icon: Handshake, permission: 'partners' },
    { to: '/users', label: 'Usuários', icon: UserRound, admin: true },
    { to: '/cobrancas', label: 'Pagamentos PlaceHub', icon: Wallet, admin: true },
    { to: '/suporte', label: 'Suporte PlaceHub', icon: LifeBuoy, admin: true },
    { to: '/treinamento', label: 'Treinamento', icon: BookOpen, training: true },
  ] },
  { label: 'Configurações', entries: [
    { to: '/branding', label: 'Identidade visual', icon: Palette, admin: true },
    { to: '/backup', label: 'Backup e restauração', icon: ShieldCheck, admin: true },
    { to: '/resetar-dados', label: 'Resetar dados', icon: RotateCcw, admin: true },
    { to: '/changelog', label: 'Changelog', icon: ScrollText, admin: true },
  ] },
]

export function TenantLayout({ tenant, profile }: { tenant: Tenant; profile: Profile }) {
  const { user } = useAuth()
  const { resolvedTheme } = useTheme()
  const { logoUrl, logoBackground } = useTenantLogo(tenant, resolvedTheme === 'dark')
  const location = useLocation()
  const payments = useTenantPaymentSummary(tenant.id, profile.role === 'tenant_admin')
  const { data: avatarUrl } = useProfileAvatarUrl(profile.avatar_path, profile.updated_at)
  const [scope, setScope] = useState<HTMLDivElement | null>(null)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('workspace-collapsed') === 'true')
  const [mobileOpen, setMobileOpen] = useState(false)
  useTenantFavicon(tenant.favicon_path, tenant.updated_at)
  useTenantTitle(tenant.name)

  useEffect(() => { localStorage.setItem('workspace-collapsed', String(collapsed)) }, [collapsed])
  const visible = groups.map((group) => ({
    ...group,
    entries: group.entries.filter((entry) =>
      (!entry.permission || hasPermission(profile, entry.permission)) &&
      (!entry.admin || profile.role === 'tenant_admin') &&
      (!entry.training || tenant.training_enabled)
    ),
  })).filter((group) => group.entries.length)
  const current = visible.flatMap((group) => group.entries).find((entry) =>
    location.pathname === entry.to || location.pathname.startsWith(entry.to + '/')
  )
  const role = { tenant_admin: 'Administrador', manager: 'Gestor', broker: 'Corretor', super_admin: 'Superadministrador' }[profile.role]

  function Sidebar({ mobile = false }: { mobile?: boolean }) {
    const compact = collapsed && !mobile
    return <div className={'ws-sidebar-inner' + (compact ? ' ws-compact' : '')}>
      <div className="ws-brand">
        {logoUrl ? <span className="ws-brand-logo" style={{ background: logoBackground }}><img src={logoUrl} alt="" /></span>
          : <span className="ws-brand-logo ws-brand-fallback"><Building2 size={23} /></span>}
        {!compact && <div className="ws-brand-name"><strong>{tenant.name}</strong><small>Workspace imobiliário</small></div>}
      </div>
      <nav className="ws-nav" aria-label="Navegação principal">
        {visible.map((group) => <div className="ws-nav-group" key={group.label}>
          {!compact && <div className="ws-group-label">{group.label}</div>}
          {group.entries.map(({ to, label, icon: Icon }) =>
            <NavLink key={to} to={to} title={label} aria-label={label}
              onClick={() => mobile && setMobileOpen(false)}
              className={({ isActive }) => 'ws-nav-link' + (isActive ? ' ws-active' : '')}>
              <Icon size={19} strokeWidth={1.7} />{!compact && <span>{label}</span>}
            </NavLink>
          )}
        </div>)}
      </nav>
      <div className="ws-sidebar-profile"><Avatar className="ws-sidebar-avatar"><AvatarImage src={avatarUrl ?? undefined} /><AvatarFallback>{(profile.full_name || profile.email || '?')[0].toUpperCase()}</AvatarFallback></Avatar>
        {!compact && <div><strong>{profile.full_name || profile.email}</strong><small>{role}</small></div>}
      </div>
    </div>
  }

  return <ThemeScopeProvider value={scope}>
    <div ref={setScope} className={'tenant-workspace' + (collapsed ? ' ws-collapsed' : '')} style={tenantThemeVars(tenant, resolvedTheme)}>
      <aside className="ws-sidebar"><Sidebar /></aside>
      <div className="ws-body">
        <header className="ws-topbar">
          <div className="ws-topbar-start">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild><button className="ws-mobile-button" aria-label="Abrir menu"><Menu size={21} /></button></SheetTrigger>
              <SheetContent side="left" showCloseButton={false} className="ws-mobile-sheet">
                <SheetTitle className="sr-only">Menu do workspace</SheetTitle>
                <SheetDescription className="sr-only">Navegação da imobiliária</SheetDescription>
                <button className="ws-sheet-close" onClick={() => setMobileOpen(false)} aria-label="Fechar menu"><ChevronLeft size={20} /></button>
                <Sidebar mobile />
              </SheetContent>
            </Sheet>
            <button className="ws-collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} aria-expanded={!collapsed}>
              {collapsed ? <Menu size={19} /> : <Settings2 size={19} />}
            </button>
            <div className="ws-breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>{current?.label || 'Gestão'}</strong></div>
          </div>
          <div className="ws-topbar-actions"><ThemeToggle /><UserMenu name={profile.full_name} email={user?.email} workspace /></div>
        </header>
        <main className="ws-main">
          <div className="ws-page">
            {current && current.to !== '/dashboard' && <div className="ws-page-heading">
              <p>{visible.find((group) => group.entries.includes(current))?.label}</p><h1>{current.label}</h1>
            </div>}
            {!!payments.data?.open_count && location.pathname !== '/cobrancas' &&
              <Link to="/cobrancas" className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
                <AlertCircle size={18} aria-hidden="true" />
                <span className="font-medium">{payments.data.open_count} fatura(s) em aberto</span>
                {!!payments.data.overdue_count && <span>· {payments.data.overdue_count} vencida(s)</span>}
                <span className="underline">Ver pagamentos</span>
              </Link>}
            {(profile.role === 'tenant_admin' || hasPermission(profile, 'announcements')) &&
              <PublicationRestrictionNotice tenantId={tenant.id} />}
            <Outlet context={{ tenant, profile } satisfies TenantOutletContext} />
          </div>
        </main>
      </div>
    </div>
  </ThemeScopeProvider>
}
