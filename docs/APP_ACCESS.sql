-- App Access: the owner gives each person Contact Reporter, Both, or Digital Card only.
-- Run once in the Supabase SQL Editor (after docs/DIGITAL_CARD.sql). Safe to run again.
-- cr/users/<id>.pk = 'cr' | 'both' | 'dc'.  .src = 'card' marks a person who signed up in the Digital Card app.

-- 1. Digital Card people never get Contact Reporter data.
create or replace function public.is_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.docs u
    where u.path = 'cr/users/' || auth.uid()::text and u.data ->> 'st' = 'ok'
      and coalesce(u.data ->> 'pk', case when u.data ->> 'src' = 'card' then 'dc' else '' end) <> 'dc'
      and (
        coalesce((select s.data ->> 'on' from public.docs s where s.path = 'cr/settings'), 'false') <> 'true'
        or coalesce((u.data ->> 'ex')::numeric, 0) > extract(epoch from now()) * 1000
      )
  )
$$;

-- 2. Who may have a card: the owner, or an approved person whose mode allows it.
create or replace function public.dcard_allowed(p_uid uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare u jsonb; c jsonb; v text; k text;
begin
  if exists (select 1 from auth.users a where a.id = p_uid and lower(coalesce(a.email,'')) = 'oxygenplanterium@gmail.com') then return true; end if;
  select data into u from public.docs where path = 'cr/users/' || p_uid::text;
  if u is null or coalesce(u ->> 'st','') <> 'ok' then return false; end if;
  k := coalesce(u ->> 'pk', case when u ->> 'src' = 'card' then 'dc' else '' end);
  if k in ('dc','both') then return true; end if;
  if k = 'cr' then return false; end if;
  v := u ->> 'dc';
  if v = 'true' then return true; end if;
  if v = 'false' then return false; end if;
  select data -> 'dcard' into c from public.docs where path = 'cr/settings';
  if coalesce(u ->> 'rl','') = 'su' then return coalesce(c ->> 's','false') = 'true'; end if;
  if coalesce(u ->> 'mn','') = 'true' then return coalesce(c ->> 'c','false') = 'true'; end if;
  return coalesce(c ->> 'u','false') = 'true';
end $$;
grant execute on function public.dcard_allowed(uuid) to authenticated;

-- 3. Saving a card and uploading photos no longer need Contact Reporter access.
create or replace function public.save_card(p_data jsonb, p_live boolean default true) returns text
language plpgsql security definer set search_path = public as $$
declare c text; i int := 0;
begin
  if auth.uid() is null or not (public.is_owner() or public.dcard_allowed(auth.uid())) then raise exception 'not_allowed'; end if;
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
revoke all on function public.save_card(jsonb, boolean) from public, anon;
grant execute on function public.save_card(jsonb, boolean) to authenticated;

drop policy if exists cards_ins on storage.objects;
create policy cards_ins on storage.objects for insert to authenticated with check (bucket_id = 'cards' and (storage.foldername(name))[1] = auth.uid()::text and (public.is_owner() or public.dcard_allowed(auth.uid())));

-- 4. Only the owner can set or change pk, dc, src. Without this a person could give themselves access.
create or replace function public.guard_user_mode() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_owner() or auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.data := new.data - 'pk' - 'dc';
    if coalesce(new.data ->> 'src','') <> 'card' then new.data := new.data - 'src'; end if;
  else
    new.data := new.data - 'pk' - 'dc' - 'src';
    if old.data ? 'pk' then new.data := new.data || jsonb_build_object('pk', old.data -> 'pk'); end if;
    if old.data ? 'dc' then new.data := new.data || jsonb_build_object('dc', old.data -> 'dc'); end if;
    if old.data ? 'src' then new.data := new.data || jsonb_build_object('src', old.data -> 'src'); end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_user_mode on public.docs;
create trigger guard_user_mode before insert or update on public.docs
for each row when (new.path like 'cr/users/%') execute function public.guard_user_mode();
