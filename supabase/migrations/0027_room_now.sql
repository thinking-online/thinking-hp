-- =====================================================================
-- 自習室の「いま○人が自習中」（生徒・先生がポータルで読む）
--   n      いま入室中の生徒（自分と見本の生徒は数えない。同じ生徒は1人）
--   names  そのうちペンネームがある人のペンネーム（新しく入った順に5人まで）。本名は出さない
--   coach  スタッフ（Zoom の名前が「THINKINGコーチ」）が入室中か
--   today  今日来た生徒の数（自分も含む・見本の生徒は数えない）
-- 入室中＝退室の記録がなく、その会議の回がまだ終わっていない、16時間以内に入った行
-- =====================================================================
create or replace function room_now()
returns jsonb language sql stable security definer set search_path = public, app as $$
  with live as (
    select r.student_id, r.display_name, r.joined_at
      from room_sessions r
      join room_meetings m on m.meeting_uuid = r.meeting_uuid and m.ended_at is null
     where r.left_at is null and r.source in ('webhook', 'report')
       and r.joined_at > now() - interval '16 hours'
  ), kids as (
    select s.person_id, nullif(btrim(s.pen_name), '') pen, max(l.joined_at) at
      from live l join students s on s.person_id = l.student_id
     where not s.beta and s.person_id is distinct from app.pid()
     group by 1, 2
  )
  select jsonb_build_object(
    'n', (select count(*) from kids),
    'names', coalesce((select jsonb_agg(pen order by at desc) from (select pen, at from kids where pen is not null order by at desc limit 5) x), '[]'::jsonb),
    'coach', exists (select 1 from live where student_id is null and display_name like '%THINKINGコーチ%'),
    'today', (select count(distinct r.student_id) from room_sessions r join students s on s.person_id = r.student_id
               where not s.beta and r.source in ('webhook', 'report')
                 and r.joined_at >= ((now() at time zone 'Asia/Tokyo')::date::timestamp at time zone 'Asia/Tokyo'))
  )
  where app.role() in ('student', 'staff')
$$;
revoke all on function room_now() from public, anon;
grant execute on function room_now() to authenticated;
