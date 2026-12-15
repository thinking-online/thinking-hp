-- =====================================================================
-- 一般生ポータル（/app/ippan/）の人の台帳。形の正は docs/SYSTEM_MAP.md の 3.「人の台帳」。
--
-- 1人1行。世界ごとの番号を列で並べて持つ：
--   ou_line_id        … 一般の世界（受験の王様プロバイダー）の LINE の番号。一般生ポータルのログインで決まる
--   person_id         … 塾生の世界の people.id（「LINEでつなぐ」で入る。次の版）
--   kyotsu_member_id  … 共通テスト講座の記録（講座を一般の世界へ移す時に入る）
-- people・kyotsu_members は読むだけで、ここからは書きかえない（列も足さない）。
-- 表は直接読み書きさせない。読み書きは netlify/functions/ippan.mjs（サーバー用の鍵）だけ。
-- 足すだけ・何度流しても壊れない。
-- =====================================================================

create table if not exists public.ippan_members (
  id                uuid primary key default gen_random_uuid(),
  ou_line_id        text not null unique,
  person_id         uuid unique references public.people(id) on delete set null,
  kyotsu_member_id  uuid unique references public.kyotsu_members(id) on delete set null,
  line_name         text not null default '' check (char_length(line_name) <= 100),
  picture           text not null default '' check (char_length(picture) <= 500),
  nickname          text not null default '' check (char_length(nickname) <= 20),   -- 呼び名（画面で「◯◯さん」）
  grade             text not null default '' check (grade in ('', '中学生', '高1', '高2', '高3', '既卒', 'その他')),
  target            text not null default '' check (char_length(target) <= 60),     -- 志望校（任意）
  onboarded_at      timestamptz,             -- はじめの質問を終えた時（空＝まだ）
  notify            boolean not null default true,   -- 王様LINEのお知らせを受け取るか
  stopped           boolean not null default false,  -- 先生が止めた人（ログインできない）
  created_at        timestamptz not null default now(),
  last_seen_at      timestamptz not null default now()
);
create index if not exists ippan_members_created_idx on public.ippan_members (created_at desc);

alter table public.ippan_members enable row level security;
revoke all on public.ippan_members from anon, authenticated;
grant all on public.ippan_members to service_role;
