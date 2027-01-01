-- Meeting Enrollment System (MES). Run once in the Contact Reporter Supabase project: SQL Editor -> paste all -> Run.
-- It only adds rules for the new cr/mes... records and does not change the rules of anything else.
--   cr/mescfg/<chapter>       who the MES Coordinator of a chapter is (only the owner writes it)
--   cr/mes/<chapter>/<id>     a meeting request
--   cr/mesa/<chapter>/<id>_m  free times of the member (_c: of the coordinator)
--   cr/mesf/<chapter>/<id>    the interview form (not visible to the member)
--   cr/mesd/<chapter>/<id>    the member's own details
--   cr/mesl/<token>           a link that works without login

create or replace function public.my_ph() returns text
language sql stable security definer set search_path = public as $$
  select d.data ->> 'ph' from public.docs d where d.path = 'cr/users/' || auth.uid()::text
$$;
grant execute on function public.my_ph() to authenticated;

create or replace function public.mes_ten(p text) returns text language sql immutable as $$
select right(regexp_replace(coalesce(p,''), '\D', '', 'g'), 10) $$;

create or replace function public.mes_co(p_sid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ok() and exists (select 1 from public.docs d where d.path = 'cr/mescfg/' || p_sid and (d.data ->> 'mc' = auth.uid()::text
      or (length(public.mes_ten(public.my_ph())) = 10 and public.mes_ten(d.data ->> 'mp') = public.mes_ten(public.my_ph()))))
$$;

-- Is the caller the member ('m'), the coordinator ('c') of this request, or either ('any')?
create or replace function public.mes_part(p_sid text, p_rid text, p_role text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ok() and length(public.mes_ten(public.my_ph())) = 10 and exists (
    select 1 from public.docs d where d.path = 'cr/mes/' || p_sid || '/' || p_rid
      and ((p_role in ('m','any') and public.mes_ten(d.data -> 'm' ->> 'ph') = public.mes_ten(public.my_ph()))
        or (p_role in ('c','any') and public.mes_ten(d.data -> 'c' ->> 'ph') = public.mes_ten(public.my_ph()))))
$$;
grant execute on function public.mes_ten(text), public.mes_co(text), public.mes_part(text, text, text) to authenticated;

-- May the caller know who the MES Coordinator of this chapter is? Only if part of one of its meetings.
create or replace function public.mes_in(p_sid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ok() and length(public.mes_ten(public.my_ph())) = 10 and exists (
    select 1 from public.docs d where d.path like 'cr/mes/' || p_sid || '/%'
      and public.mes_ten(public.my_ph()) in (public.mes_ten(d.data -> 'm' ->> 'ph'), public.mes_ten(d.data -> 'c' ->> 'ph')))
$$;
grant execute on function public.mes_in(text) to authenticated;

drop policy if exists docs_mes_select on public.docs;
create policy docs_mes_select on public.docs for select to authenticated using (
  public.is_ok() and (
       (path like 'cr/mescfg/%' and (data ->> 'mc' = auth.uid()::text or public.mes_co(split_part(path,'/',3)) or public.mes_in(split_part(path,'/',3))))
    or (path like 'cr/att/%' and public.mes_co(split_part(path,'/',3)))
    or (path like 'cr/mes/%' and (public.mes_co(split_part(path,'/',3)) or public.mes_part(split_part(path,'/',3), split_part(path,'/',4), 'any')))
    or (path like 'cr/mesa/%' and (public.mes_co(split_part(path,'/',3)) or public.mes_part(split_part(path,'/',3), split_part(split_part(path,'/',4),'_',1), 'any')))
    or (path like 'cr/mesf/%' and (public.mes_co(split_part(path,'/',3)) or public.mes_part(split_part(path,'/',3), split_part(path,'/',4), 'c')))
    or (path like 'cr/mesd/%' and (public.mes_co(split_part(path,'/',3)) or public.mes_part(split_part(path,'/',3), split_part(path,'/',4), 'any')))
    or (path like 'cr/mesl/%' and public.mes_co(data ->> 'sid'))));

-- Who may write. The same test is used for adding, changing and deleting.
create or replace function public.mes_write(p_path text, p_data jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ok() and case split_part(p_path,'/',2)
    when 'mes'  then public.mes_co(split_part(p_path,'/',3))
    when 'mesa' then public.mes_co(split_part(p_path,'/',3)) or public.mes_part(split_part(p_path,'/',3), split_part(split_part(p_path,'/',4),'_',1), split_part(split_part(p_path,'/',4),'_',2))
    when 'mesf' then public.mes_co(split_part(p_path,'/',3)) or (public.mes_part(split_part(p_path,'/',3), split_part(p_path,'/',4), 'c') and coalesce(p_data ->> 'st','') in ('draft','sub','back'))
    when 'mesd' then public.mes_co(split_part(p_path,'/',3)) or public.mes_part(split_part(p_path,'/',3), split_part(p_path,'/',4), 'm')
    when 'mesl' then public.mes_co(p_data ->> 'sid')
    else false end
$$;
grant execute on function public.mes_write(text, jsonb) to authenticated;
drop policy if exists docs_mes_insert on public.docs;
create policy docs_mes_insert on public.docs for insert to authenticated with check (public.mes_write(path, data));
drop policy if exists docs_mes_update on public.docs;
create policy docs_mes_update on public.docs for update to authenticated using (public.mes_write(path, data)) with check (public.mes_write(path, data));
drop policy if exists docs_mes_delete on public.docs;
create policy docs_mes_delete on public.docs for delete to authenticated using (public.mes_write(path, data));

-- The no-login link. It shows only names and time choices, and never a saved form.
create or replace function public.mes_link_get(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare l jsonb; q jsonb; r text;
begin
  if length(coalesce(p_token,'')) <> 32 then return null; end if;
  select data into l from public.docs where path = 'cr/mesl/' || p_token;
  if l is null or (l ->> 'at')::numeric < (extract(epoch from now()) - 14*86400) * 1000 then return null; end if;
  select data into q from public.docs where path = 'cr/mes/' || (l ->> 'sid') || '/' || (l ->> 'rid');
  r := l ->> 'r';
  if q is null or q ->> 'st' = 'cancel' or (r in ('m','c') and q ->> 'st' <> 'wait') or (r = 'd' and q ->> 'st' = 'done') then return null; end if;
  return jsonb_build_object('role', r, 'name', case when r = 'c' then q -> 'c' ->> 'n' else q -> 'm' ->> 'n' end,
    'member', q -> 'm' ->> 'n', 'coord', q -> 'c' ->> 'n', 'dates', q -> 'dates', 'times', q -> 'times', 'at', q -> 'at');
end $$;

create or replace function public.mes_link_send(p_token text, p_body jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare info jsonb; l jsonb; q jsonb; v jsonb; dest text; ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  info := public.mes_link_get(p_token);
  if info is null or length(p_body::text) > 8000 then return false; end if;
  select data into l from public.docs where path = 'cr/mesl/' || p_token;
  select data into q from public.docs where path = 'cr/mes/' || (l ->> 'sid') || '/' || (l ->> 'rid');
  if info ->> 'role' = 'd' then
    dest := 'cr/mesd/' || (l ->> 'sid') || '/' || (l ->> 'rid');
    v := jsonb_build_object('at', ms, 'f', (select coalesce(jsonb_object_agg(k, left(p_body -> 'f' ->> k, 300)), '{}'::jsonb)
           from unnest(array['bn','bc','yr','ref','goals']) k where p_body -> 'f' ? k));
  else
    dest := 'cr/mesa/' || (l ->> 'sid') || '/' || (l ->> 'rid') || '_' || (l ->> 'r');
    v := jsonb_build_object('at', ms, 'resched', false, 'none', coalesce(p_body -> 'none' = 'true'::jsonb, false), 'sug', left(coalesce(p_body ->> 'sug',''), 200),
      'slots', (select coalesce(jsonb_agg(distinct d.value || '|' || t.value), '[]'::jsonb) from jsonb_array_elements_text(q -> 'dates') d, jsonb_array_elements_text(q -> 'times') t
                 where jsonb_exists(case when jsonb_typeof(p_body -> 'slots') = 'array' then p_body -> 'slots' else '[]'::jsonb end, d.value || '|' || t.value)));
  end if;
  insert into public.docs(path, data, updated_at) values (dest, v, now()) on conflict (path) do update set data = excluded.data, updated_at = now();
  return true;
end $$;
revoke all on function public.mes_link_get(text), public.mes_link_send(text, jsonb) from public;
grant execute on function public.mes_link_get(text), public.mes_link_send(text, jsonb) to anon, authenticated;
