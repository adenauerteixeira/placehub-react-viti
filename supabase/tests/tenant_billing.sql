-- Executar somente em Supabase local isolado. Todos os dados são revertidos.
begin;
insert into public.tenants(id,name,slug) values
 ('41000000-0000-0000-0000-000000000001','Cobrança A','cobranca-teste-a'),
 ('41000000-0000-0000-0000-000000000002','Cobrança B','cobranca-teste-b');
insert into auth.users(id,email,raw_user_meta_data) values
 ('42000000-0000-0000-0000-000000000001','super-cobranca@example.invalid','{"role":"super_admin"}'),
 ('42000000-0000-0000-0000-000000000002','admin-cobranca@example.invalid','{"tenant_id":"41000000-0000-0000-0000-000000000001","role":"tenant_admin"}'),
 ('42000000-0000-0000-0000-000000000003','broker-cobranca@example.invalid','{"tenant_id":"41000000-0000-0000-0000-000000000002","role":"broker"}');
select set_config('request.jwt.claim.sub','42000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"42000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$
declare plan uuid; invoice uuid; generated integer;
begin
  plan := public.billing_create_plan('Teste mensal',19990);
  perform public.billing_save_subscription('41000000-0000-0000-0000-000000000001',plan,true,(now() at time zone 'America/Sao_Paulo')::date);
  perform public.billing_save_subscription('41000000-0000-0000-0000-000000000002',plan,true,(now() at time zone 'America/Sao_Paulo')::date);
  generated := public.billing_generate();
  if generated < 2 or public.billing_generate() <> 0 then raise exception 'Geração não idempotente'; end if;
  select id into strict invoice from public.tenant_billing_invoices
    where tenant_id = '41000000-0000-0000-0000-000000000001' order by due_date limit 1;
  perform public.billing_invoice_action(invoice,'receive',(now() at time zone 'America/Sao_Paulo')::date,'pix','credito-teste');
  begin
    perform public.billing_invoice_action(invoice,'receive',(now() at time zone 'America/Sao_Paulo')::date,'pix','duplicado');
    raise exception 'Baixa duplicada aceita';
  exception when raise_exception then
    if sqlerrm = 'Baixa duplicada aceita' then raise; end if;
  end;
  perform public.billing_invoice_action(invoice,'reverse',null,null,null,'Correção');
  perform public.billing_invoice_action(invoice,'cancel',null,null,null,'Encerramento');
  if not exists(select 1 from public.tenant_billing_invoices where id = invoice and status = 'cancelled')
    then raise exception 'Cancelamento inválido'; end if;
  if (select count(*) from public.billing_events where invoice_id = invoice) <> 4
    then raise exception 'Auditoria incompleta'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','42000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"42000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
select set_config('request.headers','{"x-placehub-tenant":"slug:cobranca-teste-a"}',true);
set local role authenticated;
do $$ begin
  if not exists(select 1 from public.tenant_billing_invoices where tenant_id = '41000000-0000-0000-0000-000000000001')
    or exists(select 1 from public.tenant_billing_invoices where tenant_id = '41000000-0000-0000-0000-000000000002')
    then raise exception 'Isolamento inválido'; end if;
  begin
    perform public.billing_generate();
    raise exception 'Geração indevida';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.headers','{"x-placehub-tenant":"slug:cobranca-teste-b"}',true);
do $$ begin
  if exists(select 1 from public.tenant_billing_invoices) then raise exception 'Contexto indevido'; end if;
end $$;
select set_config('request.jwt.claim.sub','42000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"42000000-0000-0000-0000-000000000003","role":"authenticated"}',true);
do $$ begin
  if exists(select 1 from public.tenant_billing_invoices) then raise exception 'Corretor acessou cobrança'; end if;
end $$;
reset role;
do $$ begin
  if public.billing_next_due('2026-01-31',31) <> '2026-02-28'::date
    or public.billing_next_due('2026-02-28',31) <> '2026-03-31'::date
    or public.billing_next_due('2028-01-31',31) <> '2028-02-29'::date
    then raise exception 'Vencimento mensal inválido'; end if;
end $$;
rollback;
