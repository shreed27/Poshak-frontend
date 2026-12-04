-- Welcome messages for waitlist signups: remember what was sent so nobody gets the same message twice.
alter table public.waitlist add column if not exists welcomed_email_at timestamptz;
alter table public.waitlist add column if not exists welcomed_whatsapp_at timestamptz;
alter table public.waitlist add column if not exists welcome_error text;
