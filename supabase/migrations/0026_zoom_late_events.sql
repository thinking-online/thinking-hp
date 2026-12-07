-- 確定（レポートで直した・手で消した）後の回に、遅れて届いた知らせ（Zoom の送り直し）で記録が戻らないようにする
create or replace function zoom_joined(p_meeting_id bigint, p_uuid text, p_registrant text, p_code text, p_name text, p_at timestamptz)
returns text language plpgsql security definer set search_path = public, app as $$
begin
  if not exists (select 1 from zoom_rooms where meeting_id = p_meeting_id) then return 'not_ours'; end if;
  if exists (select 1 from room_meetings where meeting_uuid = p_uuid and finalized_at is not null) then return 'finalized'; end if;
  insert into room_meetings (meeting_uuid, meeting_id, started_at) values (p_uuid, p_meeting_id, p_at)
    on conflict (meeting_uuid) do nothing;
  insert into room_sessions (student_id, meeting_uuid, meeting_id, registrant_id, display_name, joined_at, source)
    values (app.zoom_student(p_meeting_id, p_registrant, p_code), p_uuid, p_meeting_id, p_registrant, p_name, p_at, 'webhook')
    on conflict (meeting_uuid, display_name, joined_at) do nothing;
  return 'ok';
end $$;
revoke all on function zoom_joined(bigint,text,text,text,text,timestamptz) from public, anon, authenticated;
grant execute on function zoom_joined(bigint,text,text,text,text,timestamptz) to service_role;
