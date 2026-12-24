-- Chapter Attendance Tracker. Run this ONCE in the Supabase SQL Editor (Run, not Explain).
-- The owner can use the tracker without it. This step lets an assigned Attendance Coordinator
-- read and save their own chapter sheet and weekly records, and nothing else.
--   cr/att/<sheet id>           the chapter sheet: name, coordinator, member list (owner creates it)
--   cr/atw/<sheet id>/<date>    one meeting week: marks, order and names for that date

create or replace function public.att_co(p_sid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ok() and exists (
    select 1 from public.docs d where d.path = 'cr/att/' || p_sid and d.data ->> 'co' = auth.uid()::text);
$$;
grant execute on function public.att_co(text) to authenticated;

drop policy if exists docs_att_select on public.docs;
drop policy if exists docs_att_insert on public.docs;
drop policy if exists docs_att_update on public.docs;

create policy docs_att_select on public.docs for select to authenticated using (
  public.is_ok() and (
    (path like 'cr/att/%' and data ->> 'co' = auth.uid()::text)
    or (path like 'cr/atw/%' and public.att_co(split_part(path, '/', 3)))));

create policy docs_att_insert on public.docs for insert to authenticated with check (
  public.is_ok() and path like 'cr/atw/%' and public.att_co(split_part(path, '/', 3)));

create policy docs_att_update on public.docs for update to authenticated
  using (public.is_ok() and (
    (path like 'cr/att/%' and data ->> 'co' = auth.uid()::text)
    or (path like 'cr/atw/%' and public.att_co(split_part(path, '/', 3)))))
  with check (public.is_ok() and (
    (path like 'cr/att/%' and data ->> 'co' = auth.uid()::text)
    or (path like 'cr/atw/%' and public.att_co(split_part(path, '/', 3)))));
