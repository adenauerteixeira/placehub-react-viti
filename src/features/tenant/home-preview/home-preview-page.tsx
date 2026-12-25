import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowRight, Building2, Heart, MapPin, Menu, Search, SlidersHorizontal } from 'lucide-react'
import { formatAnnouncementLocation } from '@/lib/announcement-location'
import { ThemeScopeProvider } from '@/lib/theme-scope'
import { useTheme } from '@/lib/theme-provider'
import { ThemeToggle } from '@/components/theme-toggle'
import { FullscreenMessage, FullscreenSpinner } from '@/components/fullscreen-state'
import { TenantBrand } from '@/features/tenant-branding/tenant-brand'
import { useTenantFavicon } from '@/features/tenant-branding/use-tenant-favicon'
import { useTenantTitle } from '@/features/tenant-branding/use-tenant-title'
import { brandingAssetUrl } from '@/features/tenant-branding/api'
import { usePublicTenant } from '@/features/tenants/api'
import { announcementImageUrl, usePublicAnnouncementCovers, usePublicAnnouncements, type PropertyType, type TransactionType } from '@/features/announcements/api'
import { PROPERTY_TYPE_LABELS, PROPERTY_TYPE_ORDER, TRANSACTION_TYPE_LABELS } from '@/features/announcements/labels'
import { bannerAdImageUrl, usePublicBannerAds } from '@/features/tenant-banner-ads/api'
import { usePremiumFavorites } from '../premium-home/use-premium-favorites'
import './home-preview.css'

const effectivePrice = (a: { price: number; promotion: boolean; promotional_price: number | null }) => a.promotion && a.promotional_price != null ? a.promotional_price : a.price

const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

function ParcelArtwork() {
  return <svg viewBox="0 0 440 255" className="hp-parcels" aria-hidden="true" fill="none">
    <g stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
      <path d="M12 176 224 45 424 112 210 246Z M12 176l198 70M224 45l-14 201M54 150l199 71M97 124l199 71M140 97l199 72M182 70l200 72" />
      <path d="m64 195 211-132M115 213 326 80M165 231 375 96M31 164l198 71M76 137l199 71M119 110l200 72M162 83l200 72M204 57l200 72" opacity=".48" />
      <path d="m97 124 43-27 50 18-43 27Z" fill="currentColor" fillOpacity=".22" />
      <path d="m210 246 214-134M12 176 224 45" strokeWidth="2.5" />
    </g>
  </svg>
}

function safeAdLink(value: string | null | undefined) {
  if (!value) return null
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null
  } catch { return null }
}

