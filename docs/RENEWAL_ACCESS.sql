-- Renewal Tracker: committee members and the Growth DC open, sign and submit RF-2 inside their own app.
-- Run once in the Contact Reporter Supabase project: SQL Editor -> New query -> paste all of this -> Run. Safe to run again.
-- It only adds two new functions. No existing rule or record changes.
--   cr/rfx/<sheet id>_<member id>   the received forms and who may open them (written by the owner in the app)

create or replace function public.rf_slot(p_case jsonb) returns text
language sql stable as $$
  select case when p_case #>> '{who,c1,u}' = auth.uid()::text then 'c1'
              when p_case #>> '{who,c2,u}' = auth.uid()::text then 'c2'
              when p_case #>> '{who,dc,u}' = auth.uid()::text then 'dc' end
$$;

-- The forms shared with the signed-in person. Renewal Form 1 goes only to Committee Member 1.
create or replace function public.rf_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(
           (case when public.rf_slot(d.data) = 'c1' then d.data else d.data - 'rf1' end)
           || jsonb_build_object('key', split_part(d.path, '/', 3), 'slot', public.rf_slot(d.data))
           order by d.data ->> 'due', d.data ->> 'n'), '[]'::jsonb)
  from public.docs d
  where public.is_ok() and d.path like 'cr/rfx/%' and public.rf_slot(d.data) is not null and jsonb_typeof(d.data -> 'rf2') = 'object'
$$;

-- p_patch holds only what the person changed in Renewal Form 2. Other people's signatures and the names are never taken from it.
create or replace function public.rf_submit(p_key text, p_patch jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare c jsonb; s text; k text; p jsonb := p_patch; f jsonb; ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if not public.is_ok() or jsonb_typeof(p) is distinct from 'object' or length(p::text) > 600000 then return 'no'; end if;
  select data into c from public.docs where path = 'cr/rfx/' || p_key for update;
  if c is null then return 'no'; end if;
  s := public.rf_slot(c);
  if s is null or jsonb_typeof(c -> 'rf2') is distinct from 'object' then return 'no'; end if;
  if c #>> array['sub', s] is not null then return 'done'; end if;
  foreach k in array array['name','rms','rmn','c1n','c2n','dcn','c1s','c2s','dcs'] loop
    if k <> s || 's' then p := p - k; end if;
  end loop;
  if s <> 'dc' then p := p - 'dcc'; end if;
  f := public.jsonb_deep_merge(c -> 'rf2', p);
  if coalesce(f ->> (s || 's'), '') = '' or (s = 'dc' and btrim(coalesce(f ->> 'dcc', '')) = '') then return 'need'; end if;
  update public.docs set data = jsonb_set(jsonb_set(c, '{rf2}', f), '{sub}', coalesce(c -> 'sub', '{}'::jsonb) || jsonb_build_object(s, ms)), updated_at = now()
   where path = 'cr/rfx/' || p_key;
  return 'ok';
end $$;

revoke all on function public.rf_mine(), public.rf_submit(text, jsonb) from public, anon;
grant execute on function public.rf_mine(), public.rf_submit(text, jsonb) to authenticated;
