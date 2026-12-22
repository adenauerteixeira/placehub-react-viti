-- O histórico acompanha a visibilidade atual do lead após redistribuição.
alter policy portal_capture_read on public.portal_capture_events using (
  public.is_super_admin() or (
    tenant_id = public.current_tenant_id() and public.has_permission('leads') and (
      (kind = 'interest' and exists (select 1 from public.leads l where l.id = lead_id and l.tenant_id = portal_capture_events.tenant_id))
      or (kind = 'whatsapp_click' and (public.current_role() in ('tenant_admin','manager')
        or broker_id = public.current_broker_id() or broker_id is null))
    )
  )
);