export function HomePreviewPage({ slug }: { slug: string }) {
  const { data: tenant, isLoading, isError } = usePublicTenant(slug)
  const { data: announcements, isLoading: loadingListings, isError: listingError, refetch } = usePublicAnnouncements(tenant?.id)
  const ids = useMemo(() => announcements?.map((item) => item.id) ?? [], [announcements])
  const { data: covers } = usePublicAnnouncementCovers(ids)
  const { data: ads } = usePublicBannerAds(tenant?.id)
  const { favorites, isFavorite, toggle } = usePremiumFavorites(tenant?.id)
  const { resolvedTheme } = useTheme()
  const [scope, setScope] = useState<HTMLDivElement | null>(null)
  const [search, setSearch] = useState('')
  const [purpose, setPurpose] = useState<TransactionType | 'all'>('all')
  const [city, setCity] = useState('all')
  const [category, setCategory] = useState<PropertyType | 'all'>('all')
  const [sort, setSort] = useState('relevance')
  const [maxPrice, setMaxPrice] = useState('')
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const cities = useMemo(() => Array.from(new Set((announcements ?? []).map((a) => a.city).filter((c): c is string => !!c))).sort(), [announcements])
  const categories = useMemo(() => PROPERTY_TYPE_ORDER.filter((type) => announcements?.some((a) => a.property_type === type)), [announcements])
  const results = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR')
    const filtered = (announcements ?? []).filter((a) =>
      (purpose === 'all' || a.transaction_type === purpose) &&
      (city === 'all' || a.city === city) &&
      (category === 'all' || a.property_type === category) &&
      (!onlyFavorites || favorites.includes(a.id)) &&
      (!maxPrice || effectivePrice(a) <= Number(maxPrice)) &&
      (!term || [a.title, a.subtitle, a.city, a.neighborhood, a.reference_code].some((v) => v?.toLocaleLowerCase('pt-BR').includes(term))),
    )
    if (sort !== 'relevance') filtered.sort((a, b) => (effectivePrice(a) - effectivePrice(b)) * (sort === 'asc' ? 1 : -1))
    return filtered
  }, [announcements, search, purpose, city, category, onlyFavorites, favorites, maxPrice, sort])

  useTenantFavicon(tenant?.favicon_path ?? null, tenant?.updated_at ?? '')
  useTenantTitle(tenant?.name ?? null)

  if (isLoading) return <FullscreenSpinner />
  if (isError || !tenant) return <FullscreenMessage title="Imobiliária não encontrada" description="Confira o endereço da página." />

  const ad = tenant.public_hero_enabled ? ads?.[0] : undefined
  const featured = (announcements ?? []).find((a) => a.featured && covers?.[a.id]) ?? (announcements ?? []).find((a) => covers?.[a.id]) ?? announcements?.[0]
  const heroImage = ad?.image_path ? bannerAdImageUrl(ad.image_path, ad.updated_at) : featured && covers?.[featured.id] ? announcementImageUrl(covers[featured.id]) : null
  const adLink = safeAdLink(ad?.link_url)
  const placeholder = brandingAssetUrl(tenant.placeholder_image_path, tenant.updated_at)
  const hasFilters = !!(search || purpose !== 'all' || city !== 'all' || category !== 'all' || maxPrice || onlyFavorites)
  function reset() {
    setSearch(''); setPurpose('all'); setCity('all'); setCategory('all'); setMaxPrice(''); setOnlyFavorites(false); setSort('relevance')
  }

  return <ThemeScopeProvider value={scope}>
    <div ref={setScope} className={'home-preview' + (resolvedTheme === 'dark' ? ' hp-dark' : '')}>
      <div className="hp-preview-bar"><span>Prévia do novo portal</span><Link to="/">Voltar à página atual</Link></div>
      <header className="hp-header">
        <div className="hp-header-inner">
          <TenantBrand tenant={tenant} dark={resolvedTheme === 'dark'} showInstitutional />
          <nav aria-label="Navegação principal">
            <a href="#imoveis">Imóveis</a><Link to="/corretores">Corretores</Link>
            <ThemeToggle /><Link className="hp-login" to="/login">Entrar</Link>
            <details className="hp-mobile-nav"><summary aria-label="Abrir navegação"><Menu size={20} /></summary><div><a href="#imoveis">Imóveis</a><Link to="/corretores">Corretores</Link></div></details>
          </nav>
        </div>
      </header>
      <main className="hp-main">
        <section className="hp-hero">
          <div className="hp-hero-copy">
            <div className="hp-kicker"><span /> {tenant.name}</div>
            <h1>Encontre seu próximo imóvel.</h1>
            <p>Explore imóveis e oportunidades com a {tenant.name}.</p>
          </div>
          <div className={"hp-hero-visual" + (ad?.image_fit === "contain" ? " hp-ad-contain" : "")} style={ad?.image_fit === "contain" ? { backgroundColor: ad.background_color } : undefined}>
            {heroImage ? <img src={heroImage} alt="" /> : <ParcelArtwork />}
            {ad ? <div className="hp-visual-caption"><small>Publicidade · {ad.company_name}</small><strong>{ad.title || ad.company_name}</strong>
              {ad.subtitle && <span>{ad.subtitle}</span>}
              {adLink && <a href={adLink} target="_blank" rel="noopener noreferrer">{ad.link_label || 'Conhecer'} <ArrowRight size={15} /></a>}
            </div> : featured && heroImage ? <div className="hp-visual-caption"><small>Imóvel em destaque</small><strong>{featured.title}</strong><Link to={'/anuncios/' + featured.slug}>Ver imóvel <ArrowRight size={15} /></Link></div> : null}
          </div>
        </section>

        <form className="hp-search" onSubmit={(e) => { e.preventDefault(); document.getElementById('imoveis')?.scrollIntoView({ behavior: 'smooth' }) }}>
          <label className="hp-search-text"><span>Buscar imóvel</span><div><Search size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cidade, bairro ou código" /></div></label>
          <label><span>Finalidade</span><select value={purpose} onChange={(e) => setPurpose(e.target.value as typeof purpose)}><option value="all">Todas</option>{Object.entries(TRANSACTION_TYPE_LABELS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
          <label><span>Cidade</span><select value={city} onChange={(e) => setCity(e.target.value)}><option value="all">Todas as cidades</option>{cities.map((c) => <option key={c}>{c}</option>)}</select></label>
          <button className="hp-search-button" type="submit"><Search size={17} /> Buscar</button>
        </form>

        <section id="imoveis" className="hp-listings">
          <div className="hp-section-heading"><div><div className="hp-section-label">Catálogo imobiliário</div><h2>Imóveis disponíveis</h2></div>
            <button type="button" className={'hp-favorite-filter' + (onlyFavorites ? ' active' : '')} onClick={() => setOnlyFavorites(!onlyFavorites)} aria-pressed={onlyFavorites}><Heart size={16} /> Favoritos ({favorites.length})</button>
          </div>
          <div className="hp-filter-row">
            <div className="hp-categories" aria-label="Tipo de imóvel">
              <button type="button" className={category === 'all' ? 'active' : ''} aria-pressed={category === 'all'} onClick={() => setCategory('all')}>Todos</button>
              {categories.map((type) => <button key={type} type="button" className={category === type ? 'active' : ''} aria-pressed={category === type} onClick={() => setCategory(type)}>{PROPERTY_TYPE_LABELS[type]}</button>)}
            </div>
            <details className="hp-advanced"><summary><SlidersHorizontal size={16} /> Filtros</summary><div><label>Preço máximo (R$)<input type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Sem limite" /></label></div></details>
          </div>
          <div className="hp-results-meta"><span>{results.length} {results.length === 1 ? 'imóvel' : 'imóveis'}{hasFilters && <button onClick={reset} type="button">Limpar filtros</button>}</span>
            <label>Ordenar <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="relevance">Relevância</option><option value="asc">Menor preço</option><option value="desc">Maior preço</option></select></label>
          </div>
          {loadingListings ? <p className="hp-empty">Carregando imóveis…</p> : listingError ? <p className="hp-empty">Não foi possível carregar os imóveis. <button onClick={() => void refetch()}>Tentar novamente</button></p>
            : results.length === 0 ? <p className="hp-empty">Nenhum imóvel encontrado. {hasFilters && <button onClick={reset}>Limpar filtros</button>}</p>
            : <div className="hp-grid">{results.map((a) => {
              const image = covers?.[a.id] ? announcementImageUrl(covers[a.id]) : placeholder
              return <article className="hp-card" key={a.id}>
                <div className="hp-card-image">
                  <Link to={'/anuncios/' + a.slug} aria-label={'Ver ' + a.title}>{image ? <img src={image} alt={a.title} loading="lazy" /> : <div className="hp-image-empty"><Building2 size={34} /></div>}</Link>
                  <span className="hp-card-tag">{PROPERTY_TYPE_LABELS[a.property_type]}</span>
                  <button type="button" className="hp-heart" onClick={() => toggle(a.id)} aria-pressed={isFavorite(a.id)} aria-label={isFavorite(a.id) ? 'Remover dos favoritos' : 'Salvar nos favoritos'}><Heart size={18} fill={isFavorite(a.id) ? 'currentColor' : 'none'} /></button>
                </div>
                <Link className="hp-card-body" to={'/anuncios/' + a.slug}>
                  <span className="hp-card-purpose">{TRANSACTION_TYPE_LABELS[a.transaction_type]}</span>
                  <h3>{a.title}</h3>
                  {(a.neighborhood || a.city || a.state) && <p><MapPin size={15} /> {formatAnnouncementLocation(a)}</p>}
                  <div className="hp-card-price">{money(effectivePrice(a))} <ArrowRight size={18} /></div>
                </Link>
              </article>
            })}</div>}
        </section>
        <a href="#imoveis" className="hp-scroll"><ArrowDown size={15} /> Explorar catálogo</a>
      </main>
      <footer className="hp-footer">© {new Date().getFullYear()} {tenant.name} · PlaceHub</footer>
    </div>
  </ThemeScopeProvider>
}
