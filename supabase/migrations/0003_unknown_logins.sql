-- まだ登録のない人がポータルを開いた記録（申込の前に開いた人・先生の初回登録に使う）
create table unknown_logins (
  line_user_id  text primary key,
  line_name     text,
  picture       text,
  first_at      timestamptz not null default now(),
  last_at       timestamptz not null default now(),
  times         int not null default 1
);
alter table unknown_logins enable row level security;
alter table unknown_logins force row level security;
revoke all on unknown_logins from anon;
create policy see on unknown_logins for select to authenticated using (app.is_staff());
grant select on unknown_logins to authenticated;
grant all on unknown_logins to service_role;

-- 開くたびに回数と最後の時刻を更新する
create or replace function note_unknown_login(p_line_user_id text, p_name text, p_picture text) returns void
language sql security definer set search_path = public as $$
  insert into unknown_logins(line_user_id, line_name, picture) values (p_line_user_id, p_name, p_picture)
  on conflict (line_user_id) do update set line_name = excluded.line_name, picture = excluded.picture, last_at = now(), times = unknown_logins.times + 1
$$;
revoke all on function note_unknown_login(text,text,text) from public, anon, authenticated;
grant execute on function note_unknown_login(text,text,text) to service_role;
