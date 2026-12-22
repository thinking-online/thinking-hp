-- 講座の「まちがいかも、と知らせる」（塾長 2026/12/22：買った人から「ミスでは？」と来たら、すぐ確かめて直す）
create table if not exists public.kouza_reports (
  id bigint generated always as identity primary key,
  member_id uuid references public.ippan_members(id) on delete set null,   -- スタッフの確認から送った物は空
  kouza text not null check (char_length(kouza) <= 20),
  unit integer not null,
  q integer not null,
  kind text not null check (kind in ('ans', 'exp', 'view', 'etc')),        -- 答え・解説・見え方・そのほか
  note text not null default '' check (char_length(note) <= 300),
  mine text not null default '' check (char_length(mine) <= 200),          -- その人が入れた答え
  status text not null default 'new' check (status in ('new', 'fixed', 'ok')),   -- fixed 直した・ok まちがいではなかった
  reply text not null default '',
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists kouza_reports_open on public.kouza_reports (status, created_at);
create index if not exists kouza_reports_member on public.kouza_reports (member_id, created_at);
alter table public.kouza_reports enable row level security;
revoke all on public.kouza_reports from anon, authenticated;
