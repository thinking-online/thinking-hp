-- =====================================================================
-- 学年別 英単語1000語（家勉部・冬休み合宿）。2026/12/21。
-- 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21「学年別 英単語帳」）。
--
-- 足すだけ（今の表・関数は変えない）：
--   word_books … 1人×1冊の「覚えた印」。marks は1語1文字（'0' まだ・'1' うろ覚え・'2' 定着）、並びは単語のファイルの順
--                 （app/ippan/words/<冊>.json）。paid_at は 500円で買った時（Stripe はあとで。今は空のまま）
--   word_days  … 1人×1日（日本時間）×1冊の数。ミッション（例：今日テストで◯語正解）はここを読む
--                 learned＝その日に定着（緑）になった語の数・tested＝時間内テストで解いた問題・correct＝そのうち正解
--                 tests＝テストの回数・cards＝カードでめくった数・secs＝勉強した秒
--   word_save() … 印を直して、その日の数を足す（1回で。定着になった数はここで数える）
-- 表は直接読み書きさせない。読み書きは netlify/functions/ippan.mjs（netlify/lib/words.mjs）だけ。
-- 何度流しても壊れない。
-- =====================================================================

create table if not exists public.word_books (
  member_id  uuid not null references public.ippan_members(id) on delete cascade,
  book       text not null check (book in ('c1', 'c2', 'c3', 'h1', 'h2', 'h3')),   -- 中1・中2・中3・高1・高2・高3既卒
  marks      text not null default '' check (marks ~ '^[012]*$' and char_length(marks) <= 1000),
  mastered   int generated always as (char_length(marks) - char_length(replace(marks, '2', ''))) stored,   -- 定着の数
  unsure     int generated always as (char_length(marks) - char_length(replace(marks, '1', ''))) stored,   -- うろ覚えの数
  paid_at    timestamptz,
  updated_at timestamptz not null default now(),
  primary key (member_id, book)
);

create table if not exists public.word_days (
  member_id uuid not null references public.ippan_members(id) on delete cascade,
  day       date not null,
  book      text not null check (book in ('c1', 'c2', 'c3', 'h1', 'h2', 'h3')),
  learned   int not null default 0,
  tested    int not null default 0,
  correct   int not null default 0,
  tests     int not null default 0,
  cards     int not null default 0,
  secs      int not null default 0,
  primary key (member_id, day, book)
);
create index if not exists word_days_day_idx on public.word_days (day);

alter table public.word_books enable row level security;
alter table public.word_days enable row level security;
revoke all on public.word_books, public.word_days from anon, authenticated;
grant all on public.word_books, public.word_days to service_role;

-- p_changes は [[語の番号(0〜999), '0'|'1'|'2'], …]。p_tested・p_correct はテストの時だけ（p_tests は回数 0 か 1）
create or replace function public.word_save(p_member uuid, p_book text, p_changes jsonb,
  p_tested int default 0, p_correct int default 0, p_tests int default 0, p_cards int default 0, p_secs int default 0)
returns table (marks text, learned int)
language plpgsql security definer set search_path = public as $$
declare
  m text; c jsonb; i int; s text; n int := 0;
  d date := (now() at time zone 'Asia/Tokyo')::date;
begin
  insert into word_books (member_id, book) values (p_member, p_book) on conflict do nothing;
  select w.marks into m from word_books w where w.member_id = p_member and w.book = p_book for update;
  m := rpad(m, 1000, '0');
  for c in select * from jsonb_array_elements(coalesce(p_changes, '[]'::jsonb)) loop
    i := (c->>0)::int; s := c->>1;
    if i between 0 and 999 and s in ('0', '1', '2') then
      if s = '2' and substr(m, i + 1, 1) <> '2' then n := n + 1; end if;
      m := overlay(m placing s from i + 1 for 1);
    end if;
  end loop;
  m := rtrim(m, '0');
  update word_books w set marks = m, updated_at = now() where w.member_id = p_member and w.book = p_book;
  insert into word_days as x (member_id, day, book, learned, tested, correct, tests, cards, secs)
    values (p_member, d, p_book, n, greatest(p_tested, 0), greatest(p_correct, 0), greatest(p_tests, 0), greatest(p_cards, 0), least(greatest(p_secs, 0), 7200))
    on conflict (member_id, day, book) do update set
      learned = x.learned + excluded.learned, tested = x.tested + excluded.tested, correct = x.correct + excluded.correct,
      tests = x.tests + excluded.tests, cards = x.cards + excluded.cards, secs = x.secs + excluded.secs;
  return query select m, n;
end $$;
revoke all on function public.word_save(uuid, text, jsonb, int, int, int, int, int) from public, anon, authenticated;
grant execute on function public.word_save(uuid, text, jsonb, int, int, int, int, int) to service_role;
