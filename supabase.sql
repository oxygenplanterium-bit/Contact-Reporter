-- Contact Reporter: run this once in its OWN Supabase project (SQL Editor -> New query -> paste -> Run).
-- Do not run it in the Nursery Manager project.

create table if not exists public.docs (
  path text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- The owner is the only account that signs in with this email address.
create or replace function public.is_owner() returns boolean
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email','')) = 'oxygenplanterium@gmail.com' $$;

-- A caller is a person whose account the owner has approved.
-- When the owner switches subscriptions on (cr/settings has on = true), a person also needs an end date (ex, milliseconds) in the future.
create or replace function public.is_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.docs u
    where u.path = 'cr/users/' || auth.uid()::text and u.data ->> 'st' = 'ok'
      and (
        coalesce((select s.data ->> 'on' from public.docs s where s.path = 'cr/settings'), 'false') <> 'true'
        or coalesce((u.data ->> 'ex')::numeric, 0) > extract(epoch from now()) * 1000
      )
  )
$$;


-- Extra access the owner can give to a chosen person (cr/users/<id>.ac = { dash, logs, cats, rep }).
-- has_ac(k): the caller is approved and the owner switched on that access. has_view(): any of the three that need to read everyone's data.
create or replace function public.has_ac(k text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ok() and exists (
    select 1 from public.docs u where u.path = 'cr/users/' || auth.uid()::text and coalesce(u.data -> 'ac' ->> k, 'false') = 'true')
$$;
create or replace function public.has_cm() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_ac('cadd') or public.has_ac('casg') or public.has_ac('cimp') or public.has_ac('tgasg') or public.has_ac('shts')
$$;
create or replace function public.has_view() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_ac('dash') or public.has_ac('logs') or public.has_ac('rep') or public.has_ac('grp') or public.has_ac('cts') or public.has_ac('sum') or public.has_ac('apr') or public.has_cm()
$$;
grant execute on function public.has_ac(text), public.has_view(), public.has_cm() to authenticated;

-- Approving or rejecting a new sign-up: the owner, or a person the owner gave the "approve new users" access. Only a pending record can be changed, and only to approve it (with the trial end date) or remove it.
-- Record of who approved or rejected whom (cr/aplog/<person>). Only the owner can read it.
create or replace function public.log_approval(p_target text, p_what text) returns void
language plpgsql security definer set search_path = public as $$
declare t jsonb; b jsonb; bn text;
begin
  select data into t from public.docs where path = 'cr/users/' || p_target;
  select data into b from public.docs where path = 'cr/users/' || auth.uid()::text;
  bn := case when public.is_owner() then 'Owner' else coalesce(b ->> 'n', 'User') end;
  insert into public.docs(path, data, updated_at) values ('cr/aplog/' || p_target,
    jsonb_build_object('a', p_what, 'n', coalesce(t ->> 'n', ''), 'ph', coalesce(t ->> 'ph', ''), 'by', case when public.is_owner() then 'owner' else auth.uid()::text end, 'bn', bn, 'at', (extract(epoch from now()) * 1000)::bigint), now())
  on conflict (path) do update set data = excluded.data, updated_at = now();
end $$;
create or replace function public.approve_user(p_target text, p_ex bigint default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_owner() or public.has_ac('apr')) then raise exception 'not allowed'; end if;
  update public.docs set data = data || case when p_ex is null then jsonb_build_object('st','ok') else jsonb_build_object('st','ok','ex',p_ex) end, updated_at = now()
   where path = 'cr/users/' || p_target and data ->> 'st' = 'pending';
  if found then perform public.log_approval(p_target, 'approved'); end if;
end $$;
create or replace function public.reject_user(p_target text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_owner() or public.has_ac('apr')) then raise exception 'not allowed'; end if;
  perform public.log_approval(p_target, 'rejected');
  delete from public.docs where path = 'cr/users/' || p_target and data ->> 'st' = 'pending';
end $$;
grant execute on function public.approve_user(text, bigint), public.reject_user(text) to authenticated;

-- A "Captain" is an approved person whose phone number is in a contact, in a list the caller can see, that carries a tag equal to the caller's own name.
-- Callers may read the account record and call logs of their Captains, and nobody else's.
create or replace function public.is_captain(target text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ok() and target <> auth.uid()::text and exists (
    select 1
    from public.docs me, public.docs g, lateral jsonb_each(g.data -> 'ct') c
    where me.path = 'cr/users/' || target and me.data ->> 'st' = 'ok'
      and g.path like 'cr/g/%' and jsonb_typeof(g.data -> 'ct') = 'object'
      and exists (select 1 from unnest(string_to_array(lower(coalesce(c.value ->> 'tg', '')), ',')) t, public.docs cu
                  where cu.path = 'cr/users/' || auth.uid()::text
                    and regexp_replace(btrim(t), '\s+', ' ', 'g') = regexp_replace(btrim(lower(coalesce(cu.data ->> 'n', ''))), '\s+', ' ', 'g')
                    and btrim(t) <> '')
      and (g.data ->> 'all' = 'true' or (g.data -> 'to') ? auth.uid()::text)
      and length(regexp_replace(coalesce(me.data ->> 'ph', ''), '\D', '', 'g')) >= 10
      and right(regexp_replace(coalesce(c.value ->> 'p', ''), '\D', '', 'g'), 10)
        = right(regexp_replace(me.data ->> 'ph', '\D', '', 'g'), 10)
  )
$$;
grant execute on function public.is_captain(text) to authenticated;

alter table public.docs enable row level security;
drop policy if exists docs_select on public.docs;
drop policy if exists docs_insert on public.docs;
drop policy if exists docs_update on public.docs;
drop policy if exists docs_delete on public.docs;

-- This app has no SuperUsers. Remove the old SuperUser helpers and any SuperUser data left in the database.
drop function if exists public.group_has_mine(jsonb);
drop function if exists public.is_my_user(text);
drop function if exists public.is_su();
update public.docs set data = data - 'rl' - 'sp' where path like 'cr/users/%' and (data ? 'rl' or data ? 'sp');

-- Paths:  cr/users/<user id>      the person's account record (name, phone, pending or approved)
--         cr/g/<group id>         a group of contacts and the callers it is assigned to
--         cr/log/<date>/<user id> that person's calls and reports for the day
--         cr/policy/<user id>     when the person accepted the user policy (the owner sees it in the Users list)
--         cr/sent/<file id>       which contacts were sent that library file, when and by whom
--         cr/pdfs                 the owner's PDF library (title and public link of each PDF); every approved person can read it
--         cr/online/<user id>     the time the person's app last reported it was open (the owner sees a green dot)
-- Owner: everything. A person: their own account record, the groups assigned to them, and their own call log.
create policy docs_select on public.docs for select to authenticated using (
  public.is_owner()
  or path = 'cr/users/' || auth.uid()::text
  or path = 'cr/settings'
  or (path = 'cr/pdfs' and public.is_ok())
  or path = 'cr/policy/' || auth.uid()::text
  or (path like 'cr/sent/%' and public.is_ok())
  or (path = 'cr/online/' || auth.uid()::text and public.is_ok())
  or (public.has_view() and (path like 'cr/users/%' or path like 'cr/log/%' or path like 'cr/g/%' or path like 'cr/online/%'))
  or (public.has_ac('cats') and path = 'cr/cats')
  or path = 'cr/pay/' || auth.uid()::text
  or (public.is_ok() and (
        (path like 'cr/g/%' and (data ->> 'all' = 'true' or (data -> 'to') ? auth.uid()::text
           or (jsonb_typeof(data -> 'to') = 'array' and exists (select 1 from jsonb_array_elements_text(data -> 'to') t where public.is_captain(t)))))
     or (path like 'cr/log/%' and split_part(path, '/', 4) = auth.uid()::text)
     or (path like 'cr/users/%' and public.is_captain(split_part(path, '/', 3)))
     or (path like 'cr/log/%' and public.is_captain(split_part(path, '/', 4)))))
);
-- A new person can create only their own record, and only as pending.
create policy docs_insert on public.docs for insert to authenticated with check (
  public.is_owner()
  or (path = 'cr/users/' || auth.uid()::text and data ->> 'st' = 'pending' and not (data ? 'ex') and not (data ? 'ac'))
  or (path = 'cr/pay/' || auth.uid()::text and data ->> 'st' = 'pending')
  or (public.is_ok() and path like 'cr/log/%' and split_part(path, '/', 4) = auth.uid()::text)
  or (public.is_ok() and path = 'cr/online/' || auth.uid()::text)
  or path = 'cr/policy/' || auth.uid()::text
  or (public.is_ok() and path like 'cr/sent/%')
  or ((public.has_ac('cats') and path in ('cr/cats','cr/pdfs')) or (public.has_ac('pdf') and path = 'cr/pdfs'))
  or (public.has_cm() and path like 'cr/g/%')
);
create policy docs_update on public.docs for update to authenticated
  using (public.is_owner() or ((public.has_ac('cats') and path in ('cr/cats','cr/pdfs')) or (public.has_ac('pdf') and path = 'cr/pdfs')) or (public.has_cm() and path like 'cr/g/%') or (public.is_ok() and path like 'cr/log/%' and split_part(path, '/', 4) = auth.uid()::text) or (public.is_ok() and path = 'cr/online/' || auth.uid()::text) or path = 'cr/pay/' || auth.uid()::text or path = 'cr/policy/' || auth.uid()::text or (public.is_ok() and path like 'cr/sent/%'))
  with check (public.is_owner() or ((public.has_ac('cats') and path in ('cr/cats','cr/pdfs')) or (public.has_ac('pdf') and path = 'cr/pdfs')) or (public.has_cm() and path like 'cr/g/%') or (public.is_ok() and path like 'cr/log/%' and split_part(path, '/', 4) = auth.uid()::text) or (public.is_ok() and path = 'cr/online/' || auth.uid()::text) or (path = 'cr/pay/' || auth.uid()::text and data ->> 'st' = 'pending') or path = 'cr/policy/' || auth.uid()::text or (public.is_ok() and path like 'cr/sent/%'));
create policy docs_delete on public.docs for delete to authenticated using (public.is_owner() or ((public.has_ac('cats') and path in ('cr/cats','cr/pdfs')) or (public.has_ac('pdf') and path = 'cr/pdfs')) or (public.has_cm() and path like 'cr/g/%'));

-- Merge helper: nested objects merge, null removes a key
create or replace function public.jsonb_deep_merge(a jsonb, b jsonb) returns jsonb
language plpgsql immutable as $$
declare k text; v jsonb; r jsonb := coalesce(a, '{}'::jsonb);
begin
  for k, v in select key, value from jsonb_each(b) loop
    if v = 'null'::jsonb then
      r := r - k;
    elsif jsonb_typeof(v) = 'object' then
      r := jsonb_set(r, array[k], public.jsonb_deep_merge(case when jsonb_typeof(r -> k) = 'object' then r -> k else '{}'::jsonb end, v), true);
    else
      r := jsonb_set(r, array[k], v, true);
    end if;
  end loop;
  return r;
end $$;

create or replace function public.patch_doc(p_path text, p_patch jsonb) returns void
language plpgsql as $$
declare n int;
begin
  update public.docs set data = public.jsonb_deep_merge(data, p_patch), updated_at = now() where path = p_path;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'not_found'; end if;
end $$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant execute on function public.patch_doc(text, jsonb), public.is_owner(), public.is_ok() to authenticated;

-- Live updates
alter table public.docs replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;


-- PDF and image library: a public storage bucket. Only the owner can add, change or remove files; anyone with the link can open one.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pdfs', 'pdfs', true, 20971520, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 20971520, allowed_mime_types = array['application/pdf','image/jpeg','image/png','image/webp'];
drop policy if exists pdfs_owner_insert on storage.objects;
drop policy if exists pdfs_owner_update on storage.objects;
drop policy if exists pdfs_owner_delete on storage.objects;
create policy pdfs_owner_insert on storage.objects for insert to authenticated with check (bucket_id = 'pdfs' and (public.is_owner() or public.has_ac('cats') or public.has_ac('pdf')));
create policy pdfs_owner_update on storage.objects for update to authenticated using (bucket_id = 'pdfs' and (public.is_owner() or public.has_ac('cats') or public.has_ac('pdf')));
create policy pdfs_owner_delete on storage.objects for delete to authenticated using (bucket_id = 'pdfs' and (public.is_owner() or public.has_ac('cats') or public.has_ac('pdf')));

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
