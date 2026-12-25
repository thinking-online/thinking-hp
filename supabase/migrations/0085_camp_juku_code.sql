-- ★ まだデータベースに入れていない（2026/12/25）。入れたら、この行を消す。
-- 冬合宿と塾生を1人にまとめた人の時間が、合宿の画面から消えるのを直す（2026/12/25。塾生からの声）。
--   会議が終わると、入室の記録は Zoom のレポートで置きかわり、登録番号（registrant_id）が空になる。0081 は登録番号だけで W番号の時間を探していたので、
--   塾のリンクの時間（か、開いている会議の時間）が少しでもあると、まとめる前の時間が数に入らなかった。名前の先頭の W番号でも合わせる（camp_days と同じ決まり）。
--   表・本人の記録は変えない。まとめた塾生がいない時の結果は、前と同じ。
create or replace function public.camp_juku_days(p_from timestamptz, p_to timestamptz, p_member uuid default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with who as materialized (
    select c.member_id, c.code, i.person_id from camp_members c join ippan_members i on i.id = c.member_id
     where c.juku and i.person_id is not null and case when p_member is null then not c.mihon else c.member_id = p_member end
  ), raw as (
    select r.member_id, greatest(r.joined_at, p_from) a,
           least(coalesce(r.left_at,
                   case when m.ended_at is null and r.joined_at > now() - interval '16 hours' then now() else r.joined_at end),
                 p_to, now()) b
      from (select w.member_id, r.meeting_uuid, r.joined_at, r.left_at, r.source from who w join room_sessions r on r.student_id = w.person_id
            union all
            select w.member_id, r.meeting_uuid, r.joined_at, r.left_at, r.source from who w join room_sessions r on r.student_id is null
              and r.joined_at < p_to and r.joined_at > p_from - interval '1 day'
              and (w.code = upper(substring(btrim(coalesce(r.display_name, '')) from '^([Ww][0-9]{5})'))
                   or exists (select 1 from camp_links l where l.member_id = w.member_id and l.registrant_id = r.registrant_id))) r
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
