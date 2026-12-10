-- タスクボード：Todo を自分で並べ替えられるようにする。
-- ord が入っているタスクは、その数字の小さい順。入っていないタスク（新しく来た物・やる日を動かした物）は、その上に期限の近い順で並ぶ。
alter table public.tb_tasks add column if not exists ord double precision;

create or replace function public.tb_task_json(t public.tb_tasks)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', t.id, 'to', t.to_id, 'from', t.from_id, 'cat', t.cat,
    'title', t.title, 'detail', t.detail, 'due', t.due, 'plan', t.plan,
    'parts', t.parts, 'status', t.status, 'seen', t.seen_at,
    'done_at', t.done_at, 'created', t.created_at, 'ord', t.ord,
    'ev', coalesce((
      select jsonb_agg(jsonb_build_object('at', e.at, 'by', coalesce(p.name, ''), 't', e.t, 'b', e.b) order by e.at, e.id)
      from tb_events e left join tb_people p on p.id = e.by_id
      where e.task_id = t.id
    ), '[]'::jsonb)
  )
$$;

create or replace function public.taskboard_edit(p_id uuid, p jsonb)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_me text := tb_me();
  v_t  tb_tasks;
begin
  select * into v_t from tb_tasks where id = p_id for update;
  if not found then raise exception 'not_found'; end if;

  if p ? 'plan' and (p ->> 'plan')::date is distinct from v_t.plan then
    insert into tb_events (task_id, by_id, t, b) values (p_id, v_me, 'move', jsonb_build_object('from', v_t.plan, 'to', p ->> 'plan'));
    v_t.plan := (p ->> 'plan')::date;
    v_t.ord := null;   -- やる日を動かしたら、自分で並べた順からは外す（その日の一番上に出る）
  end if;
  if p ? 'due' and (p ->> 'due')::date is distinct from v_t.due then
    insert into tb_events (task_id, by_id, t, b) values (p_id, v_me, 'due', jsonb_build_object('from', v_t.due, 'to', p ->> 'due', 'why', left(coalesce(p ->> 'why', ''), 300)));
    v_t.due := (p ->> 'due')::date;
  end if;
  if p ? 'cat' then
    if p ->> 'cat' not in ('sns', 'in', 'out', 're') then raise exception 'bad_cat'; end if;
    v_t.cat := p ->> 'cat';
  end if;
  if p ? 'title' then
    v_t.title := btrim(p ->> 'title');
    v_t.detail := coalesce(p ->> 'detail', v_t.detail);
    insert into tb_events (task_id, by_id, t) values (p_id, v_me, 'edit');
  end if;
  if p ->> 'status' = 'dropped' and v_t.status <> 'dropped' then
    v_t.status := 'dropped';
    insert into tb_events (task_id, by_id, t) values (p_id, v_me, 'drop');
  elsif p ->> 'status' = 'open' and v_t.status = 'dropped' then
    v_t.status := 'open';
    insert into tb_events (task_id, by_id, t) values (p_id, v_me, 'reopen');
  end if;
  if (p ->> 'seen')::boolean is true and v_t.seen_at is null then
    v_t.seen_at := now();
  end if;

  update tb_tasks
     set plan = v_t.plan, due = v_t.due, cat = v_t.cat, title = v_t.title, detail = v_t.detail,
         status = v_t.status, seen_at = v_t.seen_at, ord = v_t.ord, updated_at = now()
   where id = p_id
  returning * into v_t;
  return tb_task_json(v_t);
end $$;

-- 並べた順を覚える。p_ids は上からの順。空で呼ぶと、その人のボードの並びを「期限の近い順」に戻す。
create or replace function public.taskboard_order(p_to text, p_ids uuid[])
returns boolean
language plpgsql security definer
set search_path = public
as $$
declare
  v_me text := tb_me();
begin
  if coalesce(array_length(p_ids, 1), 0) > 500 then raise exception 'too_many'; end if;
  if coalesce(array_length(p_ids, 1), 0) = 0 then
    update tb_tasks set ord = null where to_id = p_to and ord is not null;
  else
    update tb_tasks t set ord = x.i
      from unnest(p_ids) with ordinality as x(id, i)
     where t.id = x.id and t.to_id = p_to;
  end if;
  return true;
end $$;

revoke all on function public.taskboard_order(text, uuid[]) from public, anon;
grant execute on function public.taskboard_order(text, uuid[]) to authenticated;
