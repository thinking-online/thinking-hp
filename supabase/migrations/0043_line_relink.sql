-- LINE のつなぎ直し：生徒が LINE アカウントを作り直した時に、新しい LINE をその生徒につなぐ
--   管理画面の生徒の詳細で「つなぎ直しリンク」を作る → /app/?relink=<token> を本人に送る
--   → 本人が新しい LINE の中で開くと、その LINE がその生徒になる（前の LINE ではもう入れない）
-- リンクは1回だけ・14日で切れる。新しく作ると、その生徒のまだ使われていないリンクは取り消す。
create table if not exists line_relinks (
  token       text primary key,
  person_id   uuid not null references people(id) on delete cascade,
  created_by  uuid references people(id),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz,
  revoked_at  timestamptz
);
alter table line_relinks enable row level security;
alter table line_relinks force row level security;
revoke all on line_relinks from anon, authenticated;
grant all on line_relinks to service_role;

create or replace function public.admin_relink_create(p_student uuid)
returns jsonb language plpgsql security definer set search_path = public, app as $$
declare tok text; exp timestamptz := now() + interval '14 days';
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  if not exists (select 1 from students where person_id = p_student) then raise exception 'not_found'; end if;
  update line_relinks set revoked_at = now() where person_id = p_student and used_at is null and revoked_at is null;
  tok := substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 40);
  insert into line_relinks (token, person_id, created_by, expires_at) values (tok, p_student, app.pid(), exp);
  insert into audit_log (actor, action, target, detail) values (app.pid(), 'relink_create', p_student, '{}'::jsonb);
  return jsonb_build_object('token', tok, 'expires_at', exp);
end $$;
revoke all on function public.admin_relink_create(uuid) from public, anon;
grant execute on function public.admin_relink_create(uuid) to authenticated;
