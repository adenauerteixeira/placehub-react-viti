-- Cota global para rascunhos, reservados, vendidos e inativos.
create table public.listing_quota_settings (
  id boolean primary key default true check (id),
  unpublished_limit integer not null check (unpublished_limit >= 0)
);
insert into public.listing_quota_settings(id, unpublished_limit) values (true, 10);
alter table public.listing_quota_settings enable row level security;
revoke all on public.listing_quota_settings from public, anon, authenticated;
grant select on public.listing_quota_settings to authenticated;
grant all on public.listing_quota_settings to service_role;
create policy listing_quota_settings_admin_read on public.listing_quota_settings
  for select to authenticated using (public.is_super_admin());

create function public.billing_save_unpublished_limit(p_limit integer) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.billing_require_admin();
  if p_limit is null or p_limit < 0 then raise exception 'Informe um limite válido.'; end if;
  update public.listing_quota_settings set unpublished_limit = p_limit where id;
  insert into public.billing_events(actor_id, action, details)
    values (auth.uid(), 'unpublished_limit_saved', jsonb_build_object('limit', p_limit));
end;
$$;

create function public.enforce_unpublished_listing_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_limit integer; v_count bigint;
begin
  if new.status = 'published' then return new; end if;
  if tg_op = 'UPDATE' then
    if old.status <> 'published' and old.tenant_id = new.tenant_id then return new; end if;
  end if;
  perform 1 from public.tenants where id = new.tenant_id for no key update;
  select unpublished_limit into strict v_limit from public.listing_quota_settings where id;
  select count(*) into v_count from public.announcements
    where tenant_id = new.tenant_id and status <> 'published' and id <> new.id;
  if v_count >= v_limit then
    raise exception 'Limite de % anúncios não publicados atingido. Libere uma vaga antes de continuar.', v_limit;
  end if;
  return new;
end;
$$;
create trigger announcements_unpublished_limit before insert or update of status, tenant_id on public.announcements
  for each row execute function public.enforce_unpublished_listing_limit();

drop function public.tenant_announcement_usage();
create function public.tenant_announcement_usage()
returns table(published_count bigint, reserved_count bigint, listing_limit integer, unpublished_count bigint, unpublished_limit integer)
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
       where s.tenant_id = v_tenant and s.active),
      count(*) filter (where a.status <> 'published'),
      (select q.unpublished_limit from public.listing_quota_settings q where q.id)
    from public.announcements a where a.tenant_id = v_tenant;
end;
$$;

revoke all on function public.billing_save_unpublished_limit(integer), public.enforce_unpublished_listing_limit(),
  public.tenant_announcement_usage() from public, anon, authenticated;
grant execute on function public.billing_save_unpublished_limit(integer), public.tenant_announcement_usage() to authenticated;
