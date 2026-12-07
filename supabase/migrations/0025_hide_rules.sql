-- まだ全体に話していない決まりは、見本の生徒（最新版）だけに出す。決まったら stage を 'all' にする
insert into features (key, label, note, stage) values
  ('alert', '保護者への連絡（保護者アラート）', '週80%に届かないと日曜に保護者へ連絡、9回で最終警告・10回で退塾。決まるまで既存生には出さない', 'beta'),
  ('roomrule', '自習室の決まり（21:00までに入る・22:00より後に出る）', '決まるまで既存生には出さない。オフの間は「24時間あいています・合計で記録」と出す', 'beta')
on conflict (key) do update set stage = excluded.stage;
