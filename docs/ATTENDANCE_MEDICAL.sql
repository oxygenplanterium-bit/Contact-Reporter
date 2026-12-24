-- Attendance Tracker: Medical button for chapter office bearers. Run this ONCE in the Supabase SQL Editor (Run, not Explain).
-- Run it AFTER docs/ATTENDANCE.sql. Nothing breaks if you delay it: the owner and the Attendance Coordinator keep working.
-- It lets the Attendance Coordinators, Presidents, Vice Presidents and Secretary / Treasurers (ST) chosen under
-- Chapter Role Models (each linked to an app login) open that sheet
-- and save the Medical mark and the optional certificate. Medical certificates are stored at:
--   cr/atm/<sheet id>/<date>_<member id>
-- Note: the app only shows the Medical button to office bearers. The database lets a person who is allowed
-- on a sheet save that sheet's weekly records, so keep sheet access limited to people you trust.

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
    (path like 'cr/att/%' and public.att_co(split_part(path, '/', 3)))
    or (path like 'cr/atw/%' and public.att_co(split_part(path, '/', 3)))
    or (path like 'cr/atm/%' and public.att_co(split_part(path, '/', 3)))));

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
