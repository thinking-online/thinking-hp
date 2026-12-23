-- =====================================================================
-- 自習室（Zoom）に出る名前を「番号＋ペンネーム」にする（2026/12/23 塾長：本名が出るのは嫌な人がいる）。
--   zname     … いま Zoom に登録してある名前（null＝前の決まりの名前：塾生は本名・合宿生は下の名前）
--   reg_email … 登録のメール（null＝番号から作る、いつもの形）。リンクを作り直した人だけ、ちがう物が入る
--   old_regs  … 前の登録 [{id,email}]。前のリンクは止めない（保存している塾生が入れなくならないように）。退塾・本入部なしで止める時に、いっしょに止める
--   zoom_name_todo() … 名前を直す人の一覧（netlify/lib/zoom-names.mjs が5分ごとに少しずつ直す。settings の zoom.names.on が true の間だけ）
-- 足すだけ。people・students・ログインには触らない。
-- =====================================================================
alter table public.zoom_links  add column if not exists zname text, add column if not exists reg_email text, add column if not exists old_regs jsonb not null default '[]'::jsonb;
alter table public.camp_links  add column if not exists zname text, add column if not exists reg_email text, add column if not exists old_regs jsonb not null default '[]'::jsonb;
alter table public.honbu_links add column if not exists zname text, add column if not exists reg_email text, add column if not exists old_regs jsonb not null default '[]'::jsonb;

create or replace function public.zoom_name_todo(p_only text[] default null, p_limit int default 60)
returns table (tbl text, owner uuid, meeting_id bigint, registrant_id text, code text, pen text, zname text, reg_email text, old_regs jsonb)
language sql stable security definer set search_path = public as $$
  with a as (
    select 'zoom_links' tbl, l.student_id owner, l.meeting_id, l.registrant_id, s.code, coalesce(nullif(btrim(s.pen_name), ''), '塾生') pen, l.zname, l.reg_email, l.old_regs
      from zoom_links l join students s on s.person_id = l.student_id where s.status = 'enrolled'
    union all
    select 'camp_links', l.member_id, l.meeting_id, l.registrant_id, c.code, coalesce(nullif(btrim(c.pen_name), ''), '部員'), l.zname, l.reg_email, l.old_regs
      from camp_links l join camp_members c using (member_id) where l.revoked_at is null
    union all
    select 'honbu_links', l.member_id, l.meeting_id, l.registrant_id, h.code, coalesce(nullif(left(btrim(i.nickname), 12), ''), '部員'), l.zname, l.reg_email, l.old_regs
      from honbu_links l join honbu_rooms h using (member_id) join ippan_members i on i.id = l.member_id where l.revoked_at is null
  )
  select a.* from a join zoom_rooms r using (meeting_id)
   where r.active and r.last_day >= (now() at time zone 'Asia/Tokyo')::date
     and a.zname is distinct from a.code || ' ' || a.pen and (p_only is null or a.code = any (p_only))
   order by a.tbl desc, a.code limit least(p_limit, 300)
$$;

-- まだリンクの無い合宿生（ペンネームつき）。前の camp_unlinked は、前の版のために残す
create or replace function public.camp_unlinked_pen(p_limit int default 200)
returns table (member_id uuid, code text, pen_name text, meeting_id bigint) language sql stable security definer set search_path = public as $$
  select u.member_id, u.code, m.pen_name, u.meeting_id from camp_unlinked(p_limit) u join camp_members m using (member_id)
$$;
revoke all on function public.zoom_name_todo(text[], int), public.camp_unlinked_pen(int) from public, anon, authenticated;
grant execute on function public.zoom_name_todo(text[], int), public.camp_unlinked_pen(int) to service_role;
