-- 塾生の都道府県（2026/12/23 塾長：生徒名簿の都道府県を使う）。冬合宿の県の対決に使う。足すだけ。
-- 値は名簿（スプレッドシート）から入れる。公開リポジトリなので、値はここに書かない。空の人は、参加する時に自分で選ぶ。
-- students の列は、ポータルからは読めない（0034 で、読める列を決めているため）。読むのは netlify/lib/juku.mjs だけ。
alter table public.students add column if not exists pref text check (pref is null or char_length(pref) between 2 and 4);
comment on column public.students.pref is '都道府県（東京・大阪・北海道 の形。netlify/lib/camp.mjs の PREFS と同じ）。空の人は、冬合宿に参加する時に自分で選ぶ';
