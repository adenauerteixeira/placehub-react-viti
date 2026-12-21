-- Somente banco isolado. Todos os dados são revertidos.
begin;
insert into public.tenants(id,name,slug) values ('44000000-0000-0000-0000-000000000001','Teste planos','teste-planos-exclusao');
insert into auth.users(id,email,raw_user_meta_data) values
 ('45000000-0000-0000-0000-000000000001','super-exclusao@example.invalid','{"role":"super_admin"}'),
 ('45000000-0000-0000-0000-000000000002','broker-exclusao@example.invalid','{"role":"broker"}');
select set_config('request.jwt.claim.sub','45000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"45000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$
declare free_plan uuid; linked_plan uuid; replacement uuid;
begin
  free_plan := public.billing_create_plan('Livre',9990);
  perform public.billing_delete_plan(free_plan);
  if exists(select 1 from public.billing_plans where id=free_plan)
    or not exists(select 1 from public.billing_events where action='plan_deleted' and details->>'id'=free_plan::text)
    then raise exception 'Exclusão ou auditoria inválida'; end if;
  linked_plan := public.billing_create_plan('Vinculado',19990);
  perform public.billing_save_subscription('44000000-0000-0000-0000-000000000001',linked_plan,true,(now() at time zone 'America/Sao_Paulo')::date);
  begin
    perform public.billing_delete_plan(linked_plan);
    raise exception 'Exclusão de plano vinculado aceita';
  exception when raise_exception then
    if sqlerrm = 'Exclusão de plano vinculado aceita' then raise; end if;
  end;
  replacement := public.billing_create_plan('Substituto',29990);
  perform public.billing_save_subscription('44000000-0000-0000-0000-000000000001',replacement,true,null);
  begin
    perform public.billing_delete_plan(linked_plan);
    raise exception 'Exclusão de plano histórico aceita';
  exception when raise_exception then
    if sqlerrm = 'Exclusão de plano histórico aceita' then raise; end if;
  end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','45000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"45000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
  begin
    perform public.billing_delete_plan(gen_random_uuid());
    raise exception 'Exclusão indevida aceita';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;