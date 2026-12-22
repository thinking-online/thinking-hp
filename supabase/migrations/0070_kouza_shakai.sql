-- 有料講座：社会の5科目（日本史・世界史・地理・政治経済・倫理）の名前を、申込の表で使えるようにする（まだ売り出していない）。2026/12/22
-- 足すだけ。何度流しても壊れない。
alter table public.kouza_orders drop constraint if exists kouza_orders_kouza_check;
alter table public.kouza_orders add constraint kouza_orders_kouza_check check (kouza in
  ('honnyubu', 'daigaku', 'kobun', 'sugaku', 'rika', 'sugaku1a', 'sugaku2bc', 'sugaku3',
   'butsurik', 'kagakuk', 'seibutsuk', 'chigakuk', 'butsuri', 'kagaku', 'seibutsu',
   'shakai', 'nihonshi', 'sekaishi', 'chiri', 'seikei', 'rinri'));
