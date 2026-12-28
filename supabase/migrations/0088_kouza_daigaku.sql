-- 大学・学部別講座の20セット（塾長 2026/12/28：1/4 スタート）。申込の名前を足すだけ。id は app/ippan/daigaku.js の表と同じ
alter table public.kouza_orders drop constraint if exists kouza_orders_kouza_check;
alter table public.kouza_orders add constraint kouza_orders_kouza_check check (kouza in
  ('honnyubu', 'daigaku', 'kobun', 'sugaku', 'rika', 'sugaku1a', 'sugaku2bc', 'sugaku3',
   'butsurik', 'kagakuk', 'seibutsuk', 'chigakuk', 'butsuri', 'kagaku', 'seibutsu',
   'shakai', 'nihonshi', 'sekaishi', 'chiri', 'seikei', 'rinri', 'chugaku', 'chu1', 'chu2', 'chu3', 'chuset',
   'wsho', 'kbun', 'ksho', 'mhou', 'mseikei', 'msho', 'mbun', 'mkeiei', 'mjoho', 'mkokusai', 'azen', 'rbun', 'ckyotsu', 'cbun', 'chou', 'hteitei', 'kdai', 'kgaku', 'dshi', 'rits'));
