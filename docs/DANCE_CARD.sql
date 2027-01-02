-- Dance Card app. Run once in the Contact Reporter Supabase project: SQL Editor -> New query -> paste all -> Run.
-- Safe to run again. It only adds two new tables and their rules. No existing table, rule or record changes.

create table if not exists public.dc_cards (
  uid uuid primary key references auth.users on delete cascade,
  data jsonb not null default '{}'::jsonb,
  ok boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.dc_meets (
  id text primary key,
  uid uuid not null references auth.users on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.dc_cards enable row level security;
alter table public.dc_meets enable row level security;

-- People already approved in Contact Reporter are approved at once. Everyone else waits for the owner.
create or replace function public.dc_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.ok := public.is_owner() or public.is_ok();
  elsif not public.is_owner() then new.ok := old.ok;
  end if;
  return new;
end $$;
drop trigger if exists dc_guard on public.dc_cards;
create trigger dc_guard before insert or update on public.dc_cards for each row execute function public.dc_guard();

-- A person reads and writes only their own row. The owner can see and approve everyone.
drop policy if exists dc_cards_own on public.dc_cards;
create policy dc_cards_own on public.dc_cards for all to authenticated
  using (uid = auth.uid() or public.is_owner()) with check (uid = auth.uid() or public.is_owner());
drop policy if exists dc_meets_own on public.dc_meets;
create policy dc_meets_own on public.dc_meets for all to authenticated
  using (uid = auth.uid()) with check (uid = auth.uid());

-- Other members' cards come only through this, with the fields each person chose to hide taken out.
create or replace function public.dc_list() returns table (uid uuid, data jsonb)
language sql stable security definer set search_path = public as $$
  select c.uid, (c.data - array(select jsonb_array_elements_text(coalesce(c.data -> 'hide', '[]'::jsonb)))) - 'hide'
  from public.dc_cards c
  where c.ok and c.uid <> auth.uid()
    and (public.is_owner() or exists (select 1 from public.dc_cards me where me.uid = auth.uid() and me.ok))
$$;
revoke all on function public.dc_list() from public, anon;
grant execute on function public.dc_list() to authenticated;
grant select, insert, update, delete on public.dc_cards, public.dc_meets to authenticated;
