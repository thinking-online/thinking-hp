-- =====================================================================
-- 家勉部の本入部（毎月払い）。2026/12/21。足すだけ。
--   kouza_orders.stripe_sub … Stripe の継続の番号（sub_…）。やめた知らせ（customer.subscription.deleted）が来たら、
--                              この番号の申込を「取り消し」にする（本入部の印が外れる。記録は消さない）。
-- 何度流しても壊れない。
-- =====================================================================
alter table public.kouza_orders add column if not exists stripe_sub text;
create index if not exists kouza_orders_sub_idx on public.kouza_orders (stripe_sub) where stripe_sub is not null;
