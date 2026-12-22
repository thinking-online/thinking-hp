-- =====================================================================
-- 家勉部の本入部（月額980円）の解約を安全にする（塾長の指示 2026/12/22）。足すだけ。
--   kouza_orders.stripe_customer … 払い終わった時に Stripe の知らせ（署名を確かめた物）から残す cus_…。
--                                   解約の時、Stripe から取り直した購読のお客さんと一致するかを確かめる（ブラウザの値は使わない）
--   kouza_orders.cancel_state    … 'scheduled'（期間の終わりに止まる予約が Stripe に入った）・'needs_admin'（確かめが通らず、スタッフの確認待ち）
--   kouza_orders.cancel_lock_at  … 二重送信を止める鍵（同じ申込の解約は同時に1つだけ・2分で切れる）
--   kouza_orders.period_end      … Stripe の購読の今の期間の終わり（ここまで本入部が使える）
--   kouza_audit                  … 解約まわりの監査ログ（いつ・だれの申込・何をした・結果）。カードやメールは残さない
-- 何度流しても壊れない。
-- =====================================================================
alter table public.kouza_orders add column if not exists stripe_customer text;
alter table public.kouza_orders add column if not exists cancel_state text check (cancel_state is null or cancel_state in ('scheduled', 'needs_admin'));
alter table public.kouza_orders add column if not exists cancel_lock_at timestamptz;
alter table public.kouza_orders add column if not exists period_end timestamptz;

create table if not exists public.kouza_audit (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  member_id  uuid,
  order_id   uuid,
  action     text not null,          -- cancel・uncancel・webhook など
  result     text not null,          -- ok・refused・error・already など
  detail     jsonb not null default '{}'::jsonb   -- 理由の言葉（refused の時の確かめの名前）。カード・メール・名前は入れない
);
create index if not exists kouza_audit_order_idx on public.kouza_audit (order_id, at desc);
alter table public.kouza_audit enable row level security;
revoke all on public.kouza_audit from anon, authenticated;
grant all on public.kouza_audit to service_role;
