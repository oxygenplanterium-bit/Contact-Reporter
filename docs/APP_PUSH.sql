-- Push notifications chosen in Settings -> Push Notifications. Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.
-- First deploy the Edge Function "app-push" (docs/app-push-function.ts) with "Verify JWT" OFF.
-- It changes no access rules and no existing data.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- the same kind of secret the daily reminder uses, so only the database can start the sender
create table if not exists public.daily_cron (id int primary key, key text not null);
insert into public.daily_cron (id, key) values (1, gen_random_uuid()::text || gen_random_uuid()::text) on conflict (id) do nothing;
-- remembers what has already been sent, so nothing goes twice
create table if not exists public.push_once (key text primary key, at timestamptz not null default now());
alter table public.daily_cron enable row level security;
alter table public.push_once enable row level security;
revoke all on public.daily_cron, public.push_once from anon, authenticated;

create or replace function public.app_push_event() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb := new.data; k text := split_part(new.path, '/', 2); go boolean := false;
begin
  if tg_op = 'UPDATE' then o := old.data; end if;
  o := coalesce(o, '{}'::jsonb);
  if k in ('users', 'pay') then go := coalesce(n ->> 'st', '') = 'pending' and coalesce(o ->> 'st', '') <> 'pending';
  elsif k = 'atq' then go := (n ->> 'sa') is distinct from (o ->> 'sa') or (n ->> 'ga') is distinct from (o ->> 'ga') or (n ->> 'sg') is distinct from (o ->> 'sg');
  elsif k = 'mesa' then go := (n ->> 'at') is distinct from (o ->> 'at');
  elsif k = 'mfa' then go := (n ? 'm' and not o ? 'm') or (n ? 'x' and not o ? 'x') or (n ? 's' and not o ? 's');
  elsif k = 'rfs' then go := (n ->> 'at') is distinct from (o ->> 'at');
  end if;
  if go then
    perform net.http_post(
      url := 'https://vikuprfwdzdfqndekdlj.supabase.co/functions/v1/app-push',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select key from public.daily_cron where id = 1)),
      body := jsonb_build_object('path', new.path, 'old', o - 'ans' - 'rf1' - 'rf2', 'new', n - 'ans' - 'rf1' - 'rf2'),
      timeout_milliseconds := 30000);
  end if;
  return new;
exception when others then
  -- a notification problem must never stop anything from being saved
  return new;
end $$;

drop trigger if exists app_push_event on public.docs;
create trigger app_push_event after insert or update on public.docs for each row
  when (new.path like 'cr/users/%' or new.path like 'cr/pay/%' or new.path like 'cr/atq/%' or new.path like 'cr/mesa/%' or new.path like 'cr/mfa/%' or new.path like 'cr/rfs/%')
  execute function public.app_push_event();

select cron.schedule('app-push-15min', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://vikuprfwdzdfqndekdlj.supabase.co/functions/v1/app-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select key from public.daily_cron where id = 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000)
$job$);
