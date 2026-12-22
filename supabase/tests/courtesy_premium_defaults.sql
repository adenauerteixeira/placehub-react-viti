-- Verifica os valores iniciais sem persistir dados.
begin;
do $$
declare admin_id uuid := gen_random_uuid(); premium_id uuid := gen_random_uuid(); courtesy_id uuid;
begin
  insert into auth.users(id,email,raw_user_meta_data) values
    (admin_id,admin_id || '@example.test','{"role":"super_admin"}');
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  -- Libera os nomes durante o teste, preservando os dados ao fazer rollback.
  update public.billing_plans set name = 'Teste ' || id where lower(trim(name)) in ('premium','cortesia premium');
  insert into public.billing_plans(id,name,monthly_cents,description,included_items,excluded_items,
    active_listing_limit,monthly_feature_limit,branding_level,reports_level,priority_support)
    values (premium_id,'Premium',19990,'Descrição Premium',array['Benefício'],array['Exclusão'],100,5,'full','extended',true);
  courtesy_id := public.billing_create_premium_courtesy();
  if not exists (select 1 from public.billing_plans where id = courtesy_id and benefits_source_plan_id = premium_id
    and monthly_cents = 0 and description = 'Descrição Premium' and included_items = array['Benefício']
    and excluded_items = array['Exclusão'] and active_listing_limit = 100 and monthly_feature_limit = 5
    and branding_level = 'full' and reports_level = 'extended' and priority_support and benefit_overrides = '{}'::jsonb) then
    raise exception 'Valores iniciais da cortesia incorretos';
  end if;
  perform public.billing_save_courtesy_benefits(courtesy_id,'{"active_listing_limit":80}',
    'Descrição personalizada',array['Benefício'],array[]::text[]);
  if public.billing_create_premium_courtesy() <> courtesy_id or not exists
    (select 1 from public.billing_plans where id = courtesy_id and description = 'Descrição personalizada' and active_listing_limit = 80) then
    raise exception 'Personalização existente sobrescrita';
  end if;
end;
$$;
rollback;
