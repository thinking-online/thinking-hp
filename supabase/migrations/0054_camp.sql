-- =====================================================================
-- 冬休み合宿（全国対抗！冬休み追い込み合宿・2026/12/23〜2027/1/6）。2026/12/21。
-- 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21）。
--
-- 足すだけ（今の表・関数は変えない）：
--   ippan_members.tester … 確かめる人の印（塾長の LINE）。合宿を全員に開く前は、この印の人だけに合宿の画面を出す
--   camp_members         … 合宿の申込（1人1行。W番号・ペンネーム・学年・都道府県・名前とふりがな）
--   camp_links           … 合宿生の自習室の専用リンク（会議ごと。塾生の zoom_links とは別の表）
--   room_sessions の registrant_id の索引 … 合宿生の出入りを、専用リンクの登録番号で探すため
--   camp_who()           … 出入りの行がだれのものか（登録番号 → Zoom の名前の頭の W番号）
--   camp_days()          … 合宿生の「日ごとの自習の分」（重なりは二重に数えない・日本時間の日で分ける）
--   camp_live()          … いま自習室に入っている人数（塾生も合宿生も）
--   settings の camp     … { open: false }（true で全員に開く）、split（東西の境目。決まったら入る）
--
-- 自習室は塾生と同じ Zoom の会議。合宿生の出入りも room_sessions に入る（student_id は空。入った時の知らせには登録番号、
-- 会議の後のレポートで確定した行は Zoom の名前「W番号 下の名前」で見分ける）。
-- 塾生の数え方（room_now など）は student_id で数えるので、合宿生は混ざらない。
-- 表は直接読み書きさせない。読み書きは netlify/functions/ippan.mjs（サーバー用の鍵）だけ。
-- 何度流しても壊れない。
-- =====================================================================

alter table public.ippan_members add column if not exists tester boolean not null default false;

create table if not exists public.camp_members (
  member_id    uuid primary key references public.ippan_members(id) on delete cascade,
  code         text not null unique check (code ~ '^W[0-9]{5}$'),              -- W番号（でたらめの5けた。番号から人数がわからないように）
  pen_name     text not null check (char_length(pen_name) between 1 and 12),   -- ランキングに出る名前
  level        smallint not null check (level between 7 and 13),               -- 中1=7 … 高3=12・既卒=13（ippan の level と同じ番号）
  pref         text not null check (char_length(pref) between 2 and 4),        -- 都道府県（「海外」も）
  family_name  text not null check (char_length(family_name) between 1 and 20),
  given_name   text not null check (char_length(given_name) between 1 and 20), -- Zoom の名前は「W番号 下の名前」
  family_kana  text not null check (char_length(family_kana) between 1 and 30),
  given_kana   text not null check (char_length(given_kana) between 1 and 30),
  line_name    text not null default '' check (char_length(line_name) <= 100), -- 申し込んだ時の LINE の名前（自動）
  created_at   timestamptz not null default now()
);
create index if not exists camp_members_pref_idx on public.camp_members (pref);

create table if not exists public.camp_links (
  member_id     uuid not null references public.camp_members(member_id) on delete cascade,
  meeting_id    bigint not null,
  registrant_id text not null,
  join_url      text not null,
  created_at    timestamptz not null default now(),
  primary key (member_id, meeting_id)
);
create index if not exists camp_links_registrant_idx on public.camp_links (registrant_id);
create index if not exists room_sessions_registrant_idx on public.room_sessions (registrant_id);

alter table public.camp_members enable row level security;
alter table public.camp_links enable row level security;
revoke all on public.camp_members, public.camp_links from anon, authenticated;
grant all on public.camp_members, public.camp_links to service_role;

insert into public.settings (key, value) values ('camp', '{"open": false}') on conflict (key) do nothing;

