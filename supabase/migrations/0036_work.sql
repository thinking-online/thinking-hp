-- スタッフから塾長への「依頼」を持つ（依頼ボード /app/work/）
--   work_requests  依頼。種類・件名・内容・期限・分けて数える物（parts）・1つにかかる時間・やる日の指定
--   work_events    依頼の記録（出した・期限を変えた・ひとこと・完了・取り下げ）。消さない
--   settings.work_cap  塾長が依頼に使える時間（分）。[日,月,火,水,木,金,土]
-- 読み書きは下の関数だけ（表は直接さわれない）。
--   塾長（owner）   … すべて見られる・進める・直せる
--   ほかのスタッフ … 依頼を出す。全部の依頼の予定は見られる（期限を決める時の混み具合を出すため）。直せるのは自分が出した依頼だけ

create or replace function app.is_owner() returns boolean language sql stable security definer set search_path = public as
  $$ select app.role() = 'staff' and exists (select 1 from public.staff s where s.person_id = app.pid() and s.role = 'owner') $$;

create table if not exists work_requests (
  id             uuid primary key default gen_random_uuid(),
  requester_id   uuid references people(id) on delete set null,
  requester_name text not null,
  kind           text not null default '',          -- 種類（赤本・過去問｜英語｜完成PDF作成 など。自由に）
  title          text not null,                     -- 対象・件名
  detail         text not null default '',
  due            date not null,                     -- 期限
  parts          jsonb not null,                    -- [{ "l": "2022年度", "d": 終わった時刻 か null }, …]。分けない依頼は1つだけ
  est_min        int not null default 30 check (est_min between 5 and 600),   -- 1つにかかる時間（分）
  pin            date,                              -- 「この日にやる」と決めた日（なければ おまかせ）
  status         text not null default 'open' check (status in ('open', 'done', 'dropped')),
  seen_at        timestamptz,                       -- 塾長が見た時刻（null は「新しく届いた・動きがあった」）
  done_at        timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
alter table work_requests enable row level security;
revoke all on work_requests from anon, authenticated;
grant all on work_requests to service_role;
create index if not exists work_requests_open on work_requests (due) where status = 'open';

create table if not exists work_events (
  id         bigint generated always as identity primary key,
  request_id uuid not null references work_requests(id) on delete cascade,
  at         timestamptz not null default now(),
  by_id      uuid references people(id) on delete set null,
  by_name    text not null,
  type       text not null check (type in ('new', 'due', 'note', 'done', 'reopen', 'drop', 'edit')),
  body       jsonb not null default '{}'::jsonb
);
alter table work_events enable row level security;
revoke all on work_events from anon, authenticated;
grant all on work_events to service_role;
create index if not exists work_events_req on work_events (request_id, id);

-- 記録を1行足す（中だけで使う）
create or replace function app.work_log(p_id uuid, p_type text, p_body jsonb) returns void
language sql security definer set search_path = public, app as $$
  insert into work_events (request_id, by_id, by_name, type, body)
  values (p_id, app.pid(), coalesce((select name from people where id = app.pid()), ''), p_type, coalesce(p_body, '{}'::jsonb));
$$;
revoke all on function app.work_log(uuid, text, jsonb) from public, anon, authenticated;

-- まとめて読む：開いている依頼ぜんぶと、この90日に終わった・取り下げた依頼
create or replace function public.work_board()
returns jsonb language plpgsql stable security definer set search_path = public, app as $$
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'now', now(),
    'me', jsonb_build_object('id', app.pid(), 'name', (select name from people where id = app.pid()), 'owner', app.is_owner()),
    'cap', coalesce((select value from settings where key = 'work_cap'), '[120,120,120,120,120,120,120]'::jsonb),
    'list', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'by', r.requester_id, 'by_name', r.requester_name, 'kind', r.kind, 'title', r.title, 'detail', r.detail,
        'due', r.due, 'parts', r.parts, 'est', r.est_min, 'pin', r.pin, 'status', r.status, 'seen', r.seen_at,
        'done_at', r.done_at, 'created', r.created_at,
        'ev', (select coalesce(jsonb_agg(jsonb_build_object('at', e.at, 'by', e.by_name, 't', e.type, 'b', e.body) order by e.id), '[]'::jsonb)
                 from work_events e where e.request_id = r.id)
      ) order by r.due, r.created_at), '[]'::jsonb)
      from work_requests r
      where r.status = 'open' or r.updated_at > now() - interval '90 days')
  );
