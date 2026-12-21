-- Lets every approved user read the Closed and Open Categories list (view only).
-- Writing stays as it was. Run once in the Supabase SQL Editor. Safe to run again.
drop policy if exists docs_select_cats on public.docs;
create policy docs_select_cats on public.docs for select to authenticated using (
  public.is_ok() and path = 'cr/cats'
);
