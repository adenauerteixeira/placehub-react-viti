import { useMemo, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FullscreenMessage, FullscreenSpinner } from '@/components/fullscreen-state'
import { cn } from '@/lib/utils'
import { useTheme } from '@/lib/theme-provider'
import { ThemeScopeProvider } from '@/lib/theme-scope'
import { usePublicAnnouncementCovers, usePublicAnnouncements } from '@/features/announcements/api'
import { groupAnnouncementsByType } from '@/features/announcements/labels'
import { brandingAssetUrl } from '@/features/tenant-branding/api'
import { tenantThemeVars } from '@/features/tenant-branding/apply-tenant-theme'
import { withNavyGoldPalette, withNavyGoldAdPalette } from '@/features/tenant-branding/navy-gold-palette'
import { useTenantFavicon } from '@/features/tenant-branding/use-tenant-favicon'
import { useTenantTitle } from '@/features/tenant-branding/use-tenant-title'
import { usePublicBannerAds } from '@/features/tenant-banner-ads/api'
import { usePublicTenant } from '@/features/tenants/api'
import { PremiumHeader } from './premium-header'
import { PremiumHero } from './premium-hero'
import { PremiumCategoryIntro } from './premium-category-intro'
import { PremiumCategoryNav } from './premium-category-nav'
import { PremiumCategorySection } from './premium-category-section'
import { PremiumFooter } from './premium-footer'
import { PremiumHomeIntroOverlay, usePremiumHomeIntroPhase } from './premium-home-intro'
import { PremiumScrollCue } from './premium-scroll-cue'
import { PremiumWhatsappFab } from './premium-whatsapp-fab'
import { matchesPropertySearch } from './property-search'
import { DEFAULT_PREMIUM_FILTERS, type PremiumFilters } from './premium-search-bar'
import { usePremiumFavorites } from './use-premium-favorites'

