#!/usr/bin/env python3
"""
日割りシート → データベース（plan_weeks / plan_days）の SQL を作る。

  python3 supabase/import/plan_from_sheet.py schedule <コース名> values.json [今日 YYYY-MM-DD] > plan.sql

  schedule … 「スケジュール(…)」の形（1行目=科目、2行目=単元名/範囲PDF/問題PDF/解答PDF、
              3行目から「セット行（既存03, 12/13(日)）」とその下の日の行（12/07(月) …）

入力の values.json はシートの values（1行目から）。
ポータルはシートを読まない。ここで写した物だけをデータベースから読む（だから重くならない）。

日の行が空の科目は、週の範囲から自動で割る：
  数の範囲（標準｜1001〜1100）… 月 前半 / 火 後半 / 水 前半 / 木 後半 / 金 全部 / 土 全部
  それ以外（疑問詞・疑問文）   … 月 初見 / 火 2周目 / 水 3周目 / 木 解き直し / 金・土 総復習
  日曜は小テストの日なので、やることは作らない
"""
import json, re, sys
from datetime import date, timedelta

NUM = re.compile(r'^(.*?)(\d+)\s*[〜~～\-－ー–]\s*(\d+)\s*$')
TEXT_STEPS = ['初見', '2周目', '3周目', '解き直し', '総復習', '総復習']
URL = re.compile(r'https?://\S+')
# シートの見出し → ポータルで使う科目名（ポータルの科目の印にそろえる）
NAME = {'英文法(Vintageに合わせスケジュール)': '英文法', '漢文': '漢文', '公共・政経(私大)': '政経（私大）'}


def q(v):
    if v is None:
        return 'null'
    return "'" + str(v).replace("'", "''") + "'"


def arr(xs):
    return 'array[' + ','.join(q(x) for x in xs) + ']::text[]' if xs else "'{}'::text[]"


def md(s, today):
    """「12/13(日)」→ 今日にいちばん近い年の日付"""
    m = re.match(r'\s*(\d{1,2})/(\d{1,2})', s or '')
    if not m:
        return None
    best = None
    for y in (today.year - 1, today.year, today.year + 1):
        try:
            d = date(y, int(m.group(1)), int(m.group(2)))
        except ValueError:
            continue
        if best is None or abs((d - today).days) < abs((best - today).days):
            best = d
    return best


def split_title(text):
    """「標準｜1001〜1100」→ ('標準', '1001〜1100')。｜が無ければ (text, None)"""
    if '｜' in text:
        a, b = text.split('｜', 1)
        return a.strip(), b.strip()
    return text.strip(), None


def auto_days(text):
    """週の範囲を、月〜土の6日に割る"""
    title, rng = split_title(text)
    m = NUM.match(rng if rng is not None else text)
    if m:
        pre = m.group(1) if rng is not None else m.group(1)
        a, b = int(m.group(2)), int(m.group(3))
        if rng is None:  # 「1001〜1100」だけの時
            title, pre = (pre.strip() or '範囲'), ''
        if b > a:
            mid = a + (b - a + 1) // 2 - 1
            h1, h2, al = f'{pre}{a}〜{mid}', f'{pre}{mid + 1}〜{b}', f'{pre}{a}〜{b}'
            return [(title, x) for x in (h1, h2, h1, h2, al, al)]
    return [(text.strip(), s) for s in TEXT_STEPS]


def columns(head, sub):
    """科目ごとに、単元名の列・PDFの列をまとめる"""
    cols, cur = [], None
    for i in range(2, max(len(head), len(sub))):
        h = (head[i] if i < len(head) else '').strip()
        s = (sub[i] if i < len(sub) else '').strip()
        if h:
            cur = {'name': NAME.get(h, h), 'unit': [], 'pdf': []}
            cols.append(cur)
        if cur is None:
            continue
        (cur['unit'] if s.startswith('単元名') else cur['pdf']).append(i)
    return cols


def schedule(course, values, today):
    head, sub, rows = values[0], values[1], values[2:]
    sub = sub + [''] * (len(head) - len(sub))
    cols = columns(head, sub)
    cell = lambda r, i: (r[i] if i < len(r) else '').strip()
    out, weeks = [], []
    i = 0
    while i < len(rows):
        r = rows[i]
        label = cell(r, 0)
        if not label:
            i += 1
            continue
        test_day = md(cell(r, 1), today)
        daily = []
        j = i + 1
        while j < len(rows) and not cell(rows[j], 0) and md(cell(rows[j], 1), today):
            daily.append(rows[j]); j += 1
        weeks.append((label, test_day, r, daily))
        i = j

    for label, test_day, r, daily in weeks:
        if not test_day:
            continue
        mon = test_day - timedelta(days=(test_day.weekday()))  # 日曜がテストなら、その週の月曜
        units = [(c, ' / '.join(x for x in (cell(r, k) for k in c['unit']) if x)) for c in cols]
        units = [(c, u) for c, u in units if u]
        if not units:
            continue
        out.append(f"delete from plan_weeks where course = {q(course)} and week_start = '{mon}';")
        out.append(f"delete from plan_days where course = {q(course)} and day between '{mon}' and '{mon + timedelta(days=6)}';")
        for n, (c, u) in enumerate(units):
            pdfs, kinds = [], []
            for k in c['pdf']:
                for x in URL.findall(cell(r, k)):
                    pdfs.append(x.strip()); kinds.append(sub[k].replace('PDF', '').strip() or 'プリント')
            if kinds == ['問題', '問題']:  # 1つのセルに2枚（前は「問題・解答」の順で入れていた）
                kinds = ['問題', '解答']
            out.append(f"insert into plan_weeks (course, week_start, set_label, test_day, subject, test_range, pdfs, pdf_kinds, sort) values "
                       f"({q(course)}, '{mon}', {q(label)}, '{test_day}', {q(c['name'])}, {q(u)}, {arr(pdfs)}, {arr(kinds)}, {n});")
            auto = auto_days(u)
            by_day = {md(cell(d, 1), today): d for d in daily}
            for di in range(6):
                day = mon + timedelta(days=di)
                own = ' / '.join(x for x in (cell(by_day[day], k) for k in c['unit']) if x) if day in by_day else ''
                title, detail = split_title(own) if own else auto[di]
                out.append(f"insert into plan_days (course, day, subject, title, detail, sort) values "
                           f"({q(course)}, '{day}', {q(c['name'])}, {q(title)}, {q(detail)}, {n});")
    return out


def main():
    kind, course, path = sys.argv[1:4]
    today = date.fromisoformat(sys.argv[4]) if len(sys.argv) > 4 else date.today()
    values = json.load(open(path))
    if kind != 'schedule':
        sys.exit('今は schedule の形だけ')
    lines = schedule(course, values, today)
    print('begin;\n' + '\n'.join(lines) + '\ncommit;')


if __name__ == '__main__':
    main()
