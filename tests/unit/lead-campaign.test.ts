import { describe, expect, it } from 'vitest'
import { campaignFromSearch } from '../../src/features/lead-capture/campaign.js'

describe('campanhas UTM', () => {
  it('aceita apenas os parâmetros de campanha conhecidos', () => {
    expect(campaignFromSearch('?utm_source=instagram&utm_campaign=Casa+Nova&email=private@example.com'))
      .toEqual({ utm_source: 'instagram', utm_campaign: 'Casa Nova' })
  })

  it('ignora valores vazios e limita o tamanho', () => {
    expect(campaignFromSearch('?utm_source=%20&utm_term=' + 'a'.repeat(200)))
      .toEqual({ utm_term: 'a'.repeat(120) })
  })
})
