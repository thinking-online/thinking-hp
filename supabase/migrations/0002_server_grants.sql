-- サーバー用の鍵（service_role）に、すべての表の読み書きを許す
-- （行の守りは service_role には効かない。サーバーが確かめてから書くため）
grant usage on schema public, app to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema app to service_role, authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant select on tables to authenticated;
