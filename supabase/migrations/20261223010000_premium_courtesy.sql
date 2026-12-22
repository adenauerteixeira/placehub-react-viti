-- Cortesia com benefícios herdados do Premium e ajustes por recurso.
alter table public.billing_plans add column benefits_source_plan_id uuid references public.billing_plans(id),
  add column benefit_overrides jsonb not null default '{}'::jsonb;
alter table public.billing_plans drop constraint billing_plans_monthly_cents_check;
alter table public.billing_plans add constraint billing_plan_price_kind check (
  (benefits_source_plan_id is null and monthly_cents between 1 and 9999999999)
  or (benefits_source_plan_id is not null and monthly_cents = 0 and benefits_source_plan_id <> id)
);
create unique index billing_courtesy_source_idx on public.billing_plans(benefits_source_plan_id)
  where benefits_source_plan_id is not null;

create function public.billing_valid_courtesy_overrides(p jsonb) returns boolean
language plpgsql immutable set search_path = public, pg_temp as $$
declare k text; v jsonb; n numeric;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
  for k,v in select key,value from jsonb_each(p) loop
    if k in ('active_listing_limit','monthly_feature_limit') then
      if jsonb_typeof(v) <> 'number' then return false; end if;
      n := (v #>> '{}')::numeric;
      if n < 0 or n > 2147483647 or trunc(n) <> n then return false; end if;
    elsif k = 'branding_level' then
      if jsonb_typeof(v) <> 'string' or (v #>> '{}') not in ('basic','full') then return false; end if;
    elsif k = 'reports_level' then
      if jsonb_typeof(v) <> 'string' or (v #>> '{}') not in ('basic','extended') then return false; end if;
    elsif k = 'priority_support' then
      if jsonb_typeof(v) <> 'boolean' then return false; end if;
    else return false; end if;
  end loop;
  return true;
end;
$$;
alter table public.billing_plans add constraint billing_courtesy_overrides_valid
  check (public.billing_valid_courtesy_overrides(benefit_overrides)
    and (benefits_source_plan_id is not null or benefit_overrides = '{}'::jsonb));

create function public.billing_inherit_courtesy() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.billing_plans%rowtype;
begin
  if new.benefits_source_plan_id is null then return new; end if;
  select * into p from public.billing_plans where id = new.benefits_source_plan_id;
  if not found or p.benefits_source_plan_id is not null then raise exception 'Selecione um plano de origem válido.'; end if;
  if not public.billing_valid_courtesy_overrides(new.benefit_overrides) then raise exception 'Informe ajustes válidos.'; end if;
  new.monthly_cents := 0;
  new.active_listing_limit := coalesce((new.benefit_overrides ->> 'active_listing_limit')::integer, p.active_listing_limit);
  new.monthly_feature_limit := coalesce((new.benefit_overrides ->> 'monthly_feature_limit')::integer, p.monthly_feature_limit);
  new.branding_level := coalesce(new.benefit_overrides ->> 'branding_level', p.branding_level);
  new.reports_level := coalesce(new.benefit_overrides ->> 'reports_level', p.reports_level);
  new.priority_support := coalesce((new.benefit_overrides ->> 'priority_support')::boolean, p.priority_support);
  return new;
end;
$$;
create trigger billing_courtesy_inherit before insert or update on public.billing_plans
  for each row execute function public.billing_inherit_courtesy();

create function public.billing_sync_courtesy() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.benefits_source_plan_id is null then
    update public.billing_plans set benefit_overrides = benefit_overrides where benefits_source_plan_id = new.id;
  end if;
  return new;
end;
$$;
create trigger billing_courtesy_sync after update of active_listing_limit, monthly_feature_limit, branding_level, reports_level, priority_support
  on public.billing_plans for each row execute function public.billing_sync_courtesy();

create function public.billing_create_premium_courtesy() returns uuid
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
    values ('Cortesia Premium',0,p.id,'Cortesia concedida pela PlaceHub, com benefícios do Premium.',
      p.included_items,p.excluded_items) returning id into v_id;
  insert into public.billing_events(actor_id,action,details)
    values (auth.uid(),'courtesy_created',jsonb_build_object('plan_id',v_id,'source_plan_id',p.id));
  return v_id;
end;
$$;
create function public.billing_save_courtesy_benefits(p_id uuid, p_overrides jsonb, p_description text,
  p_included text[], p_excluded text[]) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.billing_require_admin();
  if not public.billing_valid_courtesy_overrides(p_overrides) or p_description is null
    or char_length(trim(p_description)) not between 1 and 1000 or not public.billing_validate_plan_items(p_included)
    or cardinality(p_included) = 0 or not public.billing_validate_plan_items(p_excluded) then
    raise exception 'Informe ajustes e detalhes válidos.';
  end if;
  update public.billing_plans set benefit_overrides = p_overrides, description = trim(p_description),
    included_items = p_included, excluded_items = p_excluded where id = p_id and benefits_source_plan_id is not null;
  if not found then raise exception 'Plano de cortesia não encontrado.'; end if;
  insert into public.billing_events(actor_id,action,details)
    values (auth.uid(),'courtesy_benefits_saved',jsonb_build_object('plan_id',p_id,'overrides',p_overrides));
end;
$$;

-- O gerador avança o ciclo da cortesia sem emitir fatura de valor zero.
create or replace function public.billing_generate_previous() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.tenant_billing_subscriptions%rowtype; p public.billing_plans%rowtype;
  v_due date; v_id uuid; v_count integer := 0; v_steps integer;
  v_limit date := (now() at time zone 'America/Sao_Paulo')::date + 7;
begin
  for s in select * from public.tenant_billing_subscriptions where active order by id for update loop
    select * into strict p from public.billing_plans where id = s.plan_id;
    v_due := s.next_due; v_steps := 0;
    while v_due <= v_limit and v_steps < 120 loop
      if p.benefits_source_plan_id is null then
        v_id := null;
        insert into public.tenant_billing_invoices(tenant_id,subscription_id,plan_name,amount_cents,due_date)
          values (s.tenant_id,s.id,p.name,p.monthly_cents,v_due)
          on conflict (subscription_id,due_date) do nothing returning id into v_id;
        if v_id is not null then
          insert into public.billing_events(tenant_id,invoice_id,actor_id,action,details)
            values (s.tenant_id,v_id,auth.uid(),'invoice_generated',jsonb_build_object('amount_cents',p.monthly_cents));
          v_count := v_count + 1;
        end if;
      end if;
      v_due := public.billing_next_due(v_due,s.billing_day); v_steps := v_steps + 1;
    end loop;
    update public.tenant_billing_subscriptions set next_due = v_due, updated_at = now()
      where id = s.id and next_due is distinct from v_due;
  end loop;
  return v_count;
end;
$$;

alter function public.billing_save_subscription(uuid,uuid,boolean,date) rename to billing_save_subscription_paid;
revoke all on function public.billing_save_subscription_paid(uuid,uuid,boolean,date) from public, anon, authenticated;
create or replace function public.billing_save_subscription(p_tenant uuid, p_plan uuid, p_active boolean, p_first_due date default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.tenant_billing_subscriptions%rowtype; p public.billing_plans%rowtype;
  old_p public.billing_plans%rowtype; today date := (now() at time zone 'America/Sao_Paulo')::date;
  candidate date; cycle_start date; cycle_end date; delta bigint; reason text;
begin
  perform public.billing_require_admin();
  perform 1 from public.tenants where id = p_tenant for no key update;
  if not found then raise exception 'Imobiliária não encontrada.'; end if;
  select * into strict p from public.billing_plans where id = p_plan;
  select * into s from public.tenant_billing_subscriptions where tenant_id = p_tenant for update;
  if p.benefits_source_plan_id is not null and (s.id is null or s.plan_id <> p_plan) then
    if not p.active or p_active is distinct from true then raise exception 'Selecione uma cortesia ativa.'; end if;
    if s.id is null then
      perform public.billing_save_subscription_paid(p_tenant,p_plan,true,coalesce(p_first_due,today));
    else
      update public.tenant_billing_subscriptions set plan_id = p_plan, active = true, pending_plan_id = null,
        pending_effective_date = null, updated_at = now() where id = s.id;
    end if;
    insert into public.billing_events(tenant_id,actor_id,action,details) values
      (p_tenant,auth.uid(),'courtesy_granted',jsonb_build_object('previous_plan_id',s.plan_id,'plan_id',p_plan,
        'effective_date',today,'reason','Cortesia imediata. Faturas emitidas preservadas.'));
    return;
  end if;
  if s.id is not null then select * into strict old_p from public.billing_plans where id = s.plan_id; end if;
  if s.id is not null and old_p.benefits_source_plan_id is not null and p.benefits_source_plan_id is null then
    if not p.active or not s.active or p_active is distinct from true then raise exception 'Ative o contrato antes de mudar o plano.'; end if;
    candidate := date_trunc('month',today)::date;
    cycle_start := candidate + least(s.billing_day,extract(day from (candidate + interval '1 month - 1 day'))::integer) - 1;
    if cycle_start > today then
      candidate := (candidate - interval '1 month')::date;
      cycle_start := candidate + least(s.billing_day,extract(day from (candidate + interval '1 month - 1 day'))::integer) - 1;
    end if;
    cycle_end := public.billing_next_due(cycle_start,s.billing_day);
    if exists (select 1 from public.tenant_billing_invoices where subscription_id = s.id
      and (due_date >= cycle_end or (due_date >= cycle_start and status <> 'cancelled'))) then
      raise exception 'Revise as faturas já emitidas deste ciclo antes de retornar ao plano pago.';
    end if;
    delta := round(p.monthly_cents::numeric * (cycle_end - today) / (cycle_end - cycle_start))::bigint;
    reason := format('Saída da cortesia para %s em %s. Proporcional até %s.',p.name,to_char(today,'DD/MM/YYYY'),to_char(cycle_end,'DD/MM/YYYY'));
    update public.tenant_billing_subscriptions set plan_id = p_plan, pending_plan_id = null,
      pending_effective_date = null, next_due = cycle_end, updated_at = now() where id = s.id;
    if delta > 0 then
      insert into public.tenant_billing_adjustments(subscription_id,target_due,amount_cents,reason) values (s.id,cycle_end,delta,reason);
    end if;
    insert into public.billing_events(tenant_id,actor_id,action,details) values
      (p_tenant,auth.uid(),'courtesy_ended',jsonb_build_object('plan_id',p_plan,'amount_cents',delta,'reason',reason));
    return;
  end if;
  perform public.billing_save_subscription_paid(p_tenant,p_plan,p_active,p_first_due);
end;
$$;

-- A cortesia vigente não recebe restrições por faturas antigas, que permanecem no histórico.
create or replace function public.enforce_overdue_publication_restriction() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status <> 'published' then return new; end if;
  if tg_op = 'UPDATE' then
    if old.status = 'published' and old.tenant_id = new.tenant_id then return new; end if;
  end if;
  perform 1 from public.tenants where id = new.tenant_id for no key update;
  if exists (select 1 from public.tenant_billing_subscriptions s join public.billing_plans p on p.id = case
      when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date then s.pending_plan_id else s.plan_id end
      where s.tenant_id = new.tenant_id and s.active and p.benefits_source_plan_id is not null) then return new; end if;
  if exists (select 1 from public.tenant_billing_invoices i where i.tenant_id = new.tenant_id and i.status = 'open'
    and i.due_date <= (now() at time zone 'America/Sao_Paulo')::date - 7) then
    raise exception 'Publicações temporariamente restritas por fatura vencida há 7 dias ou mais. Regularize o pagamento para publicar.';
  end if;
  return new;
end;
$$;
create or replace function public.tenant_publication_restriction()
returns table(oldest_due date, restricted_from date, restricted boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_tenant uuid := public.current_tenant_id();
begin
  if auth.uid() is null or v_tenant is null or not (public.is_tenant_admin() or public.has_permission('announcements')) then
    raise exception 'Acesso restrito.' using errcode = '42501';
  end if;
  if exists (select 1 from public.tenant_billing_subscriptions s join public.billing_plans p on p.id = case
      when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date then s.pending_plan_id else s.plan_id end
      where s.tenant_id = v_tenant and s.active and p.benefits_source_plan_id is not null) then
    return query select null::date,null::date,false; return;
  end if;
  return query select min(i.due_date), min(i.due_date) + 7,
    coalesce(min(i.due_date) <= (now() at time zone 'America/Sao_Paulo')::date - 7, false)
    from public.tenant_billing_invoices i where i.tenant_id = v_tenant and i.status = 'open'
      and i.due_date <= (now() at time zone 'America/Sao_Paulo')::date;
end;
$$;
revoke all on function public.billing_valid_courtesy_overrides(jsonb), public.billing_inherit_courtesy(),
  public.billing_sync_courtesy(), public.billing_create_premium_courtesy(),
  public.billing_save_courtesy_benefits(uuid,jsonb,text,text[],text[]), public.billing_generate_previous(),
  public.billing_save_subscription(uuid,uuid,boolean,date) from public, anon, authenticated;
grant execute on function public.billing_create_premium_courtesy(),
  public.billing_save_courtesy_benefits(uuid,jsonb,text,text[],text[]), public.billing_save_subscription(uuid,uuid,boolean,date)
  to authenticated;
