-- MES: the RR / RM form links a member and a coordinator open without a login. Run once in the Contact Reporter Supabase project:
-- SQL Editor -> New query -> paste all of this -> Run. It only adds new functions. No existing rule or record changes.
-- Run MEETING_ENROLLMENT.sql first (it has already been run if MES works).
--   cr/mfl/<token>   one person's link to one form
--   cr/mfa/<form>    the answers the member and the coordinator sent, shared by their two links

create or replace function public.mf_may(p_sid text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_owner(), false) or coalesce(public.mes_co(p_sid), false) $$;

create or replace function public.mf_make(p_sid text, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; side text; d text; p text; pair jsonb; res jsonb := '{}'::jsonb; ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if not public.mf_may(p_sid) then raise exception 'not allowed'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 200 then raise exception 'bad list'; end if;
  for r in select value from jsonb_array_elements(p_rows) loop
    d := md5(p_sid || '|' || (r ->> 'key'));
    pair := '{}'::jsonb;
    foreach side in array array['m','x','b'] loop
      p := null;
      select path into p from public.docs where path like 'cr/mfl/%' and data ->> 'doc' = d and data ->> 'role' = side limit 1;
      if p is null then p := 'cr/mfl/' || replace(gen_random_uuid()::text, '-', ''); end if;
      insert into public.docs(path, data, updated_at)
        values (p, (r - 'key') || jsonb_build_object('sid', p_sid, 'doc', d, 'role', side, 'sk', case side when 'm' then r ->> 'msk' when 'x' then r ->> 'xsk' end, 'at', ms), now())
        on conflict (path) do update set data = excluded.data, updated_at = now();
      pair := pair || jsonb_build_object(side, substr(p, 8));
    end loop;
    res := res || jsonb_build_object(r ->> 'key', pair);
  end loop;
  return res;
end $$;

create or replace function public.mf_get(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare l jsonb; a jsonb; ans jsonb;
begin
  if length(coalesce(p_token,'')) <> 32 then return null; end if;
  select data into l from public.docs where path = 'cr/mfl/' || p_token;
  if l is null or coalesce((l ->> 'at')::numeric, 0) < (extract(epoch from now()) - 180*86400) * 1000 then return null; end if;
  select data into a from public.docs where path = 'cr/mfa/' || (l ->> 'doc');
  ans := coalesce(a -> 'ans', '{}'::jsonb);
  /* each person gets back only their own signature */
  ans := (ans - 'sig' - 'msig' - 'osig') || case when coalesce(ans ? (l ->> 'sk'), false) then jsonb_build_object('sig', ans -> (l ->> 'sk')) else '{}'::jsonb end;
  return (l - 'sid' - 'doc' - 'sk') || jsonb_build_object('ans', ans, 'm', coalesce(a ? 'm', false), 'x', coalesce(a ? 'x', false));
end $$;

create or replace function public.mf_send(p_token text, p_ans jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare l jsonb; a jsonb; v jsonb; old jsonb; path_a text; who text; sk text; ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if public.mf_get(p_token) is null or length(p_ans::text) > 900000 then return false; end if;
  if jsonb_typeof(p_ans) is distinct from 'object' or coalesce(p_ans ->> 'sig', '') = '' then return false; end if;
  select data into l from public.docs where path = 'cr/mfl/' || p_token;
  path_a := 'cr/mfa/' || (l ->> 'doc'); who := l ->> 'role'; sk := l ->> 'sk';
  /* the common link: the box that was ticked says who is submitting */
  if who = 'b' then
    who := p_ans ->> '_by';
    if who is null or who not in ('m','x') then return false; end if;
    sk := l ->> (case who when 'm' then 'msk' else 'xsk' end);
  end if;
  insert into public.docs(path, data, updated_at) values (path_a, '{"ans":{}}'::jsonb, now()) on conflict (path) do nothing;
  select data into a from public.docs where path = path_a for update;
  if a ? who then return false; end if;
  old := coalesce(a -> 'ans', '{}'::jsonb);
  v := (p_ans - 'sig' - 'msig' - 'osig' - '_by');
  /* once the other person has submitted, their answers stay; this one can only fill what is empty */
  if a ? (case who when 'm' then 'x' else 'm' end) then v := v || old; else v := old || v; end if;
  v := v || jsonb_build_object(sk, p_ans -> 'sig');
  update public.docs set data = a || jsonb_build_object('ans', v, who, ms), updated_at = now() where path = path_a;
  return true;
end $$;

create or replace function public.mf_status(p_sid text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.mf_may(p_sid) then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('doc', l.data ->> 'doc', 'n', l.data ->> 'n', 'code', l.data ->> 'code', 'form', l.data ->> 'form',
      'label', l.data ->> 'label', 'coord', l.data ->> 'coord', 'def', l.data ->> 'def',
      'ans', coalesce(a.data -> 'ans', '{}'::jsonb), 'm', coalesce(a.data ? 'm', false), 'x', coalesce(a.data ? 'x', false)) order by l.data ->> 'code', l.data ->> 'n')
    from public.docs l left join public.docs a on a.path = 'cr/mfa/' || (l.data ->> 'doc')
    where l.path like 'cr/mfl/%' and l.data ->> 'sid' = p_sid and l.data ->> 'role' = 'x'), '[]'::jsonb);
end $$;

revoke all on function public.mf_may(text), public.mf_make(text, jsonb), public.mf_get(text), public.mf_send(text, jsonb), public.mf_status(text) from public;
grant execute on function public.mf_may(text), public.mf_make(text, jsonb), public.mf_status(text) to authenticated;
grant execute on function public.mf_get(text), public.mf_send(text, jsonb) to anon, authenticated;
