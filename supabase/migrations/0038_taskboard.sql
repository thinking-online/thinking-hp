-- =====================================================================
-- タスクボード（/app/tasks/）— 社内5人のタスク管理。塾生ポータルとは別の話
--   tb_people  名簿。ボード内のID・名前・LINEのユーザーID・SlackのメンバーID・招待の合言葉
--   tb_tasks   タスク本体
--   tb_events  タスクごとのやりとり・変更の記録
-- 読み書きは taskboard_* 関数だけ（表は直接さわれない）。
--
-- ログインは塾生ポータルと分けてある（netlify/functions/taskboard-auth.mjs）。
--   通行証の中身は app_role = 'taskboard' と tb = ボード内のID だけ。pid が無いので、
--   生徒・保護者・お金などの表は、行の守り（RLS）で1行も読めない。
--   塾の「スタッフ」として登録する必要もない。
-- はじめての人は、招待リンク（/app/tasks/?invite=合言葉）を LINE で開くと、そのLINEが名簿に結びつく。
--   リンクの一覧は、このファイルの一番下の select で出す。
-- 何度流しても壊れない（表はあれば作らない、関数は上書き）。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 表
-- ---------------------------------------------------------------------

-- 5人の名簿。line_user_id は、本人が招待リンクを開いた時に自動で入る。
create table if not exists public.tb_people (
  id           text primary key,              -- ボード内のID（tetta など）
  name         text not null,                 -- 画面に出る名前
  line_user_id text unique,                   -- LINEのユーザーID（ログインした本人の判定に使う）
  slack_id     text,                          -- SlackのメンバーID（空ならSlackの宛先に出ない）
  sort         int  not null default 0,
  uid          uuid not null unique default gen_random_uuid(),   -- 通行証の sub に入れる番号（塾生ポータルの people.id とは別物）
  invite       text unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')   -- 招待の合言葉（使ったら消える）
);

insert into public.tb_people (id, name, slack_id, sort) values
  ('tetta', 'てった', 'U08HT3YV1C0', 1),
  ('shou',  'しょう', 'U08H88C5E2G', 2),
  ('yuuki', 'ゆうき', 'U08LGQC7D4H', 3),
  ('rui',   'るい',   'U09QQHX2664', 4),
  ('kanna', 'かんな', null,          5)   -- Slack参加後に slack_id を入れる
on conflict (id) do nothing;

-- タスク本体
create table if not exists public.tb_tasks (
  id         uuid primary key default gen_random_uuid(),
  to_id      text not null references public.tb_people(id),   -- 受ける人
  from_id    text not null references public.tb_people(id),   -- 依頼した人
  cat        text not null check (cat in ('sns', 'in', 'out', 're')),  -- SNS / THINKING(内部) / THINKING(外部) / 不動産
  title      text not null check (char_length(title) between 1 and 200),
  detail     text not null default '' check (char_length(detail) <= 4000),
  due        date not null,                                   -- 期限
  plan       date not null,                                   -- やる日
  parts      jsonb not null default '[{"l":"","d":null}]'::jsonb,  -- 小分け [{l:ラベル, d:おわった日時}]
  status     text not null default 'open' check (status in ('open', 'done', 'dropped')),
  seen_at    timestamptz,
  done_at    timestamptz,
  created_by text references public.tb_people(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tb_tasks_to_status_idx on public.tb_tasks (to_id, status);

-- やりとり・変更の記録
create table if not exists public.tb_events (
  id      bigserial primary key,
  task_id uuid not null references public.tb_tasks(id) on delete cascade,
  at      timestamptz not null default now(),
  by_id   text references public.tb_people(id),
  t       text not null,        -- new / move / due / part / done / reopen / drop / edit / note / slack
  b       jsonb not null default '{}'::jsonb
);
create index if not exists tb_events_task_idx on public.tb_events (task_id, at);

-- 表は直接読み書きさせない（必ず下の taskboard_* 関数を通す）
alter table public.tb_people enable row level security;
alter table public.tb_tasks  enable row level security;
alter table public.tb_events enable row level security;
revoke all on public.tb_people, public.tb_tasks, public.tb_events from anon, authenticated;
grant all on public.tb_people, public.tb_tasks, public.tb_events to service_role;   -- ログインの受け口（サーバー）が名簿を読む

-- ---------------------------------------------------------------------
-- 2. ログインした本人を判定する関数（ほかの関数は、すべてここを通る）
--   タスクボードの通行証（app_role = 'taskboard'）で、名簿にいて、LINEが結びついている人だけ通す。
--   名簿から外したい時は、その人の line_user_id を null にする（すぐ入れなくなる）。
-- ---------------------------------------------------------------------
create or replace function public.tb_me()
returns text
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_id text;
begin
  if coalesce(auth.jwt() ->> 'app_role', '') = 'taskboard' then
    select id into v_id from tb_people where id = auth.jwt() ->> 'tb' and line_user_id is not null;
  end if;
  if v_id is null then
    raise exception 'not_staff' using errcode = '42501';
  end if;
  return v_id;
end $$;

-- タスク1件を画面の形（JSON）にする
create or replace function public.tb_task_json(t public.tb_tasks)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', t.id, 'to', t.to_id, 'from', t.from_id, 'cat', t.cat,
    'title', t.title, 'detail', t.detail, 'due', t.due, 'plan', t.plan,
    'parts', t.parts, 'status', t.status, 'seen', t.seen_at,
    'done_at', t.done_at, 'created', t.created_at,
    'ev', coalesce((
      select jsonb_agg(jsonb_build_object('at', e.at, 'by', coalesce(p.name, ''), 't', e.t, 'b', e.b) order by e.at, e.id)
      from tb_events e left join tb_people p on p.id = e.by_id
      where e.task_id = t.id
    ), '[]'::jsonb)
  )
$$;

-- ---------------------------------------------------------------------
-- 3. ボードから呼ぶ関数
-- ---------------------------------------------------------------------

-- 一覧（進行中のすべてと、90日以内に終わったもの）
create or replace function public.taskboard_board()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_me text := tb_me();
begin
  return jsonb_build_object(
    'me', (select jsonb_build_object('id', id, 'name', name) from tb_people where id = v_me),
    'people', (select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'slack', slack_id is not null) order by sort) from tb_people),
    'tasks', coalesce((
      select jsonb_agg(tb_task_json(t))
      from tb_tasks t
      where t.status = 'open' or coalesce(t.done_at, t.updated_at) > now() - interval '90 days'
    ), '[]'::jsonb)
  );
