import { describe, expect, it } from 'vitest'
import { loginErrorMessage, TENANT_ACCESS_DENIED, TENANT_ACCESS_CHECK_FAILED } from '../../src/features/auth/login-feedback'

describe('mensagens do login', () => {
  it('explica credenciais inválidas e e-mail não confirmado', () => {
    expect(loginErrorMessage({ code: 'invalid_credentials' })).toContain('E-mail ou senha incorretos')
    expect(loginErrorMessage({ code: 'email_not_confirmed' })).toContain('confirmado')
  })

  it('explica falhas de conexão e excesso de tentativas', () => {
    expect(loginErrorMessage(new Error('Failed to fetch'))).toContain('conectar')
    expect(loginErrorMessage({ status: 429 })).toContain('Muitas tentativas')
  })

  it('distingue falta de vínculo de falha na verificação', () => {
    expect(TENANT_ACCESS_DENIED).toContain('vincular')
    expect(TENANT_ACCESS_CHECK_FAILED).toContain('Tente novamente')
    expect(loginErrorMessage(new Error('internal database detail'))).not.toContain('database')
  })
})
