-- Cadastro comercial autorizado. Executar manualmente, uma única vez.
-- Recusa sobrescrever detalhes existentes e preserva preços, contratos e cobranças.
do $$
begin
  lock table public.billing_plans in share row exclusive mode;
  if (select count(*) from public.billing_plans where
    (name, monthly_cents) in (('Essencial',9990),('Profissional',19990),('Avançado',39990),('Premium',69990))
    and description = '' and cardinality(included_items) = 0 and cardinality(excluded_items) = 0 and active) <> 4 then
    raise exception 'Catálogo diferente do esperado ou detalhes já preenchidos. Revise antes de executar.';
  end if;
with catalog(name, cents, description, included, excluded) as (
  values
  ('Essencial',9990,'Para imobiliárias que estão iniciando sua presença no PlaceHub e precisam de uma vitrine objetiva.',
   array['Até 30 anúncios ativos (cota comercial prevista)','Gestão da imobiliária','Recebimento de contatos','Identidade visual básica','Relatórios básicos de desempenho (previstos)'],
   array['Mais de 30 anúncios ativos','Vagas mensais de destaque','Identidade visual completa','Relatórios ampliados','Atendimento prioritário']),
  ('Profissional',19990,'Para imobiliárias com carteira em crescimento que buscam maior presença e acompanhamento dos resultados.',
   array['Até 100 anúncios ativos (cota comercial prevista)','Gestão da imobiliária','Recebimento de contatos','Identidade visual completa','Relatórios ampliados de desempenho (previstos)','3 vagas de destaque por mês (previstas)'],
   array['Mais de 100 anúncios ativos','Mais de 3 vagas de destaque por mês','Atendimento prioritário']),
  ('Avançado',39990,'Para imobiliárias com uma carteira maior que precisam ampliar a divulgação e acompanhar o desempenho.',
   array['Até 300 anúncios ativos (cota comercial prevista)','Gestão da imobiliária','Recebimento de contatos','Identidade visual completa','Relatórios ampliados de desempenho (previstos)','10 vagas de destaque por mês (previstas)','Atendimento prioritário (previsto)'],
   array['Mais de 300 anúncios ativos','Mais de 10 vagas de destaque por mês']),
  ('Premium',69990,'Para grandes carteiras imobiliárias que buscam a maior capacidade e os diferenciais comerciais do PlaceHub.',
   array['Até 700 anúncios ativos (cota comercial prevista)','Gestão da imobiliária','Recebimento de contatos','Identidade visual completa','Relatórios ampliados de desempenho (previstos)','25 vagas de destaque por mês (previstas)','Atendimento prioritário (previsto)'],
   array['Mais de 700 anúncios ativos','Mais de 25 vagas de destaque por mês'])
), updated as (
  update public.billing_plans p set description = c.description, included_items = c.included, excluded_items = c.excluded
  from catalog c where p.name = c.name and p.monthly_cents = c.cents
  returning p.id, p.name, p.description, p.included_items, p.excluded_items
)
insert into public.billing_events(action, details)
select 'plan_details_saved', jsonb_build_object('plan_id',id,'name',name,'source','commercial_catalog',
  'previous',jsonb_build_object('description','','included','[]'::jsonb,'excluded','[]'::jsonb),
  'current',jsonb_build_object('description',description,'included',included_items,'excluded',excluded_items))
from updated;
end $$;