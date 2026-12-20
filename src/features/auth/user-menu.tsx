import { useState } from 'react'
import { Building2, Camera, ChevronDown, LogOut } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { supabase } from '@/lib/supabase'
import { useProfile } from './use-profile'
import { useProfileAvatarUrl } from './profile-avatar'
import { ProfileAvatarDialog } from './profile-avatar-dialog'
import { AppVersion } from '@/components/app-version'

function initials(name: string | null, email: string | undefined): string {
  return (name?.trim() || email || '?').split(/\s+/).slice(0, 2)
    .map((part) => part[0]?.toUpperCase()).join('')
}

export function UserMenu({ name, email, workspace = false, platform = false }: {
  name: string | null; email: string | undefined; workspace?: boolean; platform?: boolean
}) {
  const queryClient = useQueryClient()
  const { data: profile } = useProfile()
  const [avatarDialogOpen, setAvatarDialogOpen] = useState(false)
  const { data: avatarUrl } = useProfileAvatarUrl(profile?.avatar_path ?? null, profile?.updated_at ?? null)
  const role = profile ? {
    tenant_admin: 'Administrador', manager: 'Gestor', broker: 'Corretor', super_admin: 'Superadministrador',
  }[profile.role] : 'Usuário'

  async function handleLogout() {
    await supabase.auth.signOut()
    queryClient.clear()
  }

  const avatar = <Avatar className={workspace ? 'account-avatar' : 'size-8'}>
    <AvatarImage src={avatarUrl ?? undefined} />
    <AvatarFallback>{initials(name, email)}</AvatarFallback>
  </Avatar>

  return <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {platform ? <button type="button" className="platform-account-trigger" aria-label="Menu do usuário">
          {avatar}<span>Conta</span><ChevronDown size={15} aria-hidden="true" />
        </button> : workspace ? <button type="button" className="account-trigger" aria-label="Menu do usuário">
          {avatar}
          <span className="account-trigger-text"><strong>{name || 'Usuário'}</strong><small>{role}</small></span>
          <ChevronDown className="account-chevron" size={16} />
        </button> : <Button variant="ghost" size="icon" className="rounded-full" aria-label="Menu do usuário">{avatar}</Button>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className={platform ? 'platform-menu platform-account-menu' : workspace ? 'account-menu' : undefined}>
        {platform ? <>
          <DropdownMenuLabel className="platform-account-identity">
            {avatar}<span className="platform-menu-copy"><strong>{name || 'Usuário'}</strong><small>{email}</small><span className="account-role-line flex w-full items-baseline justify-between gap-2"><em>{role}</em><AppVersion /></span></span>
          </DropdownMenuLabel><DropdownMenuSeparator />
        </> : workspace ? <>
          <DropdownMenuLabel className="account-menu-identity">
            {avatar}
            <span className="account-identity-text"><strong>{name || 'Usuário'}</strong><small>{email}</small><span className="account-role-line flex w-full items-baseline justify-between gap-2"><em>{role}</em><AppVersion /></span></span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
        </> : <>
          <DropdownMenuLabel className="flex flex-col">
            <span className="font-medium">{name || 'Sem nome'}</span>
            <span className="text-muted-foreground text-xs font-normal">{email}</span>
            <span className="account-role-line flex w-full items-baseline justify-between gap-2"><span>{role}</span><AppVersion /></span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
        </>}
        {profile && <DropdownMenuItem onClick={() => setAvatarDialogOpen(true)}>
          <Camera className="size-4" /> Alterar foto
        </DropdownMenuItem>}
        {workspace && <DropdownMenuItem onClick={() => window.location.assign('/selecionar-imobiliaria')}>
          <Building2 className="size-4" /> Trocar imobiliária
        </DropdownMenuItem>}
        <DropdownMenuItem onClick={handleLogout} variant={workspace || platform ? 'destructive' : 'default'}>
          <LogOut className="size-4" /> Sair da conta
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {profile && <ProfileAvatarDialog open={avatarDialogOpen} onOpenChange={setAvatarDialogOpen} profile={profile} />}
  </>
}
