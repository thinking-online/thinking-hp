-- =====================================================================
-- LINE（生徒用の公式アカウント）から知らせを送る
--   送り方の切り替えは settings の 'line'
--     { "mode": "off" | "test" | "live", "test_to": ["U..."], "channel_id": "...", "kid": "..." }
--     off  … 何も送らない（はじめはこれ）
--     test … どの生徒宛ての知らせも test_to の人（てったさん）にだけ届く。文の頭に【試し：○○さん宛て】
--     live … 本人に届く
--   秘密の鍵（LINE_MSG_PRIVATE_JWK）は Netlify の環境変数だけに置く
-- =====================================================================

-- 送った記録（試しの分も残す。だれ宛てのつもりで、実際にだれに届けたか）
create table line_sends (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  mode        text not null check (mode in ('test','live')),
  person_id   uuid references people(id) on delete set null,   -- 本来の宛て先
  sent_to     text not null,                                    -- 実際に送った LINE の人
  kind        text not null default 'other',                    -- room_rule / remind / test など
  body        text not null,
  ok          boolean not null,
  error       text
);
create index on line_sends (at desc);
alter table line_sends enable row level security;
create policy see on line_sends for select to authenticated using (app.is_staff());

-- チャネルアクセストークン（v2.1）を使い回すための置き場。サーバーだけが読む（行の守りで誰にも見せない）
create table line_tokens (
  channel_id  text primary key,
  token       text not null,
  key_id      text not null,
  expires_at  timestamptz not null
);
alter table line_tokens enable row level security;

grant all on line_sends, line_tokens to service_role;
revoke all on line_tokens from anon, authenticated;

insert into settings (key, value) values ('line', '{"mode":"off","test_to":[],"channel_id":null,"kid":null}')
on conflict (key) do nothing;
