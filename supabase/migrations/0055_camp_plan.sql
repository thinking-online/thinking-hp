-- =====================================================================
-- 冬休み合宿の計画ツール（2026/12/21）。決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21 計画ツール）。
--
-- 足すだけ（今の表・関数は変えない）：
--   camp_plans … 合宿生の15日間の計画（1人1行）。
--     plan … { v, goal（目標の時間）, off（休む日の番号 0〜14）, subj（教科・重み・教材）, days（日ごとの [{ k: 教科, m: 分 }]） }
--     done … { "日の番号": ["教科", …] }（今日やることの「やった」の印）
-- 形と確かめは netlify/lib/camp-plan.mjs。表は直接読み書きさせない（netlify/functions/ippan.mjs のサーバー用の鍵だけ）。
-- 1/7 からは本入部していない人は鍵（消さない。見えるが直せない）。何度流しても壊れない。
-- =====================================================================

create table if not exists public.camp_plans (
  member_id  uuid primary key references public.camp_members(member_id) on delete cascade,
  plan       jsonb not null,
  done       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.camp_plans enable row level security;
revoke all on public.camp_plans from anon, authenticated;
grant all on public.camp_plans to service_role;
