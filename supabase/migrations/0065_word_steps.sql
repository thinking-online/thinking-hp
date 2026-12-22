-- =====================================================================
-- 英単語帳：記憶の階段（2026/12/22 塾長）。足すだけ。
-- 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21「学年別 英単語1000語」・2026/12/22 記憶の階段）。
--
--   word_steps() … その人の冊ごとに、1語1文字の復習の段（word_reviews.step '0'〜'6'、テストでまだ答えていない語は '-'）。
--                  画面（app/ippan/tango.js）はこれで階段（覚えたて・3日後もOK・1週間後もOK・1か月後もOK）と1000語の地図を描く。
-- 表は直接読み書きさせない。読み書きは netlify/functions/ippan.mjs（netlify/lib/words.mjs）だけ。何度流しても壊れない。
-- =====================================================================

create or replace function public.word_steps(p_member uuid)
returns table (book text, steps text)
language sql stable security definer set search_path = public as $$
  select b.book,
         (select string_agg(coalesce(r.step::text, '-'), '' order by g.i)
            from generate_series(0, 999) as g(i)
            left join word_reviews r on r.member_id = p_member and r.book = b.book and r.idx = g.i)
    from (select distinct w.book from word_reviews w where w.member_id = p_member) b
$$;
revoke all on function public.word_steps(uuid) from public, anon, authenticated;
grant execute on function public.word_steps(uuid) to service_role;
