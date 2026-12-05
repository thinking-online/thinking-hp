-- =====================================================================
-- 自習室（Zoom）とデータベースをつなぐ
--   - Zoom からの知らせ（入った・抜けた・始まった・終わった）を記録する関数
--   - 会議が終わったら、Zoom のレポートで記録を確定させる関数
--   - 生徒が「今日の自習室のリンク」を読む関数
-- 書き込みはすべてサーバー（service_role）だけ。生徒・保護者・先生は読むだけ
-- =====================================================================

-- 出入りの記録に、どの会議か・だれの登録かを足す
alter table room_sessions add column meeting_id bigint;
alter table room_sessions add column registrant_id text;
create index on room_sessions (meeting_uuid) where left_at is null;

-- 会議の回（1日1回）。終わったらレポートで確定させる
create table room_meetings (
  meeting_uuid  text primary key,
  meeting_id    bigint not null references zoom_rooms(meeting_id) on delete cascade,
  started_at    timestamptz,
  ended_at      timestamptz,
  finalized_at  timestamptz,                   -- レポートで確定した時刻。null ならまだ
  tries         int not null default 0         -- レポートを取りに行った回数（出来上がるまで少しかかる）
);
comment on table room_meetings is '自習室の会議の回。終わってしばらくしたら Zoom のレポートで出入りを確定させる';
create index on room_meetings (ended_at) where finalized_at is null;

alter table room_meetings enable row level security;
alter table room_meetings force row level security;
revoke all on room_meetings from anon;
create policy see on room_meetings for select to authenticated using (app.is_staff());
grant select on room_meetings to authenticated;
grant all on room_meetings to service_role;

-- 自習室の仕組みのスイッチ。切り替えの日まではオフ（Zoom に会議を作らない・登録しない）
insert into settings (key, value) values
  ('zoom', '{"enabled": false, "topic": "THINKING 自習室", "start_time": "06:00", "rollover_days": 7}')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- だれの出入りか：登録番号 → 生徒番号 の順で探す
-- ---------------------------------------------------------------------
create or replace function app.zoom_student(p_meeting_id bigint, p_registrant text, p_code text)
returns uuid language sql stable as $$
  select coalesce(
    (select student_id from zoom_links where p_registrant is not null and registrant_id = p_registrant limit 1),
    (select person_id from students where p_code is not null and code = upper(p_code)))
$$;

-- 入った
create or replace function zoom_joined(p_meeting_id bigint, p_uuid text, p_registrant text, p_code text, p_name text, p_at timestamptz)
returns text language plpgsql security definer set search_path = public, app as $$
begin
  if not exists (select 1 from zoom_rooms where meeting_id = p_meeting_id) then return 'not_ours'; end if;
  insert into room_meetings (meeting_uuid, meeting_id, started_at) values (p_uuid, p_meeting_id, p_at)
    on conflict (meeting_uuid) do nothing;
  insert into room_sessions (student_id, meeting_uuid, meeting_id, registrant_id, display_name, joined_at, source)
    values (app.zoom_student(p_meeting_id, p_registrant, p_code), p_uuid, p_meeting_id, p_registrant, p_name, p_at, 'webhook')
    on conflict (meeting_uuid, display_name, joined_at) do nothing;
  return 'ok';
end $$;

-- 抜けた：同じ人のいちばん新しい「入ったまま」の行を閉じる
create or replace function zoom_left(p_meeting_id bigint, p_uuid text, p_registrant text, p_code text, p_name text, p_at timestamptz)
returns text language plpgsql security definer set search_path = public, app as $$
declare v_id uuid;
begin
  if not exists (select 1 from zoom_rooms where meeting_id = p_meeting_id) then return 'not_ours'; end if;
  select id into v_id from room_sessions
   where meeting_uuid = p_uuid and left_at is null and joined_at <= p_at
     and (registrant_id = p_registrant or (p_registrant is null and display_name = p_name))
   order by joined_at desc limit 1;
  if v_id is null then return 'no_open'; end if;
  update room_sessions set left_at = p_at where id = v_id;
  return 'ok';
