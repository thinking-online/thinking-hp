-- =====================================================================
-- THINKING 塾生ポータル：データベースの土台（Supabase / PostgreSQL）
--
-- 方針
--   - 正しいデータはここだけ。シートは「見るための書き出し」にする
--   - 集めるのは使うものだけ。カード番号は持たない（Stripe の中だけ）
--   - すべての表で行の守り（RLS）をオンにする
--       生徒：自分の分だけ見られる
--       保護者：自分の子どもの分だけ（シンクとの会話は見られない）
--       先生：全員
--     書き込みは、サーバー（Netlify の関数）が確かめてから行う。画面から直接は書けない
--   - 時刻は timestamptz（世界共通の時刻）で持ち、表示の時に日本時間にする
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 人（生徒・保護者・先生）
-- ---------------------------------------------------------------------
create table people (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('student','parent','staff')),
  name          text not null,                 -- 漢字の名前
  name_kana     text,                          -- ふりがな（振込名義の照合に使う）
  line_user_id  text unique,                   -- 塾生LINEでのID（LIFFログインで分かる）
  email         text,
  phone         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table people is '生徒・保護者・先生。LINEでログインした人がだれかは line_user_id で決まる';

-- 生徒番号：T1001 から順番。飛び番あり・使い回しなし
create sequence student_code_seq start 1001;

create table students (
  person_id     uuid primary key references people(id) on delete cascade,
  code          text not null unique default ('T' || nextval('student_code_seq')),
  grade         text not null,                 -- 中3 / 高1 / 高2 / 高3 / 既卒
  track         text check (track in ('文系','理系','未定')),
  status        text not null default 'applied'
                check (status in ('applied','enrolled','left')),  -- 申込中 / 在籍 / 退塾
  plan          text check (plan in ('upper','lower')),            -- 上位 58,850円 / 下位 38,280円
  pay_method    text check (pay_method in ('lump','monthly')),     -- まとめ払い（振込）/ 月払い（カード）
  start_date    date,                          -- 1日か16日
  end_date      date,                          -- 受験生は2月末、それ以外は自動で延長
  enrolled_at   timestamptz,
  left_at       timestamptz,
  leave_reason  text,
  old_member_id text,                          -- 前の仕組み（Lステップ）の番号。昔の記録との照合用
  teacher_id    uuid references people(id),    -- 担当の先生
  check (start_date is null or extract(day from start_date) in (1,16))
);
comment on table students is '生徒。番号（code）は申込の時に自動で振られる';
create index on students (status);

create table guardians (
  parent_id   uuid not null references people(id) on delete cascade,
  student_id  uuid not null references students(person_id) on delete cascade,
  relation    text,                            -- 母 / 父 など
  primary key (parent_id, student_id)
);
comment on table guardians is '保護者と生徒のつながり。兄弟がいても1人の保護者でつなげる';

create table staff (
  person_id  uuid primary key references people(id) on delete cascade,
  role       text not null default 'teacher' check (role in ('owner','teacher'))
);

create table targets (
  student_id  uuid not null references students(person_id) on delete cascade,
  rank        int  not null check (rank between 1 and 10),   -- 1 = 第1志望
  university  text not null,
  faculty     text,
  primary key (student_id, rank)
);
comment on table targets is '志望校。過去問ポータルで志望校を上に出すのにも使う';

-- ---------------------------------------------------------------------
-- 入塾の手続き
-- ---------------------------------------------------------------------
create table applications (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references students(person_id) on delete cascade,
  filled_by     uuid references people(id),    -- 生徒か保護者のどちらが入れたか
  answers       jsonb not null default '{}',   -- フォームの中身（項目が変わっても表を作り直さなくてよい）
  agreed_at     timestamptz,                   -- 契約内容に同意した時刻
  contract_pdf  text,                          -- 契約書PDFの置き場所（Storage のパス）
  check_content boolean not null default false,  -- 先生の確認①：内容
  check_payment boolean not null default false,  -- 先生の確認②：振込（月払いは入塾金）
  check_king    boolean not null default false,  -- 先生の確認③：王様LINEに入塾済みの印
  confirmed_by  uuid references people(id),
  confirmed_at  timestamptz,
  created_at    timestamptz not null default now()
);
comment on table applications is '申込。3つの確認がそろって「在籍にする」を押すと、生徒が在籍になる';

