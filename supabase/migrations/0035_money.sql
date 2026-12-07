-- 契約と入金を、管理画面で持つ（今までの「支払情報一覧シート」の代わり）
--   contracts     生徒ごとの契約（プラン・支払方法・回数・金額・振込の名義・一括でいつまで払い済みか）
--   payments      月ごとの入金（その月の分が払われたか）。銀行の明細・Stripe・手で付けた物
--   bank_deposits 銀行の入金明細（貼り付けた物）。どの生徒の何月分かを結びつける
-- どれも塾長・先生（is_manager）だけが読み書きできる。見るだけのスタッフには出さない

create table if not exists contracts (
  student_id   uuid primary key references students(person_id) on delete cascade,
  plan         text,                         -- フルパック / 3科目パック / manabo＋自習室 など
  subjects     text,                         -- 契約科目（自由に）
  method       text check (method in ('bank', 'card', 'other')),
  cycle        text check (cycle in ('monthly', 'lump', 'installment', 'free', 'other')),
  amount       int,                          -- 月払い・分割の1回の金額（円）
  amount_note  text,                         -- 金額の補足（Lab＋Boost など）
  payer        text,                         -- 振込・カードの名義
  payer_key    text,                         -- 名義を比べやすくした物（カナを全角・大きい字に、空白なし）
  paid_through date,                         -- 一括などで、この月の分まで払い済み（月の1日）
  installments int,                          -- 分割の回数
  lstep_id     text,                         -- Lステップの回答者ID（トークを開く）
  memo         text,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references people(id)
);
alter table contracts enable row level security;

create table if not exists payments (
  student_id  uuid not null references students(person_id) on delete cascade,
  month       date not null,                 -- 何月分か（月の1日）
  status      text not null check (status in ('paid', 'skip')),   -- 払い済み / この月は支払いなし
  amount      int,
  source      text not null default 'manual' check (source in ('bank', 'card', 'manual', 'import')),
  paid_on     date,
  deposit_id  uuid,
  note        text,
  created_by  uuid references people(id),
  created_at  timestamptz not null default now(),
  primary key (student_id, month)
);
alter table payments enable row level security;

create table if not exists bank_deposits (
  id          uuid primary key default gen_random_uuid(),
  deposited_on date not null,
  name        text not null,
  name_key    text not null,
  amount      int not null,
  seq         int not null default 1,           -- 同じ日・同じ名義・同じ金額が2件ある時の番号
  student_id  uuid references students(person_id) on delete set null,
  month       date,
  status      text not null default 'new' check (status in ('new', 'matched', 'ignored')),
  created_by  uuid references people(id),
  created_at  timestamptz not null default now(),
  unique (deposited_on, name, amount, seq)
);
alter table bank_deposits enable row level security;

-- まとめて読む（契約・入金の画面）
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
      from bank_deposits d where d.deposited_on >= (now() at time zone 'Asia/Tokyo')::date - 120)
  );
end $$;

-- 生徒の情報を直す（名前・ふりがな・学年・文理・コース・在籍・始めた日・終わる日）
create or replace function public.admin_set_student(p_student uuid, p jsonb)
returns void language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  if p ? 'name' and coalesce(btrim(p->>'name'), '') = '' then raise exception 'name'; end if;
  update people set
    name = case when p ? 'name' then btrim(p->>'name') else name end,
    name_kana = case when p ? 'kana' then nullif(btrim(p->>'kana'), '') else name_kana end
  where id = p_student;
  update students set
    grade = case when p ? 'grade' then nullif(p->>'grade', '') else grade end,
    track = case when p ? 'track' then nullif(p->>'track', '') else track end,
    course = case when p ? 'course' then nullif(p->>'course', '') else course end,
    start_date = case when p ? 'start' then nullif(p->>'start', '')::date else start_date end,
    end_date = case when p ? 'end' then nullif(p->>'end', '')::date else end_date end,
    status = case when p->>'status' in ('enrolled', 'left') then p->>'status' else status end,
    left_at = case when p->>'status' = 'left' and status <> 'left' then now() when p->>'status' = 'enrolled' then null else left_at end
  where person_id = p_student;
  if not found then raise exception 'no_student'; end if;
end $$;

