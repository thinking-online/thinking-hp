-- タスクボードのルーティン：リンクを付けられるようにする／並び順を自分で変えられるようにする
--   link … そのルーティンの作業をする場所（スプレッドシートなど）。http(s) だけ。無くてもよい
--   ord  … 自分で並べた順。入っていない物（並べた後に足した物）は、並べた物の下に、登録した順で出る
alter table public.tb_routines add column if not exists link text check (link is null or (link ~ '^https?://' and length(link) <= 1000));
alter table public.tb_routines add column if not exists ord double precision;

create or replace function public.tb_routine_json(t public.tb_routines)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', t.id, 'person', t.person_id, 'title', t.title, 'days', to_jsonb(t.days), 'est', t.est_min, 'link', t.link, 'ord', t.ord, 'created', t.created_at,
    'checks', coalesce((select jsonb_agg(c.day order by c.day) from tb_routine_checks c
                         where c.routine_id = t.id and c.day > (now() at time zone 'Asia/Tokyo')::date - 35), '[]'::jsonb))
$$;

create or replace function public.taskboard_board()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_me    text := tb_me();
  v_admin boolean := tb_is_admin(v_me);
begin
  return jsonb_build_object(
    'me', (select jsonb_build_object('id', id, 'name', name, 'admin', admin) from tb_people where id = v_me),
    'today', (now() at time zone 'Asia/Tokyo')::date,
    'people', (select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'slack', slack_id is not null) order by sort) from tb_people),
    'tasks', coalesce((
      select jsonb_agg(tb_task_json(t))
      from tb_tasks t
      where t.status = 'open' or coalesce(t.done_at, t.updated_at) > now() - interval '90 days'
    ), '[]'::jsonb),
    'routines', coalesce((
      select jsonb_agg(tb_routine_json(t) order by t.ord nulls last, t.created_at, t.id)
      from tb_routines t
      where t.active and (v_admin or t.person_id = v_me)
    ), '[]'::jsonb)
  );
end $$;

-- 登録する・直す。p = { id（直す時）, person（管理者がほかの人に付ける時）, title, days:[0..6], est, link }
create or replace function public.taskboard_routine_save(p jsonb)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_me    text := tb_me();
  v_admin boolean := tb_is_admin(v_me);
  v_id    uuid := nullif(p ->> 'id', '')::uuid;
  v_who   text := coalesce(nullif(p ->> 'person', ''), v_me);
  v_title text := btrim(coalesce(p ->> 'title', ''));
  v_est   int  := greatest(0, least(600, coalesce((p ->> 'est')::int, 0)));
  v_days  smallint[];
  v_link  text := nullif(btrim(coalesce(p ->> 'link', '')), '');
  r       tb_routines;
begin
  if v_title = '' or length(v_title) > 100 then raise exception 'bad_title'; end if;
  select coalesce(array_agg(distinct x::smallint order by x::smallint), '{}') into v_days
    from jsonb_array_elements_text(case when jsonb_typeof(p -> 'days') = 'array' then p -> 'days' else '[]'::jsonb end) x
   where x ~ '^[0-6]$';
  if cardinality(v_days) = 0 then raise exception 'bad_days'; end if;
  if v_link is not null and (v_link !~ '^https?://[^[:space:]]+$' or length(v_link) > 1000) then raise exception 'bad_link'; end if;

  if v_id is not null then
    select * into r from tb_routines where id = v_id and active for update;
    if not found or not (v_admin or r.person_id = v_me) then raise exception 'forbidden' using errcode = '42501'; end if;
    update tb_routines set title = v_title, days = v_days, est_min = v_est, link = v_link, updated_at = now() where id = v_id returning * into r;
    return tb_routine_json(r);
  end if;

  if v_who <> v_me and not v_admin then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from tb_people where id = v_who) then raise exception 'bad_person'; end if;
  if (select count(*) from tb_routines where person_id = v_who and active) >= 40 then raise exception 'too_many'; end if;
  insert into tb_routines (person_id, title, days, est_min, link, created_by) values (v_who, v_title, v_days, v_est, v_link, v_me) returning * into r;
  return tb_routine_json(r);
end $$;

-- 並べた順を覚える。p_ids は上からの順（その人の全部のルーティン）。本人か、管理者だけ
create or replace function public.taskboard_routine_order(p_who text, p_ids uuid[])
returns boolean
language plpgsql security definer
set search_path = public
as $$
declare
  v_me text := tb_me();
begin
  if p_who <> v_me and not tb_is_admin(v_me) then raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(array_length(p_ids, 1), 0) > 100 then raise exception 'too_many'; end if;
  update tb_routines t set ord = x.i
    from unnest(p_ids) with ordinality as x(id, i)
   where t.id = x.id and t.person_id = p_who;
  return true;
end $$;

revoke all on function public.taskboard_routine_order(text, uuid[]) from public, anon;
grant execute on function public.taskboard_routine_order(text, uuid[]) to authenticated;
