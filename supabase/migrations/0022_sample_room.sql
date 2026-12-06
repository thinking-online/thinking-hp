-- =====================================================================
-- 見本の生徒（最新版）：自習室の時間と、先週のやることの見本
--   room_sessions.source = 'sample' … 見本の自習室（消す時は delete from room_sessions where source = 'sample'）
--   先週のやること（11/30〜12/5）は、計画（plan_ref）を付けずに入れる。8割ほど「終わった」
-- =====================================================================

alter table room_sessions drop constraint room_sessions_source_check;
alter table room_sessions add constraint room_sessions_source_check check (source in ('webhook', 'report', 'manual', 'legacy', 'sample'));

-- 7月から昨日まで：週に5日ほど、夕方〜夜に1〜3時間。日曜は朝に入る日も
insert into room_sessions (student_id, meeting_uuid, display_name, joined_at, left_at, source)
select st.person_id, 'sample-' || d::date, 'T0001 見本 太郎',
       (d::date + make_interval(hours => case when extract(dow from d) = 0 then 9 else 18 + (h % 3) end, mins => (h * 7) % 50)) at time zone 'Asia/Tokyo',
       (d::date + make_interval(hours => case when extract(dow from d) = 0 then 9 else 18 + (h % 3) end, mins => (h * 7) % 50 + 60 + (h % 5) * 30)) at time zone 'Asia/Tokyo',
       'sample'
  from students st,
       generate_series(date '2026-07-01', date '2026-12-05', interval '1 day') d,
       lateral (select ((hashtext(d::date::text) % 97) + 97) % 97 h) x
 where st.code = 'T0001' and x.h % 7 not in (0, 1)
   and not exists (select 1 from room_sessions r where r.student_id = st.person_id and r.source = 'sample');
-- 今日の朝も少し
insert into room_sessions (student_id, meeting_uuid, display_name, joined_at, left_at, source)
select st.person_id, 'sample-2026-12-06', 'T0001 見本 太郎', timestamptz '2026-12-06 08:10+09', timestamptz '2026-12-06 09:35+09', 'sample'
  from students st where st.code = 'T0001'
on conflict do nothing;

-- 先週のやること（見本）：同じ組み立て。8割ほど終わった
insert into tasks (student_id, day, subject, title, detail, sort, done_at)
select st.person_id, q.day - 6 + i, q.subject,
       case when q.range like '%｜%' then split_part(q.range, '｜', 1) else q.range end,
       case when q.range ~ '｜\d+〜\d+$' then split_part(q.range, '｜', 2)
            else (array['初見', '2周目', '3周目', '解き直し', '総復習', '総復習'])[i + 1] end,
       array_position(array['英単語', '英熟語', '英文法', '古文単語', '古文法', '現代文読解', '日本史'], q.subject),
       case when ((hashtext(q.subject || i) % 10) + 10) % 10 < 8 then ((q.day - 6 + i) + time '20:30') at time zone 'Asia/Tokyo' end
  from quiz_schedule q, students st, generate_series(0, 5) i
 where st.code = 'T0001' and q.day = date '2026-12-06'
   and q.subject in ('英単語', '英熟語', '英文法', '古文単語', '古文法', '現代文読解', '日本史')
   and not exists (select 1 from tasks t where t.student_id = st.person_id and t.day = date '2026-11-30');
