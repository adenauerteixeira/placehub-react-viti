-- Cobranças comerciais da plataforma. Aplicar primeiro em banco isolado.
create table public.billing_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(trim(name)) between 1 and 120),
  monthly_cents bigint not null check (monthly_cents between 1 and 9999999999),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.tenant_billing_subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.tenants(id) on delete cascade,
  plan_id uuid not null references public.billing_plans(id),
  billing_day integer not null check (billing_day between 1 and 31),
  next_due date not null,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create table public.tenant_billing_invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  subscription_id uuid not null references public.tenant_billing_subscriptions(id) on delete cascade,
  plan_name text not null,
  amount_cents bigint not null check (amount_cents between 1 and 9999999999),
  due_date date not null,
  status text not null default 'open' check (status in ('open','paid','cancelled')),
  paid_date date,
  payment_method text check (payment_method in ('pix','transfer','cash','other')),
  payment_reference text check (char_length(payment_reference) <= 120),
  created_at timestamptz not null default now(),
  unique(subscription_id, due_date),
  check ((status = 'paid' and paid_date is not null and payment_method is not null and payment_reference is not null)
      or (status <> 'paid' and paid_date is null and payment_method is null and payment_reference is null))
);
create index tenant_billing_invoices_tenant_due_idx on public.tenant_billing_invoices(tenant_id, due_date desc);
create table public.billing_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  invoice_id uuid references public.tenant_billing_invoices(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table public.billing_settings (
  id boolean primary key default true check (id),
  pix_key text check (char_length(pix_key) <= 77),
  beneficiary text check (char_length(beneficiary) <= 120),
  pix_city text check (char_length(pix_city) <= 80),
  bank_instructions text check (char_length(bank_instructions) <= 1000)
);
insert into public.billing_settings(id) values (true);

alter table public.billing_plans enable row level security;
alter table public.tenant_billing_subscriptions enable row level security;
alter table public.tenant_billing_invoices enable row level security;
alter table public.billing_events enable row level security;
alter table public.billing_settings enable row level security;
revoke all on public.billing_plans, public.tenant_billing_subscriptions, public.tenant_billing_invoices,
  public.billing_events, public.billing_settings from public, anon, authenticated;
grant select on public.billing_plans, public.tenant_billing_subscriptions, public.tenant_billing_invoices,
  public.billing_events, public.billing_settings to authenticated;
grant all on public.billing_plans, public.tenant_billing_subscriptions, public.tenant_billing_invoices,
  public.billing_events, public.billing_settings to service_role;
create policy billing_plans_read on public.billing_plans for select to authenticated using (public.is_super_admin());
create policy billing_subscriptions_read on public.tenant_billing_subscriptions for select to authenticated using (public.is_super_admin());
create policy billing_invoices_read on public.tenant_billing_invoices for select to authenticated using (
  public.is_super_admin() or (public.is_tenant_admin() and tenant_id = public.current_tenant_id())
);
create policy billing_events_read on public.billing_events for select to authenticated using (public.is_super_admin());
create policy billing_settings_read on public.billing_settings for select to authenticated using (
  public.is_super_admin() or public.is_tenant_admin()
);
create function public.billing_require_admin() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not public.is_super_admin() then
    raise exception 'Acesso restrito à plataforma.' using errcode = '42501';
  end if;
end;
$$;

create function public.billing_next_due(p_date date, p_day integer) returns date
language sql immutable set search_path = public, pg_temp as $$
  select (date_trunc('month', p_date)::date + interval '1 month')::date
    + least(p_day, extract(day from (date_trunc('month', p_date) + interval '2 months - 1 day'))::integer) - 1;
$$;

create function public.billing_create_plan(p_name text, p_cents bigint) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  perform public.billing_require_admin();
  insert into public.billing_plans(name, monthly_cents) values (trim(p_name), p_cents) returning id into v_id;
  insert into public.billing_events(actor_id, action, details)
    values (auth.uid(), 'plan_created', jsonb_build_object('plan_id', v_id, 'name', trim(p_name), 'cents', p_cents));
  return v_id;
end;
$$;

create function public.billing_toggle_plan(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_active boolean;
begin
  perform public.billing_require_admin();
  update public.billing_plans set active = not active where id = p_id returning active into v_active;
  if not found then raise exception 'Plano não encontrado.'; end if;
  insert into public.billing_events(actor_id, action, details)
    values (auth.uid(), 'plan_availability', jsonb_build_object('plan_id', p_id, 'active', v_active));
end;
$$;

create function public.billing_save_subscription(p_tenant uuid, p_plan uuid, p_active boolean, p_first_due date default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.tenant_billing_subscriptions%rowtype; v_plan_active boolean;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform public.billing_require_admin();
  if p_active is null then raise exception 'Informe a situação do contrato.'; end if;
  perform 1 from public.tenants where id = p_tenant for no key update;
  if not found then raise exception 'Imobiliária não encontrada.'; end if;
  select * into s from public.tenant_billing_subscriptions where tenant_id = p_tenant for update;
  select active into v_plan_active from public.billing_plans where id = p_plan for share;
  if not found or (not v_plan_active and s.plan_id is distinct from p_plan) then
    raise exception 'Selecione um plano disponível.';
  end if;
  if s.id is null then
    if p_first_due is null or p_first_due < v_today then raise exception 'Informe um vencimento atual ou futuro.'; end if;
    insert into public.tenant_billing_subscriptions(tenant_id, plan_id, billing_day, next_due, active)
      values (p_tenant, p_plan, extract(day from p_first_due)::integer, p_first_due, p_active)
      returning * into s;
  else
    if not s.active and p_active then
      while s.next_due < v_today loop
        s.next_due := public.billing_next_due(s.next_due, s.billing_day);
      end loop;
    end if;
    update public.tenant_billing_subscriptions set plan_id = p_plan, active = p_active,
      next_due = s.next_due, updated_at = now() where id = s.id returning * into s;
  end if;
  insert into public.billing_events(tenant_id, actor_id, action, details)
    values (p_tenant, auth.uid(), 'subscription_saved', to_jsonb(s));
end;
$$;
-- Executada pelo cron e pelo comando administrativo. A trava e a chave única evitam duplicações.
create function public.billing_generate_internal() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.tenant_billing_subscriptions%rowtype; p public.billing_plans%rowtype;
  v_due date; v_id uuid; v_count integer := 0; v_steps integer;
  v_limit date := (now() at time zone 'America/Sao_Paulo')::date + 7;
begin
  for s in select * from public.tenant_billing_subscriptions where active order by id for update loop
    select * into strict p from public.billing_plans where id = s.plan_id;
    v_due := s.next_due;
    v_steps := 0;
    while v_due <= v_limit and v_steps < 120 loop
      v_id := null;
      insert into public.tenant_billing_invoices(tenant_id, subscription_id, plan_name, amount_cents, due_date)
        values (s.tenant_id, s.id, p.name, p.monthly_cents, v_due)
        on conflict (subscription_id, due_date) do nothing returning id into v_id;
      if v_id is not null then
        insert into public.billing_events(tenant_id, invoice_id, actor_id, action, details)
          values (s.tenant_id, v_id, auth.uid(), 'invoice_generated', jsonb_build_object('amount_cents', p.monthly_cents));
        v_count := v_count + 1;
      end if;
      v_due := public.billing_next_due(v_due, s.billing_day);
      v_steps := v_steps + 1;
    end loop;
    update public.tenant_billing_subscriptions set next_due = v_due, updated_at = now()
      where id = s.id and next_due is distinct from v_due;
  end loop;
  return v_count;
end;
$$;

create function public.billing_generate() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.billing_require_admin();
  return public.billing_generate_internal();
end;
$$;

create function public.billing_invoice_action(p_id uuid, p_action text, p_paid_date date default null,
  p_method text default null, p_reference text default null, p_reason text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare i public.tenant_billing_invoices%rowtype;
begin
  perform public.billing_require_admin();
  select * into i from public.tenant_billing_invoices where id = p_id for update;
  if not found then raise exception 'Cobrança não encontrada.'; end if;
  if p_action = 'receive' then
    if i.status <> 'open' or p_paid_date is null or p_paid_date > (now() at time zone 'America/Sao_Paulo')::date
       or p_method is null or p_method not in ('pix','transfer','cash','other')
       or coalesce(char_length(trim(p_reference)),0) not between 1 and 120 then
      raise exception 'Dados de recebimento inválidos.';
    end if;
    update public.tenant_billing_invoices set status = 'paid', paid_date = p_paid_date,
      payment_method = p_method, payment_reference = trim(p_reference) where id = p_id;
  elsif p_action in ('cancel','reverse') then
    if coalesce(char_length(trim(p_reason)),0) not between 1 and 500 then raise exception 'Informe o motivo.'; end if;
    if (p_action = 'cancel' and i.status <> 'open') or (p_action = 'reverse' and i.status <> 'paid') then
      raise exception 'Situação da cobrança incompatível.';
    end if;
    update public.tenant_billing_invoices set status = case when p_action = 'cancel' then 'cancelled' else 'open' end,
      paid_date = null, payment_method = null, payment_reference = null where id = p_id;
  else
    raise exception 'Ação inválida.';
  end if;
  insert into public.billing_events(tenant_id, invoice_id, actor_id, action, details)
    values (i.tenant_id, i.id, auth.uid(), p_action, jsonb_build_object('previous', to_jsonb(i), 'reason', p_reason));
end;
$$;
create function public.billing_save_settings(p_key text, p_name text, p_city text, p_instructions text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.billing_require_admin();
  if coalesce(char_length(trim(p_key)),0) > 77 or coalesce(char_length(trim(p_name)),0) > 120
    or coalesce(char_length(trim(p_city)),0) > 80 or coalesce(char_length(trim(p_instructions)),0) > 1000 then
    raise exception 'Dados de pagamento muito longos.';
  end if;
  if nullif(trim(p_key),'') is not null and
    (nullif(trim(p_name),'') is null or nullif(trim(p_city),'') is null) then
    raise exception 'Informe beneficiário e cidade para habilitar o Pix.';
  end if;
  update public.billing_settings set pix_key = nullif(trim(p_key),''),
    beneficiary = nullif(trim(p_name),''), pix_city = nullif(trim(p_city),''),
    bank_instructions = nullif(trim(p_instructions),'') where id;
  insert into public.billing_events(actor_id, action) values (auth.uid(), 'settings_saved');
end;
$$;

revoke all on function public.billing_require_admin(), public.billing_next_due(date,integer),
  public.billing_generate_internal(), public.billing_create_plan(text,bigint), public.billing_toggle_plan(uuid),
  public.billing_save_subscription(uuid,uuid,boolean,date), public.billing_generate(),
  public.billing_invoice_action(uuid,text,date,text,text,text), public.billing_save_settings(text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.billing_create_plan(text,bigint), public.billing_toggle_plan(uuid),
  public.billing_save_subscription(uuid,uuid,boolean,date), public.billing_generate(),
  public.billing_invoice_action(uuid,text,date,text,text,text), public.billing_save_settings(text,text,text,text)
  to authenticated;

-- O job é executado pelo PostgreSQL. Nenhuma chamada a serviços de pagamento.
select cron.schedule('placehub-tenant-billing', '15 3 * * *', $$select public.billing_generate_internal();$$);
