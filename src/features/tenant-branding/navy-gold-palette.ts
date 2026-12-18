import type { BannerAd } from '@/features/tenant-banner-ads/api'
import type { Tenant } from '@/features/tenants/api'

/** Paleta aplicada somente à cópia em memória usada pela prévia local. */
export function withNavyGoldPreview(tenant: Tenant): Tenant {
  return {
    ...tenant,
    primary_color: '#17283f',
    secondary_color: '#304762',
    accent_color: '#b99550',
    light_background_color: '#f3f3f0',
    light_surface_color: '#ffffff',
    light_text_color: '#18263a',
    light_muted_text_color: '#596779',
    light_border_color: '#d0d6de',
    dark_primary_color: '#d5b678',
    dark_accent_color: '#b99550',
    dark_background_color: '#101e32',
    dark_surface_color: '#203149',
    dark_text_color: '#f4f1e9',
    dark_muted_text_color: '#bdc9d9',
    dark_border_color: '#394d65',
    public_header_name_light_color: '#17283f',
    public_header_name_dark_color: '#f4f1e9',
    public_hero_background_color: '#17283f',
    public_hero_title_color: '#f4f1e9',
    public_hero_subtitle_color: '#e0c387',
    public_hero_subtitle_2_color: '#f4f1e9',
    public_hero_overlay_color: '#17283f',
    public_hero_border_color: '#b99550',
  }
}

/** Mantém a imagem e a identificação do patrocinador na prévia. */
export function withNavyGoldAdPreview(ad: BannerAd): BannerAd {
  const light = !ad.image_path || ad.image_fit === 'contain'
  return {
    ...ad,
    background_color: light ? '#f3f3f0' : '#17283f',
    title_color: light ? '#17283f' : '#f4f1e9',
    subtitle_color: light ? '#43566f' : '#e0c387',
    subtitle_2_color: light ? '#43566f' : '#f4f1e9',
    overlay_color: light ? '#f3f3f0' : '#17283f',
    border_color: '#b99550',
  }
}
