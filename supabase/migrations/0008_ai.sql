-- =====================================================================
-- シンク（AI）を使った記録。1人1日の上限を数えるのと、費用の見通しに使う
-- 中身（質問の文や写真）はここには残さない。会話は chat_messages に残す
-- =====================================================================
create table ai_calls (
  id            bigint generated always as identity primary key,
  at            timestamptz not null default now(),
  person_id     uuid not null references people(id) on delete cascade,
  kind          text not null,           -- chat / text / json
  model         text,
  stop_reason   text,
  input_tokens  int not null default 0,
  output_tokens int not null default 0
);
create index on ai_calls (person_id, at desc);
alter table ai_calls enable row level security;
create policy see on ai_calls for select to authenticated using (app.is_staff());
grant all on ai_calls to service_role;