-- 契約を直す（来た項目だけ）
create or replace function public.admin_set_contract(p_student uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = public, app as $$
declare r contracts;
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  insert into contracts (student_id) values (p_student) on conflict do nothing;
  update contracts set
    plan = case when p ? 'plan' then nullif(btrim(p->>'plan'), '') else plan end,
    subjects = case when p ? 'subjects' then nullif(btrim(p->>'subjects'), '') else subjects end,
    method = case when p ? 'method' then nullif(p->>'method', '') else method end,
    cycle = case when p ? 'cycle' then nullif(p->>'cycle', '') else cycle end,
    amount = case when p ? 'amount' then nullif(p->>'amount', '')::int else amount end,
    amount_note = case when p ? 'amount_note' then nullif(btrim(p->>'amount_note'), '') else amount_note end,
    payer = case when p ? 'payer' then nullif(btrim(p->>'payer'), '') else payer end,
    payer_key = case when p ? 'payer_key' then nullif(p->>'payer_key', '') else payer_key end,
    paid_through = case when p ? 'paid_through' then nullif(p->>'paid_through', '')::date else paid_through end,
    installments = case when p ? 'installments' then nullif(p->>'installments', '')::int else installments end,
    lstep_id = case when p ? 'lstep_id' then nullif(btrim(p->>'lstep_id'), '') else lstep_id end,
    memo = case when p ? 'memo' then nullif(btrim(p->>'memo'), '') else memo end,
    updated_at = now(), updated_by = app.pid()
  where student_id = p_student returning * into r;
  return to_jsonb(r) - 'student_id';
end $$;

-- ある月の入金を付ける・外す（p_status が null なら外す）
create or replace function public.admin_set_payment(p_student uuid, p_month date, p_status text, p_amount int default null, p_note text default null, p_source text default 'manual', p_paid_on date default null)
returns void language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  if p_status is null then delete from payments where student_id = p_student and month = date_trunc('month', p_month)::date; return; end if;
  insert into payments (student_id, month, status, amount, source, paid_on, note, created_by)
  values (p_student, date_trunc('month', p_month)::date, p_status, p_amount, coalesce(p_source, 'manual'), coalesce(p_paid_on, (now() at time zone 'Asia/Tokyo')::date), p_note, app.pid())
  on conflict (student_id, month) do update set status = excluded.status, amount = excluded.amount, source = excluded.source,
    paid_on = excluded.paid_on, note = excluded.note, created_by = excluded.created_by, created_at = now();
end $$;

-- 銀行の明細を入れる。p_rows: [{on, name, key, amount}]。すでにある物は入れない。入った物と、もうあった物を返す
create or replace function public.admin_bank_add(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public, app as $$
declare r jsonb; n int := 0; seen jsonb := '{}'::jsonb; k text; sq int;
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    k := (r->>'on') || '|' || (r->>'name') || '|' || (r->>'amount');
    sq := coalesce((seen->>k)::int, 0) + 1; seen := jsonb_set(seen, array[k], to_jsonb(sq));
    insert into bank_deposits (deposited_on, name, name_key, amount, seq, created_by)
    values ((r->>'on')::date, r->>'name', coalesce(r->>'key', ''), (r->>'amount')::int, sq, app.pid())
    on conflict do nothing;
    if found then n := n + 1; end if;
  end loop;
  return jsonb_build_object('added', n);
end $$;

-- 明細を、生徒の何月分に結びつける（p_student が null なら「関係ない入金」にする）
create or replace function public.admin_bank_assign(p_id uuid, p_student uuid, p_month date)
returns void language plpgsql security definer set search_path = public, app as $$
declare d bank_deposits;
begin
  if not app.is_manager() then raise exception 'forbidden'; end if;
  select * into d from bank_deposits where id = p_id; if not found then raise exception 'no_deposit'; end if;
  -- 前に結びつけていた月は外す（この明細から付けた物だけ）
  delete from payments where deposit_id = p_id;
  if p_student is null then
    update bank_deposits set status = case when p_month is null then 'ignored' else 'new' end, student_id = null, month = null where id = p_id;
    return;
  end if;
  update bank_deposits set status = 'matched', student_id = p_student, month = date_trunc('month', p_month)::date where id = p_id;
  insert into payments (student_id, month, status, amount, source, paid_on, deposit_id, created_by)
  values (p_student, date_trunc('month', p_month)::date, 'paid', d.amount, 'bank', d.deposited_on, p_id, app.pid())
  on conflict (student_id, month) do update set status = 'paid', amount = excluded.amount, source = 'bank', paid_on = excluded.paid_on, deposit_id = p_id, created_by = excluded.created_by, created_at = now();
end $$;

do $$ declare f text; begin
  foreach f in array array['admin_money()', 'admin_set_student(uuid, jsonb)', 'admin_set_contract(uuid, jsonb)',
    'admin_set_payment(uuid, date, text, int, text, text, date)', 'admin_bank_add(jsonb)', 'admin_bank_assign(uuid, uuid, date)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
