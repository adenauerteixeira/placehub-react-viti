-- Somente anúncios publicados consomem a cota de publicação.
create function public.enforce_published_listing_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_limit integer; v_count bigint;
begin
  if new.status <> 'published' then return new; end if;
  if tg_op = 'UPDATE' then
    if old.status = 'published' and old.tenant_id = new.tenant_id then return new; end if;
  end if;
  -- Serializa publicações e alterações de contrato da mesma imobiliária.
  perform 1 from public.tenants where id = new.tenant_id for no key update;
  select p.active_listing_limit into v_limit from public.tenant_billing_subscriptions s
    join public.billing_plans p on p.id = case
      when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date then s.pending_plan_id else s.plan_id end
    where s.tenant_id = new.tenant_id and s.active;
  if v_limit is null then return new; end if;
  select count(*) into v_count from public.announcements
    where tenant_id = new.tenant_id and status = 'published' and id <> new.id;
  if v_count >= v_limit then
    raise exception 'Limite de % anúncios publicados atingido. Despublique um anúncio ou altere o plano.', v_limit;
  end if;
  return new;
end;
$$;

create trigger announcements_published_limit before insert or update of status, tenant_id on public.announcements
  for each row execute function public.enforce_published_listing_limit();
revoke all on function public.enforce_published_listing_limit() from public, anon, authenticated;
