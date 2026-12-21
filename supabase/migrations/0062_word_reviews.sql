-- =====================================================================
-- 英単語帳：1語ずつの復習の記録（忘れる前にもう一度出す）。2026/12/21。足すだけ。
-- 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21「学年別 英単語1000語」）。
--
--   word_reviews … 1人×1冊×1語。時間内テストで答えるたびに直す。
--                  step＝何段目か（0〜6）。正解で1段上がり、次に出す日（due）は 1・3・7・14・30・60日後。まちがいは0段に戻って明日。
--                  ok・ng＝正解・まちがいの回数（苦手な語を出すのに使う）。first_ok＝はじめて正解した日。
--   word_review() … テストの答え [[語の番号, true/false], …] をまとめて入れる（word_save と一緒に呼ぶ）
--   word_due()    … その人の冊ごとの「今日 復習する語の数」と「明日の数」
-- 表は直接読み書きさせない。読み書きは netlify/functions/ippan.mjs（netlify/lib/words.mjs）だけ。何度流しても壊れない。
-- =====================================================================

create table if not exists public.word_reviews (
  member_id uuid not null references public.ippan_members(id) on delete cascade,
  book      text not null check (book in ('c1', 'c2', 'c3', 'h1', 'h2', 'h3')),
  idx       smallint not null check (idx between 0 and 999),
  step      smallint not null default 0 check (step between 0 and 6),
  due       date not null,
  ok        int not null default 0,
  ng        int not null default 0,
  first_ok  date,
  last_at   timestamptz not null default now(),
  primary key (member_id, book, idx)
);
create index if not exists word_reviews_due_idx on public.word_reviews (member_id, book, due);

alter table public.word_reviews enable row level security;
revoke all on public.word_reviews from anon, authenticated;
grant all on public.word_reviews to service_role;

create or replace function public.word_review(p_member uuid, p_book text, p_answers jsonb)
returns int
language plpgsql security definer set search_path = public as $$
declare
  a jsonb; i int; good boolean; n int := 0;
  d date := (now() at time zone 'Asia/Tokyo')::date;
  gaps int[] := array[1, 1, 3, 7, 14, 30, 60];   -- step 0〜6 の次の日まで
begin
  for a in select * from jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) loop
    i := (a->>0)::int; good := (a->>1)::boolean;
    if i is null or i < 0 or i > 999 or good is null then continue; end if;
    insert into word_reviews as r (member_id, book, idx, step, due, ok, ng, first_ok)
      values (p_member, p_book, i, case when good then 1 else 0 end, d + gaps[case when good then 2 else 1 end],
              case when good then 1 else 0 end, case when good then 0 else 1 end, case when good then d end)
      on conflict (member_id, book, idx) do update set
        step = case when good then least(r.step + 1, 6) else 0 end,
        due = d + gaps[(case when good then least(r.step + 1, 6) else 0 end) + 1],
        ok = r.ok + case when good then 1 else 0 end,
        ng = r.ng + case when good then 0 else 1 end,
        first_ok = coalesce(r.first_ok, case when good then d end),
        last_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.word_review(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.word_review(uuid, text, jsonb) to service_role;

create or replace function public.word_due(p_member uuid)
returns table (book text, today int, tomorrow int, studied int)
language sql stable security definer set search_path = public as $$
  select r.book,
         count(*) filter (where r.due <= (now() at time zone 'Asia/Tokyo')::date)::int,
         count(*) filter (where r.due = (now() at time zone 'Asia/Tokyo')::date + 1)::int,
         count(*)::int
    from word_reviews r where r.member_id = p_member group by r.book
$$;
revoke all on function public.word_due(uuid) from public, anon, authenticated;
grant execute on function public.word_due(uuid) to service_role;
