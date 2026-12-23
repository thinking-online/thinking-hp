-- 0079 を元に戻す時だけ流す（ふだんは使わない）：camp_source と camp_unlinked を、0077 の形に戻す。
-- ★ 先に、見本（camp_members.mihon）と塾生（juku）の行があるか見る。残したまま戻すと、見本がランキングに入り、塾生に2本目の Zoom のリンクが作られる。
--   入口だけ止めたい時は、これを流さず features の fuyu・jkouza を off にする。
create or replace function public.camp_source(p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'members', (select coalesce(jsonb_agg(jsonb_build_object('id', member_id, 'pen', pen_name, 'lv', level, 'pref', pref, 'ref', ref_by) order by created_at, member_id), '[]'::jsonb) from camp_members),
    'days', camp_days_all(p_from, p_to),
    'marks', (select coalesce(jsonb_object_agg(member_id, x), '{}'::jsonb) from (select member_id, jsonb_object_agg(mission, jsonb_build_object('status', status, 'hours', value->'hours')) x from camp_marks group by 1) t),
    'words', (select coalesce(jsonb_object_agg(member_id, n), '{}'::jsonb) from (select w.member_id, sum(mastered) n from word_books w join camp_members using (member_id) group by 1) t),
    'live', camp_live(),
    'cfg', (select value from settings where key = 'camp'))
$$;

create or replace function public.camp_unlinked(p_limit int default 200)
returns table (member_id uuid, code text, given_name text, meeting_id bigint) language sql stable security definer set search_path = public as $$
  select m.member_id, m.code, m.given_name, r.meeting_id from zoom_rooms r cross join camp_members m
   where r.active and r.last_day >= (now() at time zone 'Asia/Tokyo')::date
     and not exists (select 1 from camp_links l where l.member_id = m.member_id and l.meeting_id = r.meeting_id)
   order by r.first_day, m.created_at limit least(p_limit, 900)
$$;
