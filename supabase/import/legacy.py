#!/usr/bin/env python3
"""
前の仕組み（スプレッドシート「塾生ポータル-DB」）から、新しいデータベースへ移す SQL を作る。

  python3 supabase/import/legacy.py members.json targets.json roomlog.csv > import.sql

入力（どれもスプレッドシートから書き出したもの。生徒の情報なのでリポジトリには入れない）
  members.json … 会員マスタ A:F の values（1行目は見出し）
                 line_user_id / 識別番号 / 氏名 / LINE表示名 / 学年 / ステータス
  targets.json … 志望校 A:E の values（識別番号 / 第1志望 / 試験日 / 更新日時 / 生徒名）
  roomlog.csv  … 自習室ログの「at,id」（入った時刻・識別番号）

※ 流すのは、てったさんから「移して」と言われた時だけ。勝手に流さない。
   既存生（特に受験生）は、前の仕組みのまま続ける可能性もある。誰を移すかもその時に決める。

何回流しても同じ結果になる（切り替えの日に、最新のスプレッドシートでもう一度流せる）
  - 生徒番号（T1001〜）は会員マスタの上からの順。一度付いた番号は変わらない
  - 先生（people.kind = staff）として登録済みの LINE の人は飛ばす
  - ステータスが空欄の人は「在籍」として入れる（前の仕組みで入れ忘れのため）
"""
import csv, json, sys
from datetime import datetime

GRADE = {'既卒生': '既卒'}
STATUS = {'入塾中': 'enrolled', '': 'enrolled', '退塾': 'left', '退会': 'left'}


def q(v):
    return 'null' if v is None or v == '' else "'" + str(v).replace("'", "''") + "'"


def clean_name(s):
    return ' '.join(str(s).replace('　', ' ').split())


def main(members_path, targets_path, log_path):
    members = json.load(open(members_path))[1:]
    targets = json.load(open(targets_path))[1:]
    out = ['begin;']
    unknown_status = set()

    # 会員：people と students
    for r in members:
        r = (r + [''] * 6)[:6]
        line_id, old_id, name, _line_name, grade, status = [str(x).strip() for x in r]
        if not line_id or not old_id:
            continue
        st = STATUS.get(status)
        if st is None:
            unknown_status.add(status)
            continue
        out.append(f"""
with p as (
  insert into people (kind, name, line_user_id) values ('student', {q(clean_name(name))}, {q(line_id)})
  on conflict (line_user_id) do update set name = excluded.name where people.kind = 'student'
  returning id)
insert into students (person_id, grade, status, old_member_id, enrolled_at)
select id, {q(GRADE.get(grade, grade) or '未定')}, '{st}', {q(old_id)}, {"now()" if st == 'enrolled' else 'null'} from p
on conflict (person_id) do update set grade = excluded.grade, status = excluded.status, old_member_id = excluded.old_member_id;""")

    # 志望校（第1志望だけ）
    for r in targets:
        r = (r + [''] * 5)[:5]
        old_id, univ, exam, _updated, _name = [str(x).strip() for x in r]
        if not old_id or not univ:
            continue
        exam_sql = q(exam) + '::date' if exam else 'null'
        out.append(f"""
insert into targets (student_id, rank, university, exam_date)
select person_id, 1, {q(univ)}, {exam_sql} from students where old_member_id = {q(old_id)}
on conflict (student_id, rank) do update set university = excluded.university, exam_date = excluded.exam_date, updated_at = now();""")

    # 自習室の記録（入った時刻だけ）。会員マスタにいない人（先生・退塾済み）の分は入れない
    rows = []
    with open(log_path, newline='') as f:
        for r in csv.DictReader(f):
            at, old_id = (r.get('at') or '').strip(), (r.get('id') or '').strip()
            if not at or not old_id:
                continue
            t = datetime.strptime(at, '%Y/%m/%d %H:%M:%S')
            rows.append((old_id, t.strftime('%Y-%m-%dT%H:%M:%S+09:00')))
    for i in range(0, len(rows), 500):
        vals = ','.join(f"({q(a)},{q(b)})" for a, b in rows[i:i + 500])
        out.append(f"""
insert into room_sessions (student_id, meeting_uuid, display_name, joined_at, source)
select s.person_id, 'legacy', v.old_id, v.at::timestamptz, 'legacy'
  from (values {vals}) v(old_id, at) join students s on s.old_member_id = v.old_id
on conflict (meeting_uuid, display_name, joined_at) do nothing;""")

    out.append('commit;')
    if unknown_status:
        sys.stderr.write('知らないステータス（飛ばした）：' + '、'.join(sorted(unknown_status)) + '\n')
    sys.stderr.write(f'会員 {len(members)} 行 / 志望校 {len(targets)} 行 / 自習室 {len(rows)} 行\n')
    print('\n'.join(out))


if __name__ == '__main__':
    main(*sys.argv[1:4])
