-- 講座のお試し（塾長 2026/12/22）：始めた・終えた・申込へ進んだ の数だけを、日ごとに残す（だれかは残さない）
create table if not exists public.kouza_try (
  day date not null default ((now() at time zone 'Asia/Tokyo')::date),
  kouza text not null check (char_length(kouza) <= 20),
  step text not null check (step in ('start', 'done', 'apply')),
  n integer not null default 0,
  primary key (day, kouza, step)
);
alter table public.kouza_try enable row level security;
revoke all on public.kouza_try from anon, authenticated;
create or replace function public.kouza_try_add(p_kouza text, p_step text) returns void
language sql security definer set search_path = '' as $$
  insert into public.kouza_try (kouza, step, n) values (p_kouza, p_step, 1)
  on conflict (day, kouza, step) do update set n = public.kouza_try.n + 1;
$$;
revoke all on function public.kouza_try_add(text, text) from public, anon, authenticated;
grant execute on function public.kouza_try_add(text, text) to service_role;
