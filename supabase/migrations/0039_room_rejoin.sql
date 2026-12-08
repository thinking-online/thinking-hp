-- 自習室：同じ人の「入った」がもう一度届いたら（Zoom は、抜けた知らせのあとに同じ入室時刻で入り直しを送ることがある）、
-- 前の記録を「まだいる」に戻す。これまでは、同じ入室時刻の記録があると何もしなかったので、
-- コーチ（THINKINGコーチ）が部屋にいるのに「コーチはいません」になることがあった
create or replace function public.zoom_joined(p_meeting_id bigint, p_uuid text, p_registrant text, p_code text, p_name text, p_at timestamp with time zone)
returns text language plpgsql security definer set search_path to 'public', 'app' as $function$
begin
  if not exists (select 1 from zoom_rooms where meeting_id = p_meeting_id) then return 'not_ours'; end if;
  if exists (select 1 from room_meetings where meeting_uuid = p_uuid and finalized_at is not null) then return 'finalized'; end if;
  insert into room_meetings (meeting_uuid, meeting_id, started_at) values (p_uuid, p_meeting_id, p_at)
    on conflict (meeting_uuid) do nothing;
  insert into room_sessions (student_id, meeting_uuid, meeting_id, registrant_id, display_name, joined_at, source)
    values (app.zoom_student(p_meeting_id, p_registrant, p_code), p_uuid, p_meeting_id, p_registrant, p_name, p_at, 'webhook')
    on conflict (meeting_uuid, display_name, joined_at) do update set left_at = null
      where room_sessions.source = 'webhook';
  return 'ok';
end $function$;
