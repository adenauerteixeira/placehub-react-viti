-- Diferenças proporcionais ficam identificadas na cobrança e no histórico.
alter table public.tenant_billing_invoices
  add column adjustment_cents bigint not null default 0 check (adjustment_cents >= 0),
  add column adjustment_description text;

create table public.tenant_billing_adjustments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.tenant_billing_subscriptions(id) on delete cascade,
  target_due date not null,
  amount_cents bigint not null check (amount_cents > 0),
  reason text not null,
  invoice_id uuid references public.tenant_billing_invoices(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.tenant_billing_adjustments enable row level security;
revoke all on public.tenant_billing_adjustments from public, anon, authenticated;
grant all on public.tenant_billing_adjustments to service_role;
create index tenant_billing_adjustments_pending_idx on public.tenant_billing_adjustments(subscription_id, target_due)
  where invoice_id is null;

create function public.billing_apply_adjustments(p_subscription uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a public.tenant_billing_adjustments%rowtype; i public.tenant_billing_invoices%rowtype;
begin
  for a in select * from public.tenant_billing_adjustments where subscription_id = p_subscription and invoice_id is null
    order by created_at, id for update loop
    select * into i from public.tenant_billing_invoices
      where subscription_id = p_subscription and due_date = a.target_due for update;
    if not found then continue; end if;
    if i.status <> 'open' then
      raise exception 'A cobrança de % já foi paga ou cancelada. Revise-a antes de aplicar a diferença.', a.target_due;
    end if;
    update public.tenant_billing_invoices set amount_cents = amount_cents + a.amount_cents,
      adjustment_cents = adjustment_cents + a.amount_cents,
      adjustment_description = concat_ws(chr(10), nullif(adjustment_description, ''), a.reason)
      where id = i.id;
    update public.tenant_billing_adjustments set invoice_id = i.id where id = a.id;
    insert into public.billing_events(tenant_id, invoice_id, actor_id, action, details)
      values (i.tenant_id, i.id, auth.uid(), 'invoice_adjustment_applied',
        jsonb_build_object('amount_cents', a.amount_cents, 'reason', a.reason));
  end loop;
end;
$$;

create or replace function public.billing_reprice_future(p_subscription uuid, p_due date, p_plan uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare i public.tenant_billing_invoices%rowtype; p public.billing_plans%rowtype;
begin
  select * into i from public.tenant_billing_invoices where subscription_id = p_subscription and due_date = p_due for update;
  if not found then return; end if;
  select * into strict p from public.billing_plans where id = p_plan;
  if i.plan_name = p.name and i.amount_cents = p.monthly_cents + i.adjustment_cents then return; end if;
  if i.status <> 'open' then raise exception 'A cobrança do próximo ciclo já foi paga ou cancelada. Revise essa cobrança antes de alterar o plano.'; end if;
  update public.tenant_billing_invoices set plan_name = p.name, amount_cents = p.monthly_cents + i.adjustment_cents where id = i.id;
  insert into public.billing_events(tenant_id, invoice_id, actor_id, action, details)
    values (i.tenant_id, i.id, auth.uid(), 'invoice_plan_adjusted',
      jsonb_build_object('previous', to_jsonb(i), 'plan_id', p.id, 'amount_cents', p.monthly_cents + i.adjustment_cents));
end;
$$;

alter function public.billing_save_subscription(uuid,uuid,boolean,date) rename to billing_save_subscription_with_downgrade;
revoke all on function public.billing_save_subscription_with_downgrade(uuid,uuid,boolean,date) from public, anon, authenticated;
create function public.billing_save_subscription(p_tenant uuid, p_plan uuid, p_active boolean, p_first_due date default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s public.tenant_billing_subscriptions%rowtype;
  old_plan public.billing_plans%rowtype; new_plan public.billing_plans%rowtype;
  current_invoice public.tenant_billing_invoices%rowtype; f record;
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  cycle_start date; cycle_end date; candidate date; delta bigint; reason text; target date;
begin
  perform public.billing_require_admin();
  perform 1 from public.tenants where id = p_tenant for no key update;
  select * into s from public.tenant_billing_subscriptions where tenant_id = p_tenant for update;
  if not found or s.plan_id = p_plan then
    perform public.billing_save_subscription_with_downgrade(p_tenant, p_plan, p_active, p_first_due);
    return;
  end if;
  select * into strict old_plan from public.billing_plans where id = s.plan_id;
  select * into new_plan from public.billing_plans where id = p_plan for share;
  if not found or not new_plan.active then raise exception 'Selecione um plano disponível.'; end if;
  if new_plan.monthly_cents < old_plan.monthly_cents then
    perform public.billing_save_subscription_with_downgrade(p_tenant, p_plan, p_active, p_first_due);
    return;
  end if;
  if new_plan.monthly_cents = old_plan.monthly_cents then
    raise exception 'Os planos têm a mesma mensalidade. Defina preços distintos para esta mudança.';
  end if;
  if not s.active or p_active is distinct from true then raise exception 'Ative o contrato antes de alterar o plano.'; end if;

  candidate := date_trunc('month', today)::date + least(s.billing_day,
    extract(day from (date_trunc('month', today) + interval '1 month - 1 day'))::integer) - 1;
  if candidate > today then
    candidate := (date_trunc('month', today) - interval '1 month')::date;
    cycle_start := candidate + least(s.billing_day, extract(day from (candidate + interval '1 month - 1 day'))::integer) - 1;
  else cycle_start := candidate;
  end if;
  cycle_end := public.billing_next_due(cycle_start, s.billing_day);
  select * into current_invoice from public.tenant_billing_invoices
    where subscription_id = s.id and due_date = cycle_start for update;

  -- Contratos cujo primeiro vencimento ainda não chegou não têm período proporcional.
  if found then
    if current_invoice.status = 'cancelled' then raise exception 'Revise a cobrança cancelada do ciclo atual antes de alterar o plano.'; end if;
    delta := round((new_plan.monthly_cents - old_plan.monthly_cents)::numeric * (cycle_end - today) / (cycle_end - cycle_start))::bigint;
    reason := format('Upgrade de %s para %s em %s. Diferença proporcional de %s a %s (%s de %s dias).',
      old_plan.name, new_plan.name, to_char(today, 'DD/MM/YYYY'), to_char(today, 'DD/MM/YYYY'),
      to_char(cycle_end, 'DD/MM/YYYY'), cycle_end - today, cycle_end - cycle_start);
    target := case when current_invoice.status = 'paid' then cycle_end else cycle_start end;
    if current_invoice.status = 'open' then
      update public.tenant_billing_invoices set plan_name = new_plan.name where id = current_invoice.id;
    end if;
    if delta > 0 then
      insert into public.tenant_billing_adjustments(subscription_id, target_due, amount_cents, reason)
        values (s.id, target, delta, reason);
    end if;
  else
    if s.next_due <= today then raise exception 'Gere a cobrança do ciclo atual antes de alterar o plano.'; end if;
    delta := 0;
    reason := 'Upgrade antes do primeiro vencimento.';
  end if;

  for f in select due_date from public.tenant_billing_invoices where subscription_id = s.id and due_date > today order by due_date loop
    perform public.billing_reprice_future(s.id, f.due_date, p_plan);
  end loop;
  perform public.billing_apply_adjustments(s.id);
  update public.tenant_billing_subscriptions set plan_id = p_plan, pending_plan_id = null,
    pending_effective_date = null, updated_at = now() where id = s.id;
  insert into public.billing_events(tenant_id, actor_id, action, details)
    values (p_tenant, auth.uid(), 'plan_upgrade_applied', jsonb_build_object(
      'previous_plan_id', old_plan.id, 'plan_id', new_plan.id, 'amount_cents', delta, 'reason', reason));
end;
$$;

alter function public.billing_generate_internal() rename to billing_generate_with_downgrade;
create function public.billing_generate_internal() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer; s uuid;
begin
  n := public.billing_generate_with_downgrade();
  for s in select distinct subscription_id from public.tenant_billing_adjustments where invoice_id is null loop
    perform public.billing_apply_adjustments(s);
  end loop;
  return n;
end;
$$;
revoke all on function public.billing_apply_adjustments(uuid), public.billing_generate_with_downgrade(),
  public.billing_generate_internal(), public.billing_save_subscription(uuid,uuid,boolean,date) from public, anon, authenticated;
grant execute on function public.billing_save_subscription(uuid,uuid,boolean,date) to authenticated;
