-- Category contacts form: run once in Supabase (SQL Editor -> New query -> paste all -> Run).
-- Safe to run again.

-- 1. A secret code that goes inside the form link. Only the owner can read it.
create table if not exists public.form_secret (id int primary key default 1, k text not null);
alter table public.form_secret enable row level security;
drop policy if exists form_secret_owner on public.form_secret;
create policy form_secret_owner on public.form_secret for all to authenticated using (public.is_owner()) with check (public.is_owner());
grant select, insert, update, delete on public.form_secret to authenticated;

-- 2. The replies that people send back. Only the owner can read or delete them.
create table if not exists public.cat_forms (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  name text not null,
  data jsonb not null
);
alter table public.cat_forms enable row level security;
drop policy if exists cat_forms_owner_select on public.cat_forms;
drop policy if exists cat_forms_owner_delete on public.cat_forms;
create policy cat_forms_owner_select on public.cat_forms for select to authenticated using (public.is_owner());
create policy cat_forms_owner_delete on public.cat_forms for delete to authenticated using (public.is_owner());
grant select, delete on public.cat_forms to authenticated;

-- 3. The only thing anyone without a login can do: send a reply, and only with the right secret code.
create or replace function public.submit_cat_form(p_key text, p_name text, p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.form_secret where k = p_key) then raise exception 'bad_key'; end if;
  if p_name is null or length(btrim(p_name)) < 1 or length(p_name) > 80 then raise exception 'bad_name'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'array' or jsonb_array_length(p_data) > 30 or length(p_data::text) > 120000 then raise exception 'too_big'; end if;
  if (select count(*) from public.cat_forms where at > now() - interval '1 hour') >= 100 then raise exception 'busy'; end if;
  insert into public.cat_forms (name, data) values (btrim(p_name), p_data);
end $$;
revoke all on function public.submit_cat_form(text, text, jsonb) from public;
grant execute on function public.submit_cat_form(text, text, jsonb) to anon, authenticated;

-- 4. (Short link) The form now reads its category list from the server, so the link only carries a short code.
alter table public.form_secret add column if not exists cats jsonb;
create or replace function public.get_cat_form(p_key text) returns jsonb
language sql stable security definer set search_path = public as $$
  select cats from public.form_secret where k = p_key limit 1
$$;
revoke all on function public.get_cat_form(text) from public;
grant execute on function public.get_cat_form(text) to anon, authenticated;
