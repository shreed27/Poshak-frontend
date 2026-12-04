-- Pre-launch waitlist. While 'ordering_open' is false, people can sign in and browse but cannot place orders;
-- they join a waitlist instead. Admins flip the switch on launch day (Admin → Waitlist).

-- 1) The switch (starts closed: we are not in Bengaluru yet).
insert into public.app_settings (key, value) values ('ordering_open', 'false') on conflict (key) do nothing;

create or replace function public._setting_allowed(p_key text)
returns boolean language sql immutable as $$
  select p_key in ('min_charge','member_discount_pct','slot_windows','max_orders_per_slot','slot_capacity_overrides','service_area','support','require_photos','require_cleaner_step','business',
                   'captain_fee_per_order','referral_bonus','referral_min_order','offer_timeout_min','auto_assign','max_reschedules','claim_credit_multiple','claims_policy','require_job_accept','ops_phone','sla_hours',
                   'laundry_auto_assign','eta_traffic_factor','eta_buffer_min','ordering_open')
$$;

-- 2) No new orders while closed (the app hides ordering too; this makes sure nothing slips through).
create or replace function public.orders_open_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.setting_bool('ordering_open', true) then
    raise exception 'We are not taking orders yet. Join the waitlist and we will tell you the day we start.';
  end if;
  return new;
end $$;
drop trigger if exists orders_01_open_guard_trg on public.orders;
create trigger orders_01_open_guard_trg before insert on public.orders
  for each row execute function public.orders_open_guard();

-- 3) The waitlist: one row per signed-in person.
create table if not exists public.waitlist (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text,
  email text,
  phone text,
  area text,
  pincode text,
  lat double precision,
  lng double precision,
  note text,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.waitlist enable row level security;
drop policy if exists "waitlist read own" on public.waitlist;
create policy "waitlist read own" on public.waitlist for select using (user_id = auth.uid() or public.my_role() = 'admin');
grant select on public.waitlist to authenticated;

-- Join (or update your details). Returns your place in the queue.
create or replace function public.join_waitlist(p_phone text, p_area text, p_pincode text default null, p_note text default null,
                                                p_lat double precision default null, p_lng double precision default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.profiles; v_phone text := nullif(regexp_replace(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), '^(91|0)([0-9]{10})$', '\2'), '');
        v_new boolean; v_pos int; v_total int;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if v_phone is null or v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'Enter a 10-digit mobile number'; end if;
  if nullif(trim(coalesce(p_area, '')), '') is null then raise exception 'Tell us your area'; end if;
  if p_pincode is not null and trim(p_pincode) <> '' and trim(p_pincode) !~ '^[1-9][0-9]{5}$' then raise exception 'Pincode must be 6 digits'; end if;
  select * into p from public.profiles where id = auth.uid();
  v_new := not exists (select 1 from public.waitlist where user_id = auth.uid());
  insert into public.waitlist (user_id, name, email, phone, area, pincode, lat, lng, note)
  values (auth.uid(), p.name, p.email, v_phone, left(trim(p_area), 120), nullif(trim(coalesce(p_pincode, '')), ''), p_lat, p_lng, left(nullif(trim(coalesce(p_note, '')), ''), 300))
  on conflict (user_id) do update set phone = excluded.phone, area = excluded.area, pincode = excluded.pincode,
        lat = coalesce(excluded.lat, waitlist.lat), lng = coalesce(excluded.lng, waitlist.lng), note = excluded.note,
        name = coalesce(excluded.name, waitlist.name), email = coalesce(excluded.email, waitlist.email), updated_at = now();
  update public.profiles set phone = coalesce(phone, v_phone) where id = auth.uid();
  select count(*) into v_pos from public.waitlist where joined_at <= (select joined_at from public.waitlist where user_id = auth.uid());
  select count(*) into v_total from public.waitlist;
  if v_new then
    perform public._notify_admins('waitlist', 'New waitlist signup', format('%s · %s · %s', coalesce(p.name, p.email, 'Someone'), left(trim(p_area), 60), v_phone), null);
  end if;
  return jsonb_build_object('position', v_pos, 'total', v_total, 'new', v_new);
end $$;
grant execute on function public.join_waitlist(text, text, text, text, double precision, double precision) to authenticated;

-- Your place in the queue (null if you have not joined).
create or replace function public.my_waitlist()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when w.user_id is null then null else jsonb_build_object(
    'position', (select count(*) from public.waitlist x where x.joined_at <= w.joined_at),
    'total', (select count(*) from public.waitlist), 'phone', w.phone, 'area', w.area, 'pincode', w.pincode, 'joined_at', w.joined_at) end
  from (select 1) d left join public.waitlist w on w.user_id = auth.uid()
$$;
grant execute on function public.my_waitlist() to authenticated;
