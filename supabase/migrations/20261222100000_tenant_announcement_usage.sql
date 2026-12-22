-- A contagem é da imobiliária inteira, inclusive para usuários com acesso a parte dos anúncios.
create function public.tenant_announcement_usage()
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
       join public.billing_plans p on p.id = s.plan_id where s.tenant_id = v_tenant and s.active)
    from public.announcements a where a.tenant_id = v_tenant;
end;
$$;

revoke all on function public.tenant_announcement_usage() from public, anon, authenticated;
grant execute on function public.tenant_announcement_usage() to authenticated;