end $$;

-- 依頼を出す。p = { kind, title, detail, due, parts: ["2022年度", …] }
create or replace function public.work_add(p jsonb)
returns uuid language plpgsql security definer set search_path = public, app as $$
declare v_id uuid; v_title text := btrim(coalesce(p->>'title', '')); v_kind text := btrim(coalesce(p->>'kind', ''));
        v_parts jsonb; v_est int; v_due date := (p->>'due')::date;
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  if v_title = '' or length(v_title) > 200 then raise exception 'title'; end if;
  if v_due is null or v_due < (now() at time zone 'Asia/Tokyo')::date - 1 or v_due > (now() at time zone 'Asia/Tokyo')::date + 730 then raise exception 'due'; end if;
  if jsonb_typeof(p->'parts') = 'array' and jsonb_array_length(p->'parts') between 1 and 60 then
    select jsonb_agg(jsonb_build_object('l', left(x, 60), 'd', null) order by n) into v_parts from jsonb_array_elements_text(p->'parts') with ordinality t(x, n);
  else
    v_parts := '[{"l":"","d":null}]'::jsonb;
  end if;
  -- 1つにかかる時間は、同じ種類の前の依頼にあわせる（なければ30分）
  select est_min into v_est from work_requests where kind = v_kind and v_kind <> '' order by created_at desc limit 1;
  insert into work_requests (requester_id, requester_name, kind, title, detail, due, parts, est_min, seen_at)
  values (app.pid(), coalesce((select name from people where id = app.pid()), ''), left(v_kind, 80), v_title, left(coalesce(p->>'detail', ''), 4000),
          v_due, v_parts, coalesce(v_est, 30), case when app.is_owner() then now() end)
  returning id into v_id;
  perform app.work_log(v_id, 'new', '{}'::jsonb);
  return v_id;
end $$;

