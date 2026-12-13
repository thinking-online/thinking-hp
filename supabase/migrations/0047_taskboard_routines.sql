-- タスクボードに「毎日のルーティン」を足す
--   tb_routines        ルーティン（だれの・やること・やる曜日・かかる時間の目安）
--   tb_routine_checks  その日に「やった」印（1日1つ）。やらなかった日は何も残らない（次の日に持ち越さない）
-- タスクとの違い：タスクは終わるまで残る。ルーティンは毎日あたらしく始まり、登録した順で並ぶ。期限や「やる日」は持たない。
--   本人   … 自分のルーティンを登録・直す・やめる。印を付けられるのは本人だけ（今日の分だけ）
--   管理者 … tb_people.admin が true の人（塾長）。全員のルーティンと記録を見られて、だれの分でも登録・直せる
-- 塾生ポータルの表・関数には触らない。入口は今までどおり tb_me()（タスクボード専用の通行証）だけ。

alter table public.tb_people add column if not exists admin boolean not null default false;
update public.tb_people set admin = true where id = 'tetta';

create table if not exists public.tb_routines (
  id         uuid primary key default gen_random_uuid(),
  person_id  text not null references public.tb_people(id) on delete cascade,
  title      text not null check (length(title) between 1 and 100),
  days       smallint[] not null default '{0,1,2,3,4,5,6}',              -- やる曜日（0=日 … 6=土）
  est_min    int not null default 0 check (est_min between 0 and 600),   -- かかる時間の目安（分）。0 は決めない
  active     boolean not null default true,                              -- やめたルーティンは false（記録は残す）
  created_by text references public.tb_people(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tb_routines enable row level security;
revoke all on public.tb_routines from anon, authenticated;
grant all on public.tb_routines to service_role;
create index if not exists tb_routines_person on public.tb_routines (person_id) where active;

create table if not exists public.tb_routine_checks (
  routine_id uuid not null references public.tb_routines(id) on delete cascade,
  day        date not null,
  done_at    timestamptz not null default now(),
  primary key (routine_id, day)
);
alter table public.tb_routine_checks enable row level security;
revoke all on public.tb_routine_checks from anon, authenticated;
grant all on public.tb_routine_checks to service_role;

create or replace function public.tb_is_admin(p_me text)
returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select admin from tb_people where id = p_me), false) $$;

-- 画面へ渡す形。checks は、この35日で「やった」日
create or replace function public.tb_routine_json(t public.tb_routines)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', t.id, 'person', t.person_id, 'title', t.title, 'days', to_jsonb(t.days), 'est', t.est_min, 'created', t.created_at,
    'checks', coalesce((select jsonb_agg(c.day order by c.day) from tb_routine_checks c
                         where c.routine_id = t.id and c.day > (now() at time zone 'Asia/Tokyo')::date - 35), '[]'::jsonb))
$$;

-- 一覧（0038 の物に、管理者かどうか・今日の日付・ルーティンを足す）。ルーティンは自分の分だけ。管理者は全員の分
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
      select jsonb_agg(tb_routine_json(t) order by t.created_at, t.id)
      from tb_routines t
      where t.active and (v_admin or t.person_id = v_me)
    ), '[]'::jsonb)
  );
end $$;

-- 登録する・直す。p = { id（直す時）, person（管理者がほかの人に付ける時）, title, days:[0..6], est }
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
  r       tb_routines;
begin
  if v_title = '' or length(v_title) > 100 then raise exception 'bad_title'; end if;
  select coalesce(array_agg(distinct x::smallint order by x::smallint), '{}') into v_days
    from jsonb_array_elements_text(case when jsonb_typeof(p -> 'days') = 'array' then p -> 'days' else '[]'::jsonb end) x
   where x ~ '^[0-6]$';
  if cardinality(v_days) = 0 then raise exception 'bad_days'; end if;

  if v_id is not null then
    select * into r from tb_routines where id = v_id and active for update;
    if not found or not (v_admin or r.person_id = v_me) then raise exception 'forbidden' using errcode = '42501'; end if;
    update tb_routines set title = v_title, days = v_days, est_min = v_est, updated_at = now() where id = v_id returning * into r;
    return tb_routine_json(r);
  end if;

  if v_who <> v_me and not v_admin then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from tb_people where id = v_who) then raise exception 'bad_person'; end if;
  if (select count(*) from tb_routines where person_id = v_who and active) >= 40 then raise exception 'too_many'; end if;
  insert into tb_routines (person_id, title, days, est_min, created_by) values (v_who, v_title, v_days, v_est, v_me) returning * into r;
  return tb_routine_json(r);
end $$;

-- やめる（記録は残る）
create or replace function public.taskboard_routine_stop(p_id uuid)
returns boolean
language plpgsql security definer
set search_path = public
as $$
declare
  v_me text := tb_me();
begin
  update tb_routines set active = false, updated_at = now()
   where id = p_id and active and (tb_is_admin(v_me) or person_id = v_me);
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
  return true;
end $$;

-- 今日の分に「やった」印を付ける・外す（本人だけ。今日の分だけ。管理者でも、ほかの人の印は付けられない）
create or replace function public.taskboard_routine_check(p_id uuid, p_done boolean)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_me  text := tb_me();
  v_day date := (now() at time zone 'Asia/Tokyo')::date;
  r     tb_routines;
begin
  select * into r from tb_routines where id = p_id and active and person_id = v_me;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_done then insert into tb_routine_checks (routine_id, day) values (p_id, v_day) on conflict do nothing;
  else delete from tb_routine_checks where routine_id = p_id and day = v_day; end if;
  return tb_routine_json(r);
end $$;

revoke all on function public.tb_is_admin(text), public.tb_routine_json(public.tb_routines) from public, anon, authenticated;
revoke all on function public.taskboard_routine_save(jsonb), public.taskboard_routine_stop(uuid), public.taskboard_routine_check(uuid, boolean) from public, anon;
grant execute on function public.taskboard_routine_save(jsonb), public.taskboard_routine_stop(uuid), public.taskboard_routine_check(uuid, boolean) to authenticated;
