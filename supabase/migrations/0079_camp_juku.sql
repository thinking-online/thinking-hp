-- =====================================================================
-- 塾生が、塾生ポータルから冬休み合宿の画面へ切りかえて使う（2026/12/23 塾長）。はじめは見本の生徒（students.beta）だけ。
--   camp_members.juku  … 塾生として入った人（申込の画面を通らない・計画の印刷は無料・W番号の専用リンクは作らない＝いつもの塾のリンクで入る）
--   camp_members.mihon … 見本。本人の画面には出るが、本物のランキング・人数・都道府県・東西には1人も数えない
--   camp_juku_days()   … 塾生の自習の分（塾のリンクで入った記録 room_sessions.student_id から。数え方は camp_days と同じ：重なりは二重に数えない・日本時間の日で分ける）
--   camp_source()      … 見本を外し、塾生の分の時間を足す（塾生・見本が1人もいない時の結果は、前と同じ）
--   camp_unlinked()    … 塾生には、2本目の Zoom のリンクを作らない
--   features fuyu・jkouza … 冬合宿への切りかえ・講座のメニュー（beta＝見本の生徒だけ。全員に出すのは塾長の指示の後）
-- 足すだけ・何度流しても壊れない。people・students・ログインには触らない。
-- =====================================================================
alter table public.camp_members add column if not exists juku boolean not null default false;
alter table public.camp_members add column if not exists mihon boolean not null default false;

-- p_member を渡すと、その人だけ（見本もふくむ）。渡さない時は、見本をのぞく塾生の全員。{ member_id: { 日付: 分 } }
create or replace function public.camp_juku_days(p_from timestamptz, p_to timestamptz, p_member uuid default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with who as materialized (
    select c.member_id, i.person_id from camp_members c join ippan_members i on i.id = c.member_id
     where c.juku and i.person_id is not null and case when p_member is null then not c.mihon else c.member_id = p_member end
  ), raw as (
    select w.member_id, greatest(r.joined_at, p_from) a,
           least(coalesce(r.left_at,
                   case when m.ended_at is null and r.joined_at > now() - interval '16 hours' then now() else r.joined_at end),
                 p_to, now()) b
      from who w join room_sessions r on r.student_id = w.person_id
      left join room_meetings m on m.meeting_uuid = r.meeting_uuid
     where r.source in ('webhook', 'report')
       and r.joined_at < p_to and r.joined_at > p_from - interval '1 day' and coalesce(r.left_at, now()) > p_from
  ), iv as (select * from raw where b > a),
  o as (select member_id, a, b, max(b) over (partition by member_id order by a, b rows between unbounded preceding and 1 preceding) pe from iv),
  g as (select member_id, a, b, sum(case when pe is null or a > pe then 1 else 0 end) over (partition by member_id order by a, b) grp from o),
  mg as (select member_id, min(a) a, max(b) b from g group by member_id, grp),
  d as (
    select mg.member_id, dd::date as dday,
           greatest(mg.a, (dd::date)::timestamp at time zone 'Asia/Tokyo') a2,
           least(mg.b, (dd::date + 1)::timestamp at time zone 'Asia/Tokyo') b2
      from mg, generate_series((mg.a at time zone 'Asia/Tokyo')::date, (mg.b at time zone 'Asia/Tokyo')::date, interval '1 day') dd
  ), t as (select member_id, dday, round(sum(extract(epoch from b2 - a2)) / 60)::int minutes from d where b2 > a2 group by 1, 2)
  select coalesce(jsonb_object_agg(member_id, x), '{}'::jsonb) from (select member_id, jsonb_object_agg(dday, minutes) x from t group by 1) q
$$;

create or replace function public.camp_source(p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'members', (select coalesce(jsonb_agg(jsonb_build_object('id', member_id, 'pen', pen_name, 'lv', level, 'pref', pref, 'ref', ref_by) order by created_at, member_id), '[]'::jsonb) from camp_members where not mihon),
    'days', camp_days_all(p_from, p_to) || camp_juku_days(p_from, p_to),
    'marks', (select coalesce(jsonb_object_agg(member_id, x), '{}'::jsonb) from (select member_id, jsonb_object_agg(mission, jsonb_build_object('status', status, 'hours', value->'hours')) x from camp_marks group by 1) t),
    'words', (select coalesce(jsonb_object_agg(member_id, n), '{}'::jsonb) from (select w.member_id, sum(mastered) n from word_books w join camp_members using (member_id) group by 1) t),
    'live', camp_live(),
    'cfg', (select value from settings where key = 'camp'))
$$;

create or replace function public.camp_unlinked(p_limit int default 200)
returns table (member_id uuid, code text, given_name text, meeting_id bigint) language sql stable security definer set search_path = public as $$
  select m.member_id, m.code, m.given_name, r.meeting_id from zoom_rooms r cross join camp_members m
   where r.active and r.last_day >= (now() at time zone 'Asia/Tokyo')::date and not m.juku
     and not exists (select 1 from camp_links l where l.member_id = m.member_id and l.meeting_id = r.meeting_id)
   order by r.first_day, m.created_at limit least(p_limit, 900)
$$;

insert into public.features (key, label, note, stage) values
  ('fuyu', '冬合宿への切りかえ', 'ホームの冬合宿の入口（12/23〜1/6）。見本の生徒は、本物のランキングに数えない', 'beta'),
  ('jkouza', '講座（古典・数学・理科・社会・中学生）', 'ホームの「講座」。塾生に開く講座は settings の juku_kouza', 'beta')
on conflict (key) do nothing;

revoke all on function public.camp_juku_days(timestamptz, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.camp_juku_days(timestamptz, timestamptz, uuid) to service_role;
