-- =====================================================================
-- 見本の生徒（最新版）は、先生が開くと「2027/2/3（水）」の画面になる（scripts/app-real.js の SAMPLE_DAY）
-- その日に合わせた見本のデータ
--   ・2/1〜2/7 の週の日割り（小テストは 2/7）。範囲は 1/31 の続き
--   ・その週のやること。2/1・2/2 は8割ほど終わった、2/3 は朝の分だけ
--   ・小テストの点（12/6〜1/31）と、自習室（12/6〜2/2、2/3 の朝）
-- =====================================================================

do $$
declare c text := '見本(最新版)'; mon date := date '2027-02-01'; r record; i int; m text; a int; b int; mid int; lab text; nums text;
  subs text[] := array['英単語', '英熟語', '英文法', '古文単語', '古文法', '現代文読解', '日本史'];
  steps text[] := array['初見', '2周目', '3周目', '解き直し', '総復習', '総復習'];
  urls text[];
begin
  delete from plan_days where course = c and day between mon and mon + 6;
  delete from plan_weeks where course = c and week_start = mon;
  for r in select x.subject, x.range, q.material, array_position(subs, x.subject) srt
             from (values ('英単語', '標準｜401〜500'), ('英熟語', '標準｜401〜450'), ('英文法', '総復習（時制〜倒置・強調・省略）'),
                          ('古文単語', '必修｜176〜200'), ('古文法', '助動詞｜各論（む・むず・じ・まし）'),
                          ('現代文読解', '全範囲'), ('日本史', '近現代史の総まとめ（明治〜現代）')) x(subject, range)
             left join quiz_schedule q on q.day = date '2027-01-31' and q.subject = x.subject loop
    urls := array(select u from regexp_split_to_table(coalesce(r.material, ''), '\s+') u where u like 'https://%');
    insert into plan_weeks (course, week_start, set_label, test_day, subject, test_range, pdfs, pdf_kinds, sort)
    values (c, mon, '見本', mon + 6, r.subject, r.range, urls,
            case array_length(urls, 1) when 2 then array['問題', '解答'] when 1 then array['範囲'] else '{}' end, r.srt);
    lab := split_part(r.range, '｜', 1); nums := split_part(r.range, '｜', 2);
    a := nullif(substring(nums from '^(\d+)〜'), '')::int; b := nullif(substring(nums from '〜(\d+)$'), '')::int;
    for i in 0..5 loop
      if a is not null and b is not null then
        mid := a + (b - a + 1) / 2 - 1;
        m := case when i in (0, 2) then a || '〜' || mid when i in (1, 3) then (mid + 1) || '〜' || b else a || '〜' || b end;
        insert into plan_days (course, day, subject, title, detail, sort) values (c, mon + i, r.subject, lab, m, r.srt);
      else
        insert into plan_days (course, day, subject, title, detail, sort) values (c, mon + i, r.subject, r.range, steps[i + 1], r.srt);
      end if;
    end loop;
  end loop;
end $$;
select make_tasks(date '2027-02-01', date '2027-02-07');

-- 2/1・2/2 は8割ほど終わった。2/3 は朝に英単語・英熟語だけ
update tasks t set done_at = (t.day + time '20:40') at time zone 'Asia/Tokyo'
  from students st
 where st.code = 'T0001' and t.student_id = st.person_id and t.done_at is null
   and t.day in (date '2027-02-01', date '2027-02-02') and ((hashtext(t.subject || t.day) % 10) + 10) % 10 < 8;
update tasks t set done_at = timestamptz '2027-02-03 08:50+09'
  from students st
 where st.code = 'T0001' and t.student_id = st.person_id and t.done_at is null
   and t.day = date '2027-02-03' and t.subject in ('英単語', '英熟語');

-- 小テストの点（12/6〜1/31）。80%未満は次の日に再テスト
insert into quiz_scores (student_id, day, subject, pct, source)
select st.person_id, q.day, q.subject,
       least(100, greatest(48, 76 + ((hashtext(q.day::text || q.subject) % 17 + 17) % 17) - 6))::smallint, 'sample'
  from quiz_schedule q cross join students st
 where st.code = 'T0001' and q.day between date '2026-12-06' and date '2027-01-31'
   and q.subject in ('英単語', '英熟語', '英文法', '古文単語', '古文法', '現代文読解', '日本史')
   and not exists (select 1 from quiz_scores x where x.student_id = st.person_id and x.source = 'sample' and x.day = q.day and x.subject = q.subject);
insert into quiz_scores (student_id, day, subject, pct, source)
select s.student_id, s.day + 1, s.subject, least(100, s.pct + 18)::smallint, 'sample'
  from quiz_scores s
 where s.source = 'sample' and s.pct < 80 and extract(dow from s.day) = 0 and s.day between date '2026-12-06' and date '2027-01-31'
   and not exists (select 1 from quiz_scores x where x.student_id = s.student_id and x.source = 'sample' and x.day = s.day + 1 and x.subject = s.subject);

-- 自習室（12/7〜2/2 は 0022 と同じ組み立て。直前期なので少し長め）と、2/3 の朝
insert into room_sessions (student_id, meeting_uuid, display_name, joined_at, left_at, source)
select st.person_id, 'sample-' || d::date, 'T0001 見本 太郎',
       (d::date + make_interval(hours => case when extract(dow from d) = 0 then 9 else 17 + (h % 3) end, mins => (h * 7) % 50)) at time zone 'Asia/Tokyo',
       (d::date + make_interval(hours => case when extract(dow from d) = 0 then 9 else 17 + (h % 3) end, mins => (h * 7) % 50 + 90 + (h % 5) * 30)) at time zone 'Asia/Tokyo',
       'sample'
  from students st,
       generate_series(date '2026-12-07', date '2027-02-02', interval '1 day') d,
       lateral (select ((hashtext(d::date::text) % 97) + 97) % 97 h) x
 where st.code = 'T0001' and x.h % 7 <> 0
   and not exists (select 1 from room_sessions r where r.student_id = st.person_id and r.source = 'sample' and r.meeting_uuid = 'sample-' || d::date);
insert into room_sessions (student_id, meeting_uuid, display_name, joined_at, left_at, source)
select st.person_id, 'sample-2027-02-03', 'T0001 見本 太郎', timestamptz '2027-02-03 07:40+09', timestamptz '2027-02-03 09:15+09', 'sample'
  from students st
 where st.code = 'T0001'
   and not exists (select 1 from room_sessions r where r.student_id = st.person_id and r.meeting_uuid = 'sample-2027-02-03');
