-- 中学生の講座を学年ごとに（塾長 2026/12/22：中1・中2・中3 と 3学年セット）。名前を足す。chugaku（作りかけの名前）も、まとめの名前として残す
alter table public.kouza_orders drop constraint if exists kouza_orders_kouza_check;
alter table public.kouza_orders add constraint kouza_orders_kouza_check check (kouza in
  ('honnyubu', 'daigaku', 'kobun', 'sugaku', 'rika', 'sugaku1a', 'sugaku2bc', 'sugaku3',
   'butsurik', 'kagakuk', 'seibutsuk', 'chigakuk', 'butsuri', 'kagaku', 'seibutsu',
   'shakai', 'nihonshi', 'sekaishi', 'chiri', 'seikei', 'rinri', 'chugaku', 'chu1', 'chu2', 'chu3', 'chuset'));
