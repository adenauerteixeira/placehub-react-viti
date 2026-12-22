-- Notificações de pagamentos no console, com leitura individual.
create table public.platform_payment_notification_reads (
  event_id uuid not null references public.billing_events(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (event_id, profile_id)
);
alter table public.platform_payment_notification_reads enable row level security;
revoke all on public.platform_payment_notification_reads from public, anon, authenticated;
grant all on public.platform_payment_notification_reads to service_role;
create index billing_events_payment_notifications_idx on public.billing_events(created_at desc, id)
  where action in ('receipt_submitted', 'receive');

-- Eventos anteriores à ativação continuam no histórico como já lidos.
insert into public.platform_payment_notification_reads(event_id, profile_id)
select e.id, p.id from public.billing_events e cross join public.profiles p
where e.action in ('receipt_submitted', 'receive') and p.role = 'super_admin' and p.is_active
on conflict do nothing;

create function public.platform_payment_notifications(p_limit integer default 50)
returns table(event_id uuid, tenant_id uuid, tenant_name text, invoice_id uuid, action text,
  amount_cents bigint, created_at timestamptz, read_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.billing_require_admin();
  return query select e.id, e.tenant_id, t.name, e.invoice_id, e.action, i.amount_cents, e.created_at, r.read_at
  from public.billing_events e
  left join public.tenants t on t.id = e.tenant_id
  left join public.tenant_billing_invoices i on i.id = e.invoice_id
  left join public.platform_payment_notification_reads r on r.event_id = e.id and r.profile_id = auth.uid()
  where e.action in ('receipt_submitted', 'receive')
  order by e.created_at desc, e.id desc limit greatest(1, least(coalesce(p_limit, 50), 200));
end;
$$;

create function public.platform_payment_notification_unread_count() returns bigint
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare n bigint;
begin
  perform public.billing_require_admin();
  select count(*) into n from public.billing_events e
  where e.action in ('receipt_submitted', 'receive') and not exists (
    select 1 from public.platform_payment_notification_reads r where r.event_id = e.id and r.profile_id = auth.uid()
  );
  return n;
end;
$$;

create function public.platform_read_payment_notification(p_event uuid default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.billing_require_admin();
  insert into public.platform_payment_notification_reads(event_id, profile_id)
    select e.id, auth.uid() from public.billing_events e
    where e.action in ('receipt_submitted', 'receive') and (p_event is null or e.id = p_event)
    on conflict do nothing;
end;
$$;

revoke all on function public.platform_payment_notifications(integer), public.platform_payment_notification_unread_count(),
  public.platform_read_payment_notification(uuid) from public, anon, authenticated;
grant execute on function public.platform_payment_notifications(integer), public.platform_payment_notification_unread_count(),
  public.platform_read_payment_notification(uuid) to authenticated;
