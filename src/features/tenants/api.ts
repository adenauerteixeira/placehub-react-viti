import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export type Tenant = {
  id: string
  name: string
  slug: string
  custom_domain: string | null
  custom_domain_status: 'not_configured' | 'pending_dns' | 'verified' | 'error'
  custom_domain_config: TenantDomainConfig | null
  custom_domain_checked_at: string | null
  custom_domain_error: string | null
  email: string | null
  phone: string | null
  active: boolean
  // Dados institucionais
  address: string | null
  neighborhood: string | null
  city: string | null
  state: string | null
  zip_code: string | null
  creci_juridico: string | null
  public_header_display_name: string | null
  public_header_show_logo: boolean
  public_header_show_name: boolean
  public_header_show_address: boolean
  public_header_show_creci: boolean
  public_header_name_light_color: string
  public_header_name_dark_color: string
  public_header_address_background_color: string
  // Cores — tema claro
  primary_color: string
  secondary_color: string
  accent_color: string
  light_background_color: string
  light_surface_color: string
  light_text_color: string
  light_muted_text_color: string
  light_border_color: string
  // Cores — tema escuro
  dark_primary_color: string
  dark_accent_color: string
  dark_background_color: string
  dark_surface_color: string
  dark_text_color: string
  dark_muted_text_color: string
  dark_border_color: string
  // Fundo do logo
  logo_light_background_color: string
  logo_dark_background_color: string
  logo_light_background_transparent: boolean
  logo_dark_background_transparent: boolean
  // E-mails
  email_logo_path: string | null
  email_logo_background_color: string
  email_logo_background_transparent: boolean
  // Página pública
  public_hero_enabled: boolean
  public_home_variant: 'classic' | 'animated' | 'showcase' | 'premium'
  public_hero_full_width: boolean
  public_hero_autoplay_seconds: number
  public_hero_autoplay_reverse: boolean
  public_hero_show_arrows: boolean
  public_hero_show_border: boolean
  public_hero_sticky: boolean
  public_hero_title: string | null
  public_hero_subtitle: string | null
  public_hero_subtitle_2: string | null
  public_hero_link_url: string | null
  public_hero_link_label: string | null
  public_hero_own_active: boolean
  public_hero_image_fit: 'cover' | 'contain'
  public_hero_display_seconds: number | null
  public_hero_image_align: 'left' | 'center' | 'right'
  public_hero_background_color: string
  public_hero_title_color: string
  public_hero_subtitle_color: string
  public_hero_subtitle_2_color: string
  public_hero_overlay_color: string
  public_hero_overlay_opacity: number
  public_hero_border_color: string
  public_hero_border_width: number
  public_hero_slide_padding_top: number
  public_hero_slide_padding_right: number
  public_hero_slide_padding_bottom: number
  public_hero_slide_padding_left: number
  animated_hero_show_image: boolean
  animated_hero_image_path: string | null
  animated_hero_show_particles: boolean
  // Intro animada da home Premium
  home_intro_enabled: boolean
  home_intro_svg_path: string | null
  home_intro_replay: 'once_per_session' | 'always'
  home_intro_duration_seconds: number
  home_intro_backdrop_color: string
  // Treinamento
  training_enabled: boolean
  // Imagens
  logo_light_path: string | null
  logo_dark_path: string | null
  favicon_path: string | null
  background_image_path: string | null
  placeholder_image_path: string | null
  created_at: string
  updated_at: string
}

export type TenantDomainConfig = {
  configuredBy?: string
  nameservers?: string[]
  recommendedIPv4?: Array<{ rank?: number; value?: string[] }>
  recommendedCNAME?: Array<{ rank?: number; value?: string }>
  conflicts?: unknown[]
  misconfigured?: boolean
}

const TENANT_COLUMNS =
  'id, name, slug, custom_domain, custom_domain_status, custom_domain_config, custom_domain_checked_at, custom_domain_error, email, phone, active, address, neighborhood, city, state, zip_code, creci_juridico, public_header_display_name, public_header_show_logo, public_header_show_name, public_header_show_address, public_header_show_creci, public_header_name_light_color, public_header_name_dark_color, public_header_address_background_color, primary_color, secondary_color, accent_color, light_background_color, light_surface_color, light_text_color, light_muted_text_color, light_border_color, dark_primary_color, dark_accent_color, dark_background_color, dark_surface_color, dark_text_color, dark_muted_text_color, dark_border_color, logo_light_background_color, logo_dark_background_color, logo_light_background_transparent, logo_dark_background_transparent, email_logo_path, email_logo_background_color, email_logo_background_transparent, public_hero_enabled, public_home_variant, public_hero_full_width, public_hero_autoplay_seconds, public_hero_autoplay_reverse, public_hero_show_arrows, public_hero_show_border, public_hero_sticky, public_hero_title, public_hero_subtitle, public_hero_subtitle_2, public_hero_link_url, public_hero_link_label, public_hero_own_active, public_hero_image_fit, public_hero_display_seconds, public_hero_image_align, public_hero_background_color, public_hero_title_color, public_hero_subtitle_color, public_hero_subtitle_2_color, public_hero_overlay_color, public_hero_overlay_opacity, public_hero_border_color, public_hero_border_width, public_hero_slide_padding_top, public_hero_slide_padding_right, public_hero_slide_padding_bottom, public_hero_slide_padding_left, animated_hero_show_image, animated_hero_image_path, animated_hero_show_particles, home_intro_enabled, home_intro_svg_path, home_intro_replay, home_intro_duration_seconds, home_intro_backdrop_color, training_enabled, logo_light_path, logo_dark_path, favicon_path, background_image_path, placeholder_image_path, created_at, updated_at'

