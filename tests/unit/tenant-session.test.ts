import { describe, expect, it } from 'vitest'
import { canUseTenantSession } from '../../src/features/auth/tenant-session.js'

describe('sessão no login da imobiliária', () => {
  it('solicita login para superadministrador ou conta sem vínculo', () => {
    expect(canUseTenantSession({ role: 'super_admin', tenant_id: null, is_active: true })).toBe(false)
    expect(canUseTenantSession({ role: 'tenant_admin', tenant_id: null, is_active: true })).toBe(false)
    expect(canUseTenantSession(undefined)).toBe(false)
  })

  it('aceita uma conta ativa vinculada ao domínio', () => {
    expect(canUseTenantSession({ role: 'tenant_admin', tenant_id: 'tenant-teste', is_active: true })).toBe(true)
    expect(canUseTenantSession({ role: 'broker', tenant_id: 'tenant-teste', is_active: false })).toBe(false)
  })
})
