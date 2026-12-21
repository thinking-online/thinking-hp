-- 英単語帳：ほかの学年の1冊を買った時の Stripe の番号（2回払いの見分け）。2026/12/21。足すだけ。
-- 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21「学年別 英単語1000語」）。支払いリンクは settings の camp.wordUrl（ここには書かない）。
alter table public.word_books add column if not exists paid_stripe text;
