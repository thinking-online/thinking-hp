-- =====================================================================
-- 自習室だけ使う人（ほかのプランの人・特別に自習室を使ってよい人）
--   students.membership … full（塾生：やること・小テストあり）/ room（自習室だけ）
--   students.room_until … 使える最後の日。null は無期限。過ぎたらログインと Zoom の登録が止まる
--   students.memo       … 先生用のメモ（どのプランか・なぜ特別に使えるのか）
--   member_invites      … 招待リンク（/app/?join=…）。1回だけ使える・リンクの期限は14日。
--                         開いた人の LINE が、そのまま自習室だけの人として登録される
--   自習室だけの人は course を持たないので、やることは作られない。
--   「〇人が自習中」・自習室のランキングには塾生と同じく入る
-- =====================================================================

alter table students add column if not exists membership text not null default 'full' check (membership in ('full', 'room'));
alter table students add column if not exists room_until date;
alter table students add column if not exists memo text;
comment on column students.membership is 'full＝塾生 / room＝自習室だけ（招待リンクから登録）';
comment on column students.room_until is '使える最後の日（日本時間）。null は無期限';

create table if not exists member_invites (
  token       text primary key,
  name        text not null,                       -- 登録の時の名前
  grade       text not null default '未設定',
  kind        text not null default 'room' check (kind in ('room')),
  memo        text,
  room_until  date,
  created_by  uuid references people(id) on delete set null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,                -- リンクを開ける期限
  used_at     timestamptz,
  used_by     uuid references people(id) on delete set null,
  revoked_at  timestamptz
);
alter table member_invites enable row level security;
alter table member_invites force row level security;
revoke all on member_invites from anon, authenticated;
grant select on member_invites to authenticated;
grant all on member_invites to service_role;
create policy see on member_invites for select to authenticated using (app.is_manager());

-- 招待リンクを作る（塾長・先生）。リンクの期限は14日
create or replace function public.admin_invite_create(p_name text, p_grade text, p_memo text, p_until date)
returns jsonb language plpgsql security definer set search_path = public, app as $$
declare tok text; r member_invites;
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  if coalesce(btrim(p_name), '') = '' or length(p_name) > 40 then raise exception 'bad_name'; end if;
  if p_until is not null and p_until < (now() at time zone 'Asia/Tokyo')::date then raise exception 'bad_until'; end if;
  tok := substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 40);
  insert into member_invites (token, name, grade, memo, room_until, created_by, expires_at)
  values (tok, btrim(p_name), coalesce(nullif(btrim(p_grade), ''), '未設定'), nullif(btrim(coalesce(p_memo, '')), ''), p_until, app.pid(), now() + interval '14 days')
  returning * into r;
  insert into audit_log (actor, action, target, detail) values (app.pid(), 'invite_create', null, jsonb_build_object('name', r.name, 'until', r.room_until));
  return jsonb_build_object('token', r.token, 'expires_at', r.expires_at);
end $$;
revoke all on function public.admin_invite_create(text, text, text, date) from public, anon;
grant execute on function public.admin_invite_create(text, text, text, date) to authenticated;

-- まだ使われていない招待を取り消す
create or replace function public.admin_invite_revoke(p_token text)
returns boolean language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  update member_invites set revoked_at = now() where token = p_token and used_at is null and revoked_at is null;
  return found;
end $$;
revoke all on function public.admin_invite_revoke(text) from public, anon;
grant execute on function public.admin_invite_revoke(text) to authenticated;

-- 自習室だけの人の期限・メモを変える。p_stop＝true で利用を止める（退塾と同じ扱い）
create or replace function public.admin_set_member(p_student uuid, p_until date, p_memo text, p_stop boolean default false)
returns jsonb language plpgsql security definer set search_path = public, app as $$
declare s students;
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  update students set room_until = p_until, memo = nullif(btrim(coalesce(p_memo, '')), ''),
         status = case when p_stop then 'left' else status end,
         left_at = case when p_stop then now() else left_at end,
         leave_reason = case when p_stop then '自習室の利用を終了' else leave_reason end
   where person_id = p_student and membership = 'room' returning * into s;
  if not found then raise exception 'not_room_member'; end if;
  insert into audit_log (actor, action, target, detail) values (app.pid(), case when p_stop then 'member_stop' else 'member_set' end, p_student, jsonb_build_object('until', p_until, 'memo', s.memo));
  return jsonb_build_object('until', s.room_until, 'memo', s.memo, 'status', s.status);
end $$;
revoke all on function public.admin_set_member(uuid, date, text, boolean) from public, anon;
grant execute on function public.admin_set_member(uuid, date, text, boolean) to authenticated;

-- 管理画面のデータに、種類・期限・メモと、招待の一覧を足す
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
