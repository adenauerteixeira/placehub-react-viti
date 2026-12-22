-- A apresentação pública respeita o nível vigente sem apagar a configuração salva.
create function public.public_tenant_advanced_branding(p_tenant uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select p.branding_level is distinct from 'basic'
    from public.tenant_billing_subscriptions s join public.billing_plans p on p.id = case
      when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date then s.pending_plan_id else s.plan_id end
    join public.tenants t on t.id = s.tenant_id and t.active
    where s.tenant_id = p_tenant and s.active), true);
$$;
revoke all on function public.public_tenant_advanced_branding(uuid) from public;
grant execute on function public.public_tenant_advanced_branding(uuid) to anon, authenticated;
