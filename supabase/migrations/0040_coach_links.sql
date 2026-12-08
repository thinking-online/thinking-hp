-- コーチ（大学生アルバイトなど）の「いつもここから入る」決まったリンク
--   https://thinking-online.com/coach/<coach_key>
-- Zoom の専用リンク（staff_zoom.join_url）は、会議を作り直すたびに変わる。
-- 決まったリンクを開くと、その日の会議の専用リンクへ自動で飛ぶ（netlify/functions/coach.mjs）。
-- コーチは LINE でログインしなくてよい（リンクを知っていることが本人のしるし）。
alter table staff add column if not exists coach_key text unique;
comment on column staff.coach_key is 'コーチの決まったリンク /coach/<key> の鍵。作り直すと前のリンクは使えなくなる';

create or replace function app.new_coach_key() returns text language sql volatile as
$$ select substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 24) $$;

update staff set coach_key = app.new_coach_key() where zoom_coach and coach_key is null;

-- 一覧（塾長・先生）：コーチと、その決まったリンク・Zoomの準備・最後に入った時
create or replace function public.admin_coaches()
returns jsonb language plpgsql stable security definer set search_path = public, app as $$
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(x order by x->>'name') from (
    select jsonb_build_object(
      'pid', s.person_id, 'name', p.name, 'key', s.coach_key, 'login', p.line_user_id is not null,
      'ready', exists (select 1 from staff_zoom z join zoom_rooms r on r.meeting_id = z.meeting_id
                        where z.person_id = s.person_id and r.active and (now() at time zone 'Asia/Tokyo')::date between r.first_day and r.last_day),
      'last_in', (select max(joined_at) from room_sessions rs where rs.student_id is null
                   and rs.display_name = 'THINKINGコーチ ' || split_part(regexp_replace(btrim(p.name), '　', ' ', 'g'), ' ', 1)),
      'week_min', (select coalesce(sum(extract(epoch from (coalesce(rs.left_at, now()) - rs.joined_at)) / 60), 0)::int from room_sessions rs
                    where rs.student_id is null and rs.joined_at > now() - interval '7 days'
                      and rs.display_name = 'THINKINGコーチ ' || split_part(regexp_replace(btrim(p.name), '　', ' ', 'g'), ' ', 1))
    ) x
    from staff s join people p on p.id = s.person_id where s.zoom_coach) q), '[]'::jsonb);
end $$;
revoke all on function public.admin_coaches() from public, anon;
grant execute on function public.admin_coaches() to authenticated;

-- コーチを足す（名前だけ。LINEのログインはいらない）
create or replace function public.admin_coach_add(p_name text)
returns jsonb language plpgsql security definer set search_path = public, app as $$
declare pid uuid; k text := app.new_coach_key();
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  if coalesce(btrim(p_name), '') = '' or length(p_name) > 40 then raise exception 'bad_name'; end if;
  insert into people (kind, name) values ('staff', btrim(p_name)) returning id into pid;
  insert into staff (person_id, role, zoom_coach, coach_key) values (pid, 'viewer', true, k);
  insert into audit_log (actor, action, target, detail) values (app.pid(), 'coach_add', pid, jsonb_build_object('name', btrim(p_name)));
  return jsonb_build_object('pid', pid, 'key', k);
end $$;
revoke all on function public.admin_coach_add(text) from public, anon;
grant execute on function public.admin_coach_add(text) to authenticated;

-- リンクを作り直す（前のリンクは使えなくなる）／コーチをやめる
create or replace function public.admin_coach_set(p_pid uuid, p_action text)
returns jsonb language plpgsql security definer set search_path = public, app as $$
declare k text;
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  if p_action = 'rekey' then
    k := app.new_coach_key();
    update staff set coach_key = k where person_id = p_pid and zoom_coach;
    if not found then raise exception 'not_found'; end if;
  elsif p_action = 'stop' then
    update staff set zoom_coach = false, coach_key = null where person_id = p_pid;
    if not found then raise exception 'not_found'; end if;
  else raise exception 'bad_action'; end if;
  insert into audit_log (actor, action, target, detail) values (app.pid(), 'coach_' || p_action, p_pid, '{}'::jsonb);
  return jsonb_build_object('key', k);
end $$;
revoke all on function public.admin_coach_set(uuid, text) from public, anon;
grant execute on function public.admin_coach_set(uuid, text) to authenticated;
