-- =====================================================================
-- 家勉部の本入部の解約（家勉部の中で、本人がやめる）。2026/12/21。足すだけ。
--   kouza_orders.cancel_reason       … やめる理由（選んだ言葉。売り方を直す材料）
--   kouza_orders.cancel_note         … 理由の一言（任意・200字まで）
--   kouza_orders.cancel_requested_at … やめると決めた日時（取り消すと空に戻す）
--   kouza_orders.cancel_at           … 本入部が終わる日時（払った期間の終わり。返金はなく、ここまで使える）
--   kouza_orders.cancel_done         … Stripe の自動払いを止めたか（鍵が無い間は、スタッフが Stripe で止めて Slack で知らせる）
-- 何度流しても壊れない。
-- =====================================================================
alter table public.kouza_orders add column if not exists cancel_reason text;
alter table public.kouza_orders add column if not exists cancel_note text check (cancel_note is null or char_length(cancel_note) <= 200);
alter table public.kouza_orders add column if not exists cancel_requested_at timestamptz;
alter table public.kouza_orders add column if not exists cancel_at timestamptz;
alter table public.kouza_orders add column if not exists cancel_done boolean not null default false;
