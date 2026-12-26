-- =====================================================================
-- 自習室に「入ろうとしたのに入れていない人」に、こちらで気づくための記録（2026/12/26 塾長）。足すだけ。
--   room_tries … 合宿の人が「自習室に入る」を押した（push）・自分専用のリンクを開いた（go）・リンクを作り直した（new）・「入れない時は」を開いた（help）
--   room_stuck(時間) … その間に入ろうとして、まだ1回も入れていない人（押してから5分以上）。名前は返さない（番号だけ）
-- 読み書きは受け口だけ。
-- =====================================================================
create table if not exists public.room_tries (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.ippan_members(id) on delete cascade,
  kind text not null check (kind in ('push', 'go', 'new', 'help')),
  dev text,
  at timestamptz not null default now()
);
create index if not exists room_tries_member on public.room_tries (member_id, at desc);
alter table public.room_tries enable row level security;
revoke all on public.room_tries from anon, authenticated;

create or replace function public.room_stuck(p_hours int default 48, p_member uuid default null)
returns table (member_id uuid, code text, tries int, last_kind text, dev text, last_at timestamptz, ever boolean)
language sql stable security definer set search_path = public as $$
  with t as (
    select t.member_id, count(*) filter (where t.kind in ('push', 'go'))::int tries, max(t.at) last_at, min(t.at) filter (where t.kind in ('push', 'go')) first_at,
           (array_agg(t.kind order by t.at desc))[1] last_kind, (array_agg(t.dev order by t.at desc) filter (where t.dev is not null))[1] dev
      from room_tries t where t.at > now() - make_interval(hours => p_hours) and (p_member is null or t.member_id = p_member) group by 1
  ), s as (
    select c.member_id, c.code, (select max(r.joined_at) from room_sessions r where r.source in ('webhook', 'report')
             and (r.registrant_id in (select l.registrant_id from camp_links l where l.member_id = c.member_id) or upper(left(btrim(r.display_name), 6)) = c.code)) seen
      from camp_members c where c.member_id in (select t.member_id from t) and not c.juku and not c.mihon
  )
  select t.member_id, s.code, t.tries, t.last_kind, t.dev, t.last_at, s.seen is not null from t join s using (member_id)
   where t.tries > 0 and t.first_at < now() - interval '5 minutes' and (s.seen is null or s.seen < t.first_at - interval '2 minutes')
   order by t.last_at desc
$$;
revoke all on function public.room_stuck(int, uuid) from public, anon, authenticated;
grant execute on function public.room_stuck(int, uuid) to service_role;
