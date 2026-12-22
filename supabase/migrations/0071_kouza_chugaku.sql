-- 講座の申込：中学生の「冬の15日間 集中講座」の名前を足す（2026/12/22。まだ売り出していない）
alter table public.kouza_orders drop constraint if exists kouza_orders_kouza_check;
alter table public.kouza_orders add constraint kouza_orders_kouza_check check (kouza in
  ('honnyubu', 'daigaku', 'kobun', 'sugaku', 'rika', 'sugaku1a', 'sugaku2bc', 'sugaku3',
   'butsurik', 'kagakuk', 'seibutsuk', 'chigakuk', 'butsuri', 'kagaku', 'seibutsu',
   'shakai', 'nihonshi', 'sekaishi', 'chiri', 'seikei', 'rinri', 'chugaku'));
