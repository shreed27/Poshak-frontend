-- Sequential order numbers: PSK-0001, PSK-0002, … (oldest order first). The database assigns them, so two orders can
-- never get the same number and nothing depends on the app making one up.

create sequence if not exists public.order_number_seq;

-- 1) Renumber every existing order, oldest first. Two passes so new numbers never clash with codes already in use.
--    (Only the order_code text changes; status is untouched, so no customer notifications are sent.)
do $$
declare n bigint;
begin
  update public.orders set order_code = 'TMP-' || id::text where order_code not like 'TMP-%';
  with ranked as (select id, row_number() over (order by created_at, id) as rn from public.orders)
  update public.orders o set order_code = 'PSK-' || lpad(r.rn::text, 4, '0') from ranked r where o.id = r.id;
  select count(*) into n from public.orders;
  if n > 0 then perform setval('public.order_number_seq', n, true); end if;   -- next order is n + 1
end $$;

-- 2) Every new order gets the next number. Codes from the app ('PSK-…') or none at all are replaced; any other
--    explicit code (used only by tests and admin imports) is kept.
create or replace function public.orders_number()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.order_code is null or new.order_code like 'PSK-%' then
    new.order_code := 'PSK-' || lpad(nextval('public.order_number_seq')::text, 4, '0');
  end if;
  return new;
end $$;
drop trigger if exists orders_00_number_trg on public.orders;
create trigger orders_00_number_trg before insert on public.orders
  for each row execute function public.orders_number();

-- 3) Accepting a quote: report the number the order actually got.
create or replace function public.respond_quote(p_id uuid, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q public.quote_requests; p public.profiles; v_code text; v_order uuid;
begin
  select * into q from public.quote_requests where id = p_id and customer_id = auth.uid() for update;
  if not found then raise exception 'Quote not found'; end if;
  if q.status <> 'quoted' then raise exception 'This quote is no longer open'; end if;
  if not p_accept then
    update public.quote_requests set status = 'declined', responded_at = now() where id = p_id;
    perform public._notify_admins('quote', format('%s was declined', q.quote_no), format('%s declined the ₹%s quote.', coalesce(q.customer_name, 'Customer'), q.quoted_amount), null);
    return jsonb_build_object('status', 'declined');
  end if;
  if q.quoted_at < now() - interval '7 days' then raise exception 'This quote has expired. Please request a new one.'; end if;
  select * into p from public.profiles where id = auth.uid();
  insert into public.orders (order_code, customer_id, customer_name, customer_email, customer_phone, service_name, items, special_instructions,
                             pickup_slot, pickup_address, landmark, pickup_lat, pickup_lng, payment_mode)
  values (null, auth.uid(), coalesce(p.name, q.customer_name), p.email, q.customer_phone, format('Alteration & Dry Cleaning (%s)', q.quote_no),
          jsonb_build_array(jsonb_build_object('service_id', q.quote_service_id, 'qty', 1)), left(format('Quote %s: %s', q.quote_no, q.description), 500),
          'As soon as possible', q.pickup_address, q.landmark, q.pickup_lat, q.pickup_lng, 'cod')
  returning id, order_code into v_order, v_code;
  update public.quote_requests set status = 'accepted', order_id = v_order, responded_at = now() where id = p_id;
  perform public._notify_admins('quote', format('%s accepted — order %s', q.quote_no, v_code), format('₹%s · %s', q.quoted_amount, coalesce(q.customer_name, 'Customer')), v_order);
  return jsonb_build_object('status', 'accepted', 'order_id', v_order, 'order_code', v_code);
end $$;
grant execute on function public.respond_quote(uuid, boolean) to authenticated;