export function useTenant(tenantId: string | null | undefined) {
  return useQuery({
    queryKey: ['tenant', tenantId],
    enabled: !!tenantId,
    queryFn: async (): Promise<Tenant> => {
      const { data, error } = await supabase
        .from('tenants')
        .select(TENANT_COLUMNS)
        .eq('id', tenantId!)
        .single()

      if (error) throw error
      return data
    },
  })
}

async function publicBrandingForPlan(tenant: Tenant | null): Promise<Tenant | null> {
  if (!tenant) return null
  const { data: advanced, error } = await supabase.rpc('public_tenant_advanced_branding', { p_tenant: tenant.id })
  if (error) throw error
  if (advanced) return tenant
  return {
    ...tenant,
    public_home_variant: 'classic',
    public_hero_enabled: false,
    public_header_display_name: null,
    public_header_show_logo: true,
    public_header_show_name: true,
    public_header_show_address: false,
    public_header_show_creci: false,
    animated_hero_image_path: null,
    home_intro_enabled: false,
    home_intro_svg_path: null,
    background_image_path: null,
    placeholder_image_path: null,
  }
}

/** Busca por slug, para o portal público (visitante sem sessão). */
export function usePublicTenant(slug: string | null) {
  return useQuery({
    queryKey: ['public-tenant', slug],
    enabled: !!slug,
    queryFn: async (): Promise<Tenant | null> => {
      const { data, error } = await supabase
        .from('tenants')
        .select(TENANT_COLUMNS)
        .eq('slug', slug!)
        .eq('active', true)
        .maybeSingle()

      if (error) throw error
      return publicBrandingForPlan(data as Tenant | null)
    },
  })
}

/** Busca o tenant pelo hostname integral de um domínio próprio. */
export function usePublicTenantByDomain(hostname: string | null) {
  return useQuery({
    queryKey: ['public-tenant-domain', hostname],
    enabled: !!hostname,
    queryFn: async (): Promise<Tenant | null> => {
      const { data, error } = await supabase
        .from('tenants')
        .select(TENANT_COLUMNS)
        .eq('custom_domain', hostname!)
        .eq('active', true)
        .maybeSingle()
      if (error) throw error
      return publicBrandingForPlan(data as Tenant | null)
    },
  })
}

export function useTenants() {
  return useQuery({
    queryKey: ['tenants'],
    queryFn: async (): Promise<Tenant[]> => {
      const { data, error } = await supabase
        .from('tenants')
        .select(TENANT_COLUMNS)
        .order('created_at', { ascending: false })

      if (error) throw error
      return data
    },
  })
}

export type TenantAdmin = { tenant_id: string; email: string }

/** E-mails de todos os tenant_admin cadastrados, de todos os tenants — usado
 * pra listar na tabela de imobiliárias da plataforma (super_admin enxerga
 * profiles de qualquer tenant via RLS, ver profiles_select). */
export function useTenantAdmins() {
  return useQuery({
    queryKey: ['tenant-admins'],
    queryFn: async (): Promise<TenantAdmin[]> => {
      const { data, error } = await supabase.rpc('platform_tenant_admins')
      if (error) throw error
      return data as TenantAdmin[]
    },
  })
}

export type TenantInput = {
  name: string
  slug: string
  email: string
  phone: string
}

export function useCreateTenant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: TenantInput): Promise<Tenant> => {
      const { data: userData } = await supabase.auth.getUser()
      const { data, error } = await supabase
        .from('tenants')
        .insert({
          name: input.name,
          slug: input.slug,
          email: input.email || null,
          phone: input.phone || null,
          created_by: userData.user?.id ?? null,
        })
        .select(TENANT_COLUMNS)
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
    },
  })
}

export function useUpdateTenant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      ...input
    }: { id: string } & Omit<TenantInput, 'slug'>): Promise<Tenant> => {
      const { data: userData } = await supabase.auth.getUser()
      const { data, error } = await supabase
        .from('tenants')
        .update({
          name: input.name,
          email: input.email || null,
          phone: input.phone || null,
          updated_by: userData.user?.id ?? null,
        })
        .eq('id', id)
        .select(TENANT_COLUMNS)
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (tenant) => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
      queryClient.invalidateQueries({ queryKey: ['tenant', tenant.id] })
    },
  })
}

export function useManageTenantDomain() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      tenantId,
      action,
      domain,
    }: {
      tenantId: string
      action: 'provision' | 'refresh'
      domain?: string
    }) => {
      const { data, error } = await supabase.functions.invoke('manage-tenant-domain', {
        body: { tenant_id: tenantId, action, domain },
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      return data as { domain: string; status: 'pending_dns' | 'verified'; message: string | null }
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
      queryClient.invalidateQueries({ queryKey: ['tenant', variables.tenantId] })
    },
  })
}

export function useToggleTenantActive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }): Promise<Tenant> => {
      const { data: userData } = await supabase.auth.getUser()
      const { data, error } = await supabase
        .from('tenants')
        .update({ active, updated_by: userData.user?.id ?? null })
        .eq('id', id)
        .select(TENANT_COLUMNS)
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (tenant) => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
      queryClient.invalidateQueries({ queryKey: ['tenant', tenant.id] })
    },
  })
}

export function useDeleteTenant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, confirmation }: { id: string; confirmation: string }) => {
      const { error } = await supabase.rpc('delete_tenant', {
        p_tenant_id: id,
        p_confirmation: confirmation,
      })
      if (error) throw error
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tenants'] }),
        queryClient.invalidateQueries({ queryKey: ['tenant-admins'] }),
        queryClient.invalidateQueries({ queryKey: ['tenant'] }),
      ])
    },
  })
}
