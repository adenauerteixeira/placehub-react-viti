create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  subject text not null check (char_length(subject) between 3 and 160),
  priority boolean not null default false,
  status text not null default 'open' check (status in ('open','in_progress','resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.support_tickets(tenant_id, created_at desc);
create index on public.support_tickets(status, priority desc, created_at);
create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  author_role text not null check (author_role in ('tenant','platform')),
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index on public.support_messages(ticket_id, created_at);
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_tickets, public.support_messages from public, anon, authenticated;
grant select on public.support_tickets, public.support_messages to authenticated;
grant all on public.support_tickets, public.support_messages to service_role;
create policy support_tickets_read on public.support_tickets for select to authenticated using
  (public.is_super_admin() or (public.is_tenant_admin() and tenant_id = public.current_tenant_id()));
create policy support_messages_read on public.support_messages for select to authenticated using
  (exists (select 1 from public.support_tickets t where t.id = ticket_id));

create function public.support_create_ticket(p_subject text, p_body text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_tenant uuid := public.current_tenant_id(); v_priority boolean; v_id uuid;
begin
  if auth.uid() is null or v_tenant is null or not public.is_tenant_admin() then
    raise exception 'Acesso restrito ao administrador da imobiliária.' using errcode = '42501';
  end if;
  if coalesce(char_length(trim(p_subject)),0) not between 3 and 160 or coalesce(char_length(trim(p_body)),0) not between 1 and 5000 then
    raise exception 'Informe um assunto e uma mensagem válidos.';
  end if;
  select p.priority_support into v_priority from public.tenant_billing_subscriptions s join public.billing_plans p
    on p.id = case when s.pending_effective_date <= (now() at time zone 'America/Sao_Paulo')::date
    then s.pending_plan_id else s.plan_id end where s.tenant_id = v_tenant and s.active;
  insert into public.support_tickets(tenant_id, created_by, subject, priority)
    values (v_tenant, auth.uid(), trim(p_subject), coalesce(v_priority,false)) returning id into v_id;
  insert into public.support_messages(ticket_id, author_id, author_role, body)
    values (v_id, auth.uid(), 'tenant', trim(p_body));
  return v_id;
end;
$$;

create function public.support_reply(p_ticket uuid, p_body text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare t public.support_tickets%rowtype; v_role text;
begin
  if auth.uid() is null then raise exception 'Acesso restrito.' using errcode = '42501'; end if;
  select * into t from public.support_tickets where id = p_ticket for update;
  if not found then raise exception 'Chamado não encontrado.'; end if;
  if public.is_super_admin() then v_role := 'platform';
  elsif public.is_tenant_admin() and t.tenant_id = public.current_tenant_id() then v_role := 'tenant';
  else raise exception 'Acesso restrito.' using errcode = '42501'; end if;
  if coalesce(char_length(trim(p_body)),0) not between 1 and 5000 then raise exception 'Informe uma mensagem válida.'; end if;
  insert into public.support_messages(ticket_id, author_id, author_role, body) values (t.id, auth.uid(), v_role, trim(p_body));
  update public.support_tickets set updated_at = now(), status = case when v_role = 'platform' then 'in_progress'
    when status = 'resolved' then 'open' else status end where id = t.id;
end;
$$;

create function public.support_set_status(p_ticket uuid, p_status text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not public.is_super_admin() then raise exception 'Acesso restrito.' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('open','in_progress','resolved') then raise exception 'Status inválido.'; end if;
  update public.support_tickets set status = p_status, updated_at = now() where id = p_ticket;
  if not found then raise exception 'Chamado não encontrado.'; end if;
end;
$$;
revoke all on function public.support_create_ticket(text,text), public.support_reply(uuid,text), public.support_set_status(uuid,text)
  from public, anon, authenticated;
grant execute on function public.support_create_ticket(text,text), public.support_reply(uuid,text), public.support_set_status(uuid,text) to authenticated;
