-- 生徒の「自習室はいつもここから」決まったリンク
--   https://thinking-online.com/room/<room_key>
-- 開くと、その日の会議の、その生徒の専用 Zoom リンク（zoom_links.join_url）へ飛ぶ（netlify/functions/room.mjs）。
-- LINE のポータルを開かなくても入れる。生徒として入るので、自習時間もいつもどおり記録される。
alter table students add column if not exists room_key text unique;
comment on column students.room_key is '自習室の決まったリンク /room/<key> の鍵。作り直すと前のリンクは使えなくなる';

-- 鍵を出す（なければ作る）。p_new = true なら作り直す（塾長・先生）
create or replace function public.admin_room_key(p_student uuid, p_new boolean default false)
returns text language plpgsql security definer set search_path = public, app as $$
declare k text;
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  select room_key into k from students where person_id = p_student;
  if not found then raise exception 'not_found'; end if;
  if k is null or p_new then
    k := app.new_coach_key();
    update students set room_key = k where person_id = p_student;
    insert into audit_log (actor, action, target, detail) values (app.pid(), case when p_new then 'room_key_new' else 'room_key' end, p_student, '{}'::jsonb);
  end if;
  return k;
end $$;
revoke all on function public.admin_room_key(uuid, boolean) from public, anon;
grant execute on function public.admin_room_key(uuid, boolean) to authenticated;