end $$;

-- 依頼を足す。p = {to, from, cat, title, detail, due, parts:[ラベル...]}
create or replace function public.taskboard_add(p jsonb)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_me    text := tb_me();
  v_to    text := p ->> 'to';
  v_from  text := coalesce(p ->> 'from', v_me);
  v_parts jsonb;
  v_t     tb_tasks;
begin
  if not exists (select 1 from tb_people where id = v_to) or not exists (select 1 from tb_people where id = v_from) then
    raise exception 'bad_person';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('l', left(x.v, 60), 'd', null) order by x.n), '[]'::jsonb)
    into v_parts
    from jsonb_array_elements_text(coalesce(p -> 'parts', '[]'::jsonb)) with ordinality as x(v, n);
  if jsonb_array_length(v_parts) < 2 then
    v_parts := '[{"l":"","d":null}]'::jsonb;
  end if;
  insert into tb_tasks (to_id, from_id, cat, title, detail, due, plan, parts, seen_at, created_by)
  values (v_to, v_from, p ->> 'cat', btrim(p ->> 'title'), coalesce(p ->> 'detail', ''),
          (p ->> 'due')::date, (p ->> 'due')::date, v_parts,
          case when v_from = v_to then now() end, v_me)
  returning * into v_t;
  insert into tb_events (task_id, by_id, t) values (v_t.id, v_me, 'new');
  return tb_task_json(v_t);
end $$;

-- 変更。p = {plan} / {due, why} / {cat} / {title, detail} / {status:'dropped'|'open'} / {seen:true}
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
         status = v_t.status, seen_at = v_t.seen_at, updated_at = now()
   where id = p_id
  returning * into v_t;
  return tb_task_json(v_t);
end $$;

-- 小分けのチェック。全部おわると完了、1つでも戻すと進行中に戻る
create or replace function public.taskboard_part(p_id uuid, p_i int, p_done boolean)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_me  text := tb_me();
  v_t   tb_tasks;
  v_all boolean;
