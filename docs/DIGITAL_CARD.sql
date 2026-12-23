-- Digital Visiting Card. Run this once in the Supabase SQL Editor. It is safe to run again.
-- It adds its own table, so nothing that already exists is changed.

create table if not exists public.cards (
  uid uuid primary key,
  code text unique not null,
  live boolean not null default true,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.cards enable row level security;
-- No direct table access for anyone. Everything goes through the functions below.
drop policy if exists cards_none on public.cards;
create policy cards_none on public.cards for all to authenticated using (false) with check (false);

-- Is the Digital Card switch on? (cr/settings -> dcard.on)
create or replace function public.dcard_on() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select s.data -> 'dcard' ->> 'on' from public.docs s where s.path = 'cr/settings'), 'false') = 'true'
$$;

-- Is this person allowed to have a card? The owner can switch it on or off for one person (cr/users/<id>.dc), otherwise the audience switches decide.
create or replace function public.dcard_allowed(p_uid uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare u jsonb; c jsonb; v text;
begin
  if exists (select 1 from auth.users a where a.id = p_uid and lower(coalesce(a.email,'')) = 'oxygenplanterium@gmail.com') then return true; end if;
  select data into u from public.docs where path = 'cr/users/' || p_uid::text;
  if u is null or coalesce(u ->> 'st','') <> 'ok' then return false; end if;
  v := u ->> 'dc';
  if v = 'true' then return true; end if;
  if v = 'false' then return false; end if;
  select data -> 'dcard' into c from public.docs where path = 'cr/settings';
  if coalesce(u ->> 'rl','') = 'su' then return coalesce(c ->> 's','false') = 'true'; end if;
  if coalesce(u ->> 'mn','') = 'true' then return coalesce(c ->> 'c','false') = 'true'; end if;
  return coalesce(c ->> 'u','false') = 'true';
end $$;
grant execute on function public.dcard_allowed(uuid) to authenticated;

-- The signed-in person saves their own card. The short code is made the first time and then never changes.
create or replace function public.save_card(p_data jsonb, p_live boolean default true) returns text
language plpgsql security definer set search_path = public as $$
declare c text; i int := 0;
begin
  if auth.uid() is null or not (public.is_owner() or (public.is_ok() and public.dcard_allowed(auth.uid()))) then raise exception 'not_allowed'; end if;
  if not public.dcard_on() then raise exception 'switched_off'; end if;
  if octet_length(p_data::text) > 20000 then raise exception 'too_big'; end if;
  select code into c from public.cards where uid = auth.uid();
  if c is null then
    loop
      c := substr(md5(random()::text || clock_timestamp()::text || auth.uid()::text), 1, 8);
      exit when not exists (select 1 from public.cards where code = c);
      i := i + 1; if i > 20 then raise exception 'code_fail'; end if;
    end loop;
    insert into public.cards(uid, code, live, data) values (auth.uid(), c, coalesce(p_live, true), p_data);
  else
    update public.cards set data = p_data, live = coalesce(p_live, true), updated_at = now() where uid = auth.uid();
  end if;
  return c;
end $$;

create or replace function public.my_card() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', code, 'live', live, 'data', data) from public.cards where uid = auth.uid()
$$;

-- Public, no sign-in: one card by its code. Only while the switch is on and the card is live.
create or replace function public.get_card(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.dcard_on() then
    (select c.data from public.cards c where c.code = lower(trim(p_code)) and c.live and public.dcard_allowed(c.uid) limit 1)
  else null end
$$;

-- Owner only: every card, for the Write NFC Cards screen and for switching a card off.
create or replace function public.list_cards() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'not_allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('uid', uid, 'code', code, 'live', live, 'n', data ->> 'n', 'ph', data ->> 'ph') order by data ->> 'n') from public.cards), '[]'::jsonb);
end $$;

create or replace function public.set_card_live(p_uid uuid, p_live boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'not_allowed'; end if;
  update public.cards set live = p_live where uid = p_uid;
end $$;

revoke all on function public.save_card(jsonb, boolean), public.my_card(), public.list_cards(), public.set_card_live(uuid, boolean) from public, anon;
grant execute on function public.save_card(jsonb, boolean), public.my_card(), public.list_cards(), public.set_card_live(uuid, boolean) to authenticated;
revoke all on function public.get_card(text) from public;
grant execute on function public.get_card(text) to anon, authenticated;
grant execute on function public.dcard_on() to anon, authenticated;

-- Photos: a public bucket. A person can add, change or remove files only inside a folder named with their own id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cards', 'cards', true, 700000, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 700000, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists cards_ins on storage.objects;
drop policy if exists cards_upd on storage.objects;
drop policy if exists cards_del on storage.objects;
create policy cards_ins on storage.objects for insert to authenticated with check (bucket_id = 'cards' and (storage.foldername(name))[1] = auth.uid()::text and (public.is_ok() or public.is_owner()));
create policy cards_upd on storage.objects for update to authenticated using (bucket_id = 'cards' and (storage.foldername(name))[1] = auth.uid()::text);
create policy cards_del on storage.objects for delete to authenticated using (bucket_id = 'cards' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_owner()));
