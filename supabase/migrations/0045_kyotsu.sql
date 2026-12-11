-- =====================================================================
-- 共通テスト講座ポータル（/app/kyotsu/）
--   塾生（生徒・先生）は LINE でログインするだけで入れる。
--   講座だけを買った人は、購入コード（1人1つ・1回だけ使える）を1回入れると、その LINE で入れるようになる。
--   note で買った人の入口（/lesson/kashika/）とは別物。ここの表とは関係しない。
--
--   kyotsu_members   入れる人の名簿（LINE のユーザーIDごとに1行。塾生も初めて開いた時に1行できる）
--   kyotsu_codes     購入コード（スタッフがポータルの「コード」画面で発行する）
--   kyotsu_progress  進み具合（単語帳・講義）。端末をまたいで続きができる
--   kyotsu_assets    教材のデータ（単語帳。試験の英文を含むので公開の場所に置かない）
--
-- 表は直接読み書きさせない。読み書きは netlify/functions/kyotsu.mjs（サーバー用の鍵）だけ。
-- 何度流しても壊れない。
-- =====================================================================

create table if not exists public.kyotsu_members (
  id            uuid primary key default gen_random_uuid(),
  line_user_id  text not null unique,
  name          text not null default '',
  picture       text not null default '',
  person_id     uuid references public.people(id) on delete set null,   -- 塾生・先生なら people.id
  via           text not null check (via in ('student', 'staff', 'code')),
  until         date,                                                   -- 使える最後の日（空＝期限なし）
  stopped       boolean not null default false,                         -- 止める（返金など）
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);

create table if not exists public.kyotsu_codes (
  code        text primary key check (code ~ '^[A-Z2-9]{8}$'),
  memo        text not null default '' check (char_length(memo) <= 200),   -- だれに渡したか（例：12/13セミナー 山田さん）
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
--   返す値：{ status: 'ok', id } / { status: 'used' | 'unknown' | 'disabled' }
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
    insert into public.kyotsu_members (line_user_id, name, picture, via)
      values (p_line_user_id, coalesce(p_name, ''), coalesce(p_picture, ''), 'code') returning id into m;
  else
    update public.kyotsu_members set via = 'code', stopped = false where id = m;
  end if;
  update public.kyotsu_codes set used_by = m, used_at = now() where code = c.code;
  return jsonb_build_object('status', 'ok', 'id', m);
end $$;
revoke all on function public.kyotsu_redeem(text, text, text, text) from public, anon, authenticated;
grant execute on function public.kyotsu_redeem(text, text, text, text) to service_role;
