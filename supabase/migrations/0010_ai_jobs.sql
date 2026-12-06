-- シンクに裏で考えてもらう質問（写真の解説・添削など）の預かり。サーバーだけが読み書きする
create table ai_jobs (
  id          uuid primary key,
  person_id   uuid not null references people(id) on delete cascade,
  status      text not null default 'queued' check (status in ('queued','running','done','error')),
  request     jsonb,          -- 預かった中身（写真を含む）。終わったら消す
  http        int,
  result      jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on ai_jobs (created_at);
alter table ai_jobs enable row level security;
revoke all on ai_jobs from anon, authenticated;
grant all on ai_jobs to service_role;
