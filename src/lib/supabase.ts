import { createClient } from '@supabase/supabase-js'
import { cookieStorage } from './cookie-storage'
import { tenantContextHeader } from './tenant-context'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env.local and fill it in.',
  )
}

// Sessão via cookie no domínio raiz (.placehub.app) para que o login feito em
// qualquer subdomínio (plataforma ou tenant) valha para todos os outros.
// Ver docs/ARCHITECTURE.md — item "Login único / SSO entre subdomínios".
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: {
    fetch: (input, init) => {
      const headers = new Headers(input instanceof Request ? input.headers : undefined)
      new Headers(init?.headers).forEach((value, key) => headers.set(key, value))
      const tenant = tenantContextHeader()
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      if (tenant && /\/(rest|functions|storage)\/v1\//.test(url)) headers.set('x-placehub-tenant', tenant)
      return fetch(input, { ...init, headers })
    },
  },
  auth: {
    storage: cookieStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
