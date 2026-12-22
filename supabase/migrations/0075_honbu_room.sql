-- =====================================================================
-- 自習室：冬休み（1/6 まで）は合宿の人に開放、1/7 からは本入部した人が使う（塾長 2026/12/22）。
-- 足すだけ。塾生の自習室（zoom_links・student_id で数える物）には触らない。何度流しても壊れない。
--   camp_links.revoked_at … 専用リンクを止めた時刻（1/7 から本入部していない人・本入部をやめた人）。行は消さない（前の記録がだれのものかを残す）
--   honbu_rooms           … 合宿に申し込まずに本入部した人の自習室の番号（W番号。合宿の番号とは重ならないようにサーバーが選ぶ）
--   honbu_links           … その人の専用リンク（会議ごと。形は camp_links と同じ）
--   camp_who()            … その人たちの出入りも見分ける。合宿のランキングは camp_members だけを数えるので、混ざらない
-- 読み書きは netlify/lib/honbu-room.mjs（サーバー用の鍵）だけ。
-- =====================================================================
alter table public.camp_links add column if not exists revoked_at timestamptz;

create table if not exists public.honbu_rooms (
  member_id  uuid primary key references public.ippan_members(id) on delete cascade,
  code       text not null unique check (code ~ '^W[0-9]{5}$'),
  created_at timestamptz not null default now()
);
create table if not exists public.honbu_links (
  member_id     uuid not null references public.honbu_rooms(member_id) on delete cascade,
  meeting_id    bigint not null,
  registrant_id text not null,
  join_url      text not null,
  revoked_at    timestamptz,
  created_at    timestamptz not null default now(),
  primary key (member_id, meeting_id)
);
create index if not exists honbu_links_registrant_idx on public.honbu_links (registrant_id);

alter table public.honbu_rooms enable row level security;
alter table public.honbu_links enable row level security;
revoke all on public.honbu_rooms, public.honbu_links from anon, authenticated;
grant all on public.honbu_rooms, public.honbu_links to service_role;

create or replace function public.camp_who(p_registrant text, p_name text)
returns uuid language sql stable set search_path = public as $$
  select coalesce(
    (select member_id from camp_links where p_registrant is not null and registrant_id = p_registrant limit 1),
    (select member_id from honbu_links where p_registrant is not null and registrant_id = p_registrant limit 1),
    (select member_id from camp_members where code = upper(substring(btrim(coalesce(p_name, '')) from '^([Ww][0-9]{5})'))),
    (select member_id from honbu_rooms where code = upper(substring(btrim(coalesce(p_name, '')) from '^([Ww][0-9]{5})'))))
$$;
