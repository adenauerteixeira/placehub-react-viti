-- Execute no Supabase local. Todas as alterações são revertidas.
begin;
do $$
declare admin_id uuid := gen_random_uuid(); t uuid := gen_random_uuid(); paid uuid := gen_random_uuid();
  sub uuid; courtesy uuid; premium uuid; invoice uuid := gen_random_uuid(); future_invoice uuid := gen_random_uuid();
  today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into auth.users(id,email,raw_user_meta_data) values
    (admin_id,admin_id || '@example.test','{"role":"super_admin"}');
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  select id into premium from public.billing_plans where lower(trim(name)) = 'premium' and benefits_source_plan_id is null and active;
  if premium is null then
    premium := gen_random_uuid();
    insert into public.billing_plans(id,name,monthly_cents,active_listing_limit,monthly_feature_limit,branding_level,reports_level,priority_support)
      values (premium,'Premium',9990,700,25,'full','extended',true);
  end if;
  courtesy := public.billing_create_premium_courtesy();
  if (select monthly_cents from public.billing_plans where id = courtesy) <> 0 then raise exception 'Preço inválido'; end if;
  perform public.billing_save_courtesy_benefits(courtesy,'{"active_listing_limit":123,"priority_support":false}',
    'Cortesia',array['Benefícios'],array[]::text[]);
  update public.billing_plans set active_listing_limit = 999, monthly_feature_limit = 42, priority_support = true where id = premium;
  if not exists (select 1 from public.billing_plans where id = courtesy and active_listing_limit = 123
    and monthly_feature_limit = 42 and not priority_support) then raise exception 'Herança inválida'; end if;
  perform public.billing_save_courtesy_benefits(courtesy,'{}','Cortesia',array['Benefícios'],array[]::text[]);
  if (select active_listing_limit from public.billing_plans where id = courtesy) <> 999 then raise exception 'Restauração inválida'; end if;
  insert into public.tenants(id,name,slug) values (t,'Teste cortesia','teste-' || t);
  insert into public.billing_plans(id,name,monthly_cents,active_listing_limit,monthly_feature_limit,branding_level,reports_level,priority_support)
    values (paid,'Teste ' || paid,9990,30,0,'basic','basic',false);
  perform public.billing_save_subscription(t,paid,true,today);
  select id into strict sub from public.tenant_billing_subscriptions where tenant_id = t;
  insert into public.tenant_billing_invoices(id,tenant_id,subscription_id,plan_name,amount_cents,due_date)
    values (invoice,t,sub,'Teste',9990,today - 8);
  perform public.billing_save_subscription(t,courtesy,true,null);
  if not exists (select 1 from public.tenant_billing_subscriptions where id = sub and plan_id = courtesy and pending_plan_id is null) then
    raise exception 'Cortesia não ativada imediatamente';
  end if;
  if not exists (select 1 from public.tenant_billing_invoices where id = invoice and status = 'open' and amount_cents = 9990) then
    raise exception 'Fatura existente alterada';
  end if;
  perform public.billing_generate_internal();
  if (select count(*) from public.tenant_billing_invoices where subscription_id = sub) <> 1 then raise exception 'Cortesia gerou fatura'; end if;
  update public.tenant_billing_invoices set status = 'cancelled' where id = invoice;
  insert into public.tenant_billing_invoices(id,tenant_id,subscription_id,plan_name,amount_cents,due_date,status)
    values (future_invoice,t,sub,'Teste',9990,today + 40,'cancelled');
  begin
    perform public.billing_save_subscription(t,paid,true,null);
    raise exception 'Mudança deveria exigir revisão da fatura futura';
  exception when raise_exception then
    if sqlerrm <> 'Revise as faturas já emitidas deste ciclo antes de retornar ao plano pago.' then raise; end if;
  end;
  delete from public.tenant_billing_invoices where id = future_invoice;
  perform public.billing_save_subscription(t,paid,true,null);
  if (select plan_id from public.tenant_billing_subscriptions where id = sub) <> paid then raise exception 'Retorno ao pago falhou'; end if;
  if not exists (select 1 from public.tenant_billing_adjustments where subscription_id = sub and amount_cents > 0) then
    raise exception 'Proporcional ausente';
  end if;
  if has_function_privilege('anon','public.billing_create_premium_courtesy()','EXECUTE') then raise exception 'Acesso anônimo indevido'; end if;
end;
$$;
rollback;
