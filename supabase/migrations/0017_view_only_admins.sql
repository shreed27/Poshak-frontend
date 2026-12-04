-- View-only admins: they see the whole dashboard but cannot change anything.
-- Enforced here (every admin action goes through _require_role / _require_any), not just hidden in the UI.

-- New column. Admins that exist today keep full access (the owner switches others under Team & admins); admins
-- added from now on start as view-only. Only runs the first time, so re-running this file never resets anyone.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'staff_emails' and column_name = 'view_only') then
    alter table public.staff_emails add column view_only boolean not null default false;
    alter table public.staff_emails alter column view_only set default true;
  end if;
end $$;

create or replace function public._admin_view_only()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select s.view_only from public.staff_emails s
                     join public.profiles p on lower(p.email) = s.email
                    where p.id = auth.uid() and s.role = 'admin'), false)
$$;

-- Actions: full admins only.
create or replace function public._require_role(p_role text)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or public.my_role() is distinct from p_role then
    raise exception 'Not allowed';
  end if;
  if p_role = 'admin' and public._admin_view_only() then
    raise exception 'View-only access: you can see everything but cannot make changes. Ask the owner.';
  end if;
end $$;

create or replace function public._require_any(p_roles text[])
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not (public.my_role() = any (p_roles)) then raise exception 'Not allowed'; end if;
  if public.my_role() = 'admin' and public._admin_view_only() then
    raise exception 'View-only access: you can see everything but cannot make changes. Ask the owner.';
  end if;
end $$;

-- Looking: every admin, view-only included.
create or replace function public._require_admin_read()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or public.my_role() is distinct from 'admin' then raise exception 'Not allowed'; end if;
end $$;

create or replace function public._require_any_read(p_roles text[])
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not (public.my_role() = any (p_roles)) then raise exception 'Not allowed'; end if;
end $$;

-- Switch the read-only reports to the "looking" check (their bodies are otherwise unchanged).
do $$
declare r record; d text;
begin
  for r in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('admin_analytics', 'admin_customers', 'admin_captain_balance', 'admin_cleaner_balance', 'cleaner_queue')
  loop
    d := pg_get_functiondef(r.oid);
    d := replace(d, 'public._require_role(''admin'')', 'public._require_admin_read()');
    d := replace(d, 'public._require_any(array[''cleaner'', ''admin''])', 'public._require_any_read(array[''cleaner'', ''admin''])');
    d := replace(d, 'public._require_any(ARRAY[''cleaner''::text, ''admin''::text])', 'public._require_any_read(ARRAY[''cleaner''::text, ''admin''::text])');
    execute d;
  end loop;
end $$;

-- Partner documents are inserted outside the helpers: block view-only admins there too.
create or replace function public.partner_docs_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() = 'admin' and public._admin_view_only() then
    raise exception 'View-only access: you can see everything but cannot make changes. Ask the owner.';
  end if;
  return new;
end $$;
drop trigger if exists partner_docs_guard_trg on public.partner_docs;
create trigger partner_docs_guard_trg before insert or update or delete on public.partner_docs
  for each row execute function public.partner_docs_guard();

-- What the dashboard asks: 'full' | 'view' (null for non-admins).
create or replace function public.my_admin_access()
returns text language sql stable security definer set search_path = public as $$
  select case when public.my_role() <> 'admin' then null when public._admin_view_only() then 'view' else 'full' end
$$;
grant execute on function public.my_admin_access() to authenticated;

-- Full admins switch other admins between view-only and full access (never themselves).
create or replace function public.admin_set_admin_access(p_email text, p_view_only boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text := lower(trim(p_email));
begin
  perform public._require_role('admin');
  if v_email = lower((select email from public.profiles where id = auth.uid())) then raise exception 'You cannot change your own access'; end if;
  update public.staff_emails set view_only = p_view_only where email = v_email and role = 'admin';
  if not found then raise exception 'No admin with that email'; end if;
end $$;
grant execute on function public.admin_set_admin_access(text, boolean) to authenticated;
