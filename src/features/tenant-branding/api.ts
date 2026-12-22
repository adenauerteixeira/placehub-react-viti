import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export type BrandingAsset =
  | 'logo-light'
  | 'logo-dark'
  | 'email-logo'
  | 'background-image'
  | 'animated-hero-image'
  | 'favicon'
  | 'placeholder-image'
  | 'home-intro-svg'

const BUCKET = 'tenant-branding'

const PATH_COLUMN: Record<
  BrandingAsset,
  | 'logo_light_path'
  | 'logo_dark_path'
  | 'email_logo_path'
  | 'background_image_path'
  | 'animated_hero_image_path'
  | 'favicon_path'
  | 'placeholder_image_path'
  | 'home_intro_svg_path'
> = {
  'logo-light': 'logo_light_path',
  'logo-dark': 'logo_dark_path',
  'email-logo': 'email_logo_path',
  'background-image': 'background_image_path',
  'animated-hero-image': 'animated_hero_image_path',
  favicon: 'favicon_path',
  'placeholder-image': 'placeholder_image_path',
  'home-intro-svg': 'home_intro_svg_path',
}

export function brandingAssetUrl(path: string | null, updatedAt: string): string | null {
  if (!path) return null
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return `${data.publicUrl}?v=${new Date(updatedAt).getTime()}`
}

export type TenantColorsInput = {
  primary_color: string
  secondary_color: string
  accent_color: string
  light_background_color: string
  light_surface_color: string
  light_text_color: string
  light_muted_text_color: string
  light_border_color: string
  dark_primary_color: string
  dark_accent_color: string
  dark_background_color: string
  dark_surface_color: string
  dark_text_color: string
  dark_muted_text_color: string
  dark_border_color: string
  logo_light_background_color: string
  logo_dark_background_color: string
  logo_light_background_transparent: boolean
  logo_dark_background_transparent: boolean
  email_logo_background_color: string
  email_logo_background_transparent: boolean
  public_home_variant: 'classic' | 'animated' | 'showcase' | 'premium'
  public_hero_full_width: boolean
  public_hero_autoplay_seconds: number
  public_hero_autoplay_reverse: boolean
  public_hero_show_arrows: boolean
  public_hero_show_border: boolean
  public_hero_sticky: boolean
  public_hero_slide_padding_top: number
  public_hero_slide_padding_right: number
  public_hero_slide_padding_bottom: number
  public_hero_slide_padding_left: number
  animated_hero_show_image: boolean
  animated_hero_show_particles: boolean
  home_intro_enabled: boolean
  home_intro_replay: 'once_per_session' | 'always'
  home_intro_duration_seconds: number
  home_intro_backdrop_color: string
  training_enabled: boolean
  address: string
  neighborhood: string
  city: string
  state: string
  zip_code: string
  phone: string
  creci_juridico: string
  public_header_display_name: string
  public_header_show_logo: boolean
  public_header_show_name: boolean
  public_header_show_creci: boolean
  public_header_name_light_color: string
  public_header_name_dark_color: string
}

export function useUpdateTenantColors(tenantId: string, basic = false) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: TenantColorsInput) => {
      const { error } = await supabase
        .from('tenants')
        .update({
          ...(basic ? {
            primary_color: input.primary_color, secondary_color: input.secondary_color, accent_color: input.accent_color,
            light_background_color: input.light_background_color, light_surface_color: input.light_surface_color,
            light_text_color: input.light_text_color, light_muted_text_color: input.light_muted_text_color,
            light_border_color: input.light_border_color, dark_primary_color: input.dark_primary_color,
            dark_accent_color: input.dark_accent_color, dark_background_color: input.dark_background_color,
            dark_surface_color: input.dark_surface_color, dark_text_color: input.dark_text_color,
            dark_muted_text_color: input.dark_muted_text_color, dark_border_color: input.dark_border_color,
            logo_light_background_color: input.logo_light_background_color, logo_dark_background_color: input.logo_dark_background_color,
            logo_light_background_transparent: input.logo_light_background_transparent,
            logo_dark_background_transparent: input.logo_dark_background_transparent,
            training_enabled: input.training_enabled,
          } : input),
          address: input.address || null,
          neighborhood: input.neighborhood || null,
          city: input.city || null,
          state: input.state || null,
          zip_code: input.zip_code || null,
          phone: input.phone || null,
          creci_juridico: input.creci_juridico || null,
          ...(!basic ? { public_header_display_name: input.public_header_display_name || null } : {}),
        })
        .eq('id', tenantId)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant', tenantId] })
    },
  })
}

