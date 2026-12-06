-- 既存生の THINKING シート（前の記録）へのリンク。新年度からの生徒は使わない（空のまま）
alter table students add column sheet_url text check (sheet_url is null or sheet_url like 'https://docs.google.com/%');
