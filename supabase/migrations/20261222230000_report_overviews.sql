-- Resumos não enviam os registros detalhados ao relatório básico.
create function public.tenant_report_overview(p_type text, p_start date, p_end date, p_start_ts timestamptz, p_end_ts timestamptz)
returns jsonb language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare t uuid := public.current_tenant_id(); result jsonb;
begin
  if auth.uid() is null or t is null or not public.has_permission('reports') then
    raise exception 'Acesso restrito aos relatórios.' using errcode = '42501';
  end if;
  if p_start is null or p_end is null or p_start > p_end or p_start_ts is null or p_end_ts is null then
    raise exception 'Informe um período válido.';
  end if;
  if p_type = 'sales' then
    select jsonb_build_array(
      jsonb_build_object('label','Registros','value',count(*),'format','count'),
      jsonb_build_object('label','Vendas válidas','value',count(*) filter (where status = 'completed'),'format','count'),
      jsonb_build_object('label','Valor vendido','value',coalesce(sum(amount) filter (where status = 'completed'),0),'format','money'))
      into result from public.sales where tenant_id = t and sold_at between p_start and p_end;
  elsif p_type = 'commissions' then
    select jsonb_build_array(
      jsonb_build_object('label','Registros','value',count(*),'format','count'),
      jsonb_build_object('label','Comissões válidas','value',count(*) filter (where c.status <> 'cancelled'),'format','count'),
      jsonb_build_object('label','Comissão bruta','value',coalesce(sum(c.gross_amount) filter (where c.status <> 'cancelled'),0),'format','money'),
      jsonb_build_object('label','Corretor','value',coalesce(sum(c.broker_amount) filter (where c.status <> 'cancelled'),0),'format','money'))
      into result from public.commissions c join public.sales s on s.id = c.sale_id and s.tenant_id = c.tenant_id
      where c.tenant_id = t and s.sold_at between p_start and p_end;
  elsif p_type = 'receipts' then
    select jsonb_build_array(
      jsonb_build_object('label','Parcelas','value',count(*),'format','count'),
      jsonb_build_object('label','Previsto','value',coalesce(sum(amount),0),'format','money'),
      jsonb_build_object('label','Recebido','value',coalesce(sum(amount) filter (where received_at is not null),0),'format','money'))
      into result from public.sale_entry_installments where tenant_id = t and due_date between p_start and p_end;
  elsif p_type = 'leads' then
    select jsonb_build_array(
      jsonb_build_object('label','Leads','value',count(*),'format','count'),
      jsonb_build_object('label','Convertidos','value',count(*) filter (where status = 'converted'),'format','count'))
      into result from public.leads where tenant_id = t and created_at between p_start_ts and p_end_ts;
  elsif p_type = 'brokers' then
    select jsonb_build_array(
      jsonb_build_object('label','Corretores','value',(select count(*) from public.brokers where tenant_id = t),'format','count'),
      jsonb_build_object('label','Vendas','value',count(*),'format','count'),
      jsonb_build_object('label','Valor vendido','value',coalesce(sum(s.amount),0),'format','money'))
      into result from public.sales s join public.brokers b on b.id = s.broker_id and b.tenant_id = s.tenant_id
      where s.tenant_id = t and s.status = 'completed' and s.sold_at between p_start and p_end;
  else raise exception 'Tipo de relatório inválido.';
  end if;
  return result;
end;
$$;
revoke all on function public.tenant_report_overview(text,date,date,timestamptz,timestamptz) from public, anon;
grant execute on function public.tenant_report_overview(text,date,date,timestamptz,timestamptz) to authenticated;
