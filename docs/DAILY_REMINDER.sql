-- Daily 9:00 AM (India) reminder. Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.
-- First deploy the Edge Function "daily-reminder" (docs/daily-reminder-function.ts) with "Verify JWT" OFF.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- a random password made here in the database, so only this schedule can start the reminder
create table if not exists public.daily_cron (id int primary key, key text not null);
insert into public.daily_cron (id, key) values (1, gen_random_uuid()::text || gen_random_uuid()::text) on conflict (id) do nothing;
create table if not exists public.daily_sent (day date primary key, people int, phones int);
alter table public.daily_cron enable row level security;
alter table public.daily_sent enable row level security;
revoke all on public.daily_cron, public.daily_sent from anon, authenticated;

-- 03:30 UTC is 9:00 AM India time
select cron.schedule('daily-reminder-9am', '30 3 * * *', $job$
  select net.http_post(
    url := 'https://vikuprfwdzdfqndekdlj.supabase.co/functions/v1/daily-reminder',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select key from public.daily_cron where id = 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000)
$job$);
