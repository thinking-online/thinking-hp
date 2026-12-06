-- =====================================================================
-- 小テスト：範囲表・攻略マップ・ランキング ／ 自分で足すやること
--   quiz_schedule … 小テストスケジュール（縦型）を写した物。日付 × 科目 → 範囲・教材
--   quiz_rank()   … 週ごとの小テストのランキング（ペンネームだけ出す）
--   tasks.mine    … 生徒が自分で足したやること（計画の自動更新は触らない）
-- =====================================================================

create table quiz_schedule (
  day       date not null,          -- 小テストの日（日曜）
  subject   text not null,
  range     text not null,          -- 標準｜1〜100 など
  material  text,                   -- 教材（URL が改行で並ぶ／本の名前／空）
  primary key (day, subject)
);
alter table quiz_schedule enable row level security;
revoke all on quiz_schedule from anon, authenticated;
grant select on quiz_schedule to authenticated;
grant all on quiz_schedule to service_role;
create policy see on quiz_schedule for select to authenticated using (true);

alter table tasks add column mine boolean not null default false;
comment on column tasks.mine is '生徒が自分で足したやること';

-- ---------------------------------------------------------------------
-- ランキング：いちばん新しい「5人以上が受けた週」で、得点率の平均の順位
--   週は日曜はじまり（月曜以降に受けた人も、その週の小テストとして数える）
--   科目ごとに1回目の点だけ。総合は 3科目以上受けた人だけ（1科目だけの満点が上に来ないように）
--   学年でしぼれる（p_grade）。見せるのはペンネーム・学年・平均だけ。自分（または先生が見ている生徒）の順位も返す
-- ---------------------------------------------------------------------
drop function if exists quiz_rank(uuid, text);
create or replace function quiz_rank(p_student uuid, p_subject text default null, p_grade text default null)
returns jsonb language plpgsql stable security definer set search_path = public, app as $$
declare w date; res jsonb; need int := case when p_subject is null then 3 else 1 end;
begin
  if p_student is null or not app.can_see(p_student) then return null; end if;
  select x.wk into w from (
    select q.day - extract(dow from q.day)::int wk, count(distinct q.student_id) n
      from quiz_scores q
     where (p_subject is null or q.subject = p_subject) and q.pct is not null
       and q.day > (now() at time zone 'Asia/Tokyo')::date - 60
     group by 1) x
   where x.n >= 5 order by x.wk desc limit 1;
  if w is null then return null; end if;
  with f as (   -- 科目ごとに、その週の1回目の点だけ（再テストは順位に入れない）
    select distinct on (q.student_id, q.day - extract(dow from q.day)::int, q.subject)
           q.student_id, q.day - extract(dow from q.day)::int wk, q.pct
      from quiz_scores q join students st on st.person_id = q.student_id and st.status = 'enrolled'
     where (p_subject is null or q.subject = p_subject) and q.pct is not null
       and (p_grade is null or st.grade = p_grade)
       and q.day >= w - 7 and q.day < w + 7
     order by q.student_id, q.day - extract(dow from q.day)::int, q.subject, q.day),
  s as (select student_id, wk, avg(pct) a, count(*) c from f group by 1, 2 having count(*) >= need),
  r as (select s.*, rank() over (partition by wk order by round(a, 1) desc) rk, count(*) over (partition by wk) n from s)
  select jsonb_build_object(
    'week', w,
    'total', (select count(*) from r where wk = w),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('rk', r.rk, 'pen', coalesce(st.pen_name, 'THINKING生'), 'g', coalesce(st.grade, ''), 'avg', round(r.a, 1), 'me', r.student_id = p_student) order by r.rk, st.pen_name), '[]'::jsonb)
              from r join students st on st.person_id = r.student_id where r.wk = w and r.rk <= 10),
    'me', (select jsonb_build_object('rk', r.rk, 'avg', round(r.a, 1), 'c', r.c, 'pen', coalesce(st.pen_name, ''), 'g', coalesce(st.grade, '')) from r join students st on st.person_id = r.student_id where r.wk = w and r.student_id = p_student),
    'prev', (select r.rk from r where r.wk = w - 7 and r.student_id = p_student),
    'grade', (select grade from students where person_id = p_student),
    'need', need)
  into res;
  return res;
end $$;
revoke all on function quiz_rank(uuid, text, text) from public, anon;
grant execute on function quiz_rank(uuid, text, text) to authenticated;
