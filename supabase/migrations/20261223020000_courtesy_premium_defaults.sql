-- Novas cortesias começam com a apresentação do Premium ativo.
create or replace function public.billing_create_premium_courtesy() returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.billing_plans%rowtype; v_id uuid;
begin
  perform public.billing_require_admin();
  perform pg_advisory_xact_lock(hashtext('placehub-premium-courtesy'));
  select * into p from public.billing_plans where lower(trim(name)) = 'premium' and benefits_source_plan_id is null and active;
  if not found then raise exception 'Cadastre e habilite o plano Premium antes de criar a cortesia.'; end if;
  select id into v_id from public.billing_plans where benefits_source_plan_id = p.id;
  if found then return v_id; end if;
  insert into public.billing_plans(name, monthly_cents, benefits_source_plan_id, description, included_items, excluded_items)
    values ('Cortesia Premium',0,p.id,coalesce(nullif(trim(p.description),''),'Cortesia concedida pela PlaceHub.'),
      p.included_items,p.excluded_items) returning id into v_id;
  insert into public.billing_events(actor_id,action,details)
    values (auth.uid(),'courtesy_created',jsonb_build_object('plan_id',v_id,'source_plan_id',p.id));
  return v_id;
end;
$$;
