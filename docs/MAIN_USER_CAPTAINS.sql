-- A main user or SuperUser can read the account records and contact groups of the users placed under him (read only).
create or replace function public.is_under_me(target text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ok() and exists (select 1 from public.docs u where u.path = 'cr/users/' || target and u.data ->> 'st' = 'ok' and (u.data ->> 'pm' = auth.uid()::text or u.data ->> 'sp' = auth.uid()::text
      or exists (select 1 from public.docs m where m.path = 'cr/users/' || (u.data ->> 'pm') and m.data ->> 'mn' = 'true' and m.data ->> 'sp' = auth.uid()::text)))
$$;
grant execute on function public.is_under_me(text) to authenticated;
drop policy if exists docs_select_under on public.docs;
create policy docs_select_under on public.docs for select to authenticated using (
  public.is_ok() and (
    (path like 'cr/users/%' and public.is_under_me(split_part(path, '/', 3)))
    or (path like 'cr/g/%' and jsonb_typeof(data -> 'to') = 'array' and exists (select 1 from jsonb_array_elements_text(data -> 'to') t where public.is_under_me(t)))
  )
);
