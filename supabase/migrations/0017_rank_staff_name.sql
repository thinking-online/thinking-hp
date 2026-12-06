-- =====================================================================
-- ランキング：先生（スタッフ）が見る時だけ、ペンネームの横に本名も返す（nm）
--   生徒・保護者には今まで通りペンネームだけ（nm は null）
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
      from quiz_scores q join students st on st.person_id = q.student_id and st.status = 'enrolled'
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
