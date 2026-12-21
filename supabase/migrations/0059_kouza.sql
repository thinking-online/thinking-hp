-- =====================================================================
-- 家勉部の有料講座（本入部・大学・学部別・古典・数学・理科）の申込と支払いの記録。2026/12/21。
-- 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21 家勉部の有料講座のページ・お金は案A）。
--
-- 足すだけ（今の表・関数は変えない）：
--   kouza_orders        … 1人1講座1行。申込番号（K＋6けた）・状態・金額・払い方・Stripe の番号・払った日時
--                         売上の報告（Slack の日ごと・月ごと）は、この表の paid_at・yen・pay_method で数える
--   settings の kouza_pay … { live: { 講座: 支払いリンク }, test: { 講座: テスト環境の支払いリンク } }
--                         live にリンクがある講座が「受付中」。test のリンクは確かめる人（ippan_members.tester）だけに出す
--
-- お金の記録なので、人の行を消しても消えない（on delete restrict）。
-- 表は直接読み書きさせない。読み書きは netlify/lib/kouza.mjs（ippan.mjs・stripe-kyotsu.mjs から。サーバー用の鍵）だけ。
-- 何度流しても壊れない。
-- =====================================================================

create table if not exists public.kouza_orders (
  id              uuid primary key default gen_random_uuid(),
  member_id       uuid not null references public.ippan_members(id) on delete restrict,
  kouza           text not null check (kouza in ('honnyubu', 'daigaku', 'kobun', 'sugaku', 'rika')),
  app_no          text not null unique check (app_no ~ '^K[0-9]{6}$'),   -- 申込番号（でたらめの6けた。番号から人数がわからないように）
  status          text not null default 'applied' check (status in ('applied', 'paid', 'canceled')),
  yen             integer check (yen is null or yen >= 0),               -- 払われた金額（Stripe の amount_total。税込）
  pay_method      text check (pay_method is null or pay_method in ('card', 'bank', 'other')),
  test            boolean not null default false,                        -- テスト環境の支払い（売上に数えない）
  stripe_session  text,                                                  -- cs_…（同じ知らせが2回来ても1回だけ開くため）
  stripe_link     text,                                                  -- plink_…
  paid_at         timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (member_id, kouza)
);
create index if not exists kouza_orders_paid_idx on public.kouza_orders (paid_at) where status = 'paid';

alter table public.kouza_orders enable row level security;
revoke all on public.kouza_orders from anon, authenticated;
grant all on public.kouza_orders to service_role;

insert into public.settings (key, value) values ('kouza_pay', '{"live": {}, "test": {}}') on conflict (key) do nothing;
