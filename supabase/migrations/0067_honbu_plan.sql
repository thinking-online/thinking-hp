-- =====================================================================
-- 本入部の計画ツール（2026/12/22）。決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/22 本入部版の計画ツール）。
--
-- 足すだけ（合宿の計画 camp_plans は変えない）：
--   honbu_plans … 本入部した人の計画。1人が何回でも作れる（始まりの日ごとに1行）。いちばん新しい始まりの日の行が「いまの計画」、
--     それより前は「これまでの計画」。plan・done の形は camp_plans と同じ（days の数だけちがう。平日 wd・土日 we の時間が足される）。
-- 形と確かめは netlify/lib/honbu-plan.mjs。表は直接読み書きさせない（サーバー用の鍵だけ）。
-- 本入部をやめた人は、見えるが直せない（消さない）。何度流しても壊れない。
-- =====================================================================
create table if not exists public.honbu_plans (
  member_id  uuid not null references public.ippan_members(id) on delete cascade,
  start_date date not null,
  days       smallint not null check (days between 3 and 35),
  plan       jsonb not null,
  done       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (member_id, start_date)
);
alter table public.honbu_plans enable row level security;
revoke all on public.honbu_plans from anon, authenticated;
grant all on public.honbu_plans to service_role;