-- ---------------------------------------------------------------------
-- お金（カード番号は持たない。Stripe とは番号でつなぐだけ）
-- ---------------------------------------------------------------------
create table stripe_customers (
  student_id          uuid primary key references students(person_id) on delete cascade,
  stripe_customer_id  text not null unique,
  stripe_subscription text unique               -- 月払いの定期の支払い
);

create table invoices (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references students(person_id) on delete cascade,
  kind          text not null check (kind in ('entry','lump','monthly','refund','other')),
                -- 入塾金 / まとめ払い / 月払い / 返金 / そのほか
  period_from   date,
  period_to     date,
  amount        int  not null,                 -- 税込の円。返金はマイナス
  method        text not null check (method in ('bank','card')),
  due_date      date,
  status        text not null default 'open' check (status in ('open','paid','void')),
  paid_at       timestamptz,
  stripe_invoice_id text unique,
  note          text,
  created_at    timestamptz not null default now()
);
comment on table invoices is '請求と入金。まとめ払いの振込は先生が「入金を確認」、カードは Stripe から自動で paid になる';
create index on invoices (student_id, created_at desc);
create index on invoices (status, due_date);

-- ---------------------------------------------------------------------
-- 毎日のやること・提出
-- ---------------------------------------------------------------------
create table tasks (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references students(person_id) on delete cascade,
  day         date not null,                   -- 日本時間の日付
  subject     text not null,                   -- 英単語 / 古文 / 日本史 など
  title       text not null,                   -- 一問一答ターゲット
  detail      text,                            -- 平城京と天平文化（基本・標準）
  genre       text,                            -- 暗記 / 演習 / 復習
  minutes     int,
  sort        int not null default 0,
  done_at     timestamptz,
  later       boolean not null default false,  -- 「後にする」
  created_at  timestamptz not null default now()
);
create index on tasks (student_id, day);

create table submissions (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references students(person_id) on delete cascade,
  task_id     uuid references tasks(id) on delete set null,
  kind        text not null check (kind in ('quiz','photo','print','other')),
  title       text,
  score       numeric,
  max_score   numeric,
  answers     jsonb,
  file_path   text,                            -- 写真などの置き場所（Storage のパス）
  graded_by   uuid references people(id),
  submitted_at timestamptz not null default now()
);
comment on table submissions is '提出と小テストの点数。ポータルから出せば、だれの分かは自動で決まる（番号の照合は不要）';
create index on submissions (student_id, submitted_at desc);

