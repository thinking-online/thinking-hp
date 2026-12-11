-- =====================================================================
-- 共通テスト講座：トレーニング（言い換えトレーニング・大問別 戦略ツールなど）の記録の置き場
--   kyotsu_progress.tools = { "iikae": {...}, ... }（トレーニングの名前ごと。書くのは netlify/functions/kyotsu.mjs の save だけ）
--   トレーニングの中身（問題など）は kyotsu_assets（name = 'iikae' など）。公開リポジトリには置かない。
-- 何度流しても壊れない。
-- =====================================================================
alter table public.kyotsu_progress add column if not exists tools jsonb not null default '{}'::jsonb;
