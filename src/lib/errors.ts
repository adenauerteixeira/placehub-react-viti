const translations: [RegExp, string][] = [
  [/object exceeded.*(size|limit)|payload too large|file too large|maximum.*(size|allowed size)|entity too large/i, 'O arquivo excede o tamanho máximo permitido.'],
  [/invalid login credentials|invalid credentials|invalid email or password/i, 'E-mail ou senha incorretos.'],
  [/email not confirmed/i, 'Confirme seu e-mail antes de entrar.'],
  [/user already registered|already been registered|duplicate key|already exists/i, 'Este registro já existe.'],
  [/row.level security|permission denied|not authorized|unauthorized|forbidden/i, 'Você não tem permissão para realizar esta ação.'],
  [/jwt|token.*(expired|invalid)|session.*(expired|missing)|refresh token/i, 'Sua sessão expirou. Entre novamente.'],
  [/failed to fetch|fetch failed|network request failed|networkerror|load failed|network error/i, 'Não foi possível conectar ao serviço. Verifique sua conexão e tente novamente.'],
  [/rate limit|too many requests/i, 'Muitas tentativas. Aguarde um momento e tente novamente.'],
  [/invalid email/i, 'Informe um e-mail válido.'],
]

export function errorMessage(error: unknown): string {
  const detail = error && typeof error === 'object' ? error as { message?: unknown; status?: unknown; statusCode?: unknown; code?: unknown } : null
  const message = typeof error === 'string' ? error : typeof detail?.message === 'string' ? detail.message : ''
  if (String(detail?.status ?? detail?.statusCode ?? '') === '413') return translations[0][1]
  for (const [pattern, translation] of translations) {
    if (pattern.test(message)) return translation
  }
  // Mensagens de negócio escritas em português podem ser exibidas integralmente.
  if (/^(Não |O |Os |As |É |Informe |Selecione |Envie |Sua |Este |Esta |Falha ao |Erro ao |Você |Impossível |Limite |Cota |Publicações |Banners |Chamado |A (imagem|foto|senha|soma|conta|operação|reserva) )/u.test(message)) return message
  return 'Não foi possível concluir a operação. Tente novamente.'
}
