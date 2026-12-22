-- =====================================================================
-- 有料講座の部屋：進み具合を、英単語帳と同じ「階段」に（塾長 2026/12/22：完成度がパッとわかって、やる気が出るように）
--   step … 0 ×（やり直し）・1 できた・2 3日後もできた・3 1週間後もできた・4 1か月後もできた
--   due  … つぎに解き直す日（日本時間）。この日が来てから正解すると1段上がる。早く解き直しても上がらない。×になると0段へ
--   kouza_days … 解いた日ごとの数（「解いた日」「続いた日」「この14日」）
-- 足すだけ。何度流しても壊れない。
-- =====================================================================
alter table public.kouza_answers add column if not exists step smallint not null default 0 check (step between 0 and 4);
alter table public.kouza_answers add column if not exists due date;
update public.kouza_answers set step = 1, due = ((updated_at at time zone 'Asia/Tokyo')::date + 3) where last and step = 0;

create table if not exists public.kouza_days (
  member_id  uuid not null references public.ippan_members(id) on delete cascade,
  kouza      text not null check (char_length(kouza) <= 20),
  day        date not null,
  n          int  not null default 0,   -- 解いた数（単語も1と数える）
  ok         int  not null default 0,   -- そのうち正解
  primary key (member_id, kouza, day)
);
alter table public.kouza_days enable row level security;
revoke all on public.kouza_days from anon, authenticated;
grant all on public.kouza_days to service_role;

create or replace function public.kouza_answer(p_member uuid, p_kouza text, p_unit int, p_q int, p_ok boolean)
returns void language plpgsql security definer set search_path = public as $$
declare t date := (now() at time zone 'Asia/Tokyo')::date;
begin
  insert into kouza_answers as a (member_id, kouza, unit, q, first, last, done, step, due)
  values (p_member, p_kouza, p_unit, p_q, p_ok, p_ok, p_ok, case when p_ok then 1 else 0 end, case when p_ok then t + 3 end)
  on conflict (member_id, kouza, unit, q) do update
    set last = excluded.last, done = a.done or excluded.last, tries = least(a.tries + 1, 9999), updated_at = now(),
        step = case when not excluded.last then 0 when a.step = 0 then 1 when a.step < 4 and a.due <= t then a.step + 1 else a.step end,
        due  = case when not excluded.last then null when a.step = 0 then t + 3
                    when a.step < 4 and a.due <= t then case a.step when 1 then t + 7 when 2 then t + 30 end
                    else a.due end;
  insert into kouza_days as d (member_id, kouza, day, n, ok) values (p_member, p_kouza, t, 1, case when p_ok then 1 else 0 end)
  on conflict (member_id, kouza, day) do update set n = d.n + 1, ok = d.ok + excluded.ok;
end $$;
revoke all on function public.kouza_answer(uuid, text, int, int, boolean) from public, anon, authenticated;
grant execute on function public.kouza_answer(uuid, text, int, int, boolean) to service_role;
