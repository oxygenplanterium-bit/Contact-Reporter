-- Sheets access for SuperUsers (Give Access > Sheets).
-- Lets a person with the Sheets switch read all contact groups and use Change Captain (which saves contact groups).
-- Adding or deleting sheets and the chapter choice are saved in the settings, which stay owner only.
-- Run once in the Supabase SQL Editor. Safe to run again.
create or replace function public.has_cm() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_ac('cadd') or public.has_ac('casg') or public.has_ac('cimp') or public.has_ac('tgasg') or public.has_ac('shts')
$$;
grant execute on function public.has_cm(), public.has_view() to authenticated;
