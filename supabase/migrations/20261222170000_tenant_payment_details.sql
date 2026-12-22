-- Resumo financeiro restrito ao administrador da imobiliária atual.
create function public.current_tenant_payment_details()
returns table(monthly_cents bigint, invoice_id uuid, amount_cents bigint, due_date date)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_tenant uuid := public.current_tenant_id();
begin
  if auth.uid() is null or not public.is_tenant_admin() or v_tenant is null then
    raise exception 'Acesso restrito ao administrador da imobiliária.' using errcode = '42501';
  end if;
  return query
    select (
      select p.monthly_cents from public.tenant_billing_subscriptions s
      join public.billing_plans p on p.id = case
        when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date then s.pending_plan_id else s.plan_id end
      where s.tenant_id = v_tenant and s.active
    ), i.id, i.amount_cents, i.due_date
    from (select 1) anchor
    left join lateral (
      select b.id, b.amount_cents, b.due_date from public.tenant_billing_invoices b
      where b.tenant_id = v_tenant and b.status = 'open'
      order by b.due_date, b.id limit 1
    ) i on true;
end;
$$;
revoke all on function public.current_tenant_payment_details() from public, anon, authenticated;
grant execute on function public.current_tenant_payment_details() to authenticated;
