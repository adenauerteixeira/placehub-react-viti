import type { Profile } from './use-profile'

/** O perfil já contém o vínculo efetivo do domínio solicitado. */
export function canUseTenantSession(profile: Pick<Profile, 'role' | 'tenant_id' | 'is_active'> | null | undefined): boolean {
  return !!profile?.is_active && !!profile.tenant_id && profile.role !== 'super_admin'
}
