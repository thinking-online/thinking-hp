-- 自習室：同じ名前で何人も入る時（ホストの「THINKINGコーチ」を何台かで使う・入り直す）に、
-- 「抜けた」を別の人の回に付けてしまっていたのを直す。
--   これまで：登録の番号がない人（ホストなど）は、名前が同じで開いている回のうち「いちばん新しい回」を閉じていた。
--             入り直し（古い接続が抜けて、同じ時刻に新しい接続が入る）だと、入ったばかりの回を0秒で閉じ、
--             古い回が開いたまま残る。そのため本当にいる人が「いない」、いない人が「いる」になっていた。
--   これから：Zoom が1回の接続ごとに付ける番号（participant の user_id）で、入った回と抜けた回を結ぶ。
--             番号がない古い知らせだけ名前で探し、その時も「その時刻に入ったばかりの回」は最後に回す。
alter table room_sessions add column if not exists zoom_pid text;
comment on column room_sessions.zoom_pid is 'Zoom がその接続に付けた番号（participant.user_id）。抜けた知らせと結ぶのに使う';
create index if not exists room_sessions_open_pid on room_sessions (meeting_uuid, zoom_pid) where left_at is null;

create or replace function public.zoom_joined(p_meeting_id bigint, p_uuid text, p_registrant text, p_code text, p_name text, p_at timestamptz, p_pid text)
returns text language plpgsql security definer set search_path = public, app as $$
begin
  if not exists (select 1 from zoom_rooms where meeting_id = p_meeting_id) then return 'not_ours'; end if;
  if exists (select 1 from room_meetings where meeting_uuid = p_uuid and finalized_at is not null) then return 'finalized'; end if;
  insert into room_meetings (meeting_uuid, meeting_id, started_at) values (p_uuid, p_meeting_id, p_at)
    on conflict (meeting_uuid) do nothing;
  insert into room_sessions (student_id, meeting_uuid, meeting_id, registrant_id, display_name, joined_at, source, zoom_pid)
    values (app.zoom_student(p_meeting_id, p_registrant, p_code), p_uuid, p_meeting_id, p_registrant, p_name, p_at, 'webhook', nullif(p_pid, ''))
    on conflict (meeting_uuid, display_name, joined_at) do update set left_at = null, zoom_pid = coalesce(excluded.zoom_pid, room_sessions.zoom_pid)
      where room_sessions.source = 'webhook';
  return 'ok';
end $$;

create or replace function public.zoom_left(p_meeting_id bigint, p_uuid text, p_registrant text, p_code text, p_name text, p_at timestamptz, p_pid text)
returns text language plpgsql security definer set search_path = public, app as $$
declare v_id uuid;
begin
  if not exists (select 1 from zoom_rooms where meeting_id = p_meeting_id) then return 'not_ours'; end if;
  -- 1. 接続の番号が同じ回
  if coalesce(p_pid, '') <> '' then
    select id into v_id from room_sessions
     where meeting_uuid = p_uuid and left_at is null and zoom_pid = p_pid
     order by joined_at desc limit 1;
  end if;
  -- 2. 番号で見つからない時だけ、登録の番号か名前で。番号の付いた別の接続の回は閉じない。
  --    入ったばかり（同じ時刻）の回より、前から開いている回を先に閉じる
  if v_id is null then
    select id into v_id from room_sessions
     where meeting_uuid = p_uuid and left_at is null and joined_at <= p_at
       and (coalesce(p_pid, '') = '' or zoom_pid is null)
       and (registrant_id = p_registrant or (p_registrant is null and display_name = p_name))
     order by (joined_at = p_at), joined_at desc limit 1;
  end if;
  if v_id is null then return 'no_open'; end if;
  update room_sessions set left_at = p_at where id = v_id;
  return 'ok';
end $$;

revoke all on function public.zoom_joined(bigint, text, text, text, text, timestamptz, text) from public, anon, authenticated;
revoke all on function public.zoom_left(bigint, text, text, text, text, timestamptz, text) from public, anon, authenticated;
grant execute on function public.zoom_joined(bigint, text, text, text, text, timestamptz, text) to service_role;
grant execute on function public.zoom_left(bigint, text, text, text, text, timestamptz, text) to service_role;
