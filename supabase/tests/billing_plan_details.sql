-- Executar em banco isolado após as migrations de cobranças e detalhes.
begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('43000000-0000-0000-0000-000000000001','super-planos@example.invalid','{"role":"super_admin"}'),
 ('43000000-0000-0000-0000-000000000002','usuario-planos@example.invalid','{"role":"broker"}');
select set_config('request.jwt.claim.sub','43000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"43000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$
declare plan uuid;
begin
  plan := public.billing_create_plan_with_details('Plano de teste',19990,'Para imobiliárias',
    array['100 anúncios'],array['Destaques extras']);
  perform public.billing_save_plan_details(plan,'Descrição revisada',array['100 anúncios','Contatos'],array[]::text[]);
  if not exists(select 1 from public.billing_plans where id=plan and description='Descrição revisada'
    and cardinality(included_items)=2 and cardinality(excluded_items)=0 and monthly_cents=19990)
    then raise exception 'Detalhes incorretos'; end if;
  begin
    perform public.billing_save_plan_details(plan,'Inválido',array[''],array[]::text[]);
    raise exception 'Item vazio aceito';
  exception when raise_exception then
    if sqlerrm = 'Item vazio aceito' then raise; end if;
  end;
  if not exists(select 1 from public.billing_events where action='plan_details_saved' and details->>'plan_id'=plan::text)
    then raise exception 'Auditoria ausente'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','43000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"43000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
  begin
    perform public.billing_save_plan_details(gen_random_uuid(),'Indevido',array['Item'],array[]::text[]);
    raise exception 'Edição indevida aceita';
  exception when insufficient_privilege then null; end;
  begin
    perform public.billing_create_plan_with_details('Indevido',100,'Descrição',array['Item'],array[]::text[]);
    raise exception 'Criação indevida aceita';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;