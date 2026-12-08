-- 契約・入金を見られる人を、塾長が決めた人だけにする（staff.money）
-- 先生（teacher）は、契約・入金以外（メモ・連絡先・生徒の情報を直す など）は見られる
alter table staff add column if not exists money boolean not null default false;
comment on column staff.money is '契約・入金（お金）を見られるか。塾長が決めた人だけ true';

create or replace function app.can_money() returns boolean language sql stable security definer set search_path = public as
  $$ select app.role() = 'staff' and exists (select 1 from public.staff s where s.person_id = app.pid() and s.money) $$;
grant execute on function app.can_money() to authenticated;

-- お金の読み書きは can_money だけ（今の中身はそのまま、入口の確かめだけを入れかえる）
do $$
declare f text; d text;
begin
  foreach f in array array['admin_money()', 'admin_set_contract(uuid,jsonb)', 'admin_set_payment(uuid,date,text,integer,text,text,date)',
                           'admin_bank_add(jsonb)', 'admin_bank_assign(uuid,uuid,date)', 'admin_nudge(uuid,date,text)'] loop
    d := pg_get_functiondef(('public.' || f)::regprocedure);
    if position('app.is_manager()' in d) = 0 then raise exception '% に is_manager がない', f; end if;
    execute replace(d, 'app.is_manager()', 'app.can_money()');
  end loop;
end $$;

-- 一覧（admin_overview）：プラン・支払方法は can_money の人だけ。画面がお金の入口を出すかどうかに 'money' を渡す
do $$
declare d text;
begin
  d := pg_get_functiondef('public.admin_overview'::regproc);
  if position($x$'manager', app.is_manager()$x$ in d) = 0 or position('  return res;' in d) = 0 then raise exception 'admin_overview の形が想定と違う'; end if;
  d := replace(d, $x$'manager', app.is_manager()$x$, $x$'manager', app.is_manager(), 'money', app.can_money()$x$);
  d := replace(d, '  return res;', $x$  if not app.can_money() then
    res := jsonb_set(res, '{students}', (select coalesce(jsonb_agg(x - 'plan' - 'pay'), '[]'::jsonb) from jsonb_array_elements(res->'students') x));
  end if;
  return res;$x$);
  execute d;
end $$;

-- 請求・Stripe の表も、お金を見られる人だけ
drop policy if exists see on invoices;
create policy see on invoices for select to authenticated using ((app.role() = 'parent' and app.can_see(student_id)) or app.can_money());
drop policy if exists see on stripe_customers;
create policy see on stripe_customers for select to authenticated using (app.can_money());
