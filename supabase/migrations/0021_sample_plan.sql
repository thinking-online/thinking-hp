-- =====================================================================
-- 見本の生徒（最新版）の日割り：小テストの範囲表（quiz_schedule）から、毎日のやることを作る
--   コース名 … 見本(最新版)。見本 太郎（T0001）だけがこのコース
--   単語・熟語（標準｜1001〜1100 のような範囲）… 月：前半 火：後半 水：前半 木：後半 金土：全部
--   それ以外 … 月：初見 火：2周目 水：3周目 木：解き直し 金土：総復習（既存生の日割りと同じ形）
--   教材 … PDF が2つなら 問題・解答、1つなら 範囲
-- =====================================================================

do $$
declare c text := '見本(最新版)'; r record; i int; m text; a int; b int; mid int; lab text; nums text;
  subs text[] := array['英単語', '英熟語', '英文法', '古文単語', '古文法', '現代文読解', '日本史'];
  steps text[] := array['初見', '2周目', '3周目', '解き直し', '総復習', '総復習'];
  urls text[];
begin
  delete from plan_days where course = c;
  delete from plan_weeks where course = c;
  for r in select q.day test_day, q.day - 6 mon, q.subject, q.range, q.material, array_position(subs, q.subject) srt
             from quiz_schedule q
            where q.subject = any (subs) and q.day >= date '2026-12-13' and q.day <= date '2027-01-31' loop
    urls := array(select u from regexp_split_to_table(coalesce(r.material, ''), '\s+') u where u like 'https://%');
    insert into plan_weeks (course, week_start, set_label, test_day, subject, test_range, pdfs, pdf_kinds, sort)
    values (c, r.mon, '見本', r.test_day, r.subject, r.range, urls,
            case array_length(urls, 1) when 2 then array['問題', '解答'] when 1 then array['範囲'] else '{}' end, r.srt);
    lab := split_part(r.range, '｜', 1); nums := split_part(r.range, '｜', 2);
    a := nullif(substring(nums from '^(\d+)〜'), '')::int; b := nullif(substring(nums from '〜(\d+)$'), '')::int;
    for i in 0..5 loop
      if a is not null and b is not null then
        mid := a + (b - a + 1) / 2 - 1;
        m := case when i in (0, 2) then a || '〜' || mid when i in (1, 3) then (mid + 1) || '〜' || b else a || '〜' || b end;
        insert into plan_days (course, day, subject, title, detail, sort) values (c, r.mon + i, r.subject, lab, m, r.srt);
      else
        insert into plan_days (course, day, subject, title, detail, sort) values (c, r.mon + i, r.subject, r.range, steps[i + 1], r.srt);
      end if;
    end loop;
  end loop;
end $$;

update students set course = '見本(最新版)' where code = 'T0001';
select make_tasks(date '2026-12-07', date '2026-12-20');
