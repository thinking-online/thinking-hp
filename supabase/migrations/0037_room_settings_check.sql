-- 自習室の会議の設定を、1時間ごとの見回りで確かめた結果（入った時のミュートなど）
alter table zoom_rooms add column if not exists checked_at timestamptz;
alter table zoom_rooms add column if not exists problems text[];
comment on column zoom_rooms.problems is '見回りで見つけた設定のずれ（空なら問題なし）。ずれは見回りが直す';
