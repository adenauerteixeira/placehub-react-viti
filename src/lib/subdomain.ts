// Contexto de subdomínio (plataforma vs tenant) e construção de URLs entre
// subdomínios. Ver ARCHITECTURE.md — "Multi-tenancy / roteamento".

import { isLocalNetworkHost, subdomainLabel } from './hostname'

const PLATFORM_LABEL = 'app'
const PLATFORM_ROOT_DOMAIN = 'placehubapp.com.br'
const LOCAL_TENANT_KEY = 'placehub:dev-tenant'

// A seleção por IP é exclusiva do servidor de desenvolvimento. Cada aba
// mantém a escolha durante a navegação, pois não há subdomínios no IP.
export function localTenantSelection(search: string, stored: string | null): string | null {
  const requested = new URLSearchParams(search).get('tenant')
  const value = requested ?? stored
  return value && value !== 'platform' && /^[a-z0-9][a-z0-9-]{0,62}$/.test(value) ? value : null
}

function localNetworkContext(): SubdomainContext {
  if (typeof window === 'undefined') return { kind: 'platform' }
  let stored: string | null = null
  try { stored = window.sessionStorage.getItem(LOCAL_TENANT_KEY) } catch { /* armazenamento indisponível */ }
  const slug = localTenantSelection(window.location.search, stored)
  try {
    if (slug) window.sessionStorage.setItem(LOCAL_TENANT_KEY, slug)
    else window.sessionStorage.removeItem(LOCAL_TENANT_KEY)
  } catch { /* a URL ainda seleciona o portal */ }
  return slug ? { kind: 'tenant', slug } : { kind: 'platform' }
}

export type SubdomainContext =
  | { kind: 'platform' }
  | { kind: 'apex' }
  | { kind: 'tenant'; slug: string }
  | { kind: 'custom-domain'; hostname: string }

export function resolveSubdomainContext(
  hostname: string = window.location.hostname,
): SubdomainContext {
  if (import.meta.env.DEV && isLocalNetworkHost(hostname)) return localNetworkContext()
  // A confirmação de que o hostname pertence a um tenant vem da consulta
  // pública por `custom_domain`, não de uma lista hardcoded de domínios.
  const isPlatformHost =
    hostname === 'localhost'
    || hostname.endsWith('.localhost')
    || hostname === PLATFORM_ROOT_DOMAIN
    || hostname.endsWith(`.${PLATFORM_ROOT_DOMAIN}`)
  if (!isPlatformHost) {
    return { kind: 'custom-domain', hostname: hostname.toLowerCase() }
  }
  const label = subdomainLabel(hostname)
  if (!label) return { kind: 'apex' }
  if (label === PLATFORM_LABEL) return { kind: 'platform' }
  return { kind: 'tenant', slug: label }
}

function urlFor(host: string, path: string): string {
  const { protocol, port } = window.location
  return `${protocol}//${host}${port ? `:${port}` : ''}${path}`
}

export function platformUrl(path = '/'): string {
  if (import.meta.env.DEV && isLocalNetworkHost(window.location.hostname)) {
    const url = new URL(urlFor(window.location.hostname, path))
    url.searchParams.set('tenant', 'platform')
    return url.toString()
  }
  const root = window.location.hostname.endsWith('localhost') ? 'localhost' : PLATFORM_ROOT_DOMAIN
  return urlFor(`${PLATFORM_LABEL}.${root}`, path)
}

export function tenantUrl(slug: string, path = '/dashboard'): string {
  if (import.meta.env.DEV && isLocalNetworkHost(window.location.hostname)) {
    const url = new URL(urlFor(window.location.hostname, path))
    url.searchParams.set('tenant', slug)
    return url.toString()
  }
  const root = window.location.hostname.endsWith('localhost') ? 'localhost' : PLATFORM_ROOT_DOMAIN
  return urlFor(`${slug}.${root}`, path)
}

/** Endereço público do portal. No ambiente local, usa o mesmo servidor para testar o tenant. */
export function tenantPortalUrl(tenant: {
  slug: string
  custom_domain: string | null
  custom_domain_status: string
}): string | null {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(tenant.slug)) return null
  const host = window.location.hostname
  const local = import.meta.env.DEV && (isLocalNetworkHost(host) || host === 'localhost' || host.endsWith('.localhost'))
  if (local) return tenantUrl(tenant.slug, '/')

  const domain = tenant.custom_domain?.trim().toLowerCase()
  const validDomain = domain && domain.length <= 253 && domain.split('.').length >= 2
    && domain.split('.').every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
  if (tenant.custom_domain_status === 'verified' && validDomain) return 'https://' + domain + '/'
  return tenantUrl(tenant.slug, '/')
}
