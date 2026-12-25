-- "All Users" list of Asks and Gives, with "I Can Connect".
-- Run this ONCE in the Supabase SQL Editor (Run, not Explain), AFTER docs/ASK_GIVE.sql.
-- Run it again if you ever re-run ASK_GIVE.sql.
--   cr/atc/<sheet id>/<date>_<user id>   whom this member can connect, for one meeting
-- Everyone on a chapter's sheet can now read that chapter's Asks and Gives.
-- Each member can write only his or her own "I Can Connect" record.

drop policy if exists docs_atq_select on public.docs;
create policy docs_atq_select on public.docs for select to authenticated using (
  public.is_ok() and path like 'cr/atq/%'
  and (right(path, 37) = '_' || auth.uid()::text or public.att_rd(split_part(path, '/', 3))));

drop policy if exists docs_atc_select on public.docs;
drop policy if exists docs_atc_insert on public.docs;
drop policy if exists docs_atc_update on public.docs;
drop policy if exists docs_atc_delete on public.docs;

create policy docs_atc_select on public.docs for select to authenticated using (
  public.is_ok() and path like 'cr/atc/%' and public.att_rd(split_part(path, '/', 3)));

create policy docs_atc_insert on public.docs for insert to authenticated with check (
  public.is_ok() and path like 'cr/atc/%' and right(path, 37) = '_' || auth.uid()::text
  and public.att_rd(split_part(path, '/', 3))
  and (public.is_owner() or data ->> 'ph' = public.my_ph()));

create policy docs_atc_update on public.docs for update to authenticated
  using (public.is_ok() and path like 'cr/atc/%' and right(path, 37) = '_' || auth.uid()::text)
  with check (public.is_ok() and path like 'cr/atc/%' and right(path, 37) = '_' || auth.uid()::text
    and public.att_rd(split_part(path, '/', 3))
    and (public.is_owner() or data ->> 'ph' = public.my_ph()));
