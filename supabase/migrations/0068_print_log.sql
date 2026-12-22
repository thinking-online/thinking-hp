-- 計画の印刷を開いた記録（2026/12/22）。印刷した人が本入部を続けているかを見るため（docs/SYSTEM_MAP.md の 5.）。足すだけ。何度流しても壊れない。
--   kind … week（今週の1枚）・month（月の記録）・day・range・all　hon … 本入部の計画か（false は合宿の300円の印刷）
create table if not exists public.print_log (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.ippan_members(id) on delete cascade,
  kind text not null, hon boolean not null default false,
  at timestamptz not null default now()
);
create index if not exists print_log_member_at on public.print_log (member_id, at);
alter table public.print_log enable row level security;
revoke all on public.print_log from anon, authenticated;
grant all on public.print_log to service_role;
