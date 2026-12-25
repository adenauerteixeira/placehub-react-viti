import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronUp, Mail, MapPin, Phone } from 'lucide-react'
import { formatPhoneDisplay } from '@/lib/phone'
import { formatZipCode } from '@/lib/viacep'
import type { Tenant } from '@/features/tenants/api'

/** Rodapé institucional da Premium — substitui o `AppFooter` fixo e estreito
 * do dashboard (não usado nessa variante) por um rodapé maior, em fluxo
 * normal de página, com colunas de contato e navegação. */
export function PremiumFooter({ tenant, showBackToTop = false }: { tenant: Tenant; showBackToTop?: boolean }) {
  const [canReturnToTop, setCanReturnToTop] = useState(false)

  useEffect(() => {
    if (!showBackToTop) return

    const update = () => {
      const root = document.documentElement
      setCanReturnToTop(root.scrollHeight > root.clientHeight && window.scrollY > 160)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    const observer = new ResizeObserver(update)
    observer.observe(document.body)

    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      observer.disconnect()
    }
  }, [showBackToTop])
  const copyright = `© ${new Date().getFullYear()} ${tenant.name} — Conectando imóveis, corretores e oportunidades.`
  const addressLines = [
    tenant.address,
    [tenant.neighborhood, [tenant.city, tenant.state].filter(Boolean).join(' - ')]
      .filter(Boolean)
      .join(', '),
    tenant.zip_code && `CEP ${formatZipCode(tenant.zip_code)}`,
  ].filter(Boolean) as string[]

  return (
    <footer className="bg-muted/30 border-t">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-6 py-12 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <span className="text-lg font-semibold">{tenant.name}</span>
          <p className="text-muted-foreground text-sm">Conectando imóveis, corretores e oportunidades.</p>
          {tenant.creci_juridico && (
            <span className="text-muted-foreground text-xs">CRECI-J {tenant.creci_juridico}</span>
          )}
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <span className="font-medium">Contato</span>
          {tenant.phone && (
            <span className="text-muted-foreground flex items-center gap-2">
              <Phone className="size-4" /> {formatPhoneDisplay(tenant.phone)}
            </span>
          )}
          {tenant.email && (
            <span className="text-muted-foreground flex items-center gap-2">
              <Mail className="size-4" /> {tenant.email}
            </span>
          )}
          {addressLines.length > 0 && (
            <span className="text-muted-foreground flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0" />
              <span className="flex flex-col">
                {addressLines.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <span className="font-medium">Navegação</span>
          <Link to="/corretores" className="text-muted-foreground hover:text-foreground w-fit">
            Corretores
          </Link>
          <Link to="/login" className="text-muted-foreground hover:text-foreground w-fit">
            Área do corretor
          </Link>
        </div>
      </div>

      {showBackToTop && canReturnToTop && (
        <div className="mx-auto flex max-w-6xl justify-center px-6 pb-6 sm:justify-end">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}
            className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ChevronUp aria-hidden className="size-4" />
            Voltar ao topo
          </button>
        </div>
      )}

      <div aria-hidden="true" className="h-[calc(3.5rem+env(safe-area-inset-bottom))] sm:h-[calc(2.25rem+env(safe-area-inset-bottom))]" />
      <div
        className="bg-background text-muted-foreground fixed inset-x-0 bottom-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-bottom))] items-center justify-center border-t px-2 text-center whitespace-nowrap sm:h-[calc(2.25rem+env(safe-area-inset-bottom))]"
        style={{ fontSize: `clamp(6px, ${100 / (copyright.length * 0.56 + 2)}vw, 12px)` }}
      >
        {copyright}
      </div>
    </footer>
  )
}