-- ---------------------------------------------------------------------
-- 自習室（Zoom）
-- ---------------------------------------------------------------------
create table zoom_rooms (
  meeting_id  bigint primary key,
  topic       text,
  first_day   date not null,
  last_day    date not null,                   -- 50日目。7日前になったら次を作る
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table zoom_links (
  student_id     uuid not null references students(person_id) on delete cascade,
  meeting_id     bigint not null references zoom_rooms(meeting_id) on delete cascade,
  registrant_id  text not null,
  join_url       text not null,                -- ポータルの「自習室に入る」ボタンが開くリンク
  created_at     timestamptz not null default now(),
  primary key (student_id, meeting_id)
);

create table room_sessions (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid references students(person_id) on delete set null,  -- 分からない人（ホストなど）は null
  meeting_uuid  text not null,                 -- その日の会議の回
  display_name  text,
  joined_at     timestamptz not null,
  left_at       timestamptz,                   -- 入室中は null
  source        text not null check (source in ('webhook','report','manual')),
  unique (meeting_uuid, display_name, joined_at)
);
comment on table room_sessions is '自習室の出入り。入った瞬間は Webhook、会議が終わったらレポートで確定';
create index on room_sessions (student_id, joined_at desc);
create index on room_sessions (left_at) where left_at is null;

-- ---------------------------------------------------------------------
-- シンク（AI）との会話：本人と先生だけが見られる。保護者は見られない
-- ---------------------------------------------------------------------
create table chat_messages (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references students(person_id) on delete cascade,
  role        text not null check (role in ('student','sink')),
  content     text not null,
  created_at  timestamptz not null default now()
);
create index on chat_messages (student_id, created_at desc);

-- ---------------------------------------------------------------------
-- 記録（だれが何を変えたか）と設定
-- ---------------------------------------------------------------------
create table audit_log (
  id        bigint generated always as identity primary key,
  actor     uuid references people(id),        -- null はシステムの自動処理
  action    text not null,                     -- enroll / mark_paid / refund / zoom_register など
  target    text,
  detail    jsonb,
  at        timestamptz not null default now()
);
comment on table audit_log is 'お金や在籍を変えた記録。消さない';

create table settings (
  key    text primary key,
  value  jsonb not null,
  updated_at timestamptz not null default now()
);

-- updated_at を自動で更新
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger people_touch before update on people for each row execute function touch_updated_at();

-- =====================================================================
-- 行の守り（RLS）
-- ログインした人の情報は、サーバーが発行する鍵（JWT）の中の
--   pid（people.id）と app_role（student / parent / staff）で分かる
-- =====================================================================
create schema if not exists app;
create or replace function app.pid() returns uuid language sql stable as
  $$ select nullif(coalesce(auth.jwt() ->> 'pid', ''), '')::uuid $$;
create or replace function app.role() returns text language sql stable as
  $$ select coalesce(auth.jwt() ->> 'app_role', '') $$;
create or replace function app.is_staff() returns boolean language sql stable as
  $$ select app.role() = 'staff' and exists (select 1 from public.staff s where s.person_id = app.pid()) $$;
-- この生徒を見てよいか（本人・その保護者・先生）
create or replace function app.can_see(sid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select app.is_staff()
      or (app.role() = 'student' and sid = app.pid())
      or (app.role() = 'parent'  and exists (select 1 from guardians g where g.parent_id = app.pid() and g.student_id = sid))
$$;
grant usage on schema app to authenticated;

do $$
declare t text;
begin
  foreach t in array array['people','students','guardians','staff','targets','applications','stripe_customers',
    'invoices','tasks','submissions','zoom_rooms','zoom_links','room_sessions','chat_messages','audit_log','settings']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;

-- 見る（select）だけを許す。書き込みはサーバーが行う
create policy see_self   on people   for select to authenticated using (
  id = app.pid() or app.is_staff()
  or exists (select 1 from guardians g where g.parent_id = app.pid() and g.student_id = people.id)
  or exists (select 1 from guardians g where g.student_id = app.pid() and g.parent_id = people.id));
create policy see        on students      for select to authenticated using (app.can_see(person_id));
create policy see        on guardians     for select to authenticated using (parent_id = app.pid() or app.can_see(student_id));
create policy see        on staff         for select to authenticated using (true);  -- 先生の名前はだれが見てもよい
create policy see        on targets       for select to authenticated using (app.can_see(student_id));
create policy see        on applications  for select to authenticated using (app.can_see(student_id));
create policy see        on invoices      for select to authenticated using (app.can_see(student_id) and app.role() <> 'student' or app.is_staff());
create policy see        on stripe_customers for select to authenticated using (app.is_staff());
create policy see        on tasks         for select to authenticated using (app.can_see(student_id));
create policy see        on submissions   for select to authenticated using (app.can_see(student_id));
create policy see        on zoom_links    for select to authenticated using (app.role() = 'student' and student_id = app.pid() or app.is_staff());
create policy see        on zoom_rooms    for select to authenticated using (app.is_staff());
create policy see        on room_sessions for select to authenticated using (app.can_see(student_id));
create policy see        on chat_messages for select to authenticated using (app.role() = 'student' and student_id = app.pid() or app.is_staff());
create policy see        on audit_log     for select to authenticated using (app.is_staff());
create policy see        on settings      for select to authenticated using (app.is_staff());

grant select on all tables in schema public to authenticated;
