"""単元ごとに作った物（math_build.py・math_pdf.mjs の出す所）を、1つの部屋にまとめる。2026/12/22
使い方：python3 math_join.py 出す所/部屋 単元のフォルダ …（並べたい順）
  → 部屋/index.json・0/・1/ …（unit.json・q.pdf・a.pdf）。kouza.js の units に書く形も出す。★ できた物は有料の中身。リポジトリに入れない"""
import sys, os, json, shutil
out, src = sys.argv[1], sys.argv[2:]; U = []
for i, d in enumerate(src):
    u = json.load(open(d + '/index.json'))['units'][0]; U.append(u); os.makedirs(f'{out}/{i}', exist_ok=True)
    for f in ('unit.json', 'q.pdf', 'a.pdf'): shutil.copyfile(f'{d}/0/{f}', f'{out}/{i}/{f}')
json.dump({'units': U}, open(out + '/index.json', 'w'), ensure_ascii=False); parts = []
for u in U:
    if not parts or parts[-1][0] != u['part']: parts.append([u['part'], []])
    parts[-1][1].append([u['t'], u['n']])
print(json.dumps(parts, ensure_ascii=False)); print(len(U), '単元', sum(u['n'] for u in U), '問')
