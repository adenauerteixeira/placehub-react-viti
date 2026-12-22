-- Teste local transacional. Nenhum registro é mantido após o rollback.
begin;
do $$
declare
  tenant uuid := gen_random_uuid();
  listing uuid := gen_random_uuid();
  reservation uuid := gen_random_uuid();
  lead uuid := gen_random_uuid();
  negotiation uuid := gen_random_uuid();
  proposal uuid := gen_random_uuid();
begin
  insert into public.tenants(id,name,slug) values (tenant,'Teste de expiração','teste-' || tenant);
  insert into public.announcements(id,tenant_id,title,slug,property_type,transaction_type,description,city,state,price)
    values (listing,tenant,'Imóvel de teste','teste-' || listing,'house','sale','Descrição de teste','São Paulo','SP',500000);
  insert into public.announcement_images(tenant_id,announcement_id,path,is_cover)
    values (tenant,listing,tenant || '/announcements/' || listing || '/teste.jpg',true);
  update public.announcements set status='reserved' where id=listing;
  insert into public.reservations(id,tenant_id,announcement_id,customer_name,expires_at,status)
    values (reservation,tenant,listing,'Cliente de teste',now()-interval '1 day','active');
  insert into public.leads(id,tenant_id,announcement_id,name) values (lead,tenant,listing,'Cliente de teste');
  insert into public.negotiations(id,tenant_id,lead_id,announcement_id) values (negotiation,tenant,lead,listing);
  insert into public.proposals(id,tenant_id,negotiation_id,amount,status,valid_until)
    values (proposal,tenant,negotiation,500000,'sent',current_date-1);
  perform public.run_funnel_expirations();
  if not exists (select 1 from public.reservations where id=reservation and status='expired' and expired_at is not null) then
    raise exception 'Reserva não expirou';
  end if;
  if not exists (select 1 from public.announcements where id=listing and status='published') then
    raise exception 'Anúncio não foi republicado';
  end if;
  if not exists (select 1 from public.proposals where id=proposal and status='expired') then
    raise exception 'Proposta não expirou';
  end if;
end;
$$;
rollback;
