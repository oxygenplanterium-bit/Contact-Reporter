-- Push notifications for the Meeting Enrollment System. Run once in Supabase: SQL Editor > New query > paste > Run.
-- Both tables are read and written only by the mes-push Edge Function. The app has no direct access.
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('web','fcm')),
  sub jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.push_keys (id int primary key, pub text not null, priv text not null);
alter table public.push_subs enable row level security;
alter table public.push_keys enable row level security;
revoke all on public.push_subs, public.push_keys from anon, authenticated;
