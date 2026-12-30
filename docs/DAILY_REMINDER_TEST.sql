-- Sends the reminder now, to the owner's phone only. Run this, wait a few seconds, then look at your phone.
select net.http_post(
  url := 'https://vikuprfwdzdfqndekdlj.supabase.co/functions/v1/daily-reminder',
  headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select key from public.daily_cron where id = 1)),
  body := '{"test":true}'::jsonb,
  timeout_milliseconds := 60000);
