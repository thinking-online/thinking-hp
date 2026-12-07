-- 小テストの正答率を、ポータルから入れる（Google フォームの代わり。2026/12/13 の小テストから）
-- p_scores: {"英単語": 85, "英熟語": null, ...}  数字＝正答率（0〜100）、null＝受けていない（その日の記録を消す）
-- 生徒：自分の分だけ。小テストの日（日曜）から、その週の土曜 23:59 まで直せる
-- 先生：見ている生徒の分を、いつでも直せる
insert into features (key, stage, label) values ('quizform', 'beta', '小テストの点数をポータルで入れる') on conflict (key) do nothing;

create or replace function public.quiz_submit(p_student uuid, p_day date, p_scores jsonb)
returns jsonb language plpgsql security definer set search_path = public, app as $$
declare
  today date := (now() at time zone 'Asia/Tokyo')::date;
  ok_subj text[] := array['英単語','英熟語','英文法','古文単語','古文法','現代文読解','日本史','世界史','地理','政経','数学1A','数学2B'];
  st record; k text; v jsonb; n int := 0;
begin
  if p_student is null or p_day is null or jsonb_typeof(p_scores) <> 'object' then raise exception 'bad_input'; end if;
  select * into st from students where person_id = p_student;
  if not found or st.status <> 'enrolled' then raise exception 'not_student'; end if;
  if not (app.is_staff() or (app.role() = 'student' and p_student = app.pid())) then raise exception 'forbidden'; end if;
  if extract(dow from p_day) <> 0 then raise exception 'not_test_day'; end if;
  -- 生徒は、その週の間だけ（見本の生徒は日付を進めて見せているので、日付は見ない）
  if not app.is_staff() and not st.beta and (p_day < date '2026-12-13' or today < p_day or today > p_day + 6) then
    raise exception 'closed';
  end if;
  for k, v in select * from jsonb_each(p_scores) loop
    if not (k = any (ok_subj)) then raise exception 'bad_subject'; end if;
    if jsonb_typeof(v) = 'null' then
      delete from quiz_scores where student_id = p_student and day = p_day and subject = k;
    elsif jsonb_typeof(v) = 'number' and (v::text)::numeric between 0 and 100 and (v::text)::numeric = trunc((v::text)::numeric) then
      insert into quiz_scores (student_id, day, subject, pct, source)
      values (p_student, p_day, k, (v::text)::int, case when st.beta then 'sample' else 'portal' end)
      on conflict (student_id, day, subject) do update set pct = excluded.pct, source = excluded.source, created_at = now();
      n := n + 1;
    else
      raise exception 'bad_pct';
    end if;
  end loop;
  return jsonb_build_object('saved', n,
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('day', q.day, 'subject', q.subject, 'pct', q.pct)), '[]'::jsonb)
               from quiz_scores q where q.student_id = p_student and q.day = p_day));
end $$;
revoke all on function public.quiz_submit(uuid, date, jsonb) from public, anon;
grant execute on function public.quiz_submit(uuid, date, jsonb) to authenticated;
