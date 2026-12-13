-- =====================================================================
-- 共通テスト講座：LIVE特典の合言葉
--   セミナー中に伝える合言葉（settings の kyotsu_pay.perkPass）を入れた LINE アカウントだけ、特典PDFを開ける。
--   perk_at … 合言葉が合った時刻（空＝まだ）。入金確認済み・塾生・先生は合言葉なしで開ける。
--   perk_tries … まちがえた回数（総当たりを止める。20回で止める）
-- 足すだけ。何度流しても壊れない。
-- =====================================================================
alter table public.kyotsu_members add column if not exists perk_at timestamptz;
alter table public.kyotsu_members add column if not exists perk_tries int not null default 0;
