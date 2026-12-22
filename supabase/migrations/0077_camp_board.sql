-- =====================================================================
-- 合宿の人数が多くても止まらない作り（2026/12/22。塾長：人数はもっと多いから、対策を今から）。目標：合宿2,000人・同時に開く人500人。
--   camp_days()       … 数え方は同じまま、1行ずつ調べる形から、まとめて突き合わせる形に（2,000人×15日・12万行で 4.1秒 → 1.2秒）
--   camp_days_one()   … 1人の分だけ
--   camp_source()     … みんなの記録を作るのに要る物を、1回・同じ時点でまとめて返す（途中で切れて、欠けたまま順位が出ることが無い）
--   camp_board        … みんなの記録の「いまの結果」（1行）。60秒たったら、印（lock_at）を取れた1台だけが作り直し、ほかは前の結果を見る
--   camp_board_people … 1人ずつの結果（順位・前後の人・日ごとの分）
--   camp_board_get()  … 1人が見る分だけを返す（みんなの分は読まない）。本人のミッションの印・英単語は、いつもその場の値
--   camp_board_put()  … 作り直した結果を、まとめて入れかえる（途中の形は見えない）
--   camp_unlinked()   … 専用リンクがまだ無い合宿生
--   camp_setting()    … settings の camp に、変える所だけを足す（ほかの人が変えた所を、古い値で上書きしない）
-- 足すだけ（camp_days は中身の書きかえ・結果は同じ）。何度流しても壊れない。読み書きは netlify/lib/camp.mjs（サーバー用の鍵）だけ。
-- =====================================================================
create or replace function public.camp_days(p_from timestamptz, p_to timestamptz)
returns table (member_id uuid, day date, minutes int)
language sql stable security definer set search_path = public set work_mem = '32MB' as $$
  with reg as materialized (
    select distinct on (registrant_id) registrant_id, member_id from (
      select registrant_id, member_id, 1 o from camp_links union all select registrant_id, member_id, 2 from honbu_links) x order by registrant_id, o
  ), cod as materialized (
    select distinct on (code) code, member_id from (
      select code, member_id, 1 o from camp_members union all select code, member_id, 2 from honbu_rooms) x order by code, o
  ), raw as (
    select coalesce(g.member_id, c.member_id) member_id,
           greatest(r.joined_at, p_from) a,
           least(coalesce(r.left_at,
                   case when m.ended_at is null and r.joined_at > now() - interval '16 hours' then now() else r.joined_at end),
                 p_to, now()) b
      from room_sessions r
      left join room_meetings m on m.meeting_uuid = r.meeting_uuid
      left join reg g on g.registrant_id = r.registrant_id
      left join cod c on c.code = upper(substring(btrim(coalesce(r.display_name, '')) from '^([Ww][0-9]{5})'))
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
create or replace function public.camp_days_one(p_member uuid, p_from timestamptz, p_to timestamptz)
returns table (member_id uuid, day date, minutes int)
language sql stable security definer set search_path = public set work_mem = '32MB' as $$
  with reg as materialized (
    select distinct on (registrant_id) registrant_id, member_id from (
      select registrant_id, member_id, 1 o from camp_links where member_id = p_member union all select registrant_id, member_id, 2 from honbu_links where member_id = p_member) x order by registrant_id, o
  ), cod as materialized (
    select distinct on (code) code, member_id from (
      select code, member_id, 1 o from camp_members where member_id = p_member union all select code, member_id, 2 from honbu_rooms where member_id = p_member) x order by code, o
  ), raw as (
    select coalesce(g.member_id, c.member_id) member_id,
           greatest(r.joined_at, p_from) a,
           least(coalesce(r.left_at,
                   case when m.ended_at is null and r.joined_at > now() - interval '16 hours' then now() else r.joined_at end),
                 p_to, now()) b
      from room_sessions r
      left join room_meetings m on m.meeting_uuid = r.meeting_uuid
      left join reg g on g.registrant_id = r.registrant_id
      left join cod c on c.code = upper(substring(btrim(coalesce(r.display_name, '')) from '^([Ww][0-9]{5})'))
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

create or replace function public.camp_days_of(p_member uuid, p_from timestamptz)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(day, minutes), '{}'::jsonb) from camp_days_one(p_member, p_from, now())
$$;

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

create table if not exists public.camp_board (
  id      smallint primary key default 1 check (id = 1),
  at      timestamptz,
  lock_at timestamptz,
  shared  jsonb
);
insert into public.camp_board (id) values (1) on conflict (id) do nothing;
create table if not exists public.camp_board_people (
  member_id uuid primary key references public.camp_members(member_id) on delete cascade,
  k         text not null,
  body      jsonb not null
);
create index if not exists camp_board_people_k_idx on public.camp_board_people (k);
alter table public.camp_board enable row level security;
alter table public.camp_board_people enable row level security;
revoke all on public.camp_board, public.camp_board_people from anon, authenticated;
grant all on public.camp_board, public.camp_board_people to service_role;

create or replace function public.camp_person_row(p_member uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', m.code, 'pen', m.pen_name, 'lv', m.level, 'pref', m.pref,
      'marks', (select coalesce(jsonb_object_agg(mission, jsonb_build_object('status', status, 'value', value, 'updated_at', updated_at)), '{}'::jsonb) from camp_marks where member_id = p_member),
      'words', (select coalesce(sum(mastered), 0) from word_books where member_id = p_member)) || coalesce((select body from camp_board_people where member_id = p_member), '{}'::jsonb)
    from camp_members m where m.member_id = p_member
$$;

create or replace function public.camp_board_get(p_member uuid default null, p_k text default null, p_secs int default 60)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_claim boolean := false; b camp_board; v_who uuid := p_member;
begin
  select * into b from camp_board where id = 1;
  if b.at is null or b.at < now() - make_interval(secs => p_secs) then
    -- 作り直す1台を決める。ほかの台は待たずに、前の結果を返す。作り直しが30秒で終わらなければ、次の台が引きつぐ
    perform 1 from camp_board where id = 1 and (lock_at is null or lock_at < now() - interval '30 seconds')
      and (at is null or at < now() - make_interval(secs => p_secs)) for update skip locked;
    if found then update camp_board set lock_at = now() where id = 1; v_claim := true; end if;
  end if;
  if p_k is not null then select member_id into v_who from camp_board_people where k = p_k limit 1; end if;
  return jsonb_build_object('at', b.at, 'claim', v_claim, 'shared', b.shared, 'person', case when v_who is null then null else camp_person_row(v_who) end);
end $$;

create or replace function public.camp_board_put(p_shared jsonb, p_people jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into camp_board_people as t (member_id, k, body)
    select x.id, x.k, x.body from jsonb_to_recordset(p_people) as x(id uuid, k text, body jsonb) join camp_members m on m.member_id = x.id
    on conflict (member_id) do update set k = excluded.k, body = excluded.body where t.body is distinct from excluded.body or t.k <> excluded.k;
  get diagnostics n = row_count;
  update camp_board set shared = p_shared, at = now(), lock_at = null where id = 1;
  return n;
end $$;

create or replace function public.camp_unlinked(p_limit int default 200)
returns table (member_id uuid, code text, given_name text, meeting_id bigint) language sql stable security definer set search_path = public as $$
  select m.member_id, m.code, m.given_name, r.meeting_id from zoom_rooms r cross join camp_members m
   where r.active and r.last_day >= (now() at time zone 'Asia/Tokyo')::date
     and not exists (select 1 from camp_links l where l.member_id = m.member_id and l.meeting_id = r.meeting_id)
   order by r.first_day, m.created_at limit least(p_limit, 900)
$$;

create or replace function public.camp_setting(p_patch jsonb)
returns void language sql security definer set search_path = public as $$
  update settings set value = value || p_patch where key = 'camp'
$$;

revoke all on function public.camp_days(timestamptz, timestamptz), public.camp_days_one(uuid, timestamptz, timestamptz), public.camp_days_of(uuid, timestamptz), public.camp_source(timestamptz, timestamptz),
  public.camp_person_row(uuid), public.camp_board_get(uuid, text, int), public.camp_board_put(jsonb, jsonb), public.camp_unlinked(int), public.camp_setting(jsonb) from public, anon, authenticated;
grant execute on function public.camp_days(timestamptz, timestamptz), public.camp_days_one(uuid, timestamptz, timestamptz), public.camp_days_of(uuid, timestamptz), public.camp_source(timestamptz, timestamptz),
  public.camp_person_row(uuid), public.camp_board_get(uuid, text, int), public.camp_board_put(jsonb, jsonb), public.camp_unlinked(int), public.camp_setting(jsonb) to service_role;
