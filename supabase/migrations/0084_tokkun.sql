-- 冬期特訓（2026/12/26〜1/7。塾長 2026/12/24：スプレッドシートの代わりに、塾生ポータルの中で完結させる）。足すだけ。何度流しても壊れない。
-- 参加する生徒・単元・教材とテストのリンクは、塾長が決めた物をシートから写して入れる。公開リポジトリなので、値はここに書かない。
-- 読み書きは受け口 netlify/functions/tokkun.mjs だけ。ポータルが読めるのは「この生徒は参加しているか」だけ（入口のカードを出すため）。
create table if not exists public.tokkun_members (
  student_id uuid primary key references public.people(id) on delete cascade,
  form_no text,                    -- 修了テスト（フォーム）に入れる番号
  comment text,                    -- レポートの「担当の先生から」
  test_started_at timestamptz,     -- 修了テストを始めた時刻（全部で100分）
  report_at timestamptz,           -- 結果とレポートを生徒に見せてよい時刻。null は、まだ出さない
  created_at timestamptz not null default now()
);
create table if not exists public.tokkun_units (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.tokkun_members(student_id) on delete cascade,
  no smallint not null,
  day date not null,               -- 予定日
  subject text not null, title text not null,
  mats jsonb not null default '[]',   -- [{ "t": "問題", "u": "https://…" }]
  hist jsonb not null default '[]',   -- もとの小テスト [["8/2", 20], ["11/1", 20]]（古い順。受けていない単元は空）
  base smallint,                   -- 最後の正答率（受けていない単元は null）
  test_url text, test_total smallint,
  done_at timestamptz,             -- 復習完成
  sent_at timestamptz,             -- 修了テストを出した（本人の印）
  got smallint,                    -- 修了テストの正答数
  unique (student_id, no)
);
create table if not exists public.tokkun_times (
  student_id uuid not null references public.tokkun_members(student_id) on delete cascade,
  day date not null,
  minutes smallint not null check (minutes between 0 and 900),   -- Zoom自習室のほかに勉強した分（本人が入れる）
  updated_at timestamptz not null default now(),
  primary key (student_id, day)
);
alter table public.tokkun_members enable row level security;
alter table public.tokkun_units enable row level security;
alter table public.tokkun_times enable row level security;
revoke all on public.tokkun_members, public.tokkun_units, public.tokkun_times from anon, authenticated;
grant all on public.tokkun_members, public.tokkun_units, public.tokkun_times to service_role;
grant select (student_id) on public.tokkun_members to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'tokkun_members' and policyname = 'see') then
    create policy see on public.tokkun_members for select to authenticated using (student_id = app.pid() or app.is_staff());
  end if;
end $$;
