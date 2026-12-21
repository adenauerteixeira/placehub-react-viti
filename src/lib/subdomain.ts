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
  | { kind: 'marketing' }
  | { kind: 'apex' }
  | { kind: 'tenant'; slug: string }
  | { kind: 'custom-domain'; hostname: string }

export function resolveSubdomainContext(
  hostname: string = window.location.hostname,
): SubdomainContext {
  const normalized = hostname.toLowerCase()
  if (normalized === `www.${PLATFORM_ROOT_DOMAIN}` || (import.meta.env.DEV && normalized === 'www.localhost')) return { kind: 'marketing' }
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

type PortalTenant = {
  slug: string
  custom_domain: string | null
  custom_domain_status: string
}

const validTenantSlug = (slug: string) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)

/** Endereço de produção, inclusive durante o desenvolvimento local. */
export function tenantProductionPortalUrl(tenant: PortalTenant): string | null {
  if (!validTenantSlug(tenant.slug)) return null
  const domain = tenant.custom_domain?.trim().toLowerCase()
  const validDomain = domain && domain.length <= 253 && domain.split('.').length >= 2
    && domain.split('.').every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
  if (tenant.custom_domain_status === 'verified' && validDomain) return 'https://' + domain + '/'
  return 'https://' + tenant.slug + '.' + PLATFORM_ROOT_DOMAIN + '/'
}

/** O link local só está disponível no servidor de desenvolvimento. */
export function tenantLocalPortalUrl(tenant: PortalTenant): string | null {
  if (!validTenantSlug(tenant.slug) || !import.meta.env.DEV) return null
  const host = window.location.hostname
  const local = isLocalNetworkHost(host) || host === 'localhost' || host.endsWith('.localhost')
  return local ? tenantUrl(tenant.slug, '/') : null
}

/** Endereço público no ambiente atual. */
export function tenantPortalUrl(tenant: PortalTenant): string | null {
  return tenantLocalPortalUrl(tenant) ?? tenantProductionPortalUrl(tenant)
}
