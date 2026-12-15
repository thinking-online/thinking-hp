-- =====================================================================
-- 家勉部（一般生ポータル）：どんな人か（role）と、学年を「毎年4月1日に自動で繰り上げる」ための列。2026/12/15。
--
--   role        … 小学生・中学生・高校生・既卒生・大学生・社会人・保護者・その他（答えた時のもの）
--   level       … 学年の番号（保護者は「お子さまの」学年）。答えた時のもの
--                   小1〜小6 = 1〜6 / 中1〜中3 = 7〜9 / 高1〜高3 = 10〜12 / 既卒1年目 = 13 / 既卒2年目以上 = 14
--                   大学1〜4年 = 21〜24 / 大学院 = 25
--   level_year  … 答えた時の「年度」（4月1日に変わる。2026/12/15 なら 2026、2027/3/31 も 2026）
-- 今の学年は、読む時に「level ＋（今の年度 − level_year）」で出す（14・24 で止まる。25 は動かない）。
-- 書きかえる予定のタスクは要らない（4月1日になれば、読むだけで1つ上がる）。計算の正は netlify/functions/ippan.mjs の nowLevel。
-- 前からある grade 列は、古い画面のためにそのまま残す（新しい画面は level を使う）。
-- 列を足すだけ・何度流しても壊れない。
-- =====================================================================
alter table public.ippan_members add column if not exists role text not null default ''
  check (role in ('', '小学生', '中学生', '高校生', '既卒生', '大学生', '社会人', '保護者', 'その他'));
alter table public.ippan_members add column if not exists level smallint
  check (level is null or level between 1 and 14 or level between 21 and 25);
alter table public.ippan_members add column if not exists level_year smallint;
