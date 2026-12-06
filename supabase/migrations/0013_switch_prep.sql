-- =====================================================================
-- 既存生の切り替えの準備
--   - 全員を「準備中」で登録する間、LINE とはまだつながない（本人はログインできない・先生の画面からは見られる）
--     つなぐ LINE の ID は pending_line に置いておき、切り替え日に people.line_user_id へ移す
--   - 前の THINKING シートの小テストの点数（科目ごとの得点率）を持つ
-- 書き込みはサーバーだけ
-- =====================================================================

create table pending_line (
  person_id     uuid primary key references people(id) on delete cascade,
  line_user_id  text not null unique,
  created_at    timestamptz not null default now()
);
alter table pending_line enable row level security;
revoke all on pending_line from anon, authenticated;
grant all on pending_line to service_role;

create table quiz_scores (
  id          bigint generated always as identity primary key,
  student_id  uuid not null references people(id) on delete cascade,
  day         date not null,                 -- 記録日
  subject     text not null,                 -- 英単語・英文法・古文単語 など
  pct         smallint check (pct between 0 and 100),   -- 得点率（%）
  source      text not null default 'portal' check (source in ('portal','legacy')),
  created_at  timestamptz not null default now(),
  unique (student_id, day, subject)
);
create index on quiz_scores (student_id, day);
alter table quiz_scores enable row level security;
revoke all on quiz_scores from anon, authenticated;
grant select on quiz_scores to authenticated;
grant all on quiz_scores to service_role;
create policy see on quiz_scores for select to authenticated using (app.can_see(student_id));
