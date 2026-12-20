-- Teste transacional em Supabase local. Nenhum dado persiste.
begin;
insert into public.tenants(id, name, slug) values
 ('11000000-0000-0000-0000-000000000001','Teste A','teste-desvinculo-a'),
 ('11000000-0000-0000-0000-000000000002','Teste B','teste-desvinculo-b');
insert into auth.users(id, email, raw_user_meta_data) values
 ('22000000-0000-0000-0000-000000000001','admin-desvinculo@example.invalid',
  '{"tenant_id":"11000000-0000-0000-0000-000000000001","role":"tenant_admin"}'),
 ('22000000-0000-0000-0000-000000000002','super-desvinculo@example.invalid','{"role":"super_admin"}'),
 ('22000000-0000-0000-0000-000000000003','broker-desvinculo@example.invalid',
  '{"tenant_id":"11000000-0000-0000-0000-000000000001","role":"broker"}');
select public.link_tenant_admin('22000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002');
select public.link_tenant_admin('22000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub','22000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"22000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select set_config('request.headers','{"x-placehub-tenant":"slug:teste-desvinculo-a"}',true);
do $$ begin
  begin
    perform public.unlink_tenant_admin('22000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000001');
    raise exception 'Administrador não deveria desvincular';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub','22000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"22000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
select public.unlink_tenant_admin('22000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000001');
do $$ begin
  if not exists (select 1 from public.profiles where id='22000000-0000-0000-0000-000000000001'
    and tenant_id='11000000-0000-0000-0000-000000000002') then raise exception 'Vínculo restante perdido'; end if;
end $$;
select public.unlink_tenant_admin('22000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002');
select public.unlink_tenant_admin('22000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000001');
do $$ begin
  if not exists (select 1 from public.profiles where id='22000000-0000-0000-0000-000000000001' and tenant_id is null)
    then raise exception 'Conta sem vínculos foi perdida'; end if;
end $$;
select set_config('request.jwt.claim.sub','22000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"22000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select set_config('request.headers','{"x-placehub-tenant":"slug:teste-desvinculo-b"}',true);
do $$ begin
  if public.current_tenant_id() is not null or exists(select 1 from public.my_tenants())
    then raise exception 'Acesso revogado continua ativo'; end if;
end $$;
select set_config('request.jwt.claim.sub','22000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"22000000-0000-0000-0000-000000000003","role":"authenticated"}',true);
select set_config('request.headers','{"x-placehub-tenant":"slug:teste-desvinculo-a"}',true);
do $$ begin
  if public.current_role() is distinct from 'broker'::public.profile_role
    then raise exception 'Acesso original não foi preservado'; end if;
end $$;
rollback;
