-- Remove o acesso administrativo sem excluir a identidade nem os demais vínculos.
alter table public.profiles drop constraint profiles_super_admin_has_no_tenant;
alter table public.profiles add constraint profiles_super_admin_has_no_tenant check (
  (role = 'super_admin' and tenant_id is null)
  or role = 'tenant_admin'
  or (role not in ('super_admin', 'tenant_admin') and tenant_id is not null)
);

create or replace function public.current_tenant_id()
returns uuid language sql stable security definer set search_path = public as $$
  with context as (
    select nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-placehub-tenant' as value
  ), candidate as (
    select case
      when c.value is null then p.tenant_id
      when c.value like 'slug:%' then (select id from public.tenants where slug = substring(c.value from 6))
      when c.value like 'host:%' then (select id from public.tenants where lower(custom_domain) = lower(substring(c.value from 6)))
      else null end as id
    from public.profiles p cross join context c where p.id = auth.uid() and p.is_active
  )
  select t.id from candidate c join public.tenants t on t.id = c.id and t.active
  where exists (select 1 from public.profiles p where p.id = auth.uid()
    and p.tenant_id = t.id and p.role <> 'tenant_admin')
    or exists (select 1 from public.tenant_admin_memberships m where m.profile_id = auth.uid() and m.tenant_id = t.id);
$$;

create or replace function public.my_tenants()
returns table(id uuid, name text, slug text, custom_domain text, custom_domain_status text)
language sql stable security definer set search_path = public as $$
  select t.id, t.name, t.slug, t.custom_domain, t.custom_domain_status::text
  from public.tenants t join public.profiles p on p.id = auth.uid() and p.is_active
  where t.active and ((p.tenant_id = t.id and p.role <> 'tenant_admin') or exists (
    select 1 from public.tenant_admin_memberships m where m.profile_id = p.id and m.tenant_id = t.id
  )) order by t.name;
$$;

create or replace function public.tenant_directory_users()
returns table(id uuid, email text, full_name text, phone text, creci text, creci_state text,
  role public.profile_role, is_active boolean, created_at timestamptz,
  profile_permissions jsonb, shared boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.email::text, p.full_name, p.phone, p.creci, p.creci_state,
    case when m.profile_id is not null then 'tenant_admin'::public.profile_role else p.role end,
    p.is_active, p.created_at,
    coalesce((select jsonb_agg(jsonb_build_object('permission_key', pp.permission_key))
      from public.profile_permissions pp where pp.profile_id = p.id), '[]'::jsonb),
    public.is_shared_admin(p.id)
  from public.profiles p
  left join public.tenant_admin_memberships m
    on m.profile_id = p.id and m.tenant_id = public.current_tenant_id()
  where public.is_tenant_admin()
    and ((p.tenant_id = public.current_tenant_id() and p.role <> 'tenant_admin') or m.profile_id is not null)
  order by p.created_at;
$$;

-- Atualizações sem mudança de papel ou imobiliária não recriam vínculos removidos.
create or replace function public.sync_primary_admin_membership()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.role is not distinct from old.role and new.tenant_id is not distinct from old.tenant_id then
      return new;
    end if;
    if old.role = 'tenant_admin' then
      delete from public.tenant_admin_memberships where tenant_id = old.tenant_id and profile_id = old.id;
    end if;
  end if;
  if new.role = 'tenant_admin' and new.tenant_id is not null then
    insert into public.tenant_admin_memberships(tenant_id, profile_id) values (new.tenant_id, new.id)
      on conflict do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.link_tenant_admin(p_user_id uuid, p_tenant_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from public.profiles where id = p_user_id and is_active and role <> 'super_admin' for update;
  if not found then raise exception 'Conta indisponível para vínculo.'; end if;
  insert into public.tenant_admin_memberships(tenant_id, profile_id) values (p_tenant_id, p_user_id)
    on conflict do nothing;
end;
$$;

create or replace function public.platform_tenant_admin_details(p_tenant_id uuid)
returns table(profile_id uuid, email text)
language sql stable security definer set search_path = public as $$
  select p.id, p.email::text from public.tenant_admin_memberships m
  join public.profiles p on p.id = m.profile_id
  where m.tenant_id = p_tenant_id and public.is_super_admin() order by p.email;
$$;
revoke all on function public.platform_tenant_admin_details(uuid) from public, anon;
grant execute on function public.platform_tenant_admin_details(uuid) to authenticated;

create or replace function public.unlink_tenant_admin(p_user_id uuid, p_tenant_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles%rowtype;
  v_next uuid;
begin
  if not public.is_super_admin() then
    raise exception 'Você não tem permissão para desvincular administradores.' using errcode = '42501';
  end if;
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then raise exception 'Conta não encontrada.'; end if;
  delete from public.tenant_admin_memberships where profile_id = p_user_id and tenant_id = p_tenant_id;
  if not found then raise exception 'O vínculo administrativo já não existe.'; end if;

  if v_profile.role = 'tenant_admin' and v_profile.tenant_id = p_tenant_id then
    select min(tenant_id::text)::uuid into v_next from public.tenant_admin_memberships where profile_id = p_user_id;
    update public.profiles set tenant_id = v_next where id = p_user_id;
  end if;
end;
$$;
revoke all on function public.unlink_tenant_admin(uuid, uuid) from public, anon;
grant execute on function public.unlink_tenant_admin(uuid, uuid) to authenticated;
