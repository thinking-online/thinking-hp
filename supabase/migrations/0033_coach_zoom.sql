-- コーチ（大学生スタッフなど）の、自習室の専用リンク
-- 自習室は「こちらで登録した人だけ入れる」ので、コーチも生徒と同じように1人ずつ登録する。
-- Zoom の名前は「THINKINGコーチ 名字」。会議を作り直した時も、毎時の見回り（studyroom-hourly）が自動で登録し直す
alter table staff add column if not exists zoom_coach boolean not null default false;
comment on column staff.zoom_coach is '自習室にコーチとして入る人。true なら専用リンクを作る';

create table if not exists staff_zoom (
  person_id     uuid not null references people(id) on delete cascade,
  meeting_id    bigint not null references zoom_rooms(meeting_id) on delete cascade,
  registrant_id text not null,
  join_url      text not null,
  created_at    timestamptz not null default now(),
  primary key (person_id, meeting_id)
);
alter table staff_zoom enable row level security;

-- 自分の専用リンク（今日使える会議の分）。コーチでなければ null
create or replace function public.my_coach_link()
returns text language sql stable security definer set search_path = public, app as $$
  select z.join_url from staff_zoom z join zoom_rooms r on r.meeting_id = z.meeting_id
   where z.person_id = app.pid() and app.is_staff() and r.active
     and (now() at time zone 'Asia/Tokyo')::date between r.first_day and r.last_day
   order by r.first_day limit 1
$$;
revoke all on function public.my_coach_link() from public, anon;
grant execute on function public.my_coach_link() to authenticated;
