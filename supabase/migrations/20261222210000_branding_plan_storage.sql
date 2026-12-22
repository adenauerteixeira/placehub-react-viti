-- Protege os arquivos e banners avançados também fora da interface.
create function public.can_manage_branding_object(p_name text) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_tenant uuid; v_level text;
begin
  if auth.uid() is null or public.is_super_admin() then return true; end if;
  if split_part(p_name,'/',2) ~ '^(logo-light|logo-dark|favicon)\.' then return true; end if;
  v_tenant := public.current_tenant_id();
  if v_tenant is null or split_part(p_name,'/',1) <> v_tenant::text then return false; end if;
  select p.branding_level into v_level from public.tenant_billing_subscriptions s join public.billing_plans p
    on p.id = case when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date
    then s.pending_plan_id else s.plan_id end where s.tenant_id = v_tenant and s.active;
  return v_level is distinct from 'basic';
end;
$$;
revoke all on function public.can_manage_branding_object(text) from public, anon;
grant execute on function public.can_manage_branding_object(text) to authenticated;
create policy branding_plan_insert on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'tenant-branding' or public.can_manage_branding_object(name));
create policy branding_plan_update on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'tenant-branding' or public.can_manage_branding_object(name))
  with check (bucket_id <> 'tenant-branding' or public.can_manage_branding_object(name));
create policy branding_plan_delete on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'tenant-branding' or public.can_manage_branding_object(name));

create function public.enforce_banner_plan() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_level text;
begin
  if auth.uid() is null or public.is_super_admin() then return new; end if;
  select p.branding_level into v_level from public.tenant_billing_subscriptions s join public.billing_plans p
    on p.id = case when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date
    then s.pending_plan_id else s.plan_id end where s.tenant_id = new.tenant_id and s.active;
  if v_level = 'basic' then raise exception 'Banners exigem identidade visual completa.'; end if;
  return new;
end;
$$;
create trigger tenant_banner_ads_plan before insert or update on public.tenant_banner_ads
  for each row execute function public.enforce_banner_plan();
revoke all on function public.enforce_banner_plan() from public, anon, authenticated;
