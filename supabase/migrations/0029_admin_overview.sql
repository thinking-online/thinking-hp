-- 管理画面（先生用・PC）で使うデータを、1回でまとめて返す。先生だけ
-- p_mon：見る週の月曜。小テストは、その週の日曜（p_mon+6）までの10週分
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
        'targets', (select coalesce(jsonb_agg(jsonb_build_object('u', t.university, 'f', t.faculty, 'd', t.exam_date) order by t.rank), '[]'::jsonb) from targets t where t.student_id = s.person_id),
        'last_room', (select max(r.joined_at) from room_sessions r where r.student_id = s.person_id and r.source <> 'sample'),
        'last_quiz', (select max(q.day) from quiz_scores q where q.student_id = s.person_id and q.source <> 'sample')
      ) order by s.code), '[]'::jsonb)
      from students s join people p on p.id = s.person_id where s.status = 'enrolled'),
    'quiz', (select coalesce(jsonb_agg(jsonb_build_array(q.student_id, q.day, q.subject, q.pct, q.source) order by q.day), '[]'::jsonb)
      from quiz_scores q where q.source <> 'sample' and q.day > p_mon + 6 - 70 and q.day <= p_mon + 6),
    'room', (select coalesce(jsonb_agg(jsonb_build_array(r.student_id, r.joined_at, r.left_at, r.display_name) order by r.joined_at), '[]'::jsonb)
      from room_sessions r left join students s on s.person_id = r.student_id
      where r.source not in ('sample', 'legacy') and r.joined_at >= t0 and r.joined_at < t1 and coalesce(s.beta, false) = false),
    'open_meetings', (select coalesce(jsonb_agg(m.meeting_uuid), '[]'::jsonb) from room_meetings m where m.ended_at is null and m.started_at > now() - interval '16 hours'),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_array(t.student_id, t.day, t.n, t.d)), '[]'::jsonb) from (
        select student_id, day, count(*) n, count(done_at) d from tasks
         where day between p_mon and p_mon + 6 and not mine group by 1, 2) t),
    'quiz_open', (select stage from features where key = 'quizform')
  ) into res;
  return res;
end $$;
revoke all on function public.admin_overview(date) from public, anon;
grant execute on function public.admin_overview(date) to authenticated;

-- 受講科目を変える（先生だけ）。null＝全部。変えたら、今日からのやることを作り直す
create or replace function public.admin_set_subjects(p_student uuid, p_subjects text[])
returns text[] language plpgsql security definer set search_path = public, app as $$
declare ok_subj text[] := array['英単語','英熟語','英文法','古文単語','古文法','現代文読解','日本史','世界史','地理','政経','数学1A','数学2B'];
  today date := (now() at time zone 'Asia/Tokyo')::date; v text[];
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  if p_subjects is not null and not (p_subjects <@ ok_subj) then raise exception 'bad_subject'; end if;
  update students set subjects = p_subjects where person_id = p_student returning subjects into v;
  if not found then raise exception 'not_student'; end if;
  insert into audit_log (actor, action, target, detail) values (app.pid(), 'set_subjects', p_student, jsonb_build_object('subjects', p_subjects));
  perform make_tasks(today, today + 13);
  return v;
end $$;
revoke all on function public.admin_set_subjects(uuid, text[]) from public, anon;
grant execute on function public.admin_set_subjects(uuid, text[]) to authenticated;
