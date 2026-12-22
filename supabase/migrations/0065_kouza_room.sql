-- =====================================================================
-- 有料講座の部屋（買った人が中で進める画面。app/ippan/kouza-room.js・netlify/lib/kouza-room.mjs）2026/12/22
--   ・講座を科目ごとに分ける（塾長 2026/12/21：数学は 1A・2BC・3、理科は科目ごとに、それぞれ 4,980円）。
--     前の sugaku・rika は「まとめ」の名前として残す（申込は科目ごとの名前で入る）。支払いリンクは数学・理科で1本ずつを共用（値段が同じ）
--   ・kouza_answers … 1問ごとの結果。first＝初回の○×（ずっと変わらない）・done＝できるようになった（初回○、またはやり直しで○）
--     古文単語帳は unit = 100（q は単語の番号）
--   ・買った講座はずっと見られる（塾長 2026/12/22。本入部をやめても・しなくても）。だから本入部の状態はどこにも見ない
--   ・中身（問題の絵・PDF）は非公開バケット kouza。期限つきのリンクだけ渡す
-- 足すだけ。何度流しても壊れない。
-- =====================================================================
alter table public.kouza_orders drop constraint if exists kouza_orders_kouza_check;
alter table public.kouza_orders add constraint kouza_orders_kouza_check check (kouza in
  ('honnyubu', 'daigaku', 'kobun', 'sugaku', 'rika', 'sugaku1a', 'sugaku2bc', 'sugaku3',
   'butsurik', 'kagakuk', 'seibutsuk', 'chigakuk', 'butsuri', 'kagaku', 'seibutsu'));

create table if not exists public.kouza_answers (
  member_id   uuid not null references public.ippan_members(id) on delete cascade,
  kouza       text not null check (char_length(kouza) <= 20),
  unit        smallint not null check (unit between 0 and 200),
  q           smallint not null check (q between 1 and 999),
  first       boolean not null,                       -- 初回にできたか（あとから変えない）
  last        boolean not null,                       -- いちばん新しい結果
  done        boolean not null default false,         -- できるようになった（1回でも○）
  tries       smallint not null default 1,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (member_id, kouza, unit, q)
);
alter table public.kouza_answers enable row level security;
revoke all on public.kouza_answers from anon, authenticated;
grant all on public.kouza_answers to service_role;

-- 1問の結果を残す（同時に2回来ても、初回の○×は変わらない）
create or replace function public.kouza_answer(p_member uuid, p_kouza text, p_unit int, p_q int, p_ok boolean)
returns void language sql security definer set search_path = public as $$
  insert into kouza_answers as a (member_id, kouza, unit, q, first, last, done)
  values (p_member, p_kouza, p_unit, p_q, p_ok, p_ok, p_ok)
  on conflict (member_id, kouza, unit, q) do update
    set last = excluded.last, done = a.done or excluded.last, tries = least(a.tries + 1, 9999), updated_at = now();
$$;
revoke all on function public.kouza_answer(uuid, text, int, int, boolean) from public, anon, authenticated;
grant execute on function public.kouza_answer(uuid, text, int, int, boolean) to service_role;

insert into storage.buckets (id, name, public) values ('kouza', 'kouza', false) on conflict (id) do nothing;
-- どの講座の部屋を、買った人に開くか（確かめる人は、いつでも全部見られる）
insert into public.settings (key, value) values ('kouza_room', '{"open": {}}') on conflict (key) do nothing;
