-- =====================================================================
-- 機能のスイッチ（最新版を見本の生徒だけに先に出す）
--   features.stage … off（だれにも出さない）/ beta（見本の生徒だけ）/ all（全員）
--   students.beta  … 最新版を先に見る生徒（見本 太郎）。塾長が試して、よければ all にする
--   全員に出すのは、塾長の指示があった時だけ（update features set stage = 'all' where key = …）
-- =====================================================================

alter table students add column beta boolean not null default false;
comment on column students.beta is '最新版を先に見る見本の生徒（features の beta が出る）';
update students set beta = true where code = 'T0001';

create table features (
  key        text primary key,
  stage      text not null default 'beta' check (stage in ('off', 'beta', 'all')),
  label      text not null,
  note       text,
  updated_at timestamptz not null default now()
);
alter table features enable row level security;
revoke all on features from anon, authenticated;
grant select on features to authenticated;
grant all on features to service_role;
create policy see on features for select to authenticated using (true);

insert into features (key, label, note) values
  ('lv',      'レベル・XP・ランキング', 'やることを終えるとXP。記録はまだ見本の数字'),
  ('streak',  '継続の記録',             '週80%の連続。トロフィー'),
  ('people',  'いま◯人が自習中',        '自習室にいる人の数と顔。まだ見本の数字'),
  ('reviews', '80%未満の範囲の復習',     '小テストで80%に届かなかった範囲を、やることに自動で戻す'),
  ('mr',      '月のふり返り',           '月のはじめに、先月のまとめ'),
  ('habit',   '習慣',                   '毎日の習慣のチェック'),
  ('team',    'チーム',                 'チームの記録'),
  ('setup',   'はじめての設定',         '相棒の名前・ペンネームを最初に決める'),
  ('record',  '記録の月ごとのまとめ',   '自習室の時間・やることの達成などのグラフ。まだ見本の数字');
