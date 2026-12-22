-- Cotas de destaques e regras operacionais dos planos.
create table public.announcement_feature_activations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  announcement_id uuid references public.announcements(id) on delete set null,
  activated_at timestamptz not null default now(),
  month_start date not null
);
create index on public.announcement_feature_activations(tenant_id, month_start);
alter table public.announcement_feature_activations enable row level security;
revoke all on public.announcement_feature_activations from public, anon, authenticated;
grant all on public.announcement_feature_activations to service_role;

create function public.enforce_feature_activation_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_limit integer; v_count bigint; v_month date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
begin
  if not new.featured then return new; end if;
  if tg_op = 'UPDATE' then
    if old.featured and old.tenant_id = new.tenant_id then return new; end if;
  end if;
  perform 1 from public.tenants where id = new.tenant_id for no key update;
  select p.monthly_feature_limit into v_limit from public.tenant_billing_subscriptions s
    join public.billing_plans p on p.id = case when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date
      then s.pending_plan_id else s.plan_id end where s.tenant_id = new.tenant_id and s.active;
  select count(*) into v_count from public.announcement_feature_activations where tenant_id = new.tenant_id and month_start = v_month;
  if v_limit is not null and v_count >= v_limit then
    raise exception 'Cota mensal de % destaques atingida. Aguarde o próximo mês ou altere o plano.', v_limit;
  end if;
  insert into public.announcement_feature_activations(tenant_id, announcement_id, month_start)
    values (new.tenant_id, new.id, v_month);
  return new;
end;
$$;
-- AFTER garante que o anúncio já exista para a chave estrangeira.
create trigger announcements_feature_limit after insert or update of featured, tenant_id on public.announcements
  for each row execute function public.enforce_feature_activation_limit();

create function public.tenant_feature_usage() returns table(used bigint, quota integer, month_start date)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_tenant uuid := public.current_tenant_id();
  v_month date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.uid() is null or v_tenant is null or not public.has_permission('announcements') then
    raise exception 'Acesso restrito aos anúncios da imobiliária.' using errcode = '42501';
  end if;
  return query select (select count(*) from public.announcement_feature_activations a
    where a.tenant_id = v_tenant and a.month_start = v_month),
    (select p.monthly_feature_limit from public.tenant_billing_subscriptions s join public.billing_plans p
      on p.id = case when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date
      then s.pending_plan_id else s.plan_id end where s.tenant_id = v_tenant and s.active), v_month;
end;
$$;

create function public.enforce_overdue_publication_restriction() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status <> 'published' then return new; end if;
  if tg_op = 'UPDATE' then
    if old.status = 'published' and old.tenant_id = new.tenant_id then return new; end if;
  end if;
  perform 1 from public.tenants where id = new.tenant_id for no key update;
  if exists (select 1 from public.tenant_billing_invoices i where i.tenant_id = new.tenant_id and i.status = 'open'
    and i.due_date <= (now() at time zone 'America/Sao_Paulo')::date - 7) then
    raise exception 'Publicações temporariamente restritas por fatura vencida há 7 dias ou mais. Regularize o pagamento para publicar.';
  end if;
  return new;
end;
$$;
create trigger announcements_overdue_restriction before insert or update of status, tenant_id on public.announcements
  for each row execute function public.enforce_overdue_publication_restriction();

create function public.tenant_publication_restriction()
returns table(oldest_due date, restricted_from date, restricted boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_tenant uuid := public.current_tenant_id();
begin
  if auth.uid() is null or v_tenant is null or not (public.is_tenant_admin() or public.has_permission('announcements')) then
    raise exception 'Acesso restrito.' using errcode = '42501';
  end if;
  return query select min(i.due_date), min(i.due_date) + 7,
    coalesce(min(i.due_date) <= (now() at time zone 'America/Sao_Paulo')::date - 7, false)
    from public.tenant_billing_invoices i where i.tenant_id = v_tenant and i.status = 'open'
      and i.due_date <= (now() at time zone 'America/Sao_Paulo')::date;
end;
$$;

create function public.enforce_basic_branding() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_level text; v_old jsonb := to_jsonb(old); v_new jsonb := to_jsonb(new);
begin
  if auth.uid() is null or public.is_super_admin() then return new; end if;
  select p.branding_level into v_level from public.tenant_billing_subscriptions s join public.billing_plans p
    on p.id = case when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date
    then s.pending_plan_id else s.plan_id end where s.tenant_id = new.id and s.active;
  if v_level = 'basic' and exists (
    select 1 from jsonb_each(v_new) e where
      (e.key ~ '^(public_home_|public_hero_|public_header_|animated_hero_|home_intro_|email_logo_)'
       or e.key in ('background_image_path','animated_hero_image_path','placeholder_image_path','home_intro_svg_path','email_logo_path'))
      and e.value is distinct from v_old -> e.key
  ) then raise exception 'Banners, layouts e personalização avançada exigem identidade visual completa.'; end if;
  return new;
end;
$$;
create trigger tenants_basic_branding before update on public.tenants
  for each row execute function public.enforce_basic_branding();

revoke all on function public.enforce_feature_activation_limit(), public.enforce_overdue_publication_restriction(),
  public.enforce_basic_branding(), public.tenant_feature_usage(), public.tenant_publication_restriction() from public, anon, authenticated;
grant execute on function public.tenant_feature_usage(), public.tenant_publication_restriction() to authenticated;
