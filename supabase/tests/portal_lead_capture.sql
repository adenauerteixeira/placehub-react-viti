-- Execute no Supabase local. Os dados de teste são revertidos.
begin;
do $$
declare t uuid := gen_random_uuid(); other_t uuid := gen_random_uuid(); b uuid := gen_random_uuid();
  a uuid := gen_random_uuid(); session uuid := gen_random_uuid(); admin_id uuid := gen_random_uuid();
  broker_user uuid := gen_random_uuid(); second_broker uuid := gen_random_uuid();
begin
  insert into public.tenants(id,name,slug) values (t,'Teste captura','teste-' || t),(other_t,'Outro','teste-' || other_t);
  insert into auth.users(id,email,raw_user_meta_data) values
    (admin_id,admin_id || '@example.test',jsonb_build_object('tenant_id',t,'role','tenant_admin')),
    (broker_user,broker_user || '@example.test',jsonb_build_object('tenant_id',t,'role','broker'));
  insert into public.profile_permissions(profile_id,permission_key) values (broker_user,'leads');
  insert into public.brokers(id,tenant_id,name,slug,profile_id) values (b,t,'Corretor','corretor',broker_user),
    (second_broker,t,'Outro corretor','outro',null);
  insert into public.announcements(id,tenant_id,title,slug,property_type,transaction_type,description,city,state,price,broker_id)
    values (a,t,'Imóvel','imovel','house','sale','Descrição','Goiânia','GO',100000,b);
  insert into public.announcement_images(tenant_id,announcement_id,path,is_cover)
    values (t,a,t || '/announcements/' || a || '/cover.jpg',true);
  update public.announcements set status = 'published' where id = a;
  perform set_config('test.tenant',t::text,true);
  perform set_config('test.other_tenant',other_t::text,true);
  perform set_config('test.announcement',a::text,true);
  perform set_config('test.broker',b::text,true);
  perform set_config('test.session',session::text,true);
  perform set_config('test.admin',admin_id::text,true);
  perform set_config('test.broker_user',broker_user::text,true);
  perform set_config('test.second_broker',second_broker::text,true);
end;
$$;
set local role anon;
do $$
declare t uuid := current_setting('test.tenant')::uuid; a uuid := current_setting('test.announcement')::uuid;
  s uuid := current_setting('test.session')::uuid; b uuid := current_setting('test.broker')::uuid;
begin
  perform public.portal_submit_interest(t,a,s,'Maria','(62) 99999-1234','maria@example.test','Primeiro',
    '{"utm_source":"instagram","utm_campaign":"lancamento","unexpected":"discard"}');
  perform public.portal_submit_interest(t,a,s,'Maria','+55 62 99999-1234','','Novo interesse','{"utm_source":"google"}');
  perform public.portal_track_whatsapp(t,a,b,s,'{"utm_source":"google"}');
  perform public.portal_track_whatsapp(t,a,b,s,'{"utm_source":"google"}');
  perform public.portal_submit_interest(current_setting('test.other_tenant')::uuid,null,s,'Outro contato','62988881234','','','{}');
  begin
    perform public.portal_submit_interest(current_setting('test.other_tenant')::uuid,a,s,'Maria','62999991234','','','{}');
    raise exception 'Falha: anúncio de outro tenant aceito';
  exception when raise_exception then if sqlerrm <> 'Anúncio indisponível.' then raise; end if; end;
end;
$$;
reset role;
do $$
declare t uuid := current_setting('test.tenant')::uuid; a uuid := current_setting('test.announcement')::uuid;
  b uuid := current_setting('test.broker')::uuid;
begin
  if (select count(*) from public.leads where tenant_id = t) <> 1 then raise exception 'Duplicidade de lead'; end if;
  if not exists (select 1 from public.leads where tenant_id = t and announcement_id = a and broker_id = b
    and campaign_attribution = '{"utm_source":"instagram","utm_campaign":"lancamento"}'::jsonb) then
    raise exception 'Atribuição inicial inválida';
  end if;
  if (select count(*) from public.portal_capture_events where tenant_id = t and kind = 'interest') <> 2 then
    raise exception 'Interesses não registrados';
  end if;
  if (select count(*) from public.portal_capture_events where tenant_id = t and kind = 'whatsapp_click') <> 1 then
    raise exception 'Deduplicação de clique falhou';
  end if;
  perform set_config('request.jwt.claim.sub',current_setting('test.admin'),true);
end;
$$;
set local role authenticated;
do $$
declare total bigint;
begin
  select sum(interest_count) into total from public.tenant_capture_summary(now() - interval '1 day');
  if total <> 2 then raise exception 'Resumo de campanha inválido'; end if;
  if exists (select 1 from public.portal_capture_events where tenant_id = current_setting('test.other_tenant')::uuid) then
    raise exception 'Vazamento entre tenants';
  end if;
end;
$$;
reset role;
update public.leads set broker_id = current_setting('test.second_broker')::uuid where tenant_id = current_setting('test.tenant')::uuid;
select set_config('request.jwt.claim.sub',current_setting('test.broker_user'),true);
set local role authenticated;
do $$
begin
  if exists (select 1 from public.portal_capture_events where kind = 'interest' and tenant_id = current_setting('test.tenant')::uuid) then
    raise exception 'Histórico permaneceu visível ao corretor anterior';
  end if;
end;
$$;
reset role;
rollback;
