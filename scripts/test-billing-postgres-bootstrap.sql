-- Somente para o PostgreSQL descartável de teste. Simula as funções de autenticação do Supabase.
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),
    nullif(current_setting('request.jwt.claims',true),'')::jsonb ->> 'sub')::uuid;
$$;
grant usage on schema auth, public to authenticated, anon, service_role;
create table public.tenants(id uuid primary key default gen_random_uuid(), name text not null, slug text unique not null,
  active boolean not null default true, custom_domain text);
create table public.profiles(id uuid primary key references auth.users(id), tenant_id uuid references public.tenants(id),
  role text not null, is_active boolean not null default true);
create table public.tenant_admin_memberships(tenant_id uuid, profile_id uuid);
create function public.test_profile() returns trigger language plpgsql as $$
begin
  insert into public.profiles(id,tenant_id,role) values (new.id,
    (new.raw_user_meta_data ->> 'tenant_id')::uuid, new.raw_user_meta_data ->> 'role');
  return new;
end $$;
create trigger test_profile after insert on auth.users for each row execute function public.test_profile();
create function public.is_super_admin() returns boolean language sql stable security definer as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'super_admin' and is_active);
$$;
create function public.current_tenant_id() returns uuid language sql stable security definer as $$
  select t.id from public.tenants t join public.profiles p on p.id = auth.uid() and p.is_active
  where t.active and (t.id = p.tenant_id or exists(select 1 from public.tenant_admin_memberships m
    where m.profile_id = p.id and m.tenant_id = t.id))
    and (nullif(current_setting('request.headers',true),'')::jsonb ->> 'x-placehub-tenant' is null
      or 'slug:' || t.slug = nullif(current_setting('request.headers',true),'')::jsonb ->> 'x-placehub-tenant')
  limit 1;
$$;
create function public.is_tenant_admin() returns boolean language sql stable security definer as $$
  select exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_active and p.role = 'tenant_admin'
    and public.current_tenant_id() is not null);
$$;
-- O agendador real é configurado pelo pg_cron no Supabase.
create schema cron;
create function cron.schedule(text,text,text) returns bigint language sql as $$ select 1::bigint $$;
