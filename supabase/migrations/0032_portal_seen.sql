-- ポータルを開いた記録（生徒が、その日に一度でもポータルに来たか）
-- 1人1日1行。最初に開いた時刻・最後に開いた時刻・開いた回数だけを持つ（何を見たかは残さない）
create table if not exists portal_seen (
  person_id uuid not null references people(id) on delete cascade,
  day date not null,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  opens int not null default 1,
  primary key (person_id, day)
);
alter table portal_seen enable row level security;
-- 直接は読み書きさせない（下の関数と admin_overview だけ）

-- 生徒がポータルを開いた時に呼ぶ。本人の分だけ。10分以内の開き直しは回数に数えない
create or replace function public.note_seen()
returns void language plpgsql security definer set search_path = public, app as $$
declare d date := (now() at time zone 'Asia/Tokyo')::date;
begin
  if app.role() is distinct from 'student' or app.pid() is null then return; end if;
  insert into portal_seen (person_id, day) values (app.pid(), d)
  on conflict (person_id, day) do update
    set opens = portal_seen.opens + case when now() - portal_seen.last_at > interval '10 minutes' then 1 else 0 end,
        last_at = now();
end $$;
revoke all on function public.note_seen() from public, anon;
grant execute on function public.note_seen() to authenticated;

-- 管理画面：生徒ごとに「最後にポータルを開いた時刻」と、その週の日ごとの記録を足す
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
  return res;
end $$;
revoke all on function public.admin_overview(date) from public, anon;
grant execute on function public.admin_overview(date) to authenticated;
