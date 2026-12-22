-- Captação pública de interesses e atribuição por campanha.
alter table public.leads add column campaign_attribution jsonb;
create table public.portal_capture_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  announcement_id uuid references public.announcements(id) on delete set null,
  broker_id uuid references public.brokers(id) on delete set null,
  lead_id uuid references public.leads(id) on delete cascade,
  kind text not null check (kind in ('interest','whatsapp_click')),
  session_id uuid not null,
  campaign jsonb not null default '{}'::jsonb,
  message text check (char_length(message) <= 1000),
  created_at timestamptz not null default now(),
  check ((kind = 'interest' and lead_id is not null) or (kind = 'whatsapp_click' and lead_id is null))
);
create index on public.portal_capture_events(tenant_id, created_at desc);
create index on public.portal_capture_events(lead_id, created_at desc);
create index on public.portal_capture_events(tenant_id, session_id, created_at desc);
alter table public.portal_capture_events enable row level security;
revoke all on public.portal_capture_events from public, anon, authenticated;
grant select on public.portal_capture_events to authenticated;
grant all on public.portal_capture_events to service_role;
create policy portal_capture_read on public.portal_capture_events for select to authenticated using (
  public.is_super_admin() or (tenant_id = public.current_tenant_id() and public.has_permission('leads') and
    (public.current_role() in ('tenant_admin','manager') or broker_id = public.current_broker_id() or broker_id is null))
);

create function public.capture_campaign(p_campaign jsonb) returns jsonb
language sql immutable set search_path = public, pg_temp as $$
  select coalesce(jsonb_object_agg(key, left(trim(value),120)), '{}'::jsonb)
  from jsonb_each_text(case when jsonb_typeof(p_campaign) = 'object' then p_campaign else '{}'::jsonb end)
  where key in ('utm_source','utm_medium','utm_campaign','utm_content','utm_term') and nullif(trim(value),'') is not null;
$$;
create function public.capture_phone(p_phone text) returns text
language sql immutable set search_path = public, pg_temp as $$
  with x as (select regexp_replace(coalesce(p_phone,''),'[^0-9]','','g') as n)
  select case when length(n) in (12,13) and left(n,2) = '55' then substr(n,3) else n end from x;
$$;

create function public.portal_submit_interest(p_tenant uuid, p_announcement uuid, p_session uuid,
  p_name text, p_phone text, p_email text, p_message text, p_campaign jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_phone text := public.capture_phone(p_phone); v_broker uuid; v_lead uuid; v_campaign jsonb := public.capture_campaign(p_campaign);
begin
  if p_session is null or not exists (select 1 from public.tenants where id = p_tenant and active) then
    raise exception 'Portal indisponível.';
  end if;
  if coalesce(char_length(trim(p_name)),0) not between 2 and 120 or char_length(v_phone) not between 10 and 15
    or coalesce(char_length(trim(p_message)),0) > 1000
    or (nullif(trim(p_email),'') is not null and (char_length(trim(p_email)) > 254 or trim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) then
    raise exception 'Informe nome, telefone e e-mail válidos.';
  end if;
  if p_announcement is not null then
    select a.broker_id into v_broker from public.announcements a where a.id = p_announcement and a.tenant_id = p_tenant and a.status = 'published';
    if not found then raise exception 'Anúncio indisponível.'; end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_tenant::text || ':' || coalesce(p_announcement::text,'general') || ':' || v_phone,0));
  if (select count(*) from public.portal_capture_events where tenant_id = p_tenant and session_id = p_session
      and kind = 'interest' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Muitas tentativas. Tente novamente mais tarde.';
  end if;
  select id into v_lead from public.leads where tenant_id = p_tenant and announcement_id is not distinct from p_announcement
    and status not in ('converted','lost') and public.capture_phone(phone) = v_phone
    order by created_at desc limit 1 for update;
  if v_lead is null then
    insert into public.leads(tenant_id,announcement_id,broker_id,name,phone,email,source,notes,campaign_attribution)
      values (p_tenant,p_announcement,v_broker,trim(p_name),trim(p_phone),nullif(trim(p_email),''),'portal',
        nullif(trim(p_message),''),v_campaign) returning id into v_lead;
  end if;
  insert into public.portal_capture_events(tenant_id,announcement_id,broker_id,lead_id,kind,session_id,campaign,message)
    select p_tenant,p_announcement,l.broker_id,v_lead,'interest',p_session,v_campaign,nullif(trim(p_message),'')
    from public.leads l where l.id = v_lead;
end;
$$;

create function public.portal_track_whatsapp(p_tenant uuid, p_announcement uuid, p_broker uuid, p_session uuid, p_campaign jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_session is null or not exists (select 1 from public.tenants where id = p_tenant and active) then return; end if;
  if p_announcement is not null and not exists (select 1 from public.announcements where id = p_announcement and tenant_id = p_tenant and status = 'published') then return; end if;
  if p_broker is not null and not exists (select 1 from public.brokers where id = p_broker and tenant_id = p_tenant) then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_tenant::text || ':' || p_session::text || ':whatsapp',0));
  if exists (select 1 from public.portal_capture_events where tenant_id = p_tenant and session_id = p_session and kind = 'whatsapp_click'
    and announcement_id is not distinct from p_announcement and broker_id is not distinct from p_broker and created_at > now() - interval '3 seconds') then return; end if;
  if (select count(*) from public.portal_capture_events where tenant_id = p_tenant and session_id = p_session
      and kind = 'whatsapp_click' and created_at > now() - interval '1 hour') >= 300 then return; end if;
  insert into public.portal_capture_events(tenant_id,announcement_id,broker_id,kind,session_id,campaign)
    values (p_tenant,p_announcement,p_broker,'whatsapp_click',p_session,public.capture_campaign(p_campaign));
end;
$$;
revoke all on function public.capture_campaign(jsonb), public.capture_phone(text), public.portal_submit_interest(uuid,uuid,uuid,text,text,text,text,jsonb),
  public.portal_track_whatsapp(uuid,uuid,uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.portal_submit_interest(uuid,uuid,uuid,text,text,text,text,jsonb),
  public.portal_track_whatsapp(uuid,uuid,uuid,uuid,jsonb) to anon, authenticated;
