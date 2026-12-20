import { resolveSubdomainContext } from './subdomain'

/** Identifica o contexto solicitado. O banco valida o vínculo em cada requisição. */
export function tenantContextHeader(): string | null {
  if (typeof window === 'undefined') return null
  const context = resolveSubdomainContext()
  if (context.kind === 'tenant') return 'slug:' + context.slug
  if (context.kind === 'custom-domain') return 'host:' + context.hostname
  return null
}
