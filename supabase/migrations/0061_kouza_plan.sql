-- =====================================================================
-- 家勉部の本入部の年払い（9,800円・1年ごと）。2026/12/21。足すだけ。
--   kouza_orders.plan … 払い方の種類（'month' 月払い・'year' 年払い。本入部だけ。講座は空）。売上の報告で分けて数える
--   年払いの支払いリンクは settings の kouza_pay の live.honnyubu_year（月払いは live.honnyubu のまま）
-- 何度流しても壊れない。
-- =====================================================================
alter table public.kouza_orders add column if not exists plan text check (plan is null or plan in ('month', 'year'));
