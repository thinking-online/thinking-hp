-- 大学・学部別講座：20セット以外の申し込み（塾長 2026/12/28：申し込み（お金はかからない）→ 24時間以内に返事 → 支払い）
create table if not exists public.kouza_irai (
  id bigint generated always as identity primary key,
  no text not null unique check (no ~ '^R[0-9]{6}$'),                       -- 受付番号。支払いの時の講座の名前は irai＋この6けた
  member_id uuid not null references public.ippan_members(id) on delete restrict,
  uni text not null check (char_length(uni) between 1 and 40),
  fac text not null check (char_length(fac) between 1 and 80),              -- 学部・日程・方式
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'new' check (status in ('new', 'ok', 'ng', 'paid')),   -- 未返事・作れる（支払いへ進める）・作れない・支払い済み
  deliver text not null default '' check (char_length(deliver) <= 60),      -- 渡せる日
  reply text not null default '' check (char_length(reply) <= 600),         -- 返事の文（申し込んだ人に見える）
  replied_at timestamptz,
  warned_at timestamptz,                                                    -- 18時間たっても返事が無い時の知らせを送った時刻
  created_at timestamptz not null default now()
);
create index if not exists kouza_irai_member on public.kouza_irai (member_id, created_at);
create index if not exists kouza_irai_open on public.kouza_irai (status, created_at);
alter table public.kouza_irai enable row level security;
revoke all on public.kouza_irai from anon, authenticated;
alter table public.kouza_orders drop constraint if exists kouza_orders_kouza_check;
alter table public.kouza_orders add constraint kouza_orders_kouza_check check (kouza ~ '^irai[0-9]{6}$' or kouza in
  ('honnyubu', 'daigaku', 'kobun', 'sugaku', 'rika', 'sugaku1a', 'sugaku2bc', 'sugaku3',
   'butsurik', 'kagakuk', 'seibutsuk', 'chigakuk', 'butsuri', 'kagaku', 'seibutsu',
   'shakai', 'nihonshi', 'sekaishi', 'chiri', 'seikei', 'rinri', 'chugaku', 'chu1', 'chu2', 'chu3', 'chuset',
   'wsho', 'kbun', 'ksho', 'mhou', 'mseikei', 'msho', 'mbun', 'mkeiei', 'mjoho', 'mkokusai', 'azen', 'rbun', 'ckyotsu', 'cbun', 'chou', 'hteitei', 'kdai', 'kgaku', 'dshi', 'rits'));
