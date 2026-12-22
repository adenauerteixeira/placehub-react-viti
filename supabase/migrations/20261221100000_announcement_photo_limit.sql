-- Limite inicial de 15 fotos por anúncio em todos os planos.
-- Fotos existentes acima do limite permanecem disponíveis.
create function public.announcement_photo_limit() returns integer
language sql immutable set search_path = public, pg_temp as $$
  select 15;
$$;

create function public.enforce_announcement_photo_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_tenant uuid; v_count bigint;
begin
  if tg_op = 'UPDATE' then
    if new.announcement_id is distinct from old.announcement_id
       or new.tenant_id is distinct from old.tenant_id or new.path is distinct from old.path then
      raise exception 'Não é permitido mover uma foto para outro anúncio.';
    end if;
    return new;
  end if;

  -- Serializa inclusões no mesmo anúncio, inclusive entre sessões diferentes.
  select tenant_id into v_tenant from public.announcements
    where id = new.announcement_id for update;
  if not found or v_tenant is distinct from new.tenant_id then
    raise exception 'Anúncio não encontrado para esta imobiliária.';
  end if;
  if new.path not like (v_tenant::text || '/announcements/' || new.announcement_id::text || '/%') then
    raise exception 'Caminho de foto inválido.';
  end if;
  select count(*) into v_count from public.announcement_images where announcement_id = new.announcement_id;
  if v_count >= public.announcement_photo_limit() then
    raise exception 'O limite de % fotos por anúncio foi atingido.', public.announcement_photo_limit();
  end if;
  return new;
end;
$$;

create trigger announcement_images_photo_limit
  before insert or update on public.announcement_images
  for each row execute function public.enforce_announcement_photo_limit();

-- O arquivo só pode ser enviado após a reserva da linha da foto.
-- Outros arquivos do catálogo continuam usando as permissões existentes.
drop policy catalog_media_write on storage.objects;
create policy catalog_media_write on storage.objects for insert with check (
  bucket_id = 'catalog-media'
  and (storage.foldername(name))[1] = public.current_tenant_id()::text
  and (
    case when (storage.foldername(name))[2] = 'announcements' then
      public.has_permission('announcements') and exists (
        select 1 from public.announcement_images i
        where i.path = name and i.tenant_id = public.current_tenant_id()
      )
    else public.has_permission('brokers') or public.has_permission('announcements') end
  )
);

-- Impede mover ou sobrescrever arquivos de anúncios por meio de UPDATE.
drop policy catalog_media_update on storage.objects;
create policy catalog_media_update on storage.objects for update using (
  bucket_id = 'catalog-media'
  and (storage.foldername(name))[1] = public.current_tenant_id()::text
  and (storage.foldername(name))[2] is distinct from 'announcements'
  and (public.has_permission('brokers') or public.has_permission('announcements'))
) with check (
  bucket_id = 'catalog-media'
  and (storage.foldername(name))[1] = public.current_tenant_id()::text
  and (storage.foldername(name))[2] is distinct from 'announcements'
  and (public.has_permission('brokers') or public.has_permission('announcements'))
);

revoke all on function public.enforce_announcement_photo_limit() from public, anon, authenticated;
grant execute on function public.announcement_photo_limit() to anon, authenticated;