export function PremiumTenantHomePage({ slug }: { slug: string }) {
  const useCasahPalette = slug.toLowerCase() === 'casah'
  const { data: originalTenant, isLoading, isError } = usePublicTenant(slug)
  const tenant = useMemo(() => originalTenant && useCasahPalette ? withNavyGoldPalette(originalTenant) : originalTenant, [originalTenant, useCasahPalette])
  const { resolvedTheme } = useTheme()
  const { data: announcements } = usePublicAnnouncements(tenant?.id)
  const announcementIds = useMemo(() => announcements?.map((a) => a.id) ?? [], [announcements])
  const { data: covers } = usePublicAnnouncementCovers(announcementIds)
  const { data: originalAds } = usePublicBannerAds(tenant?.id)
  const ads = useMemo(() => useCasahPalette ? originalAds?.map(withNavyGoldAdPalette) : originalAds, [originalAds, useCasahPalette])
  const { favorites, isFavorite, toggle: toggleFavorite } = usePremiumFavorites(tenant?.id)
  const [scopeEl, setScopeEl] = useState<HTMLDivElement | null>(null)
  const [filters, setFilters] = useState<PremiumFilters>(DEFAULT_PREMIUM_FILTERS)

  useTenantFavicon(tenant?.favicon_path ?? null, tenant?.updated_at ?? '')
  useTenantTitle(tenant?.name ?? null, tenant ? `${tenant.name} | Imóveis${tenant.city ? ` em ${tenant.city}` : ''}` : undefined)

  const cities = useMemo(() => {
    if (!announcements) return []
    return Array.from(new Set(announcements.map((a) => a.city).filter((c): c is string => !!c))).sort()
  }, [announcements])

  const priceBounds = useMemo<[number, number]>(() => {
    if (!announcements || announcements.length === 0) return [0, 0]
    const prices = announcements.map((a) => a.promotional_price ?? a.price)
    const min = Math.min(...prices)
    const max = Math.max(...prices)
    return min === max ? [min, min + 1] : [min, max]
  }, [announcements])

  const filteredAnnouncements = useMemo(() => {
    if (!announcements) return []
    const filtered = announcements.filter((a) => {
      if (!matchesPropertySearch(a, filters.query)) return false
      if (filters.transactionType !== 'all' && a.transaction_type !== filters.transactionType) return false
      if (filters.propertyType !== 'all' && a.property_type !== filters.propertyType) return false
      if (filters.city !== 'all' && a.city !== filters.city) return false
      if (filters.onlyFavorites && !isFavorite(a.id)) return false
      if (filters.priceRange) {
        const price = a.promotional_price ?? a.price
        if (price < filters.priceRange[0] || price > filters.priceRange[1]) return false
      }
      return true
    })

    if (filters.sortBy === 'price_asc' || filters.sortBy === 'price_desc') {
      const direction = filters.sortBy === 'price_asc' ? 1 : -1
      return [...filtered].sort(
        (a, b) => ((a.promotional_price ?? a.price) - (b.promotional_price ?? b.price)) * direction,
      )
    }
    return filtered
  }, [announcements, filters, isFavorite])

  const sections = useMemo(() => groupAnnouncementsByType(filteredAnnouncements), [filteredAnnouncements])
  const hasAnnouncements = (announcements?.length ?? 0) > 0
  const showCategoryIntro = hasAnnouncements && sections.length > 1
  const introEnabled = showCategoryIntro && !!tenant?.home_intro_enabled && !!tenant?.home_intro_svg_path
  const introPhase = usePremiumHomeIntroPhase(
    introEnabled,
    tenant?.id ?? '',
    tenant?.home_intro_replay ?? 'once_per_session',
    tenant?.home_intro_duration_seconds ?? 6.3,
  )

  if (isLoading) return <FullscreenSpinner />
  if (isError || !tenant) {
    return (
      <FullscreenMessage
        title="Imobiliária não encontrada"
        description="Confira o endereço ou fale com quem te enviou o link."
      />
    )
  }

  const dark = resolvedTheme === 'dark'
  // 'intro': SVG desenhando, conteúdo real escondido. 'fading': SVG e
  // conteúdo real esmaecem juntos (crossfade), no mesmo intervalo — daí os
  // dois lerem 'fading' aqui. 'done': só o conteúdo real, intro desmontada.
  const introOverlayMounted = introEnabled && introPhase !== 'done'
  const introContentHidden = introEnabled && introPhase === 'intro'
  const introSvgUrl = introEnabled ? brandingAssetUrl(tenant.home_intro_svg_path, tenant.updated_at) : null
  const placeholderUrl = brandingAssetUrl(tenant.placeholder_image_path, tenant.updated_at)

  return (
    <MotionConfig reducedMotion="user">
      <ThemeScopeProvider value={scopeEl}>
        <div
          ref={setScopeEl}
          className="bg-background text-foreground flex min-h-dvh flex-col"
          style={{ ...tenantThemeVars(tenant, resolvedTheme), ...(useCasahPalette ? { '--promo-gradient-start': '#17283f', '--promo-gradient-end': '#304762', ...(resolvedTheme === 'light' ? { '--primary-foreground': '#e0c387' } : {}) } : {}) }}
        >
          <PremiumHeader tenant={tenant} dark={dark} transparentOverHero={tenant.public_hero_enabled} navyGold={useCasahPalette} />

          <main className={cn('flex flex-1 flex-col gap-12 pb-16', !tenant.public_hero_enabled && 'pt-16')}>
            {/* A primeira dobra reserva espaço para a intro e mantém o catálogo
                abaixo dela. A grade centraliza os cards no espaço disponível
                entre a busca e o indicador de rolagem. */}
            <div className={cn('flex flex-col', showCategoryIntro && (useCasahPalette ? 'min-h-svh pb-[calc(4.25rem+env(safe-area-inset-bottom))] sm:pb-[calc(3rem+env(safe-area-inset-bottom))]' : 'min-h-screen'))}>
              <PremiumHero
                tenant={tenant}
                ads={ads ?? []}
                heroEnabled={tenant.public_hero_enabled}
                filters={filters}
                onFiltersChange={setFilters}
                cities={cities}
                priceBounds={priceBounds}
                resultCount={filteredAnnouncements.length}
                favoritesCount={favorites.length}
                enableTextSearch={useCasahPalette}
              />
              {showCategoryIntro && (
                <div className="relative flex min-h-0 flex-1 flex-col">
                  {introOverlayMounted && introSvgUrl && (
                    <PremiumHomeIntroOverlay
                      svgUrl={introSvgUrl}
                      dark={dark}
                      backdropColor={tenant.home_intro_backdrop_color}
                      phase={introPhase}
                    />
                  )}
                  <div
                    inert={introContentHidden}
                    className={cn(
                      'flex min-h-0 flex-1 flex-col ease-out',
                      introContentHidden ? 'opacity-0 duration-0' : 'opacity-100 transition-opacity duration-700',
                    )}
                  >
                    <PremiumCategoryIntro sections={sections} compact={useCasahPalette} />
                    <PremiumScrollCue compact={useCasahPalette} />
                  </div>
                </div>
              )}
            </div>

            {!hasAnnouncements ? (
              <div className="mx-auto w-full max-w-md px-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Anúncios em breve</CardTitle>
                    <CardDescription>
                      O catálogo público de imóveis de {tenant.name} está em construção. Volte em breve.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-muted-foreground text-sm">
                    {tenant.email && <p>{tenant.email}</p>}
                    {tenant.phone && <p>{tenant.phone}</p>}
                  </CardContent>
                </Card>
              </div>
            ) : (
              <>
                <PremiumCategoryNav sections={sections} />

                <div id="catalogo-imoveis" className="mx-auto flex w-full max-w-6xl scroll-mt-24 flex-col gap-12 px-6">
                  {sections.length === 0 ? (
                    <p className="text-muted-foreground py-12 text-center">
                      Nenhum imóvel encontrado com esses filtros.
                    </p>
                  ) : (
                    sections.map((section, index) => (
                      <PremiumCategorySection
                        key={section.type}
                        section={section}
                        covers={covers}
                        placeholderUrl={placeholderUrl}
                        isFavorite={isFavorite}
                        onToggleFavorite={toggleFavorite}
                        isFirst={index === 0}
                        isLast={index === sections.length - 1}
                        hasCategoryNav={sections.length > 1}
                      />
                    ))
                  )}
                </div>
              </>
            )}
          </main>

          <PremiumFooter tenant={tenant} showBackToTop />
          <PremiumWhatsappFab tenant={tenant} visible={!introContentHidden} />
        </div>
      </ThemeScopeProvider>
    </MotionConfig>
  )
}