-- だれの出入りか：専用リンクの登録番号 → Zoom の名前の頭の W番号 の順で探す
--   （会議が終わると Zoom のレポートで記録を確定し、その時に登録番号は消える。塾生も名前の T番号で見分けている）
create or replace function public.camp_who(p_registrant text, p_name text)
returns uuid language sql stable set search_path = public as $$
  select coalesce(
    (select member_id from camp_links where p_registrant is not null and registrant_id = p_registrant limit 1),
    (select member_id from camp_members where code = upper(substring(btrim(coalesce(p_name, '')) from '^([Ww][0-9]{5})'))))
$$;

-- 合宿生の日ごとの自習の分。p_from〜p_to の間だけ数える
--   出たままの行は、その会議の回がまだ終わっておらず16時間以内に入った時だけ「いままで」と数える（room_now と同じ考え）
--   同じ人の重なった時間（2台・入り直し）は1回だけ数える。塾生の行（student_id がある）は見ない
create or replace function public.camp_days(p_from timestamptz, p_to timestamptz)
returns table (member_id uuid, day date, minutes int)
language sql stable security definer set search_path = public as $$
  with raw as (
    select camp_who(r.registrant_id, r.display_name) member_id,
           greatest(r.joined_at, p_from) a,
           least(coalesce(r.left_at,
                   case when m.ended_at is null and r.joined_at > now() - interval '16 hours' then now() else r.joined_at end),
                 p_to, now()) b
      from room_sessions r
      left join room_meetings m on m.meeting_uuid = r.meeting_uuid
     where r.student_id is null and r.source in ('webhook', 'report')
       and r.joined_at < p_to and r.joined_at > p_from - interval '1 day' and coalesce(r.left_at, now()) > p_from
  ), iv as (select * from raw where member_id is not null and b > a),
  o as (select member_id, a, b, max(b) over (partition by member_id order by a, b rows between unbounded preceding and 1 preceding) pe from iv),
  g as (select member_id, a, b, sum(case when pe is null or a > pe then 1 else 0 end) over (partition by member_id order by a, b) grp from o),
  mg as (select member_id, min(a) a, max(b) b from g group by member_id, grp),
  d as (
    select mg.member_id, dd::date as dday,
           greatest(mg.a, (dd::date)::timestamp at time zone 'Asia/Tokyo') a2,
           least(mg.b, (dd::date + 1)::timestamp at time zone 'Asia/Tokyo') b2
      from mg, generate_series((mg.a at time zone 'Asia/Tokyo')::date, (mg.b at time zone 'Asia/Tokyo')::date, interval '1 day') dd
  )
  select member_id, dday, round(sum(extract(epoch from b2 - a2)) / 60)::int from d where b2 > a2 group by 1, 2
$$;

-- いま自習室に入っている人数（塾生も合宿生も。同じ人は1人。コーチは数えない）。と、そのうち合宿生の数
create or replace function public.camp_live()
returns jsonb language sql stable security definer set search_path = public as $$
  with live as (
    select coalesce(r.student_id::text, camp_who(r.registrant_id, r.display_name)::text, r.registrant_id, r.display_name) who,
           r.student_id is null and camp_who(r.registrant_id, r.display_name) is not null camp
      from room_sessions r
      join room_meetings m on m.meeting_uuid = r.meeting_uuid and m.ended_at is null
     where r.left_at is null and r.source in ('webhook', 'report')
       and r.joined_at > now() - interval '16 hours'
       and coalesce(r.display_name, '') not like '%THINKINGコーチ%'
  )
  select jsonb_build_object('all', (select count(distinct who) from live), 'camp', (select count(distinct who) from live where camp))
$$;

revoke all on function public.camp_who(text, text), public.camp_days(timestamptz, timestamptz), public.camp_live() from public, anon, authenticated;
grant execute on function public.camp_who(text, text), public.camp_days(timestamptz, timestamptz), public.camp_live() to service_role;

-- 確かめる人（塾長の LINE：家勉部の台帳で LINE の名前が「てった」と「T」の2人）。名前ではなく行の番号で付ける作業は、
-- データベースに入れる時に1回だけ手で行う（公開のリポジトリなので、ここには番号を書かない）。
