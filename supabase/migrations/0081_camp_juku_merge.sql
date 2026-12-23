-- 自分の LINE でも合宿に申し込んでいた塾生を1人にまとめる（2026/12/23 塾長：塾生の方を正として）。
--   camp_juku_days() … 塾のリンクで入った時間に、まとめる前に W番号のリンクで入った時間も足す（重なりは二重に数えない）
-- まとめるのは、本人が塾生ポータルから参加した時（netlify/lib/juku.mjs の claim）。塾生が1人もいない間、camp_source の結果は変わらない。
create or replace function public.camp_juku_days(p_from timestamptz, p_to timestamptz, p_member uuid default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with who as materialized (
    select c.member_id, i.person_id from camp_members c join ippan_members i on i.id = c.member_id
     where c.juku and i.person_id is not null and case when p_member is null then not c.mihon else c.member_id = p_member end
  ), raw as (
    select r.member_id, greatest(r.joined_at, p_from) a,
           least(coalesce(r.left_at,
                   case when m.ended_at is null and r.joined_at > now() - interval '16 hours' then now() else r.joined_at end),
                 p_to, now()) b
      from (select w.member_id, r.meeting_uuid, r.joined_at, r.left_at, r.source from who w join room_sessions r on r.student_id = w.person_id
            union all
            select w.member_id, r.meeting_uuid, r.joined_at, r.left_at, r.source from who w join camp_links l on l.member_id = w.member_id
              join room_sessions r on r.registrant_id = l.registrant_id and r.student_id is null) r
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
