-- Renewal Tracker: the form link a renewing member opens without a login. Run once in the Contact Reporter Supabase project:
-- SQL Editor -> New query -> paste all of this -> Run. It only adds two new functions. No existing rule or record changes.
--   cr/rfl/<token>   one member's link (written by the owner in the app)
--   cr/rfs/<token>   the forms that member sent (only the owner can read it)

create or replace function public.rf_link_get(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare l jsonb;
begin
  if length(coalesce(p_token,'')) <> 32 then return null; end if;
  select data into l from public.docs where path = 'cr/rfl/' || p_token;
  if l is null or coalesce((l ->> 'at')::numeric, 0) < (extract(epoch from now()) - 180*86400) * 1000 then return null; end if;
  return l - 'sid' - 'mid';
end $$;

create or replace function public.rf_link_send(p_token text, p_body jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare l jsonb; v jsonb; ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if public.rf_link_get(p_token) is null or length(p_body::text) > 900000 then return false; end if;
  if jsonb_typeof(p_body -> 'rf1') is distinct from 'object' or jsonb_typeof(p_body -> 'rf2') is distinct from 'object' then return false; end if;
  select data into l from public.docs where path = 'cr/rfl/' || p_token;
  v := jsonb_build_object('sid', l ->> 'sid', 'mid', l ->> 'mid', 'at', ms, 'rf1', p_body -> 'rf1', 'rf2', p_body -> 'rf2');
  insert into public.docs(path, data, updated_at) values ('cr/rfs/' || p_token, v, now()) on conflict (path) do update set data = excluded.data, updated_at = now();
  return true;
end $$;

revoke all on function public.rf_link_get(text), public.rf_link_send(text, jsonb) from public;
grant execute on function public.rf_link_get(text), public.rf_link_send(text, jsonb) to anon, authenticated;
