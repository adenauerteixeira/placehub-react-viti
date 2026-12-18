import { describe, expect, it } from 'vitest'
import { errorMessage } from '../../src/lib/errors'

describe('mensagens de erro em português', () => {
  it('traduz erros de armazenamento e autenticação', () => {
    expect(errorMessage({ message: 'The object exceeded the maximum allowed size', statusCode: '413' }))
      .toBe('O arquivo excede o tamanho máximo permitido.')
    expect(errorMessage(new Error('Invalid login credentials'))).toBe('E-mail ou senha incorretos.')
    expect(errorMessage(new Error('Failed to fetch'))).toContain('conectar')
  })
  it('preserva mensagens de negócio e evita exibir erros técnicos desconhecidos', () => {
    expect(errorMessage(new Error('A imagem deve ter no máximo 5 MB.'))).toBe('A imagem deve ter no máximo 5 MB.')
    expect(errorMessage({ message: 'Unexpected server response' })).toBe('Não foi possível concluir a operação. Tente novamente.')
    expect(errorMessage('A network error occurred')).toContain('conectar')
  })
})