export type OwnBannerInput = {
  public_hero_title: string
  public_hero_subtitle: string
  public_hero_subtitle_2: string
  public_hero_link_url: string
  public_hero_link_label: string
  public_hero_image_fit: 'cover' | 'contain'
  public_hero_display_seconds: string
  public_hero_image_align: 'left' | 'center' | 'right'
  public_hero_background_color: string
  public_hero_title_color: string
  public_hero_subtitle_color: string
  public_hero_subtitle_2_color: string
  public_hero_overlay_color: string
  public_hero_overlay_opacity: number
  public_hero_border_color: string
  public_hero_border_width: number
}

/** Salva só os campos do Banner Próprio — não usa `useUpdateTenantColors`
 * pra não sobrescrever cores/outras configs com o snapshot desatualizado
 * que um diálogo isolado teria. */
export function useUpdateOwnBanner(tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: OwnBannerInput) => {
      const { error } = await supabase
        .from('tenants')
        .update({
          public_hero_title: input.public_hero_title || null,
          public_hero_subtitle: input.public_hero_subtitle || null,
          public_hero_subtitle_2: input.public_hero_subtitle_2 || null,
          public_hero_link_url: input.public_hero_link_url || null,
          public_hero_link_label: input.public_hero_link_label || null,
          public_hero_image_fit: input.public_hero_image_fit,
          public_hero_display_seconds: input.public_hero_display_seconds
            ? Number(input.public_hero_display_seconds)
            : null,
          public_hero_image_align: input.public_hero_image_align,
          public_hero_background_color: input.public_hero_background_color,
          public_hero_title_color: input.public_hero_title_color,
          public_hero_subtitle_color: input.public_hero_subtitle_color,
          public_hero_subtitle_2_color: input.public_hero_subtitle_2_color,
          public_hero_overlay_color: input.public_hero_overlay_color,
          public_hero_overlay_opacity: input.public_hero_overlay_opacity,
          public_hero_border_color: input.public_hero_border_color,
          public_hero_border_width: input.public_hero_border_width,
        })
        .eq('id', tenantId)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant', tenantId] })
    },
  })
}

/** Ativo da linha "Banner Próprio" — só decide se o slide próprio entra na
 * rotação da Vitrine, independente do switch global `public_hero_enabled`
 * (aba Página pública), que liga/desliga a seção inteira. */
export function useToggleOwnBannerActive(tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (public_hero_own_active: boolean) => {
      const { error } = await supabase
        .from('tenants')
        .update({ public_hero_own_active })
        .eq('id', tenantId)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant', tenantId] })
    },
  })
}

export function useTogglePublicHeroEnabled(tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (public_hero_enabled: boolean) => {
      const { error } = await supabase
        .from('tenants')
        .update({ public_hero_enabled })
        .eq('id', tenantId)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant', tenantId] })
    },
  })
}

export function useSendTestEmail() {
  return useMutation({
    mutationFn: async (to: string) => {
      const { data, error } = await supabase.functions.invoke('send-notification-email', {
        body: { type: 'test', to },
      })
      if (error) {
        let message = error.message
        try {
          const body = await error.context?.json()
          if (body?.error) message = body.error
        } catch {
          // resposta sem corpo JSON legível — mantém error.message
        }
        throw new Error(message)
      }
      if (!data?.sent) throw new Error(data?.reason || 'Falha ao enviar o e-mail de teste.')
      return data
    },
  })
}

export function useUploadBrandingAsset(tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ asset, file }: { asset: BrandingAsset; file: File }) => {
      const ext = file.name.split('.').pop() || 'png'
      const path = `${tenantId}/${asset}.${ext}`

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, { upsert: true, contentType: file.type })
      if (uploadError) throw uploadError

      const { error: updateError } = await supabase
        .from('tenants')
        .update({ [PATH_COLUMN[asset]]: path })
        .eq('id', tenantId)
      if (updateError) throw updateError

      return path
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant', tenantId] })
    },
  })
}

export function useRemoveBrandingAsset(tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ asset, currentPath }: { asset: BrandingAsset; currentPath: string }) => {
      await supabase.storage.from(BUCKET).remove([currentPath])

      const { error } = await supabase
        .from('tenants')
        .update({ [PATH_COLUMN[asset]]: null })
        .eq('id', tenantId)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant', tenantId] })
    },
  })
}