end $$;

-- 始まった
create or replace function zoom_started(p_meeting_id bigint, p_uuid text, p_at timestamptz)
returns text language plpgsql security definer set search_path = public, app as $$
begin
  if not exists (select 1 from zoom_rooms where meeting_id = p_meeting_id) then return 'not_ours'; end if;
  insert into room_meetings (meeting_uuid, meeting_id, started_at) values (p_uuid, p_meeting_id, p_at)
    on conflict (meeting_uuid) do update set started_at = coalesce(room_meetings.started_at, excluded.started_at);
  return 'ok';
end $$;

-- 終わった：まだ「入ったまま」の行は、終わった時刻で閉じる（レポートで後から正しく直る）
create or replace function zoom_ended(p_meeting_id bigint, p_uuid text, p_at timestamptz)
returns text language plpgsql security definer set search_path = public, app as $$
begin
  if not exists (select 1 from zoom_rooms where meeting_id = p_meeting_id) then return 'not_ours'; end if;
  insert into room_meetings (meeting_uuid, meeting_id, ended_at) values (p_uuid, p_meeting_id, p_at)
    on conflict (meeting_uuid) do update set ended_at = excluded.ended_at;
  update room_sessions set left_at = p_at where meeting_uuid = p_uuid and left_at is null;
  return 'ok';
end $$;

-- レポートで確定：その回の知らせの記録を、レポートの記録に置きかえる
-- p_rows: [{registrant_id, code, name, join, leave}]
create or replace function zoom_finalize(p_uuid text, p_rows jsonb)
returns int language plpgsql security definer set search_path = public, app as $$
declare v_mid bigint; v_n int;
begin
  select meeting_id into v_mid from room_meetings where meeting_uuid = p_uuid;
  if v_mid is null then return -1; end if;
  delete from room_sessions where meeting_uuid = p_uuid and source = 'webhook';
  insert into room_sessions (student_id, meeting_uuid, meeting_id, registrant_id, display_name, joined_at, left_at, source)
  select app.zoom_student(v_mid, r->>'registrant_id', r->>'code'), p_uuid, v_mid, r->>'registrant_id', r->>'name',
         (r->>'join')::timestamptz, (r->>'leave')::timestamptz, 'report'
    from jsonb_array_elements(p_rows) r
   where r->>'join' is not null
  on conflict (meeting_uuid, display_name, joined_at) do update set left_at = excluded.left_at, student_id = excluded.student_id;
  get diagnostics v_n = row_count;
  update room_meetings set finalized_at = now() where meeting_uuid = p_uuid;
  return v_n;
end $$;

revoke all on function zoom_joined(bigint,text,text,text,text,timestamptz), zoom_left(bigint,text,text,text,text,timestamptz),
  zoom_started(bigint,text,timestamptz), zoom_ended(bigint,text,timestamptz), zoom_finalize(text,jsonb) from public, anon, authenticated;
grant execute on function zoom_joined(bigint,text,text,text,text,timestamptz), zoom_left(bigint,text,text,text,text,timestamptz),
  zoom_started(bigint,text,timestamptz), zoom_ended(bigint,text,timestamptz), zoom_finalize(text,jsonb) to service_role;

-- ---------------------------------------------------------------------
-- 生徒がポータルで読む：今使う自習室のリンク
-- 生徒は自分の分だけ。会議の一覧（zoom_rooms）は見せない
-- ---------------------------------------------------------------------
create or replace function my_study_room()
returns table (join_url text, first_day date, last_day date)
language sql stable security definer set search_path = public, app as $$
  select l.join_url, r.first_day, r.last_day
    from zoom_links l join zoom_rooms r using (meeting_id)
   where l.student_id = app.pid() and app.role() = 'student' and r.active
     and r.last_day >= (now() at time zone 'Asia/Tokyo')::date
   order by r.first_day limit 1   -- 期限が残っている中でいちばん古い会議（くり返しの会議なので、初日の前でも入れる）
$$;
revoke all on function my_study_room() from public, anon;
grant execute on function my_study_room() to authenticated;
