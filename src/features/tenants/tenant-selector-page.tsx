import { useQuery } from '@tanstack/react-query'
import { Navigate } from 'react-router-dom'
import { Building2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { tenantPortalUrl, tenantUrl } from '@/lib/subdomain'
import { useAuth } from '@/features/auth/auth-context'
import { useProfile } from '@/features/auth/use-profile'
import { FullscreenSpinner } from '@/components/fullscreen-state'
import { Button } from '@/components/ui/button'
import { UserMenu } from '@/features/auth/user-menu'

type AccessibleTenant = {
  id: string
  name: string
  slug: string
  custom_domain: string | null
  custom_domain_status: string
}

export function TenantSelectorPage() {
  const { user, session } = useAuth()
  const { data: profile, isLoading: profileLoading } = useProfile()
  const { data: tenants, isLoading, isError, refetch } = useQuery({
    queryKey: ['my-tenants', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<AccessibleTenant[]> => {
      const { data, error } = await supabase.rpc('my_tenants')
      if (error) throw error
      return data
    },
  })

  if (!session) return <Navigate to="/login" replace />
  if (profileLoading || isLoading) return <FullscreenSpinner />
  if (profile?.role === 'super_admin') return <Navigate to="/tenants" replace />

  function openTenant(tenant: AccessibleTenant) {
    const url = new URL(tenantPortalUrl(tenant) ?? tenantUrl(tenant.slug))
    url.pathname = '/dashboard'
    window.location.assign(url.toString())
  }

  return <main className="mx-auto max-w-2xl space-y-6 p-6 md:p-12">
    <div className="flex items-center justify-between gap-4">
      <div><h1 className="text-2xl font-semibold">Selecionar imobiliária</h1>
        <p className="text-sm text-muted-foreground">Escolha a imobiliária que deseja administrar.</p></div>
      <UserMenu name={profile?.full_name ?? null} email={user?.email} />
    </div>
    {isError ? <Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button> :
      !tenants?.length ? <p className="text-muted-foreground">Nenhuma imobiliária disponível para esta conta.</p> :
      <div className="grid gap-3">{tenants.map((tenant) =>
        <Button key={tenant.id} variant="outline" className="h-auto justify-start gap-3 p-4"
          onClick={() => openTenant(tenant)}><Building2 className="size-5" />{tenant.name}</Button>
      )}</div>}
  </main>
}
