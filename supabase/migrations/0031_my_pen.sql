-- 生徒が自分でペンネームを決める（はじめての設定の画面から）。一度決めたら、自分では変えられない
--   1〜10文字。在籍している人の中で、同じ名前（前後の空白・大文字小文字を除いて）は使えない
--   返り値：決まったペンネーム。使われている時は 'taken'、もう決めてある時は 'already' のエラー
create or replace function public.set_my_pen(p_pen text)
returns text language plpgsql security definer set search_path = public, app as $$
declare v text := btrim(regexp_replace(coalesce(p_pen, ''), '\s+', ' ', 'g')); cur text;
begin
  if app.role() <> 'student' then raise exception 'forbidden'; end if;
  if char_length(v) < 1 or char_length(v) > 10 or v ~ '[<>&"''`]' then raise exception 'bad_pen'; end if;
  select pen_name into cur from students where person_id = app.pid() for update;
  if not found then raise exception 'not_student'; end if;
  if cur is not null then raise exception 'already'; end if;
  if exists (select 1 from students where status = 'enrolled' and lower(btrim(pen_name)) = lower(v)) then raise exception 'taken'; end if;
  update students set pen_name = v where person_id = app.pid();
  return v;
end $$;
revoke all on function public.set_my_pen(text) from public, anon;
grant execute on function public.set_my_pen(text) to authenticated;
