-- =====================================================================
-- セミナーにだれが参加したかの記録（塾長 2026/12/28）。足すだけ。自習室の記録（room_sessions）とは別。
--   kind … go＝自分専用のリンク（/live/…）を押した・in＝Zoom に入った・out＝Zoom から出た（Zoom の知らせから。LINE の共通の URL から入った人も、Zoom の名前で残る）
--   member_id … 合宿の人だけ。Zoom の名前の頭の W番号か、押した時の鍵で分かる
-- 読み書きは受け口だけ。
-- =====================================================================
create table if not exists public.semi_log (
  id bigint generated always as identity primary key,
  semi text not null,
  kind text not null check (kind in ('go', 'in', 'out')),
  member_id uuid references public.ippan_members(id) on delete set null,
  name text,
  meeting_id bigint,
  meeting_uuid text,
  pid text,
  named boolean,
  link text,
  err text,
  dev text,
  at timestamptz not null default now()
);
create index if not exists semi_log_member on public.semi_log (member_id, at desc);
create unique index if not exists semi_log_zoom on public.semi_log (meeting_uuid, pid, kind, at);
alter table public.semi_log enable row level security;
revoke all on public.semi_log from anon, authenticated;
