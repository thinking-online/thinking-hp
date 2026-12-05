-- =====================================================================
-- 前の仕組み（塾生ポータル-DB のスプレッドシート）からの移し替え用
-- =====================================================================

-- 志望校の試験日（前の仕組みにあった。カウントダウンに使う）
alter table targets add column exam_date date;
alter table targets add column updated_at timestamptz not null default now();

-- 前の仕組みの自習室の記録は「入った時刻」だけ。抜けた時刻はないので source = 'legacy' として分けて持つ
alter table room_sessions drop constraint room_sessions_source_check;
alter table room_sessions add constraint room_sessions_source_check check (source in ('webhook','report','manual','legacy'));
comment on column room_sessions.source is 'webhook / report / manual / legacy（前の仕組みから。入った時刻だけで left_at は null のまま）';