begin
  select * into v_t from tb_tasks where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_t.status = 'dropped' then raise exception 'dropped'; end if;
  if p_i < 0 or p_i >= jsonb_array_length(v_t.parts) then raise exception 'bad_part'; end if;

  v_t.parts := jsonb_set(v_t.parts, array[p_i::text, 'd'], case when p_done then to_jsonb(now()) else 'null'::jsonb end);
  if p_done and jsonb_array_length(v_t.parts) > 1 then
    insert into tb_events (task_id, by_id, t, b) values (p_id, v_me, 'part', jsonb_build_object('l', v_t.parts -> p_i ->> 'l'));
  end if;

  select bool_and(x.v ->> 'd' is not null) into v_all from jsonb_array_elements(v_t.parts) as x(v);
  if v_all and v_t.status = 'open' then
    v_t.status := 'done'; v_t.done_at := now();
    insert into tb_events (task_id, by_id, t) values (p_id, v_me, 'done');
  elsif not v_all and v_t.status = 'done' then
    v_t.status := 'open'; v_t.done_at := null;
    insert into tb_events (task_id, by_id, t) values (p_id, v_me, 'reopen');
  end if;

  update tb_tasks set parts = v_t.parts, status = v_t.status, done_at = v_t.done_at, updated_at = now()
   where id = p_id
  returning * into v_t;
  return tb_task_json(v_t);
end $$;

-- ひとこと
create or replace function public.taskboard_note(p_id uuid, p_text text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_me text := tb_me();
  v_t  tb_tasks;
begin
  if coalesce(btrim(p_text), '') = '' then raise exception 'empty'; end if;
  insert into tb_events (task_id, by_id, t, b) values (p_id, v_me, 'note', jsonb_build_object('text', left(btrim(p_text), 1000)));
  update tb_tasks set updated_at = now() where id = p_id returning * into v_t;
  if not found then raise exception 'not_found'; end if;
  return tb_task_json(v_t);
end $$;

-- Slack送信の前に、Netlifyの関数（slack-notify）が呼ぶ。送ってよい相手か確かめ、投稿に必要な情報を返す
create or replace function public.taskboard_slack_prepare(p_id uuid, p_to text)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_me    text := tb_me();
  v_title text;
  v_slack text;
  v_to    text;
  v_from  text;
begin
  select title into v_title from tb_tasks where id = p_id;
  if v_title is null then raise exception 'not_found'; end if;
  select slack_id, name into v_slack, v_to from tb_people where id = p_to;
  if v_slack is null then raise exception 'no_slack'; end if;
  select name into v_from from tb_people where id = v_me;
  return jsonb_build_object('id', p_id, 'title', v_title, 'to_slack', v_slack, 'to_name', v_to, 'from_name', v_from);
end $$;

-- Slackに送れたあとの記録
create or replace function public.taskboard_slack_log(p_id uuid, p_to text, p_text text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_me text := tb_me();
  v_t  tb_tasks;
begin
  insert into tb_events (task_id, by_id, t, b) values (p_id, v_me, 'slack', jsonb_build_object('to', p_to, 'text', left(btrim(p_text), 500)));
  select * into v_t from tb_tasks where id = p_id;
  return tb_task_json(v_t);
end $$;

-- ---------------------------------------------------------------------
-- 4. 実行してよい人
--   ログイン済みの通行証（ロール authenticated）だけ。中で tb_me() が、タスクボードの人かを確かめる
--   （塾生・保護者の通行証で呼んでも not_staff で断る）。
-- ---------------------------------------------------------------------
revoke all on function public.tb_me()                                   from public, anon, authenticated;
revoke all on function public.tb_task_json(public.tb_tasks)             from public, anon, authenticated;
revoke all on function public.taskboard_board()                         from public, anon;
revoke all on function public.taskboard_add(jsonb)                      from public, anon;
revoke all on function public.taskboard_edit(uuid, jsonb)               from public, anon;
revoke all on function public.taskboard_part(uuid, int, boolean)        from public, anon;
revoke all on function public.taskboard_note(uuid, text)                from public, anon;
revoke all on function public.taskboard_slack_prepare(uuid, text)       from public, anon;
revoke all on function public.taskboard_slack_log(uuid, text, text)     from public, anon;

grant execute on function public.taskboard_board()                      to authenticated;
grant execute on function public.taskboard_add(jsonb)                   to authenticated;
grant execute on function public.taskboard_edit(uuid, jsonb)            to authenticated;
grant execute on function public.taskboard_part(uuid, int, boolean)     to authenticated;
grant execute on function public.taskboard_note(uuid, text)             to authenticated;
grant execute on function public.taskboard_slack_prepare(uuid, text)    to authenticated;
grant execute on function public.taskboard_slack_log(uuid, text, text)  to authenticated;

-- ---------------------------------------------------------------------
-- 5. 招待リンクを出す（流した後、下の1行だけを SQL Editor で実行する。結果は人に見せない）
--   select name, 'https://thinking-online.com/app/tasks/?invite=' || invite as link from tb_people where line_user_id is null order by sort;
--   作り直す時： update tb_people set line_user_id = null, invite = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') where id = 'kanna';
-- ---------------------------------------------------------------------
