-- Attendance Tracker: roles, access and Medical certificates.
-- Run this ONCE in the Supabase SQL Editor (Run, not Explain). Run it AFTER docs/ATTENDANCE.sql.
-- Nothing breaks if you delay it: the owner keeps working, and so do any coordinators who could already open a sheet.
--
-- The app (in Owner mode) works out three lists on every chapter sheet from Roles And Access:
--   rd  people who may READ the sheet and its weekly records
--   au  people who may MARK attendance (This Week = Edit)
--   mu  people who may mark MEDICAL (Medical = Edit)
-- This file makes the database follow those lists.
--   cr/att/<sheet id>           the chapter sheet
--   cr/atw/<sheet id>/<date>    one meeting week
--   cr/atm/<sheet id>/<date>_<member id>   an optional medical certificate
-- Note: the app shows each person only what you allowed. The database separates reading from writing,
-- but it does not separate Attendance marks from Medical marks inside a week record.

create or replace function public.att_rd(p_sid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ok() and exists (
    select 1 from public.docs d where d.path = 'cr/att/' || p_sid and (
      d.data ->> 'co' = auth.uid()::text
      or d.data -> 'ob' ->> 'pr' = auth.uid()::text
      or d.data -> 'ob' ->> 'vp' = auth.uid()::text
      or d.data -> 'ob' ->> 'st' = auth.uid()::text
      or jsonb_exists(coalesce(d.data -> 'rd', '[]'::jsonb), auth.uid()::text)
      or jsonb_exists(coalesce(d.data -> 'au', '[]'::jsonb), auth.uid()::text)
      or jsonb_exists(coalesce(d.data -> 'mu', '[]'::jsonb), auth.uid()::text)));
$$;
grant execute on function public.att_rd(text) to authenticated;

create or replace function public.att_co(p_sid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ok() and exists (
    select 1 from public.docs d where d.path = 'cr/att/' || p_sid and (
      d.data ->> 'co' = auth.uid()::text
      or d.data -> 'ob' ->> 'pr' = auth.uid()::text
      or d.data -> 'ob' ->> 'vp' = auth.uid()::text
      or d.data -> 'ob' ->> 'st' = auth.uid()::text
      or jsonb_exists(coalesce(d.data -> 'au', '[]'::jsonb), auth.uid()::text)
      or jsonb_exists(coalesce(d.data -> 'mu', '[]'::jsonb), auth.uid()::text)));
$$;
grant execute on function public.att_co(text) to authenticated;

drop policy if exists docs_att_select on public.docs;
drop policy if exists docs_att_insert on public.docs;
drop policy if exists docs_att_update on public.docs;
drop policy if exists docs_att_delete on public.docs;

create policy docs_att_select on public.docs for select to authenticated using (
  public.is_ok() and (
    (path like 'cr/att/%' or path like 'cr/atw/%' or path like 'cr/atm/%')
    and public.att_rd(split_part(path, '/', 3))));

create policy docs_att_insert on public.docs for insert to authenticated with check (
  public.is_ok() and (path like 'cr/atw/%' or path like 'cr/atm/%') and public.att_co(split_part(path, '/', 3)));

create policy docs_att_update on public.docs for update to authenticated
  using (public.is_ok() and (
    (path like 'cr/att/%' and (data ->> 'co' = auth.uid()::text or jsonb_exists(coalesce(data -> 'au', '[]'::jsonb), auth.uid()::text)))
    or ((path like 'cr/atw/%' or path like 'cr/atm/%') and public.att_co(split_part(path, '/', 3)))))
  with check (public.is_ok() and (
    (path like 'cr/att/%' and (data ->> 'co' = auth.uid()::text or jsonb_exists(coalesce(data -> 'au', '[]'::jsonb), auth.uid()::text)))
    or ((path like 'cr/atw/%' or path like 'cr/atm/%') and public.att_co(split_part(path, '/', 3)))));

create policy docs_att_delete on public.docs for delete to authenticated using (
  public.is_ok() and path like 'cr/atm/%' and public.att_co(split_part(path, '/', 3)));
