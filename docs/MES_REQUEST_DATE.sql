-- Lets the free time link page see the date a meeting request was made, so it can open 5 days from that date.
-- Contact Reporter project: SQL Editor -> New query -> paste all of this -> Run. No record or access rule changes.

create or replace function public.mes_link_get(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare l jsonb; q jsonb; r text;
begin
  if length(coalesce(p_token,'')) <> 32 then return null; end if;
  select data into l from public.docs where path = 'cr/mesl/' || p_token;
  if l is null or (l ->> 'at')::numeric < (extract(epoch from now()) - 14*86400) * 1000 then return null; end if;
  select data into q from public.docs where path = 'cr/mes/' || (l ->> 'sid') || '/' || (l ->> 'rid');
  r := l ->> 'r';
  if q is null or q ->> 'st' = 'cancel' or (r in ('m','c') and q ->> 'st' <> 'wait') or (r = 'd' and q ->> 'st' = 'done') then return null; end if;
  return jsonb_build_object('role', r, 'name', case when r = 'c' then q -> 'c' ->> 'n' else q -> 'm' ->> 'n' end,
    'member', q -> 'm' ->> 'n', 'coord', q -> 'c' ->> 'n', 'dates', q -> 'dates', 'times', q -> 'times', 'at', q -> 'at');
end $$;
