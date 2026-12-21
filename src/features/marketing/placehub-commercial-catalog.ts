export type CommercialPlan = {
  name: string
  price: string
  description: string
  included: string[]
  excluded: string[]
}

const management = ['Gestão da imobiliária', 'Recebimento de contatos']
const fullIdentity = ['Identidade visual completa', 'Relatórios ampliados de desempenho (previstos)']

// Retrato do catálogo comercial registrado em scripts/billing-plan-commercial-details.sql.
export const commercialPlans: CommercialPlan[] = [
  {
    name: 'Essencial', price: '99,90',
    description: 'Para começar a presença digital da imobiliária.',
    included: ['Até 30 anúncios ativos (cota prevista)', ...management, 'Identidade visual básica', 'Relatórios básicos de desempenho (previstos)'],
    excluded: ['Mais de 30 anúncios ativos', 'Vagas mensais de destaque', 'Identidade visual completa', 'Relatórios ampliados', 'Atendimento prioritário'],
  },
  {
    name: 'Profissional', price: '199,90',
    description: 'Para carteiras em crescimento com mais presença digital.',
    included: ['Até 100 anúncios ativos (cota prevista)', ...management, ...fullIdentity, '3 vagas de destaque por mês (previstas)'],
    excluded: ['Mais de 100 anúncios ativos', 'Mais de 3 vagas de destaque por mês', 'Atendimento prioritário'],
  },
  {
    name: 'Avançado', price: '399,90',
    description: 'Para ampliar a divulgação de carteiras maiores.',
    included: ['Até 300 anúncios ativos (cota prevista)', ...management, ...fullIdentity, '10 vagas de destaque por mês (previstas)', 'Atendimento prioritário (previsto)'],
    excluded: ['Mais de 300 anúncios ativos', 'Mais de 10 vagas de destaque por mês'],
  },
  {
    name: 'Premium', price: '699,90',
    description: 'Para grandes operações imobiliárias.',
    included: ['Até 700 anúncios ativos (cota prevista)', ...management, ...fullIdentity, '25 vagas de destaque por mês (previstas)', 'Atendimento prioritário (previsto)'],
    excluded: ['Mais de 700 anúncios ativos', 'Mais de 25 vagas de destaque por mês'],
  },
]