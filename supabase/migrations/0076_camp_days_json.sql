-- =====================================================================
-- 合宿の勉強時間を、1つの値（JSON）で返す（2026/12/22）。
-- 表や関数の行は、1回に1000行までしか受け取れない（PostgREST の決まり）。camp_days は「人数×日数」の行を返すので、
-- 合宿生が70〜100人をこえるころから、時間・王冠・ランキングの一部が欠けてしまう。数え方は camp_days のまま、まとめて返す。
--   camp_days_all(p_from, p_to) … { member_id: { 日付: 分 } }（全員）
--   camp_days_of(p_member, p_from) … { 日付: 分 }（1人。本入部の自習室）
-- 足すだけ。何度流しても壊れない。
-- =====================================================================
create or replace function public.camp_days_all(p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(member_id, x), '{}'::jsonb)
    from (select member_id, jsonb_object_agg(day, minutes) x from camp_days(p_from, p_to) group by member_id) t
$$;
create or replace function public.camp_days_of(p_member uuid, p_from timestamptz)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(day, minutes), '{}'::jsonb) from camp_days(p_from, now()) where member_id = p_member
$$;
revoke all on function public.camp_days_all(timestamptz, timestamptz), public.camp_days_of(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.camp_days_all(timestamptz, timestamptz), public.camp_days_of(uuid, timestamptz) to service_role;
