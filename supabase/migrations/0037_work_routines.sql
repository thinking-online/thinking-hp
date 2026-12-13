-- 依頼ボードに「毎日のルーティン」を足す
--   work_routines        ルーティン（だれの・名前・やる曜日・かかる時間の目安）
--   work_routine_checks  その日にやった印（1日1つ）。やらなかった日は、何も残らない（次の日に持ち越さない）
-- 依頼との違い：依頼は終わるまで残る。ルーティンは毎日あたらしく始まる。
--   スタッフ … 自分のルーティンを登録して、印を付ける
--   塾長     … 全員のルーティンと、今日やったかどうかを見られる。だれの分でも登録・直せる

create table if not exists work_routines (
  id         uuid primary key default gen_random_uuid(),
  person_id  uuid not null references people(id) on delete cascade,
  title      text not null,
  days       smallint[] not null default '{0,1,2,3,4,5,6}',   -- やる曜日（0=日 … 6=土）
  est_min    int not null default 0 check (est_min between 0 and 600),   -- かかる時間の目安（分）。0 は決めない
  active     boolean not null default true,                   -- やめたルーティンは false（記録は残す）
  created_by uuid references people(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table work_routines enable row level security;
revoke all on work_routines from anon, authenticated;
grant all on work_routines to service_role;
create index if not exists work_routines_person on work_routines (person_id) where active;

create table if not exists work_routine_checks (
  routine_id uuid not null references work_routines(id) on delete cascade,
  day        date not null,
  done_at    timestamptz not null default now(),
  primary key (routine_id, day)
);
alter table work_routine_checks enable row level security;
revoke all on work_routine_checks from anon, authenticated;
grant all on work_routine_checks to service_role;

-- まとめて読む（0036 の物に、ルーティンとスタッフの一覧を足す）
create or replace function public.work_board()
returns jsonb language plpgsql stable security definer set search_path = public, app as $$
declare own boolean := app.is_owner(); today date := (now() at time zone 'Asia/Tokyo')::date;
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'now', now(),
    'me', jsonb_build_object('id', app.pid(), 'name', (select name from people where id = app.pid()), 'owner', own),
    'cap', coalesce((select value from settings where key = 'work_cap'), '[120,120,120,120,120,120,120]'::jsonb),
    'list', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'by', r.requester_id, 'by_name', r.requester_name, 'kind', r.kind, 'title', r.title, 'detail', r.detail,
        'due', r.due, 'parts', r.parts, 'est', r.est_min, 'pin', r.pin, 'status', r.status, 'seen', r.seen_at,
        'done_at', r.done_at, 'created', r.created_at,
        'ev', (select coalesce(jsonb_agg(jsonb_build_object('at', e.at, 'by', e.by_name, 't', e.type, 'b', e.body) order by e.id), '[]'::jsonb)
                 from work_events e where e.request_id = r.id)
      ) order by r.due, r.created_at), '[]'::jsonb)
      from work_requests r
      where r.status = 'open' or r.updated_at > now() - interval '90 days'),
    -- ルーティン：自分の分（塾長は全員の分）。checks は、この35日でやった日
    'routines', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'person', t.person_id, 'person_name', p.name, 'title', t.title, 'days', to_jsonb(t.days), 'est', t.est_min,
        'checks', (select coalesce(jsonb_agg(c.day order by c.day), '[]'::jsonb) from work_routine_checks c where c.routine_id = t.id and c.day > today - 35)
      ) order by t.created_at), '[]'::jsonb)
      from work_routines t join people p on p.id = t.person_id
      where t.active and (own or t.person_id = app.pid())),
    -- 塾長がルーティンを登録する相手（スタッフ全員）
    'staff', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name), '[]'::jsonb)
      from staff s join people p on p.id = s.person_id where own)
  );
end $$;

-- ルーティンを登録する・直す。p = { id（直す時）, person（塾長がほかの人に付ける時）, title, days: [0..6], est }
create or replace function public.work_routine_save(p jsonb)
returns uuid language plpgsql security definer set search_path = public, app as $$
declare own boolean := app.is_owner(); v_id uuid := nullif(p->>'id', '')::uuid; v_who uuid := coalesce(nullif(p->>'person', '')::uuid, app.pid());
        v_title text := btrim(coalesce(p->>'title', '')); v_days smallint[]; v_est int := greatest(0, least(600, coalesce((p->>'est')::int, 0))); r work_routines;
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  if v_title = '' or length(v_title) > 100 then raise exception 'title'; end if;
  select coalesce(array_agg(distinct x::smallint order by x::smallint), '{}') into v_days from jsonb_array_elements_text(coalesce(p->'days', '[]'::jsonb)) x where x::int between 0 and 6;
  if cardinality(v_days) = 0 then raise exception 'days'; end if;
  if v_id is not null then
    select * into r from work_routines where id = v_id for update;
    if not found or not (own or r.person_id = app.pid()) then raise exception 'forbidden'; end if;
    update work_routines set title = v_title, days = v_days, est_min = v_est, updated_at = now() where id = v_id;
    return v_id;
  end if;
  if v_who <> app.pid() and not own then raise exception 'forbidden'; end if;
  if not exists (select 1 from staff s where s.person_id = v_who) then raise exception 'person'; end if;
  if (select count(*) from work_routines where person_id = v_who and active) >= 40 then raise exception 'too many'; end if;
  insert into work_routines (person_id, title, days, est_min, created_by) values (v_who, v_title, v_days, v_est, app.pid()) returning id into v_id;
  return v_id;
end $$;

-- ルーティンをやめる（記録は残る）
create or replace function public.work_routine_stop(p_id uuid)
returns void language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  update work_routines set active = false, updated_at = now() where id = p_id and (app.is_owner() or person_id = app.pid());
  if not found then raise exception 'forbidden'; end if;
end $$;

-- 今日の分に「やった」印を付ける・外す（本人だけ。今日の分だけ）
create or replace function public.work_routine_check(p_id uuid, p_done boolean)
returns void language plpgsql security definer set search_path = public, app as $$
declare today date := (now() at time zone 'Asia/Tokyo')::date;
begin
  if not exists (select 1 from work_routines where id = p_id and active and person_id = app.pid()) or not app.is_staff() then raise exception 'forbidden'; end if;
  if p_done then insert into work_routine_checks (routine_id, day) values (p_id, today) on conflict do nothing;
  else delete from work_routine_checks where routine_id = p_id and day = today; end if;
end $$;

revoke all on function public.work_routine_save(jsonb), public.work_routine_stop(uuid), public.work_routine_check(uuid, boolean) from public, anon;
grant execute on function public.work_routine_save(jsonb), public.work_routine_stop(uuid), public.work_routine_check(uuid, boolean) to authenticated;
