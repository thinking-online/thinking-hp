-- =====================================================================
-- スタッフの招待と「見るだけ」の権限
--   staff.role … owner（塾長）/ teacher（先生：書きかえもできる）/ viewer（見るだけ）
--   staff_invites … 招待リンク。1回だけ使える・期限つき。開いた人のLINEがそのままスタッフになる
--   見るだけの人：生徒の画面（やること・記録・自習室・志望校など）は見られる。
--                 お金・設定・ログなど運営の表は見られない。書きかえはサーバー側で断る（portal-api など）
-- =====================================================================

alter table staff drop constraint staff_role_check;
alter table staff add constraint staff_role_check check (role in ('owner', 'teacher', 'viewer'));

-- 運営の表を見てよい人（塾長・先生）。見るだけの人は入らない
create or replace function app.is_manager() returns boolean language sql stable security definer set search_path = public as
  $$ select app.role() = 'staff' and exists (select 1 from public.staff s where s.person_id = app.pid() and s.role in ('owner', 'teacher')) $$;

create table staff_invites (
  token       text primary key,
  name        text not null,                       -- 招待した人の名前（登録の時の名前になる）
  role        text not null default 'viewer' check (role in ('teacher', 'viewer')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz,
  used_by     uuid references people(id) on delete set null
);
alter table staff_invites enable row level security;
alter table staff_invites force row level security;
revoke all on staff_invites from anon, authenticated;
grant select on staff_invites to authenticated;
grant all on staff_invites to service_role;
create policy see on staff_invites for select to authenticated using (app.is_manager());

-- お金・設定・ログなどは、塾長・先生だけ
drop policy see on invoices;
create policy see on invoices for select to authenticated using ((app.role() = 'parent' and app.can_see(student_id)) or app.is_manager());
drop policy see on stripe_customers;
create policy see on stripe_customers for select to authenticated using (app.is_manager());
drop policy see on audit_log;
create policy see on audit_log for select to authenticated using (app.is_manager());
drop policy see on settings;
create policy see on settings for select to authenticated using (app.is_manager());
drop policy see on unknown_logins;
create policy see on unknown_logins for select to authenticated using (app.is_manager());
drop policy see on line_sends;
create policy see on line_sends for select to authenticated using (app.is_manager());
drop policy see on ai_calls;
create policy see on ai_calls for select to authenticated using (app.is_manager());
