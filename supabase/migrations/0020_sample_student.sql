-- =====================================================================
-- 見本の生徒（最新版を先に見る生徒）に、見本の記録を入れる。ランキングには入れない
--   quiz_scores.source = 'sample' … 見本の点数（消す時は delete from quiz_scores where source = 'sample'）
-- =====================================================================
create or replace function quiz_rank(p_student uuid, p_subject text default null, p_grade text default null)
returns jsonb language plpgsql stable security definer set search_path = public, app as $$
declare w date; res jsonb; need int := case when p_subject is null then 3 else 1 end;
begin
  if p_student is null or not app.can_see(p_student) then return null; end if;
  select x.wk into w from (
    select q.day - extract(dow from q.day)::int wk, count(distinct q.student_id) n
      from quiz_scores q
     where (p_subject is null or q.subject = p_subject) and q.pct is not null
       and q.day > (now() at time zone 'Asia/Tokyo')::date - 60
     group by 1) x
   where x.n >= 5 order by x.wk desc limit 1;
  if w is null then return null; end if;
  with f as (   -- 科目ごとに、その週の1回目の点だけ（再テストは順位に入れない）
    select distinct on (q.student_id, q.day - extract(dow from q.day)::int, q.subject)
           q.student_id, q.day - extract(dow from q.day)::int wk, q.pct
      from quiz_scores q join students st on st.person_id = q.student_id and st.status = 'enrolled' and not st.beta
     where (p_subject is null or q.subject = p_subject) and q.pct is not null
       and (p_grade is null or st.grade = p_grade)
       and q.day >= w - 7 and q.day < w + 7
     order by q.student_id, q.day - extract(dow from q.day)::int, q.subject, q.day),
  s as (select student_id, wk, avg(pct) a, count(*) c from f group by 1, 2 having count(*) >= need),
  r as (select s.*, rank() over (partition by wk order by round(a, 1) desc) rk, count(*) over (partition by wk) n from s)
  select jsonb_build_object(
    'week', w,
    'total', (select count(*) from r where wk = w),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('rk', r.rk, 'pen', coalesce(st.pen_name, 'THINKING生'), 'nm', case when app.is_staff() then pp.name end, 'g', coalesce(st.grade, ''), 'avg', round(r.a, 1), 'me', r.student_id = p_student) order by r.rk, st.pen_name), '[]'::jsonb)
              from r join students st on st.person_id = r.student_id join people pp on pp.id = r.student_id where r.wk = w and r.rk <= 10),
    'me', (select jsonb_build_object('rk', r.rk, 'avg', round(r.a, 1), 'c', r.c, 'pen', coalesce(st.pen_name, ''), 'g', coalesce(st.grade, ''), 'nm', case when app.is_staff() then pp.name end) from r join students st on st.person_id = r.student_id join people pp on pp.id = r.student_id where r.wk = w and r.student_id = p_student),
    'prev', (select r.rk from r where r.wk = w - 7 and r.student_id = p_student),
    'grade', (select grade from students where person_id = p_student),
    'need', need)
  into res;
  return res;
end $$;
revoke all on function quiz_rank(uuid, text, text) from public, anon;
grant execute on function quiz_rank(uuid, text, text) to authenticated;

alter table quiz_scores drop constraint quiz_scores_source_check;
alter table quiz_scores add constraint quiz_scores_source_check check (source in ('portal', 'legacy', 'sample'));
insert into quiz_scores (student_id, day, subject, pct, source)
select st.person_id, q.day, q.subject,
       least(100, greatest(48, 64 + (extract(doy from q.day)::int / 12) + ((hashtext(q.day::text || q.subject) % 17 + 17) % 17) - 6))::smallint,
       'sample'
  from quiz_schedule q cross join students st
 where st.code = 'T0001' and q.day <= date '2026-11-29'
   and q.subject in ('英単語', '英熟語', '英文法', '古文単語', '古文法', '現代文読解', '日本史')
   and not exists (select 1 from quiz_scores x where x.student_id = st.person_id and x.source = 'sample');
-- 80%未満だった週は、次の日に再テスト
insert into quiz_scores (student_id, day, subject, pct, source)
select student_id, day + 1, subject, least(100, pct + 18)::smallint, 'sample'
  from quiz_scores where source = 'sample' and pct < 80 and extract(dow from day) = 0;
insert into targets (student_id, rank, university, faculty, exam_date)
select st.person_id, t.rank, t.u, t.f, t.d::date from students st,
  (values (1, '早稲田大学', '教育学部', '2027-02-16'), (2, '早稲田大学', '商学部', '2027-02-21'), (3, '明治大学', '政治経済学部', '2027-02-08')) t(rank, u, f, d)
 where st.code = 'T0001' and not exists (select 1 from targets x where x.student_id = st.person_id);

-- 新しいメニュー（最新版から）
insert into features (key, label, note) values ('nav2', '新しいメニュー', 'ホーム／やること／テスト／自習室／マイページ。聞くは右上') on conflict do nothing;
