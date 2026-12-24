-- =====================================================================
-- 過去問カルテ（2026/12/24）。過去問の記録と、合格最低点との差の判定。画面は /app/kakomon/
-- もとは外で作った一式（01_tables.sql）。表を足すだけで、今の表・ログインには触らない。
-- 生徒の番号（student_id）は students.code（T番号）。ログインはポータルの通行証（app.pid() / app.is_staff()）。
-- 大学データ（kakomon_data の中身）は、東進の資料をもとにした数字を含むので、このリポジトリに入れない。データベースに直接入れる。
-- =====================================================================
create table if not exists public.kakomon_profiles(
  student_id text primary key,
  wishes     jsonb not null default '[]' check (jsonb_typeof(wishes)='array' and pg_column_size(wishes)<4000),
  eiken      jsonb not null default '[]' check (jsonb_typeof(eiken)='array' and pg_column_size(eiken)<8000),
  templates  jsonb not null default '{}' check (jsonb_typeof(templates)='object' and pg_column_size(templates)<200000),
  updated_at timestamptz not null default now()
);

create table if not exists public.kakomon_records(
  student_id text not null,
  id         bigint not null,                                   -- 画面側で作る番号（生徒ごとに重ならない）
  status     text not null check (status in ('final','draft')), -- final=判定済み / draft=入力途中
  univ       text not null check (length(univ)<=200),
  form       text not null default '' check (length(form)<=200),
  year       int  not null check (year between 2000 and 2100),
  solved_on  date not null,
  answers    jsonb not null default '{}' check (pg_column_size(answers)<20000),  -- 正答数・点数だけ
  layout     jsonb not null default '{}' check (pg_column_size(layout)<20000),   -- 入力した時の問題数・配点（控え）
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(student_id,id)
);
create index if not exists kakomon_records_final on public.kakomon_records(student_id,solved_on desc) where status='final';

create table if not exists public.kakomon_settings(
  id int primary key check (id=1),
  body jsonb not null default '{}' check (pg_column_size(body)<4000),
  updated_at timestamptz not null default now()
);

-- 大学データ（問題数・配点・最低点）。中身は 04_data.sql で入れる。json 型なのは、項目の並び順を保つため（jsonb に変えない）
create table if not exists public.kakomon_data(
  id int primary key check (id=1),
  body json not null,
  updated_at timestamptz not null default now()
);

create or replace function public.kakomon_touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at:=now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['kakomon_profiles','kakomon_records','kakomon_settings','kakomon_data'] loop
    execute format('drop trigger if exists touch on public.%I',t);
    execute format('create trigger touch before update on public.%I for each row execute function public.kakomon_touch()',t);
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon',t);
  end loop; end $$;
revoke all on public.kakomon_profiles,public.kakomon_records,public.kakomon_settings,public.kakomon_data from authenticated;
grant select on public.kakomon_data to authenticated;
grant select,insert,update,delete on public.kakomon_records to authenticated;
grant select,insert,update on public.kakomon_profiles,public.kakomon_settings to authenticated;

-- サーバー側の関数（分かれ道B）が使う権限
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
  grant select,insert,update,delete on public.kakomon_profiles,public.kakomon_records,public.kakomon_settings,public.kakomon_data to service_role; end if; end $$;

-- ログイン中の人。生徒は、やめていない生徒の T番号。スタッフは今のスタッフ
create or replace function public.kakomon_current_student() returns text
language sql stable security definer set search_path='' as $$
  select s.code from public.students s
  where s.person_id = app.pid() and app.role() = 'student' and s.status <> 'left'
  limit 1
$$;
create or replace function public.kakomon_is_staff() returns boolean
language sql stable security definer set search_path='' as $$ select app.is_staff() $$;
-- 配点・基準を変えられる人（見るだけのスタッフは変えられない）
create or replace function public.kakomon_is_manager() returns boolean
language sql stable security definer set search_path='' as $$ select app.is_manager() $$;
-- スタッフ画面の一覧（T番号と、名簿の氏名）。生徒には何も返さない
create or replace function public.kakomon_students() returns table(student_id text, name text)
language sql stable security definer set search_path='' as $$
  select s.code, p.name from public.students s join public.people p on p.id = s.person_id
  where public.kakomon_is_staff() and s.status <> 'left'
  order by s.code
$$;
-- LINE と番号の結びつけ（確認コード）は使わない。ポータルのログインで、もう生徒が分かっているため
create or replace function public.kakomon_link_code() returns text
language sql volatile security definer set search_path='' as $$ select null::text $$;

create or replace function public.kakomon_me() returns jsonb language sql stable set search_path='' as $$
  select case when public.kakomon_is_staff() then jsonb_build_object('role','staff','student_id','')
              when public.kakomon_current_student() is not null then jsonb_build_object('role','student','student_id',public.kakomon_current_student())
              else null end $$;

revoke execute on function public.kakomon_current_student(),public.kakomon_is_staff(),public.kakomon_students(),public.kakomon_link_code(),public.kakomon_me() from public,anon;
grant  execute on function public.kakomon_current_student(),public.kakomon_is_staff(),public.kakomon_students(),public.kakomon_link_code(),public.kakomon_me() to authenticated;

-- 生徒：自分の分だけ読み書き。スタッフ：全員分を読むだけ。配点・基準：全員が読め、直せるのはスタッフだけ
drop policy if exists own on public.kakomon_profiles;
create policy own on public.kakomon_profiles for all to authenticated
  using (student_id=(select public.kakomon_current_student())) with check (student_id=(select public.kakomon_current_student()));
drop policy if exists staff_read on public.kakomon_profiles;
create policy staff_read on public.kakomon_profiles for select to authenticated using ((select public.kakomon_is_staff()));

drop policy if exists own on public.kakomon_records;
create policy own on public.kakomon_records for all to authenticated
  using (student_id=(select public.kakomon_current_student())) with check (student_id=(select public.kakomon_current_student()));
drop policy if exists staff_read on public.kakomon_records;
create policy staff_read on public.kakomon_records for select to authenticated using ((select public.kakomon_is_staff()));

drop policy if exists read_all on public.kakomon_settings;
create policy read_all on public.kakomon_settings for select to authenticated using (true);
drop policy if exists staff_insert on public.kakomon_settings;
create policy staff_insert on public.kakomon_settings for insert to authenticated with check ((select public.kakomon_is_manager()));
drop policy if exists staff_update on public.kakomon_settings;
create policy staff_update on public.kakomon_settings for update to authenticated using ((select public.kakomon_is_manager())) with check ((select public.kakomon_is_manager()));

-- 大学データ：生徒番号の分かっている生徒と、スタッフだけが読める
drop policy if exists read_member on public.kakomon_data;
create policy read_member on public.kakomon_data for select to authenticated
  using ((select public.kakomon_is_staff()) or (select public.kakomon_current_student()) is not null);

revoke execute on function public.kakomon_is_manager() from public, anon;
grant execute on function public.kakomon_is_manager() to authenticated;
