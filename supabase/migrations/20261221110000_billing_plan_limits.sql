-- Benefícios estruturados para uso pelos controles operacionais dos planos.
-- Planos personalizados antigos ficam sem limites definidos até a configuração.
alter table public.billing_plans
  add column active_listing_limit integer check (active_listing_limit >= 0),
  add column monthly_feature_limit integer check (monthly_feature_limit >= 0),
  add column branding_level text check (branding_level in ('basic', 'full')),
  add column reports_level text check (reports_level in ('basic', 'extended')),
  add column priority_support boolean;

update public.billing_plans p set active_listing_limit = v.listings,
  monthly_feature_limit = v.features, branding_level = v.branding,
  reports_level = v.reports, priority_support = v.priority
from (values
  ('Essencial', 30, 0, 'basic', 'basic', false),
  ('Profissional', 100, 3, 'full', 'extended', false),
  ('Avançado', 300, 10, 'full', 'extended', true),
  ('Premium', 700, 25, 'full', 'extended', true)
) as v(name, listings, features, branding, reports, priority)
where p.name = v.name;

create function public.billing_save_plan_limits(p_id uuid, p_listings integer, p_features integer,
  p_branding text, p_reports text, p_priority boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.billing_require_admin();
  if p_listings is null or p_listings < 0 or p_features is null or p_features < 0
     or p_branding is null or p_branding not in ('basic', 'full')
     or p_reports is null or p_reports not in ('basic', 'extended') or p_priority is null then
    raise exception 'Informe limites e benefícios válidos.';
  end if;
  update public.billing_plans set active_listing_limit = p_listings, monthly_feature_limit = p_features,
    branding_level = p_branding, reports_level = p_reports, priority_support = p_priority where id = p_id;
  if not found then raise exception 'Plano não encontrado.'; end if;
  insert into public.billing_events(actor_id, action, details)
    values (auth.uid(), 'plan_limits_saved', jsonb_build_object('plan_id', p_id, 'listings', p_listings,
      'features', p_features, 'branding', p_branding, 'reports', p_reports, 'priority', p_priority));
end;
$$;

-- Grava os dados comerciais e os benefícios na mesma transação.
create function public.billing_save_plan_with_limits(p_id uuid, p_name text, p_cents bigint,
  p_description text, p_included text[], p_excluded text[], p_listings integer, p_features integer,
  p_branding text, p_reports text, p_priority boolean) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  perform public.billing_require_admin();
  if p_id is null then
    v_id := public.billing_create_plan_with_details(p_name, p_cents, p_description, p_included, p_excluded);
  else
    v_id := p_id;
    perform public.billing_save_plan_details(v_id, p_description, p_included, p_excluded);
  end if;
  perform public.billing_save_plan_limits(v_id, p_listings, p_features, p_branding, p_reports, p_priority);
  return v_id;
end;
$$;

-- Consulta os benefícios do contrato da imobiliária no contexto autenticado.
create function public.current_tenant_plan_limits()
returns table(plan_id uuid, plan_name text, active_listing_limit integer, monthly_feature_limit integer,
  photo_limit integer, branding_level text, reports_level text, priority_support boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select p.id, p.name, p.active_listing_limit, p.monthly_feature_limit, public.announcement_photo_limit(),
    p.branding_level, p.reports_level, p.priority_support
  from public.tenant_billing_subscriptions s join public.billing_plans p on p.id = s.plan_id
  where s.tenant_id = public.current_tenant_id() and s.active and auth.uid() is not null;
$$;

revoke all on function public.billing_save_plan_limits(uuid,integer,integer,text,text,boolean),
  public.billing_save_plan_with_limits(uuid,text,bigint,text,text[],text[],integer,integer,text,text,boolean),
  public.current_tenant_plan_limits() from public, anon, authenticated;
grant execute on function public.billing_save_plan_with_limits(uuid,text,bigint,text,text[],text[],integer,integer,text,text,boolean),
  public.current_tenant_plan_limits() to authenticated;
