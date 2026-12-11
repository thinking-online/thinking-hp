-- =====================================================================
-- 共通テスト講座ポータル（/app/kyotsu/）
--
-- 入れる人
--   ・塾生（生徒）と先生 … LINE でログインするだけ（people から判定。ここの表には進み具合の置き場として1行できる）
--   ・講座の申込者     … Lステップの申込フォーム → 案内のリンクからポータルを開く → 申込を確定（申込番号が出る）
--                         → 振込 or カード →「振り込みました」の報告 → スタッフが「入金確認」→ 全部開く
--   ・購入コード       … 入金の名義がわからない時などの予備。1人1つ・1回だけ
--   note で買った人の入口（/lesson/kashika/）とは別物。ここの表とは関係しない。
--
-- 申込番号は5桁の数字をくじで決める（連番にしない＝何人目かわからない）。振込名義の頭に入れてもらう。
-- 表は直接読み書きさせない。読み書きは netlify/functions/kyotsu.mjs（サーバー用の鍵）だけ。
-- 塾生ポータルの表（people など）は読むだけで、書きかえない。何度流しても壊れない。
-- =====================================================================

create table if not exists public.kyotsu_members (
  id            uuid primary key default gen_random_uuid(),
  line_user_id  text not null unique,
  line_name     text not null default '',
  picture       text not null default '',
  person_id     uuid references public.people(id) on delete set null,   -- 塾生・先生なら people.id
  via           text not null check (via in ('student', 'staff', 'apply', 'code')),
  -- 申込（via = 'apply' の人。塾生でも申込をした場合は残る）
  app_no        text unique check (app_no ~ '^[1-9][0-9]{4}$'),
  name          text not null default '' check (char_length(name) <= 60),     -- 受講する人の名前
  kana          text not null default '' check (char_length(kana) <= 60),     -- ふりがな（カタカナ）
  grade         text not null default '' check (char_length(grade) <= 20),    -- 高1 / 高2 / 高3 / 既卒 / その他
  exam_year     int  check (exam_year between 2026 and 2035),                  -- 受ける共通テストの年（1月の年）
  target        text not null default '' check (char_length(target) <= 120),  -- 志望校（任意）
  payer         text not null default '' check (char_length(payer) <= 60),    -- 振込名義（保護者が振り込む時はその名前）
  pay_method    text check (pay_method in ('bank', 'card')),
  status        text not null default 'none' check (status in ('none', 'applied', 'reported', 'paid', 'canceled')),
  applied_at    timestamptz,
  reported_at   timestamptz,           -- 「振り込みました」の最初の報告（Slack に知らせるのはこの1回だけ）
  report        jsonb not null default '{}'::jsonb,   -- 報告の中身 {day, payer, method}
  paid_at       timestamptz,
  paid_by       uuid references public.people(id) on delete set null,
  staff_memo    text not null default '' check (char_length(staff_memo) <= 500),
  until         date,                  -- 使える最後の日（空＝期限なし）
  stopped       boolean not null default false,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);
create index if not exists kyotsu_members_status_idx on public.kyotsu_members (status, applied_at desc);

create table if not exists public.kyotsu_codes (
  code        text primary key check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  memo        text not null default '' check (char_length(memo) <= 200),
  created_at  timestamptz not null default now(),
  created_by  uuid references public.people(id) on delete set null,
  used_by     uuid references public.kyotsu_members(id) on delete set null,
  used_at     timestamptz,
  disabled    boolean not null default false
);
create index if not exists kyotsu_codes_created_idx on public.kyotsu_codes (created_at desc);

create table if not exists public.kyotsu_progress (
  member_id   uuid primary key references public.kyotsu_members(id) on delete cascade,
  vocab       jsonb not null default '{}'::jsonb,
  lessons     jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

create table if not exists public.kyotsu_assets (
  name  text not null,
  part  int  not null,
  body  text not null,
  primary key (name, part)
);

alter table public.kyotsu_members  enable row level security;
alter table public.kyotsu_codes    enable row level security;
alter table public.kyotsu_progress enable row level security;
alter table public.kyotsu_assets   enable row level security;
revoke all on public.kyotsu_members, public.kyotsu_codes, public.kyotsu_progress, public.kyotsu_assets from anon, authenticated;
grant all on public.kyotsu_members, public.kyotsu_codes, public.kyotsu_progress, public.kyotsu_assets to service_role;

-- 購入コードを使う（同時に2人が同じコードを入れても、1人にしか結びつかない）
create or replace function public.kyotsu_redeem(p_code text, p_line_user_id text, p_name text, p_picture text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.kyotsu_codes; m uuid;
begin
  select * into c from public.kyotsu_codes where code = upper(p_code) for update;
  if not found then return jsonb_build_object('status', 'unknown'); end if;
  if c.disabled then return jsonb_build_object('status', 'disabled'); end if;
  select id into m from public.kyotsu_members where line_user_id = p_line_user_id;
  if c.used_by is not null then
    if c.used_by = m then return jsonb_build_object('status', 'ok', 'id', m); end if;
    return jsonb_build_object('status', 'used');
  end if;
  if m is null then
    insert into public.kyotsu_members (line_user_id, line_name, picture, via, status, paid_at)
      values (p_line_user_id, coalesce(p_name, ''), coalesce(p_picture, ''), 'code', 'paid', now()) returning id into m;
  else
    update public.kyotsu_members set via = case when via in ('student', 'staff') then via else 'code' end,
      status = 'paid', paid_at = coalesce(paid_at, now()), stopped = false where id = m;
  end if;
  update public.kyotsu_codes set used_by = m, used_at = now() where code = c.code;
  return jsonb_build_object('status', 'ok', 'id', m);
end $$;
revoke all on function public.kyotsu_redeem(text, text, text, text) from public, anon, authenticated;
grant execute on function public.kyotsu_redeem(text, text, text, text) to service_role;

-- 講座の設定（金額・振込先・カードの支払いリンク・期限・無料で見せる範囲・特典など）は settings の kyotsu_pay に JSON で入れる。
-- 振込先などはリポジトリに書かない（公開のため）。値の入れ方は docs ではなく管理画面（スタッフの「設定」）から。

-- 教材PDF（単語帳など。試験の英文を含むので公開しない）の置き場。非公開の入れ物で、ポータルが期限つきのリンクを出す。
-- 入れるのはスタッフの画面（「教材PDF」）から。サーバーが期限つきの「入れるためのリンク」を出し、画面がそこへ送る。
insert into storage.buckets (id, name, public)
  values ('kyotsu', 'kyotsu', false)
  on conflict (id) do nothing;
