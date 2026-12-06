-- シンクのひとこと（毎晩、記録を分析して作っておく。アプリを開いた時はこれを出すだけ）
create table buddy_lines (
  student_id  uuid not null references people(id) on delete cascade,
  day         date not null,           -- この日（日本時間）に出す
  lines       jsonb not null,          -- { morning:[…], day:[…], evening:[…], night:[…], room:[…], done:[…] }
  facts       jsonb,                   -- もとにした分析（先生が確かめる用）
  model       text,
  created_at  timestamptz not null default now(),
  primary key (student_id, day)
);
alter table buddy_lines enable row level security;
revoke all on buddy_lines from anon, authenticated;
grant select on buddy_lines to authenticated;
grant all on buddy_lines to service_role;
-- 本人と先生だけが読める（保護者には出さない）
create policy see on buddy_lines for select to authenticated using (student_id = app.pid() or app.is_staff());
