create function public.tenant_capture_summary(p_since timestamptz)
returns table(campaign jsonb, interest_count bigint, lead_count bigint, whatsapp_count bigint)
language plpgsql stable security invoker set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or public.current_tenant_id() is null or not public.has_permission('leads') then
    raise exception 'Acesso restrito aos leads.' using errcode = '42501';
  end if;
  return query select e.campaign, count(*) filter (where e.kind = 'interest'),
    count(distinct e.lead_id) filter (where e.kind = 'interest'),
    count(*) filter (where e.kind = 'whatsapp_click')
    from public.portal_capture_events e where e.tenant_id = public.current_tenant_id() and e.created_at >= p_since
    group by e.campaign order by count(*) desc;
end;
$$;
revoke all on function public.tenant_capture_summary(timestamptz) from public, anon;
grant execute on function public.tenant_capture_summary(timestamptz) to authenticated;
