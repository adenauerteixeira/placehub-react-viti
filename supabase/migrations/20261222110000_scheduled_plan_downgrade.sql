-- Mudanças para planos de menor mensalidade entram no próximo vencimento.
alter table public.tenant_billing_subscriptions
  add column pending_plan_id uuid references public.billing_plans(id),
  add column pending_effective_date date,
  add constraint subscription_pending_plan_pair check (
    (pending_plan_id is null and pending_effective_date is null)
    or (pending_plan_id is not null and pending_effective_date is not null and pending_plan_id <> plan_id)
  );

create function public.billing_cycle_next(p_today date, p_day integer) returns date
language sql immutable set search_path = public, pg_temp as $$
  with candidate as (
    select date_trunc('month', p_today)::date + least(p_day,
      extract(day from (date_trunc('month', p_today) + interval '1 month - 1 day'))::integer) - 1 as due
  ) select case when due > p_today then due else public.billing_next_due(due, p_day) end from candidate;
$$;

-- Uma cobrança futura já gerada acompanha a mudança agendada enquanto estiver aberta.
create function public.billing_reprice_future(p_subscription uuid, p_due date, p_plan uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare i public.tenant_billing_invoices%rowtype; p public.billing_plans%rowtype;
begin
  select * into i from public.tenant_billing_invoices where subscription_id = p_subscription and due_date = p_due for update;
  if not found then return; end if;
  select * into strict p from public.billing_plans where id = p_plan;
  if i.plan_name = p.name and i.amount_cents = p.monthly_cents then return; end if;
  if i.status <> 'open' then raise exception 'A cobrança do próximo ciclo já foi paga ou cancelada. Revise essa cobrança antes de alterar o plano.'; end if;
  update public.tenant_billing_invoices set plan_name = p.name, amount_cents = p.monthly_cents where id = i.id;
  insert into public.billing_events(tenant_id, invoice_id, actor_id, action, details)
    values (i.tenant_id, i.id, auth.uid(), 'invoice_plan_adjusted',
      jsonb_build_object('previous', to_jsonb(i), 'plan_id', p.id, 'amount_cents', p.monthly_cents));
end;
$$;

create or replace function public.current_tenant_plan_limits()
returns table(plan_id uuid, plan_name text, active_listing_limit integer, monthly_feature_limit integer,
  photo_limit integer, branding_level text, reports_level text, priority_support boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select p.id, p.name, p.active_listing_limit, p.monthly_feature_limit, public.announcement_photo_limit(),
    p.branding_level, p.reports_level, p.priority_support
  from public.tenant_billing_subscriptions s join public.billing_plans p on p.id =
    case when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date
      then s.pending_plan_id else s.plan_id end
  where s.tenant_id = public.current_tenant_id() and s.active and auth.uid() is not null;
$$;

alter function public.billing_save_subscription(uuid,uuid,boolean,date) rename to billing_save_subscription_previous;
revoke all on function public.billing_save_subscription_previous(uuid,uuid,boolean,date) from public, anon, authenticated;

create function public.billing_save_subscription(p_tenant uuid, p_plan uuid, p_active boolean, p_first_due date default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.tenant_billing_subscriptions%rowtype; old_price bigint; new_price bigint; available boolean; effective date;
begin
  perform public.billing_require_admin();
  perform 1 from public.tenants where id = p_tenant for no key update;
  select * into s from public.tenant_billing_subscriptions where tenant_id = p_tenant for update;
  if not found or s.plan_id = p_plan then
    perform public.billing_save_subscription_previous(p_tenant, p_plan, p_active, p_first_due);
    return;
  end if;
  select monthly_cents into strict old_price from public.billing_plans where id = s.plan_id;
  select monthly_cents, active into new_price, available from public.billing_plans where id = p_plan for share;
  if not found or not available then raise exception 'Selecione um plano disponível.'; end if;
  if new_price >= old_price then
    raise exception 'A mudança para um plano de maior ou igual mensalidade aguarda a configuração de cobrança proporcional.';
  end if;
  if not s.active or p_active is distinct from true then raise exception 'Ative o contrato antes de agendar a mudança de plano.'; end if;
  effective := public.billing_cycle_next((now() at time zone 'America/Sao_Paulo')::date, s.billing_day);
  perform public.billing_reprice_future(s.id, effective, p_plan);
  update public.tenant_billing_subscriptions set pending_plan_id = p_plan, pending_effective_date = effective,
    updated_at = now() where id = s.id;
  insert into public.billing_events(tenant_id, actor_id, action, details)
    values (p_tenant, auth.uid(), 'plan_downgrade_scheduled',
      jsonb_build_object('previous_plan_id', s.plan_id, 'plan_id', p_plan, 'effective_date', effective));
end;
$$;

create function public.billing_cancel_scheduled_plan(p_tenant uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.tenant_billing_subscriptions%rowtype;
begin
  perform public.billing_require_admin();
  select * into strict s from public.tenant_billing_subscriptions where tenant_id = p_tenant for update;
  if s.pending_plan_id is null or s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'Não há mudança futura para cancelar.';
  end if;
  perform public.billing_reprice_future(s.id, s.pending_effective_date, s.plan_id);
  update public.tenant_billing_subscriptions set pending_plan_id = null, pending_effective_date = null, updated_at = now() where id = s.id;
  insert into public.billing_events(tenant_id, actor_id, action, details)
    values (p_tenant, auth.uid(), 'plan_downgrade_cancelled', to_jsonb(s));
end;
$$;

alter function public.billing_generate_internal() rename to billing_generate_previous;
create function public.billing_generate_internal() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.tenant_billing_subscriptions%rowtype; generated integer;
  today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  for s in select * from public.tenant_billing_subscriptions where pending_effective_date <= today order by id for update loop
    update public.tenant_billing_subscriptions set plan_id = s.pending_plan_id, pending_plan_id = null,
      pending_effective_date = null, updated_at = now() where id = s.id;
    insert into public.billing_events(tenant_id, action, details)
      values (s.tenant_id, 'plan_downgrade_applied', jsonb_build_object('plan_id', s.pending_plan_id, 'effective_date', s.pending_effective_date));
  end loop;
  generated := public.billing_generate_previous();
  for s in select * from public.tenant_billing_subscriptions where active and pending_plan_id is not null order by id for update loop
    perform public.billing_reprice_future(s.id, s.pending_effective_date, s.pending_plan_id);
  end loop;
  return generated;
end;
$$;

revoke all on function public.billing_cycle_next(date,integer), public.billing_reprice_future(uuid,date,uuid),
  public.billing_generate_previous(), public.billing_generate_internal(), public.billing_save_subscription(uuid,uuid,boolean,date),
  public.billing_cancel_scheduled_plan(uuid) from public, anon, authenticated;
grant execute on function public.billing_save_subscription(uuid,uuid,boolean,date), public.billing_cancel_scheduled_plan(uuid) to authenticated;
