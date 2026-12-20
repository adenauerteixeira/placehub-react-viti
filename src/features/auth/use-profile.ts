import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from './auth-context'
import { tenantContextHeader } from '@/lib/tenant-context'

export type ProfileRole = 'super_admin' | 'tenant_admin' | 'manager' | 'broker'

export type Profile = {
  id: string
  tenant_id: string | null
  role: ProfileRole
  full_name: string | null
  avatar_path: string | null
  email: string
  phone: string | null
  creci: string | null
  is_active: boolean
  updated_at: string
  permissions: string[]
}

export function useProfile() {
  const { user } = useAuth()

  return useQuery({
    queryKey: ['profile', user?.id],
    enabled: !!user,
    retry: false,
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase
        .from('profiles')
        .select(
          'id, tenant_id, role, full_name, avatar_path, email, phone, creci, is_active, updated_at, profile_permissions(permission_key)',
        )
        .eq('id', user!.id)
        .abortSignal(AbortSignal.timeout(15000))
        .single()

      if (error) throw error
      const { profile_permissions, ...profile } = data
      if (tenantContextHeader() && profile.role !== 'super_admin') {
        const [tenantResult, roleResult] = await Promise.all([
          supabase.rpc('current_tenant_id').abortSignal(AbortSignal.timeout(15000)),
          supabase.rpc('current_role').abortSignal(AbortSignal.timeout(15000)),
        ])
        if (tenantResult.error) throw tenantResult.error
        if (roleResult.error) throw roleResult.error
        profile.tenant_id = tenantResult.data as string | null
        if (roleResult.data) profile.role = roleResult.data as ProfileRole
      }
      return {
        ...profile,
        permissions: profile_permissions.map((p) => p.permission_key),
      }
    },
  })
}

/** tenant_admin/super_admin sempre têm acesso a todo módulo do próprio
 * tenant; manager/broker só se o módulo estiver em profile.permissions
 * (mesma regra de has_permission() no banco — RLS é quem garante de
 * verdade, isto é só pra não mostrar link/rota que a API vai recusar). */
export function hasPermission(profile: Profile | undefined, moduleKey: string): boolean {
  if (!profile) return false
  if (profile.role === 'super_admin' || profile.role === 'tenant_admin') return true
  return profile.permissions.includes(moduleKey)
}
