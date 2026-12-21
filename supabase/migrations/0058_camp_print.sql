-- =====================================================================
-- 冬休み合宿の計画の印刷（300円・1回買えば冬休みのあいだ何回でも）。2026/12/21。
-- 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21 計画ツール）。
--
-- 足すだけ（今の表は変えない）：
--   camp_members.print_paid_at … 印刷を買った時（Stripe の支払いが済んだ時）。あれば 1/6 まで何回でも印刷できる
--   camp_members.print_stripe  … その支払いの番号（Stripe の checkout session。同じ知らせが2回来た時の見分け）
-- 書くのは Stripe の知らせの受け口（netlify/functions/stripe-kyotsu.mjs → netlify/lib/camp-print.mjs）だけ。何度流しても壊れない。
-- =====================================================================
alter table public.camp_members add column if not exists print_paid_at timestamptz;
alter table public.camp_members add column if not exists print_stripe text;
