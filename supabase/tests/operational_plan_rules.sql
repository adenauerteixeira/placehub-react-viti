-- Execute no Supabase local com psql. Todos os dados de teste são revertidos.
begin;
do $$
declare
  t uuid := gen_random_uuid(); other_t uuid := gen_random_uuid();
  admin_id uuid := gen_random_uuid(); other_id uuid := gen_random_uuid(); platform_id uuid := gen_random_uuid();
  plan_id uuid := gen_random_uuid(); sub_id uuid := gen_random_uuid();
  ann uuid := gen_random_uuid(); ticket uuid; other_ticket uuid; invoice uuid := gen_random_uuid();
  today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.tenants(id,name,slug) values (t,'Teste planos','teste-' || t), (other_t,'Outro teste','teste-' || other_t);
  insert into auth.users(id,email,raw_user_meta_data) values
    (admin_id, admin_id || '@example.test', jsonb_build_object('tenant_id',t,'role','tenant_admin')),
    (other_id, other_id || '@example.test', jsonb_build_object('tenant_id',other_t,'role','tenant_admin')),
    (platform_id, platform_id || '@example.test', jsonb_build_object('role','super_admin'));
  insert into public.billing_plans(id,name,monthly_cents,active_listing_limit,monthly_feature_limit,branding_level,reports_level,priority_support)
    values (plan_id,'Teste ' || plan_id,9990,30,1,'basic','basic',true);
  insert into public.tenant_billing_subscriptions(id,tenant_id,plan_id,billing_day,next_due) values (sub_id,t,plan_id,1,today + 30);
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  insert into public.announcements(id,tenant_id,title,slug,property_type,transaction_type,featured,description,city,state,price)
    values (ann,t,'Primeiro','primeiro','house','sale',true,'Descrição de teste','Goiânia','GO',100000);
  insert into public.announcement_images(tenant_id,announcement_id,path,is_cover)
    values (t,ann,t || '/announcements/' || ann || '/cover.jpg',true);
  update public.announcements set featured = false where id = ann;
  begin
    update public.announcements set featured = true where id = ann;
    raise exception 'Falha: reativação deveria ser bloqueada';
  exception when raise_exception then
    if sqlerrm not like 'Cota mensal%' then raise; end if;
  end;
  if (select used from public.tenant_feature_usage()) <> 1 then raise exception 'Falha na contagem'; end if;
  update public.tenants set primary_color = '#123456' where id = t;
  if public.public_tenant_advanced_branding(t) then raise exception 'Identidade pública deveria ser básica'; end if;
  if public.can_manage_branding_object(t || '/background-image.png') then raise exception 'Arquivo avançado deveria ser bloqueado'; end if;
  if not public.can_manage_branding_object(t || '/logo-light.png') then raise exception 'Logo deveria ser permitido'; end if;
  begin
    update public.tenants set public_home_variant = 'premium' where id = t;
    raise exception 'Falha: identidade avançada deveria ser bloqueada';
  exception when raise_exception then
    if sqlerrm not like 'Banners, layouts%' then raise; end if;
  end;
  ticket := public.support_create_ticket('Teste de suporte','Mensagem inicial');
  if not (select priority from public.support_tickets where id = ticket) then raise exception 'Prioridade ausente'; end if;
  perform set_config('request.jwt.claim.sub',other_id::text,true);
  begin
    perform public.support_reply(ticket,'Acesso indevido');
    raise exception 'Falha: acesso entre tenants';
  exception when insufficient_privilege then null;
  end;
  other_ticket := public.support_create_ticket('Outro chamado','Mensagem de outro tenant');
  perform set_config('test.other_ticket',other_ticket::text,true);
  perform set_config('test.own_ticket',ticket::text,true);
  perform set_config('request.jwt.claim.sub',platform_id::text,true);
  perform public.support_reply(ticket,'Resposta da plataforma');
  perform public.support_set_status(ticket,'resolved');
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform public.support_reply(ticket,'Reabertura');
  if (select status from public.support_tickets where id = ticket) <> 'open' then raise exception 'Falha ao reabrir'; end if;
  insert into public.tenant_billing_invoices(id,tenant_id,subscription_id,plan_name,amount_cents,due_date)
    values (invoice,t,sub_id,'Teste',9990,today - 6);
  if (select restricted from public.tenant_publication_restriction()) then raise exception 'Restrição antecipada'; end if;
  update public.tenant_billing_invoices set due_date = today - 7 where id = invoice;
  if not (select restricted from public.tenant_publication_restriction()) then raise exception 'Restrição ausente'; end if;
  begin
    update public.announcements set status = 'published' where id = ann;
    raise exception 'Falha: publicação deveria ser bloqueada';
  exception when raise_exception then
    if sqlerrm not like 'Publicações temporariamente%' then raise; end if;
  end;
  update public.tenant_billing_invoices set status = 'cancelled' where id = invoice;
  update public.announcements set status = 'published' where id = ann;
  if (select restricted from public.tenant_publication_restriction()) then raise exception 'Restrição não removida'; end if;
  if has_function_privilege('anon','public.support_create_ticket(text,text)','execute') then raise exception 'Acesso anônimo indevido'; end if;
end;
$$;
set local role authenticated;
do $$
declare report_type text; overview jsonb;
begin
  if not exists (select 1 from public.support_tickets where id = current_setting('test.own_ticket')::uuid) then
    raise exception 'Chamado próprio invisível';
  end if;
  if exists (select 1 from public.support_tickets where id = current_setting('test.other_ticket')::uuid) then
    raise exception 'Chamado de outro tenant visível';
  end if;
  if exists (select 1 from public.support_messages where ticket_id = current_setting('test.other_ticket')::uuid) then
    raise exception 'Mensagem de outro tenant visível';
  end if;
  foreach report_type in array array['sales','commissions','receipts','leads','brokers'] loop
    overview := public.tenant_report_overview(report_type, current_date - 30, current_date, now() - interval '30 days', now());
    if jsonb_array_length(overview) < 2 then raise exception 'Resumo inválido: %', report_type; end if;
  end loop;
end;
$$;
reset role;
rollback;
