-- =====================================================================
-- note の売上（2026/12/23 塾長：通知の見せ方をこちらで直せば、受験の王様の側にも反映されるように）
--   受験の王様の GAS は「売れた」ことだけを受け口 note-sales に知らせる。累計・見せ方・Slack はこちら（netlify/lib/uriage.mjs）。
--   買った人の名前は残さない（通知に出すだけ）。読み書きはサーバーだけ。足すだけ・何度流しても壊れない。
-- =====================================================================
create table if not exists public.note_sales (
  id         text primary key,                       -- note の注文ID（同じ知らせが2回来ても1回だけ）
  title      text not null,
  yen        int  not null check (yen >= 0),
  est        boolean not null default false,         -- 金額が推定（マガジンなど、メールに金額が無い時の公開価格）
  sold_at    timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists note_sales_sold_idx on public.note_sales (sold_at);
alter table public.note_sales enable row level security;
revoke all on public.note_sales from public, anon, authenticated;
grant all on public.note_sales to service_role;
