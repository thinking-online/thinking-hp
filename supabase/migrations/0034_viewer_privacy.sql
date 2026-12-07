-- 見るだけのスタッフ（大学生スタッフなど）に、契約・お金・連絡先を見せない
-- 画面で隠すだけでなく、データベースから読めないようにする（塾長・先生＝is_manager だけが読める）

-- 1. 生徒：プラン・支払い方法・終わる日・やめた理由・メモなどの列は、ポータル・管理画面から直接は読めない
--    （管理画面は admin_overview 経由。塾長・先生にだけ入れて返す）
revoke select on students from authenticated;
grant select (person_id, code, grade, track, status, start_date, enrolled_at, left_at, teacher_id, course, subjects,
              pen_name, sheet_url, beta, membership, room_until) on students to authenticated;

-- 2. 人：メールアドレス・電話番号・LINEのIDは、直接は読めない
revoke select on people from authenticated;
grant select (id, kind, name, name_kana, created_at, updated_at) on people to authenticated;

-- 3. 入塾の申し込み（住所・保護者などの答え）は、本人・保護者と、塾長・先生だけ
drop policy if exists see on applications;
create policy see on applications for select to authenticated
  using ((app.role() in ('student', 'parent') and app.can_see(student_id)) or app.is_manager());

-- 4. 生徒の Zoom の専用リンクは、本人と、塾長・先生だけ
drop policy if exists see on zoom_links;
create policy see on zoom_links for select to authenticated
  using ((app.role() = 'student' and student_id = app.pid()) or app.is_manager());

-- 5. 管理画面のまとめ：見るだけの人には、契約・お金・メモを抜いて返す
create or replace function public.admin_overview(p_mon date)
returns jsonb language plpgsql stable security definer set search_path = public, app as $$
declare res jsonb; t0 timestamptz := (p_mon::timestamp at time zone 'Asia/Tokyo'); t1 timestamptz := ((p_mon + 7)::timestamp at time zone 'Asia/Tokyo');
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  select jsonb_build_object(
    'now', now(),
    'students', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.person_id, 'code', s.code, 'name', p.name, 'kana', p.name_kana, 'grade', s.grade, 'track', s.track,
        'status', s.status, 'course', s.course, 'subjects', s.subjects, 'pen', s.pen_name, 'beta', s.beta,
        'start', s.start_date, 'enrolled', s.enrolled_at, 'end', s.end_date, 'plan', s.plan, 'pay', s.pay_method,
        'sheet', s.sheet_url, 'line', p.line_user_id is not null,
        'member', s.membership, 'until', s.room_until, 'memo', s.memo,
        'targets', (select coalesce(jsonb_agg(jsonb_build_object('u', t.university, 'f', t.faculty, 'd', t.exam_date) order by t.rank), '[]'::jsonb) from targets t where t.student_id = s.person_id),
        'last_room', (select max(r.joined_at) from room_sessions r where r.student_id = s.person_id and r.source <> 'sample'),
        'last_quiz', (select max(q.day) from quiz_scores q where q.student_id = s.person_id and q.source <> 'sample'),
        'last_seen', (select max(v.last_at) from portal_seen v where v.person_id = s.person_id)
      ) order by s.code), '[]'::jsonb)
      from students s join people p on p.id = s.person_id where s.status = 'enrolled'),
    'seen', (select coalesce(jsonb_agg(jsonb_build_array(v.person_id, v.day, v.first_at, v.last_at, v.opens) order by v.day), '[]'::jsonb)
      from portal_seen v where v.day between p_mon and p_mon + 6),
    'seen_since', (select min(day) from portal_seen),
    'quiz', (select coalesce(jsonb_agg(jsonb_build_array(q.student_id, q.day, q.subject, q.pct, q.source) order by q.day), '[]'::jsonb)
      from quiz_scores q where q.source <> 'sample' and q.day > p_mon + 6 - 70 and q.day <= p_mon + 6),
    'room', (select coalesce(jsonb_agg(jsonb_build_array(r.student_id, r.joined_at, r.left_at, r.display_name) order by r.joined_at), '[]'::jsonb)
      from room_sessions r left join students s on s.person_id = r.student_id
      where r.source not in ('sample', 'legacy') and r.joined_at >= t0 and r.joined_at < t1 and coalesce(s.beta, false) = false),
    'open_meetings', (select coalesce(jsonb_agg(m.meeting_uuid), '[]'::jsonb) from room_meetings m where m.ended_at is null and m.started_at > now() - interval '16 hours'),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_array(t.student_id, t.day, t.n, t.d)), '[]'::jsonb) from (
        select student_id, day, count(*) n, count(done_at) d from tasks
         where day between p_mon and p_mon + 6 and not mine group by 1, 2) t),
    'quiz_open', (select stage from features where key = 'quizform'),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('token', i.token, 'name', i.name, 'grade', i.grade, 'memo', i.memo, 'until', i.room_until,
        'created', i.created_at, 'expires', i.expires_at) order by i.created_at desc), '[]'::jsonb)
      from member_invites i where app.is_manager() and i.used_at is null and i.revoked_at is null and i.expires_at > now() - interval '7 days'),
    'manager', app.is_manager()
  ) into res;
  -- 塾長・先生でない人（見るだけのスタッフ）には、契約・お金・メモを渡さない
  if not app.is_manager() then
    res := jsonb_set(res, '{students}', (select coalesce(jsonb_agg(x - 'plan' - 'pay' - 'end' - 'memo'), '[]'::jsonb) from jsonb_array_elements(res->'students') x));
  end if;
  return res;
end $$;
revoke all on function public.admin_overview(date) from public, anon;
grant execute on function public.admin_overview(date) to authenticated;
