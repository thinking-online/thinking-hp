-- 入金の追いかけ：「いつ連絡したか」を月ごとに残す（塾長・先生だけ）
create table if not exists payment_nudges (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(person_id) on delete cascade,
  month date not null,
  at timestamptz not null default now(),
  note text,
  created_by uuid
);
create index if not exists payment_nudges_sm on payment_nudges(student_id, month);
alter table payment_nudges enable row level security;

create or replace function public.admin_money()
returns jsonb language plpgsql stable security definer set search_path = public, app as $$
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'now', now(),
    'students', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.person_id, 'code', s.code, 'name', p.name, 'kana', p.name_kana, 'grade', s.grade, 'track', s.track,
        'status', s.status, 'member', s.membership, 'start', s.start_date, 'end', s.end_date, 'enrolled', s.enrolled_at, 'left', s.left_at,
        'course', s.course, 'beta', s.beta,
        'c', (select to_jsonb(c) - 'student_id' from contracts c where c.student_id = s.person_id)
      ) order by s.code), '[]'::jsonb)
      from students s join people p on p.id = s.person_id
      where not s.beta and (s.status = 'enrolled' or s.left_at > now() - interval '120 days' or exists (select 1 from contracts c where c.student_id = s.person_id))),
    'payments', (select coalesce(jsonb_agg(jsonb_build_array(y.student_id, y.month, y.status, y.amount, y.source, y.paid_on, y.note)), '[]'::jsonb)
      from payments y where y.month >= (date_trunc('month', now() at time zone 'Asia/Tokyo') - interval '14 months')::date),
    'deposits', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'on', d.deposited_on, 'name', d.name, 'key', d.name_key, 'amount', d.amount,
        'sid', d.student_id, 'month', d.month, 'status', d.status) order by d.deposited_on desc, d.name), '[]'::jsonb)
      from bank_deposits d where d.deposited_on >= (now() at time zone 'Asia/Tokyo')::date - 120),
    'nudges', (select coalesce(jsonb_agg(jsonb_build_array(n.student_id, n.month, n.at, n.note) order by n.at), '[]'::jsonb)
      from payment_nudges n where n.at > now() - interval '180 days')
  );
end $$;


create or replace function public.admin_nudge(p_student uuid, p_month date, p_note text default null)
returns void language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  insert into payment_nudges(student_id, month, note, created_by) values (p_student, p_month, nullif(trim(coalesce(p_note, '')), ''), app.pid());
end $$;

revoke all on function public.admin_nudge(uuid, date, text) from public, anon;
grant execute on function public.admin_nudge(uuid, date, text) to authenticated;
