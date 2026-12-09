-- コーチのリンクの鍵（staff.coach_key）を、ログインした人なら誰でも読める状態だったのを閉じる。
-- 鍵を読むのは、サーバー（service_role）と、塾長用の関数（admin_coaches）だけにする。
revoke select on public.staff from authenticated, anon;
grant select (person_id, role, zoom_coach, money) on public.staff to authenticated;
-- 先生の一覧は、塾生ポータルの通行証（pid あり）の人だけが見られる。タスクボードの通行証では見えない。
drop policy if exists see on public.staff;
create policy see on public.staff for select to authenticated using (app.pid() is not null);
