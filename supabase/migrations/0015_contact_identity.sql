-- Contact details and business name shown on the site and on invoices.
-- The earlier defaults pointed at poshak.in addresses (no mailbox) and a company name that is not registered.
update public.app_settings
   set value = coalesce(value, '{}'::jsonb)
             || jsonb_build_object('email', 'kartikar.j@pohsak.com', 'grievance_email', 'kartikar.j@pohsak.com',
                                   'phone', coalesce(nullif(value->>'phone', ''), '+91 91610 91144'))
 where key = 'support'
   and (coalesce(value->>'email', '') = '' or value->>'email' ilike '%@poshak.in'
        or coalesce(value->>'grievance_email', '') = '' or value->>'grievance_email' ilike '%@poshak.in');

update public.app_settings
   set value = value || jsonb_build_object('legal_name', 'Pohsak', 'trade_name', 'Pohsak')
 where key = 'business';

-- The brand is spelled "Pohsak".
update public.app_settings set value = to_jsonb(replace(value #>> '{}', 'Poshak', 'Pohsak'))
 where key = 'claims_policy' and jsonb_typeof(value) = 'string';

update public.app_settings
   set value = value || jsonb_build_object('email', 'kartikar.j@pohsak.com')
 where key = 'business' and (coalesce(value->>'email', '') = '' or value->>'email' ilike '%@poshak.in');
