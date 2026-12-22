create function public.current_tenant_scheduled_plan()
returns table(plan_name text, effective_date date, listing_limit integer, photo_limit integer)
language sql stable security definer set search_path = public, pg_temp as $$
  select p.name, s.pending_effective_date, p.active_listing_limit, public.announcement_photo_limit()
  from public.tenant_billing_subscriptions s join public.billing_plans p on p.id = s.pending_plan_id
  where s.tenant_id = public.current_tenant_id() and s.active and public.is_tenant_admin()
    and auth.uid() is not null and s.pending_effective_date > (now() at time zone 'America/Sao_Paulo')::date;
$$;

create or replace function public.tenant_announcement_usage()
returns table(published_count bigint, reserved_count bigint, listing_limit integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_tenant uuid := public.current_tenant_id();
begin
  if auth.uid() is null or v_tenant is null or not public.has_permission('announcements') then
    raise exception 'Acesso restrito aos anúncios da imobiliária.' using errcode = '42501';
  end if;
  return query
    select count(*) filter (where a.status = 'published'), count(*) filter (where a.status = 'reserved'),
      (select p.active_listing_limit from public.tenant_billing_subscriptions s
       join public.billing_plans p on p.id = case
         when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date then s.pending_plan_id else s.plan_id end
       where s.tenant_id = v_tenant and s.active)
    from public.announcements a where a.tenant_id = v_tenant;
end;
$$;

revoke all on function public.current_tenant_scheduled_plan() from public, anon, authenticated;
grant execute on function public.current_tenant_scheduled_plan() to authenticated;