-- 依頼を直す。p に入っている物だけ変える
--   塾長：kind, title, detail, due(+why), est, pin, seen, status（'dropped' / 'open'）
--   出した本人：kind, title, detail, due(+why), status（'dropped' だけ）
create or replace function public.work_edit(p_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = public, app as $$
declare r work_requests; own boolean := app.is_owner(); v_due date; v_t text;
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  select * into r from work_requests where id = p_id for update;
  if not found then raise exception 'not found'; end if;
  if not (own or r.requester_id = app.pid()) then raise exception 'forbidden'; end if;

  if p ? 'title' or p ? 'kind' or p ? 'detail' then
    v_t := btrim(coalesce(p->>'title', r.title));
    if v_t = '' or length(v_t) > 200 then raise exception 'title'; end if;
    update work_requests set title = v_t, kind = left(btrim(coalesce(p->>'kind', r.kind)), 80), detail = left(coalesce(p->>'detail', r.detail), 4000) where id = p_id;
    perform app.work_log(p_id, 'edit', '{}'::jsonb);
  end if;
  if p ? 'due' then
    v_due := (p->>'due')::date;
    if v_due is null then raise exception 'due'; end if;
    if v_due <> r.due then
      update work_requests set due = v_due where id = p_id;
      perform app.work_log(p_id, 'due', jsonb_build_object('from', r.due, 'to', v_due, 'why', left(coalesce(p->>'why', ''), 300)));
    end if;
  end if;
  if p ? 'status' then
    if p->>'status' = 'dropped' and r.status = 'open' then
      update work_requests set status = 'dropped' where id = p_id;
      perform app.work_log(p_id, 'drop', '{}'::jsonb);
    elsif p->>'status' = 'open' and own and r.status = 'dropped' then
      update work_requests set status = 'open' where id = p_id;
      perform app.work_log(p_id, 'reopen', '{}'::jsonb);
    else raise exception 'status'; end if;
  end if;
  if own then
    if p ? 'est' then update work_requests set est_min = greatest(5, least(600, (p->>'est')::int)) where id = p_id; end if;
    if p ? 'pin' then update work_requests set pin = nullif(p->>'pin', '')::date where id = p_id; end if;
    if p ? 'seen' then update work_requests set seen_at = now() where id = p_id; end if;
  else
    -- 出した本人が直した時は、塾長の「新しく届いた」にもう一度出す
    update work_requests set seen_at = null where id = p_id;
  end if;
  update work_requests set updated_at = now() where id = p_id;
end $$;

-- 1つ分を「おわり」にする・戻す（塾長だけ）。全部おわったら依頼も完了になる
create or replace function public.work_part(p_id uuid, p_i int, p_done boolean)
returns void language plpgsql security definer set search_path = public, app as $$
declare r work_requests; v_parts jsonb; v_all boolean;
begin
  if not app.is_owner() then raise exception 'forbidden'; end if;
  select * into r from work_requests where id = p_id for update;
  if not found or r.status = 'dropped' then raise exception 'not found'; end if;
  if p_i < 0 or p_i >= jsonb_array_length(r.parts) then raise exception 'part'; end if;
  v_parts := jsonb_set(r.parts, array[p_i::text, 'd'], case when p_done then to_jsonb(now()) else 'null'::jsonb end);
  select bool_and(x->>'d' is not null) into v_all from jsonb_array_elements(v_parts) x;
  update work_requests set parts = v_parts, updated_at = now(),
         status = case when v_all then 'done' else 'open' end, done_at = case when v_all then now() end where id = p_id;
  if v_all and r.status <> 'done' then perform app.work_log(p_id, 'done', '{}'::jsonb);
  elsif not v_all and r.status = 'done' then perform app.work_log(p_id, 'reopen', '{}'::jsonb); end if;
end $$;

-- ひとこと書く（塾長と、出した本人）
create or replace function public.work_note(p_id uuid, p_text text)
returns void language plpgsql security definer set search_path = public, app as $$
declare r work_requests; own boolean := app.is_owner(); v text := btrim(coalesce(p_text, ''));
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  select * into r from work_requests where id = p_id for update;
  if not found then raise exception 'not found'; end if;
  if not (own or r.requester_id = app.pid()) then raise exception 'forbidden'; end if;
  if v = '' then return; end if;
  perform app.work_log(p_id, 'note', jsonb_build_object('text', left(v, 1000)));
  update work_requests set updated_at = now(), seen_at = case when own then seen_at end where id = p_id;
end $$;

-- 依頼に使える時間を決める（塾長だけ）。p = [日,月,火,水,木,金,土] の分
create or replace function public.work_set_cap(p jsonb)
returns void language plpgsql security definer set search_path = public, app as $$
declare v jsonb;
begin
  if not app.is_owner() then raise exception 'forbidden'; end if;
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) <> 7 then raise exception 'cap'; end if;
  select jsonb_agg(greatest(0, least(720, (x #>> '{}')::int)) order by n) into v from jsonb_array_elements(p) with ordinality t(x, n);
  insert into settings (key, value) values ('work_cap', v) on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

revoke all on function public.work_board(), public.work_add(jsonb), public.work_edit(uuid, jsonb), public.work_part(uuid, int, boolean),
  public.work_note(uuid, text), public.work_set_cap(jsonb) from public, anon;
grant execute on function public.work_board(), public.work_add(jsonb), public.work_edit(uuid, jsonb), public.work_part(uuid, int, boolean),
  public.work_note(uuid, text), public.work_set_cap(jsonb) to authenticated;
