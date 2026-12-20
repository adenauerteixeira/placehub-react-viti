export const TENANT_ACCESS_DENIED = 'Sua conta não tem acesso a esta imobiliária. Peça ao superadministrador para vincular sua conta.'

export const TENANT_ACCESS_CHECK_FAILED = 'Não foi possível verificar seu acesso à imobiliária. Tente novamente em instantes.'

/** Traduz falhas do Auth sem expor detalhes internos do serviço. */
export function loginErrorMessage(error: unknown): string {
  const detail = error && typeof error === 'object'
    ? error as { message?: string; code?: string; status?: number }
    : {}
  const message = typeof error === 'string' ? error : detail.message ?? ''
  if (detail.code === 'invalid_credentials' || /invalid (login )?credentials|invalid email or password/i.test(message)) {
    return 'E-mail ou senha incorretos. Confira os dados e tente novamente.'
  }
  if (detail.code === 'email_not_confirmed' || /email not confirmed/i.test(message)) {
    return 'Seu e-mail ainda não foi confirmado. Confirme-o antes de entrar.'
  }
  if (detail.status === 429 || /rate limit|too many requests/i.test(message)) {
    return 'Muitas tentativas de acesso. Aguarde um momento e tente novamente.'
  }
  if (/failed to fetch|fetch failed|network|load failed/i.test(message)) {
    return 'Não foi possível conectar ao serviço de login. Verifique sua conexão e tente novamente.'
  }
  return 'Não foi possível entrar agora. Tente novamente em instantes.'
}
