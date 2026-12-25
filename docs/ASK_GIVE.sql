-- Member Ask and Give boxes, and tighter access to Medical certificates.
-- Run this ONCE in the Supabase SQL Editor (Run, not Explain), AFTER docs/ATTENDANCE_MEDICAL.sql.
-- Run it again if you ever re-run ATTENDANCE_MEDICAL.sql.
--   cr/atq/<sheet id>/<date>_<user id>   what a member typed for one meeting
-- A member can read and write only his or her own entry. The Attendance Coordinator,
-- the other people who mark the sheet, and the owner can read all entries of that sheet.

-- The caller's own phone number. It must be a function: a rule on docs may not query docs directly.
create or replace function public.my_ph() returns text
language sql stable security definer set search_path = public as $$
  select d.data ->> 'ph' from public.docs d where d.path = 'cr/users/' || auth.uid()::text
$$;
grant execute on function public.my_ph() to authenticated;

drop policy if exists docs_atq_select on public.docs;
drop policy if exists docs_atq_insert on public.docs;
drop policy if exists docs_atq_update on public.docs;

create policy docs_atq_select on public.docs for select to authenticated using (
  public.is_ok() and path like 'cr/atq/%'
  and (right(path, 37) = '_' || auth.uid()::text or public.att_co(split_part(path, '/', 3))));

create policy docs_atq_insert on public.docs for insert to authenticated with check (
  public.is_ok() and path like 'cr/atq/%' and right(path, 37) = '_' || auth.uid()::text
  and public.att_rd(split_part(path, '/', 3))
  and data ->> 'ph' = public.my_ph());

create policy docs_atq_update on public.docs for update to authenticated
  using (public.is_ok() and path like 'cr/atq/%' and right(path, 37) = '_' || auth.uid()::text)
  with check (public.is_ok() and path like 'cr/atq/%' and right(path, 37) = '_' || auth.uid()::text
    and public.att_rd(split_part(path, '/', 3))
    and data ->> 'ph' = public.my_ph());

-- Medical certificates: only the people who mark the sheet (and the owner) may open them.
drop policy if exists docs_att_select on public.docs;
drop policy if exists docs_atm_select on public.docs;
create policy docs_att_select on public.docs for select to authenticated using (
  public.is_ok() and (path like 'cr/att/%' or path like 'cr/atw/%')
  and public.att_rd(split_part(path, '/', 3)));
create policy docs_atm_select on public.docs for select to authenticated using (
  public.is_ok() and path like 'cr/atm/%' and public.att_co(split_part(path, '/', 3)));
