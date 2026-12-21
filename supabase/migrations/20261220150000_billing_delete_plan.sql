-- Exclusão de planos sem vínculos financeiros. Planos utilizados devem ser desabilitados.
create function public.billing_delete_plan(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.billing_plans%rowtype;
begin
  perform public.billing_require_admin();
  select * into p from public.billing_plans where id = p_id for update;
  if not found then raise exception 'Plano não encontrado.'; end if;
  if exists(select 1 from public.tenant_billing_subscriptions where plan_id = p_id)
    or exists(select 1 from public.billing_events where action = 'subscription_saved' and details->>'plan_id' = p_id::text)
    or exists(select 1 from public.tenant_billing_invoices where plan_name = p.name) then
    raise exception 'Plano com histórico de contrato ou cobrança. Desabilite o plano para novas adesões.';
  end if;
  delete from public.billing_plans where id = p_id;
  insert into public.billing_events(actor_id, action, details)
    values (auth.uid(), 'plan_deleted', to_jsonb(p));
end;
$$;
revoke all on function public.billing_delete_plan(uuid) from public, anon, authenticated;
grant execute on function public.billing_delete_plan(uuid) to authenticated;