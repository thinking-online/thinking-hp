-- 家勉部の有料講座：「保護者の方に送る」と、保護者のお支払いページ（/app/ippan/shiharai/）。2026/12/23。
-- 足すだけ（列3つ）。リンクの鍵は保存しない（申込番号にサーバーの秘密で印を押した物。netlify/lib/kouza-oya.mjs）
--   oya_at … 最後に「保護者の方に送る」を作った時（子どもの画面に「支払いを待っています」と出す）
--   go_at・go_by … 最後に支払いの画面へ進んだ時と人（self 子ども・oya 保護者）。30分の間、もう1人に「いま手続き中かもしれません」と出す（二重払いを防ぐ）
alter table public.kouza_orders add column if not exists oya_at timestamptz;
alter table public.kouza_orders add column if not exists go_at timestamptz;
alter table public.kouza_orders add column if not exists go_by text check (go_by is null or go_by in ('self', 'oya'));
