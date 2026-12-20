-- 間違いノート（写真の質問・添削・問題集の記録）をサーバーにも残す
-- 今までは生徒のスマホの中（localStorage の tp.askHist2）だけにあり、機種変更・別の端末・キャッシュ削除で消え、先生からも見えなかった。
-- 1件 = ポータルの履歴の1つ（item に画面が使う形をそのまま入れる。小さくした写真を含む）。
-- 書くのは portal-api（op 'notes'）だけ。本人と先生だけが読める（保護者には出さない）。
create table ask_notes (
  student_id  uuid not null references people(id) on delete cascade,
  cid         bigint not null,          -- 画面が付けた番号（作った時刻のミリ秒）
  type        text not null check (type in ('q', 'ten', 'drill')),   -- 質問・添削・問題集
  subject     text,
  unit        text,
  status      text,                     -- yet / done（問題集は空）
  res         text,                     -- 「解説を見た」「確認問題も正解」など
  item        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (student_id, cid)
);
create index on ask_notes (student_id, cid desc);
alter table ask_notes enable row level security;
revoke all on ask_notes from anon, authenticated;
grant select on ask_notes to authenticated;
grant all on ask_notes to service_role;
create policy see on ask_notes for select to authenticated using (student_id = app.pid() or app.is_staff());
