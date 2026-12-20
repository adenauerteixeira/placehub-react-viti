-- Vínculos administrativos por imobiliária. O contexto vem do domínio e é validado no banco.
create table public.tenant_admin_memberships (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (tenant_id, profile_id)
);
create index tenant_admin_memberships_profile_idx on public.tenant_admin_memberships(profile_id);
alter table public.tenant_admin_memberships enable row level security;
revoke all on public.tenant_admin_memberships from anon, authenticated;
grant all on public.tenant_admin_memberships to service_role;

insert into public.tenant_admin_memberships(tenant_id, profile_id)
select tenant_id, id from public.profiles where role = 'tenant_admin' and tenant_id is not null;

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
  where exists (select 1 from public.profiles p where p.id = auth.uid() and p.tenant_id = t.id)
     or exists (select 1 from public.tenant_admin_memberships m where m.profile_id = auth.uid() and m.tenant_id = t.id);
$$;

create or replace function public.current_role()
returns public.profile_role language sql stable security definer set search_path = public as $$
  select case
    when p.role = 'super_admin' then p.role
    when exists (select 1 from public.tenant_admin_memberships m
      where m.profile_id = p.id and m.tenant_id = public.current_tenant_id()) then 'tenant_admin'::public.profile_role
    when p.tenant_id = public.current_tenant_id() then p.role
    else null end
  from public.profiles p where p.id = auth.uid() and p.is_active;
$$;

create or replace function public.is_tenant_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role() = 'tenant_admin', false);
$$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'super_admin' and is_active);
$$;

-- Mantém o vínculo principal em alterações feitas pelo console existente.
create or replace function public.sync_primary_admin_membership()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if old.role = 'tenant_admin' and (new.role <> 'tenant_admin' or new.tenant_id is distinct from old.tenant_id) then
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
create trigger profiles_sync_admin_membership after insert or update of role, tenant_id on public.profiles
for each row execute function public.sync_primary_admin_membership();

-- Antes de excluir uma imobiliária, preserva identidades com outros vínculos.
create or replace function public.preserve_shared_admin_profiles()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles p set tenant_id = (
    select min(m.tenant_id::text)::uuid from public.tenant_admin_memberships m
    where m.profile_id = p.id and m.tenant_id <> old.id
  ), role = 'tenant_admin'
  where p.tenant_id = old.id and exists (
    select 1 from public.tenant_admin_memberships m where m.profile_id = p.id and m.tenant_id <> old.id
  );
  return old;
end;
$$;
create trigger tenants_preserve_shared_admin_profiles before delete on public.tenants
for each row execute function public.preserve_shared_admin_profiles();

-- Credenciais e perfil são globais. Um administrador de uma imobiliária não pode
-- modificar o perfil de outra identidade compartilhada.
create or replace function public.is_shared_admin(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.tenant_admin_memberships m join public.profiles p on p.id = m.profile_id
    where m.profile_id = p_id and (m.tenant_id is distinct from p.tenant_id or p.role <> 'tenant_admin')
  );
$$;
drop policy profiles_update on public.profiles;
create policy profiles_update on public.profiles for update using (
  id = auth.uid() or public.is_super_admin() or
  (tenant_id = public.current_tenant_id() and public.is_tenant_admin() and not public.is_shared_admin(id))
);
create or replace function public.guard_shared_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_shared_admin(old.id) and not public.is_super_admin() and
     (to_jsonb(new) - array['avatar_path','updated_at']) is distinct from
     (to_jsonb(old) - array['avatar_path','updated_at']) then
    raise exception 'A conta compartilhada só pode ser alterada pelo superadministrador.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_shared_update before update on public.profiles
for each row execute function public.guard_shared_profile_update();

create or replace function public.my_tenants()
returns table(id uuid, name text, slug text, custom_domain text, custom_domain_status text)
language sql stable security definer set search_path = public as $$
  select t.id, t.name, t.slug, t.custom_domain, t.custom_domain_status::text
  from public.tenants t join public.profiles p on p.id = auth.uid() and p.is_active
  where t.active and (p.tenant_id = t.id or exists (
    select 1 from public.tenant_admin_memberships m where m.profile_id = p.id and m.tenant_id = t.id
  )) order by t.name;
$$;
revoke all on function public.my_tenants() from public, anon;
grant execute on function public.my_tenants() to authenticated;

-- A pesquisa por e-mail e a concessão são exclusivas da Edge Function privilegiada.
create or replace function public.find_auth_user_by_email(p_email text)
returns table(id uuid, role public.profile_role, is_active boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.role, p.is_active from auth.users u join public.profiles p on p.id = u.id
  where lower(u.email) = lower(trim(p_email)) limit 1;
$$;
create or replace function public.link_tenant_admin(p_user_id uuid, p_tenant_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = p_user_id and is_active and role <> 'super_admin') then
    raise exception 'Conta indisponível para vínculo.';
  end if;
  insert into public.tenant_admin_memberships(tenant_id, profile_id) values (p_tenant_id, p_user_id)
    on conflict do nothing;
end;
$$;
revoke all on function public.find_auth_user_by_email(text), public.link_tenant_admin(uuid, uuid) from public, anon, authenticated;
grant execute on function public.find_auth_user_by_email(text), public.link_tenant_admin(uuid, uuid) to service_role;


drop policy profile_permissions_write on public.profile_permissions;
create policy profile_permissions_write on public.profile_permissions for all using (
  public.is_super_admin() or exists (
    select 1 from public.profiles p where p.id = profile_id
      and p.tenant_id = public.current_tenant_id() and public.is_tenant_admin()
      and not public.is_shared_admin(p.id)
  )
);

create or replace function public.platform_tenant_admins()
returns table(tenant_id uuid, email text)
language sql stable security definer set search_path = public as $$
  select m.tenant_id, p.email::text from public.tenant_admin_memberships m
  join public.profiles p on p.id = m.profile_id
  where public.is_super_admin() order by m.created_at;
$$;
revoke all on function public.platform_tenant_admins() from public, anon;
grant execute on function public.platform_tenant_admins() to authenticated;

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
    and (p.tenant_id = public.current_tenant_id() or m.profile_id is not null)
  order by p.created_at;
$$;
revoke all on function public.tenant_directory_users() from public, anon;
grant execute on function public.tenant_directory_users() to authenticated;

revoke all on function public.is_shared_admin(uuid) from public, anon;
grant execute on function public.is_shared_admin(uuid) to authenticated, service_role;
