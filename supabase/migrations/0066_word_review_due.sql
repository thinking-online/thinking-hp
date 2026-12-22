-- =====================================================================
-- 英単語帳：記憶の階段は、復習の日が来た語だけ上がる（2026/12/22）。関数の入れかえだけ（表・列・今ある記録は変えない）。
-- 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/22 記憶の階段）。
--
--   前（0062）は正解のたびに1段上がったので、同じ日に何回もテストすると「1週間後もOK」になってしまった。
--   word_review() … 正解：まだ1段目に乗っていない語（0段）と、復習の日（due）が来た語だけ1段上がる。
--                   日が来る前の正解は、段も次の日もそのまま（正解の回数だけ足す）。まちがい：いつでも0段に戻って明日。
-- 何度流しても壊れない。
-- =====================================================================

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
      values (p_member, p_book, i, case when good then 1 else 0 end, d + 1,
              case when good then 1 else 0 end, case when good then 0 else 1 end, case when good then d end)
      on conflict (member_id, book, idx) do update set
        step = case when not good then 0 when r.step = 0 or r.due <= d then least(r.step + 1, 6) else r.step end,
        due = case when not good then d + 1 when r.step = 0 or r.due <= d then d + gaps[least(r.step + 1, 6) + 1] else r.due end,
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
