-- Exclusão permanente de uma imobiliária pelo superadministrador.
-- Reutiliza a limpeza transacional usada na restauração para respeitar os gatilhos comerciais.
create or replace function public.delete_tenant(p_tenant_id uuid, p_confirmation text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug text;
begin
  if auth.uid() is null or not public.is_super_admin() or not exists (
    select 1 from public.profiles where id = auth.uid() and is_active
  ) then
    raise exception 'Você não tem permissão para excluir imobiliárias.' using errcode = '42501';
  end if;

  select slug into v_slug from public.tenants where id = p_tenant_id for update;
  if not found then
    raise exception 'Esta imobiliária não foi encontrada.';
  end if;
  if p_confirmation is null or p_confirmation <> v_slug then
    raise exception 'Informe o subdomínio para confirmar a exclusão.';
  end if;

  perform public.restore_tenant_data_wipe(p_tenant_id);
  delete from public.tenants where id = p_tenant_id;
end;
$$;

revoke all on function public.delete_tenant(uuid, text) from public, anon;
grant execute on function public.delete_tenant(uuid, text) to authenticated;
