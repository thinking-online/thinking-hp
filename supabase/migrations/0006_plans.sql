-- =====================================================================
-- 日割り（コースごとの週の計画）をデータベースに置く
--   シートは「先生が書く場所」。ポータルはシートを一切読まず、ここだけを読む
--   - plan_weeks … その週の小テストの範囲と教材（科目ごと）
--   - plan_days  … 毎日のやること（科目ごと）
--   - make_tasks … 計画から、在籍している生徒それぞれの「やること」（tasks）を作る
--                  何回流しても同じ結果。済んだ印は消さない
-- 書き込みはすべてサーバー（service_role）だけ
-- =====================================================================

create table plan_weeks (
  course      text not null,                 -- 既存(文系) / 文系 / 理系 / 高1高2 など
  week_start  date not null,                 -- その週の月曜
  set_label   text,                          -- 既存03 / 12 / 休み1
  test_day    date,                          -- 小テストの日（ふつうは日曜）
  subject     text not null,
  test_range  text,                          -- 小テストの範囲
  pdfs        text[] not null default '{}',  -- 教材のPDF
  pdf_kinds   text[] not null default '{}',  -- それぞれの種類（範囲 / 問題 / 解答）
  sort        int not null default 0,
  primary key (course, week_start, subject)
);
comment on table plan_weeks is 'コースごと・週ごとの、小テストの範囲と教材。日割りシートから写す';

create table plan_days (
  course   text not null,
  day      date not null,
  subject  text not null,
  title    text not null,                    -- 教材・範囲の名前（例：標準）
  detail   text,                             -- 今日の分（例：1001〜1050）
  sort     int not null default 0,
  primary key (course, day, subject)
);
comment on table plan_days is 'コースごとの毎日のやること。日割りシートから写す（日の行が空なら週の範囲から自動で割る）';

alter table students add column course text;          -- どの計画で進むか
alter table students add column subjects text[];      -- 取っている科目。null ならコースの全部
comment on column students.course is 'どの日割りで進むか（plan_weeks.course）。null なら自動では作らない';

alter table tasks add column plan_ref text;           -- 計画から作った物の印（コース|日付|科目）
create unique index tasks_plan_ref on tasks (student_id, plan_ref);

do $$
declare t text;
begin
  foreach t in array array['plan_weeks','plan_days'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('create policy see on %I for select to authenticated using (app.is_staff())', t);
    execute format('grant select on %I to authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 計画 → 生徒の「やること」
--   p_from〜p_to の日について、在籍していてコースが決まっている生徒全員の分を作る
--   計画が変わったら、まだ済んでいない物だけ直す。計画から消えた物も、済んでいなければ消す
-- ---------------------------------------------------------------------
create or replace function make_tasks(p_from date, p_to date)
returns int language plpgsql security definer set search_path = public, app as $$
declare v_n int;
begin
  insert into tasks (student_id, day, subject, title, detail, sort, plan_ref)
  select s.person_id, d.day, d.subject, d.title, d.detail, d.sort, d.course || '|' || d.day || '|' || d.subject
    from plan_days d join students s on s.course = d.course
   where s.status = 'enrolled' and d.day between p_from and p_to
     and (s.subjects is null or d.subject = any (s.subjects))
  on conflict (student_id, plan_ref) do update
     set title = excluded.title, detail = excluded.detail, sort = excluded.sort, subject = excluded.subject
   where tasks.done_at is null;
  get diagnostics v_n = row_count;

  delete from tasks t
   where t.plan_ref is not null and t.day between p_from and p_to and t.done_at is null
     and not exists (
       select 1 from plan_days d join students s on s.course = d.course
        where s.person_id = t.student_id and s.status = 'enrolled'
          and d.course || '|' || d.day || '|' || d.subject = t.plan_ref
          and (s.subjects is null or d.subject = any (s.subjects)));
  return v_n;
end $$;
revoke all on function make_tasks(date, date) from public, anon, authenticated;
grant execute on function make_tasks(date, date) to service_role;

-- ---------------------------------------------------------------------
-- ポータルが読む：その週の小テストの範囲と教材（見てよい生徒の分だけ）
-- ---------------------------------------------------------------------
create or replace function week_plan(p_student uuid, p_week date)
returns table (subject text, test_range text, pdfs text[], pdf_kinds text[], test_day date, set_label text)
language sql stable security definer set search_path = public, app as $$
  select w.subject, w.test_range, w.pdfs, w.pdf_kinds, w.test_day, w.set_label
    from plan_weeks w join students s on s.course = w.course
   where s.person_id = p_student and app.can_see(p_student) and w.week_start = p_week
     and (s.subjects is null or w.subject = any (s.subjects))
   order by w.sort
$$;
revoke all on function week_plan(uuid, date) from public, anon;
grant execute on function week_plan(uuid, date) to authenticated;
