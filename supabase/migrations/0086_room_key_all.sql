-- 自分専用の自習室リンク（https://thinking-online.com/room/<鍵>）を、合宿の人と塾生の全員に（2026/12/25 塾長：マイページからコピーできるように）。足すだけ。何度流しても壊れない。
--   開くと、その時の会議の、その人専用の Zoom へ飛ぶ（netlify/functions/room.mjs）。会議が作り直されても・塾生と合宿を1人にまとめても、同じリンクのまま。
--   塾生でもう配ってある鍵（0041）は変えない。鍵は本人にだけ返す（合宿：受け口 ippan.mjs、塾生：下の my_room_key）。
alter table public.camp_members add column if not exists room_key text default replace(gen_random_uuid()::text, '-', '');
create unique index if not exists camp_members_room_key on public.camp_members (room_key);
comment on column public.camp_members.room_key is '自分専用の自習室リンク /room/<key> の鍵。本人のほかには返さない';
alter table public.students alter column room_key set default replace(gen_random_uuid()::text, '-', '');
update public.students set room_key = replace(gen_random_uuid()::text, '-', '') where room_key is null;

create or replace function public.my_room_key()
returns text language sql stable security definer set search_path = public, app as $$
  select room_key from students where person_id = app.pid() and app.role() = 'student' and status = 'enrolled'
$$;
revoke all on function public.my_room_key() from public, anon;
grant execute on function public.my_room_key() to authenticated;
