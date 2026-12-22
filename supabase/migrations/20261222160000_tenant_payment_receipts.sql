-- Comprovantes privados enviados pelo administrador da imobiliária.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('tenant-payment-receipts', 'tenant-payment-receipts', false, 5242880,
  array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

create table public.tenant_payment_receipts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  invoice_id uuid not null references public.tenant_billing_invoices(id) on delete cascade,
  object_path text not null unique,
  submitted_by uuid references auth.users(id) on delete set null,
  submitted_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_reason text
);
create unique index tenant_payment_receipts_pending_idx on public.tenant_payment_receipts(invoice_id) where status = 'pending';
create index tenant_payment_receipts_tenant_idx on public.tenant_payment_receipts(tenant_id, submitted_at desc);
alter table public.tenant_payment_receipts enable row level security;
revoke all on public.tenant_payment_receipts from public, anon, authenticated;
grant select on public.tenant_payment_receipts to authenticated;
grant all on public.tenant_payment_receipts to service_role;
create policy tenant_payment_receipts_read on public.tenant_payment_receipts for select to authenticated
  using (public.is_super_admin() or (public.is_tenant_admin() and tenant_id = public.current_tenant_id()));

create policy payment_receipt_storage_read on storage.objects for select to authenticated using (
  bucket_id = 'tenant-payment-receipts' and (public.is_super_admin() or
    (public.is_tenant_admin() and (storage.foldername(name))[1] = public.current_tenant_id()::text))
);
create policy payment_receipt_storage_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'tenant-payment-receipts' and public.is_tenant_admin()
  and (storage.foldername(name))[1] = public.current_tenant_id()::text
  and exists (select 1 from public.tenant_billing_invoices i
    where i.tenant_id = public.current_tenant_id() and i.status = 'open'
      and i.id::text = (storage.foldername(name))[2])
);
-- Permite limpar somente uploads ainda não vinculados a um comprovante.
create policy payment_receipt_storage_cleanup on storage.objects for delete to authenticated using (
  bucket_id = 'tenant-payment-receipts' and public.is_tenant_admin()
  and (storage.foldername(name))[1] = public.current_tenant_id()::text
  and not exists (select 1 from public.tenant_payment_receipts r where r.object_path = name)
);

create function public.billing_submit_receipt(p_invoice uuid, p_path text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare i public.tenant_billing_invoices%rowtype; v_id uuid;
begin
  if auth.uid() is null or not public.is_tenant_admin() then
    raise exception 'Acesso restrito ao administrador da imobiliária.' using errcode = '42501';
  end if;
  select * into i from public.tenant_billing_invoices where id = p_invoice
    and tenant_id = public.current_tenant_id() for update;
  if not found or i.status <> 'open' then raise exception 'Fatura aberta não encontrada.'; end if;
  if p_path is null or split_part(p_path,'/',1) <> i.tenant_id::text
    or split_part(p_path,'/',2) <> i.id::text
    or p_path !~ ('^' || i.tenant_id::text || '/' || i.id::text || '/[0-9a-f-]{36}\.(pdf|png|jpg)$')
    or not exists (select 1 from storage.objects where bucket_id = 'tenant-payment-receipts' and name = p_path) then
    raise exception 'Comprovante inválido.';
  end if;
  if exists (select 1 from public.tenant_payment_receipts where invoice_id = i.id and status = 'pending') then
    raise exception 'Já existe um comprovante aguardando análise.';
  end if;
  insert into public.tenant_payment_receipts(tenant_id, invoice_id, object_path, submitted_by)
    values (i.tenant_id, i.id, p_path, auth.uid()) returning id into v_id;
  insert into public.billing_events(tenant_id, invoice_id, actor_id, action, details)
    values (i.tenant_id, i.id, auth.uid(), 'receipt_submitted', jsonb_build_object('receipt_id', v_id));
  return v_id;
end;
$$;

create function public.billing_reject_receipt(p_receipt uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.tenant_payment_receipts%rowtype;
begin
  perform public.billing_require_admin();
  if coalesce(char_length(trim(p_reason)),0) not between 1 and 500 then raise exception 'Informe o motivo.'; end if;
  select * into strict r from public.tenant_payment_receipts where id = p_receipt;
  perform 1 from public.tenant_billing_invoices where id = r.invoice_id for update;
  select * into strict r from public.tenant_payment_receipts where id = p_receipt for update;
  if r.status <> 'pending' then raise exception 'Comprovante já analisado.'; end if;
  update public.tenant_payment_receipts set status = 'rejected', reviewed_by = auth.uid(),
    reviewed_at = now(), review_reason = trim(p_reason) where id = r.id;
  insert into public.billing_events(tenant_id, invoice_id, actor_id, action, details)
    values (r.tenant_id, r.invoice_id, auth.uid(), 'receipt_rejected', jsonb_build_object('receipt_id', r.id, 'reason', trim(p_reason)));
end;
$$;

alter function public.billing_invoice_action(uuid,text,date,text,text,text) rename to billing_invoice_action_previous;
revoke all on function public.billing_invoice_action_previous(uuid,text,date,text,text,text) from public, anon, authenticated;
create function public.billing_invoice_action(p_id uuid, p_action text, p_paid_date date default null,
  p_method text default null, p_reference text default null, p_reason text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.billing_require_admin();
  perform 1 from public.tenant_billing_invoices where id = p_id for update;
  perform public.billing_invoice_action_previous(p_id, p_action, p_paid_date, p_method, p_reference, p_reason);
  if p_action in ('receive','cancel') then
    update public.tenant_payment_receipts set
      status = case when p_action = 'receive' then 'accepted' else 'rejected' end,
      reviewed_by = auth.uid(), reviewed_at = now(),
      review_reason = case when p_action = 'cancel' then 'Fatura cancelada: ' || p_reason else null end
      where invoice_id = p_id and status = 'pending';
  end if;
end;
$$;

create function public.tenant_payment_summary() returns table(open_count bigint, overdue_count bigint)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not public.is_tenant_admin() or public.current_tenant_id() is null then
    raise exception 'Acesso restrito ao administrador da imobiliária.' using errcode = '42501';
  end if;
  return query select count(*), count(*) filter (where due_date < (now() at time zone 'America/Sao_Paulo')::date)
    from public.tenant_billing_invoices where tenant_id = public.current_tenant_id() and status = 'open';
end;
$$;
revoke all on function public.billing_submit_receipt(uuid,text), public.billing_reject_receipt(uuid,text),
  public.billing_invoice_action(uuid,text,date,text,text,text), public.tenant_payment_summary() from public, anon, authenticated;
grant execute on function public.billing_submit_receipt(uuid,text), public.billing_reject_receipt(uuid,text),
  public.billing_invoice_action(uuid,text,date,text,text,text), public.tenant_payment_summary() to authenticated;
