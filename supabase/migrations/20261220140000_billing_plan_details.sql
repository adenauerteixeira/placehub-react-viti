-- Descrições comerciais dos planos. Os valores e contratos existentes são preservados.
alter table public.billing_plans
  add column description text not null default '' check (char_length(description) <= 1000),
  add column included_items text[] not null default '{}',
  add column excluded_items text[] not null default '{}';

create function public.billing_validate_plan_items(p_items text[]) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select p_items is not null and cardinality(p_items) <= 30
    and not exists (select 1 from unnest(p_items) as item where item is null or char_length(trim(item)) not between 1 and 200);
$$;

alter table public.billing_plans add constraint billing_plan_included_valid check (public.billing_validate_plan_items(included_items)),
  add constraint billing_plan_excluded_valid check (public.billing_validate_plan_items(excluded_items));

create function public.billing_save_plan_details(p_id uuid, p_description text, p_included text[], p_excluded text[])
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare previous public.billing_plans%rowtype;
begin
  perform public.billing_require_admin();
  if p_description is null or char_length(trim(p_description)) not between 1 and 1000
    or not public.billing_validate_plan_items(p_included) or cardinality(p_included) = 0
    or not public.billing_validate_plan_items(p_excluded) then
    raise exception 'Informe a descrição e os itens do plano dentro dos limites permitidos.';
  end if;
  select * into previous from public.billing_plans where id = p_id for update;
  if not found then raise exception 'Plano não encontrado.'; end if;
  update public.billing_plans set description = trim(p_description),
    included_items = array(select trim(item) from unnest(p_included) as item),
    excluded_items = array(select trim(item) from unnest(p_excluded) as item)
    where id = p_id;
  insert into public.billing_events(actor_id, action, details)
    values (auth.uid(), 'plan_details_saved', jsonb_build_object('plan_id', p_id, 'name', previous.name,
      'previous', jsonb_build_object('description', previous.description, 'included', previous.included_items, 'excluded', previous.excluded_items)));
end;
$$;

create function public.billing_create_plan_with_details(p_name text, p_cents bigint, p_description text, p_included text[], p_excluded text[])
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare plan_id uuid;
begin
  perform public.billing_require_admin();
  plan_id := public.billing_create_plan(p_name, p_cents);
  perform public.billing_save_plan_details(plan_id, p_description, p_included, p_excluded);
  return plan_id;
end;
$$;

revoke all on function public.billing_validate_plan_items(text[]), public.billing_save_plan_details(uuid,text,text[],text[]),
  public.billing_create_plan_with_details(text,bigint,text,text[],text[]) from public, anon, authenticated;
grant execute on function public.billing_save_plan_details(uuid,text,text[],text[]),
  public.billing_create_plan_with_details(text,bigint,text,text[],text[]) to authenticated;