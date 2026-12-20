-- Executar em Supabase local isolado. Todos os dados são revertidos.
begin;
insert into public.tenants(id, name, slug) values
 ('10000000-0000-0000-0000-000000000001','Teste A','teste-vinculo-a'),
 ('10000000-0000-0000-0000-000000000002','Teste B','teste-vinculo-b'),
 ('10000000-0000-0000-0000-000000000003','Teste C','teste-vinculo-c');
insert into auth.users(id, email, raw_user_meta_data) values
 ('20000000-0000-0000-0000-000000000001','admin-vinculo@example.invalid',
  '{"tenant_id":"10000000-0000-0000-0000-000000000001","role":"tenant_admin"}'),
 ('20000000-0000-0000-0000-000000000003','super-vinculo@example.invalid','{"role":"super_admin"}'),
 ('20000000-0000-0000-0000-000000000002','broker-vinculo@example.invalid',
  '{"tenant_id":"10000000-0000-0000-0000-000000000003","role":"broker"}');
select public.link_tenant_admin('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002');
select public.link_tenant_admin('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002');
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select set_config('request.headers','{"x-placehub-tenant":"slug:teste-vinculo-b"}',true);
do $$ begin
  if public.current_tenant_id() is distinct from '10000000-0000-0000-0000-000000000002'::uuid
     or not public.is_tenant_admin() then raise exception 'Vínculo secundário inválido'; end if;
  if (select count(*) from public.my_tenants()) <> 2 then raise exception 'Lista de vínculos inválida'; end if;
  if not public.is_shared_admin('20000000-0000-0000-0000-000000000001') then raise exception 'Conta compartilhada não protegida'; end if;
end $$;
select set_config('request.headers','{"x-placehub-tenant":"slug:teste-vinculo-c"}',true);
do $$ begin
  if public.current_tenant_id() is not null or public.is_tenant_admin() then raise exception 'Acesso indevido'; end if;
end $$;
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"20000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
do $$ begin
  if public.current_role() is distinct from 'broker'::public.profile_role then raise exception 'Papel principal inválido'; end if;
end $$;
select set_config('request.headers','{"x-placehub-tenant":"slug:teste-vinculo-b"}',true);
do $$ begin
  if public.current_role() is distinct from 'tenant_admin'::public.profile_role then raise exception 'Papel secundário inválido'; end if;
  if has_function_privilege('authenticated','public.link_tenant_admin(uuid,uuid)','execute')
    then raise exception 'Usuário pode conceder vínculo'; end if;
end $$;
-- Uma tabela com a mesma política de isolamento dos dados comerciais.
create table public.test_membership_scope(tenant_id uuid not null);
insert into public.test_membership_scope values
 ('10000000-0000-0000-0000-000000000001'), ('10000000-0000-0000-0000-000000000002'),
 ('10000000-0000-0000-0000-000000000003');
alter table public.test_membership_scope enable row level security;
create policy scope_select on public.test_membership_scope for select
 using (tenant_id = public.current_tenant_id());
grant select on public.test_membership_scope to authenticated;
set local role authenticated;
do $$ begin
  if (select count(*) from public.test_membership_scope) <> 1
     or not exists (select 1 from public.test_membership_scope
       where tenant_id = '10000000-0000-0000-0000-000000000002') then
    raise exception 'RLS não isolou o tenant selecionado';
  end if;
end $$;
reset role;
-- A exclusão do tenant principal deve preservar o outro vínculo.
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"20000000-0000-0000-0000-000000000003","role":"authenticated"}',true);
delete from public.tenants where id = '10000000-0000-0000-0000-000000000001';
do $$ begin
  if not exists (select 1 from public.profiles where id = '20000000-0000-0000-0000-000000000001'
    and tenant_id = '10000000-0000-0000-0000-000000000002') then raise exception 'Perfil compartilhado perdido'; end if;
end $$;
rollback;
