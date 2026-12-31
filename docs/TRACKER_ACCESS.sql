-- Tracker access: lets the people the Owner ticks under Settings > Access open Growth, Renewal, Go Green and Dance Card.
-- Run once in the Supabase SQL Editor (Run, not Explain). Safe to run again.
-- The Owner's ticks are kept in cr/settings -> acc -> ppl -> <login> -> gt | rt | gg | dn   (0 hide, 1 view, 2 edit).
-- View = can read. Edit = can also save tracker figures. Member form links and received forms stay with the Owner.
-- The four trackers share one record per chapter, so the database cannot separate them from each other;
-- the app shows each person only the trackers you ticked. Someone with any tracker can read all chapters.

create or replace function public.trk_any(p_min int) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ok() and exists (
    select 1 from public.docs s, unnest(array['gt','rt','gg','dn']) k
    where s.path = 'cr/settings'
      and case when jsonb_typeof(s.data #> array['acc','ppl',auth.uid()::text,k]) = 'number'
               then (s.data #>> array['acc','ppl',auth.uid()::text,k])::numeric >= p_min
               else false end)
$$;
revoke all on function public.trk_any(int) from public, anon;
grant execute on function public.trk_any(int) to authenticated;

drop policy if exists docs_trk_select on public.docs;
create policy docs_trk_select on public.docs for select to authenticated using (
  (path like 'cr/trk/%' or path like 'cr/att/%' or path like 'cr/atw/%' or path like 'cr/atq/%') and public.trk_any(1));

drop policy if exists docs_trk_insert on public.docs;
create policy docs_trk_insert on public.docs for insert to authenticated with check (path like 'cr/trk/%' and public.trk_any(2));

drop policy if exists docs_trk_update on public.docs;
create policy docs_trk_update on public.docs for update to authenticated
  using (path like 'cr/trk/%' and public.trk_any(2)) with check (path like 'cr/trk/%' and public.trk_any(2));

drop policy if exists docs_trk_delete on public.docs;
create policy docs_trk_delete on public.docs for delete to authenticated using (path like 'cr/trk/%' and public.trk_any(2));
