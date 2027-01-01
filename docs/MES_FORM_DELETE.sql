-- MES: lets the Owner or the chapter's MES Coordinator delete forms from "Forms Received Back".
-- Run once in the Contact Reporter Supabase project, after MES_FORM_LINKS.sql:
-- SQL Editor -> New query -> paste all of this -> Run. It only adds one function. No existing rule or record changes by running it.

create or replace function public.mf_del(p_sid text, p_docs text[]) returns int
language plpgsql security definer set search_path = public as $$
declare ids text[]; n int;
begin
  if not public.mf_may(p_sid) then raise exception 'not allowed'; end if;
  /* only forms that belong to this chapter */
  select array_agg(distinct data ->> 'doc') into ids from public.docs
    where path like 'cr/mfl/%' and data ->> 'sid' = p_sid and data ->> 'doc' = any(p_docs);
  if ids is null then return 0; end if;
  delete from public.docs where path like 'cr/mfl/%' and data ->> 'sid' = p_sid and data ->> 'doc' = any(ids);
  delete from public.docs where path in (select 'cr/mfa/' || x from unnest(ids) x);
  n := array_length(ids, 1);
  return n;
end $$;

revoke all on function public.mf_del(text, text[]) from public;
grant execute on function public.mf_del(text, text[]) to authenticated;
