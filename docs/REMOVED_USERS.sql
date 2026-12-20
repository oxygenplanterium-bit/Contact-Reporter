-- Removed users record (cr/removed/<user id>).
-- The owner writes it (the owner policies already allow that). This lets SuperUsers read it too.
-- Run once in the Supabase SQL Editor. Safe to run again.
drop policy if exists docs_select_removed on public.docs;
create policy docs_select_removed on public.docs for select to authenticated using (
  path like 'cr/removed/%' and public.has_view()
);
