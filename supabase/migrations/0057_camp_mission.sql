-- =====================================================================
-- 冬休み合宿のミッション（2026/12/21）。決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21 ミッションとメダル）。
-- 計算は netlify/lib/camp-mission.mjs。
--
-- 足すだけ（今の表・関数は変えない）：
--   camp_members.invite … 友だち紹介のコード（英数字6文字。W番号とは別。W番号は人に見せない）
--   camp_members.ref_by … だれの紹介で申し込んだか（紹介した人の member_id）
--   camp_marks          … ミッションの記録（1人・1ミッションで1行）。自分で報告する物（宣言・Instagram・課題・感想）と、
--                          ほかの画面がつける物（英単語帳のテストに合格 → mission = 'words'）
--     status：ok（クリア）・check（自己申告。確かめ待ち。クリアとして数える）・ng（確かめて取り消した）・wip（途中。課題を決めただけ）
-- 表は直接読み書きさせない。読み書きは netlify/functions/ippan.mjs（サーバー用の鍵）だけ。
-- 何度流しても壊れない。
-- =====================================================================

alter table public.camp_members add column if not exists invite text unique check (invite ~ '^[A-Z2-9]{6}$');
alter table public.camp_members add column if not exists ref_by uuid references public.camp_members(member_id) on delete set null;
create index if not exists camp_members_ref_by_idx on public.camp_members (ref_by);

create table if not exists public.camp_marks (
  member_id  uuid not null references public.camp_members(member_id) on delete cascade,
  mission    text not null check (mission ~ '^[a-z0-9_]{1,20}$'),
  status     text not null default 'ok' check (status in ('ok', 'check', 'ng', 'wip')),
  value      jsonb not null default '{}'::jsonb,   -- 宣言の時間・Instagram の名前・課題の中身・感想の文など
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (member_id, mission)
);
create index if not exists camp_marks_check_idx on public.camp_marks (mission, status);

alter table public.camp_marks enable row level security;
revoke all on public.camp_marks from anon, authenticated;
grant all on public.camp_marks to service_role;
