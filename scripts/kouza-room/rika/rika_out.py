"""できた単元を集めて、置き場 科目-orig/ に入れる形にする（原稿の控え _src.json つき）。2026/12/22
使い方：python3 rika_out.py 出す所/科目 原稿の置き場 上げる所/科目-orig　→ SUPABASE_URL=… SUPABASE_SECRET_KEY=… python3 ../upload.py 上げる所 科目-orig
  まだ無い単元は飛ばして、前からつめて番号を付ける。q.pdf・a.pdf は _one/番号/0/ にあれば入れる。原稿は、作業する機械が消えても続けられるように毎回入れる"""
import sys, os, json, glob, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rika_build import load
out, src, up = sys.argv[1:4]; U = load(src + '/units.py', 'UNITS'); ix = []; shutil.rmtree(up, ignore_errors=True)
for i, u in enumerate(U):
    f = f'{out}/{i}/unit.json'
    if not os.path.exists(f): continue
    d = f'{up}/{len(ix)}'; os.makedirs(d); shutil.copy(f, d); ix.append({'t': u[0], 'part': u[1], 'n': len(json.load(open(f)))})
    for k in 'qa':
        p = f'{out}/_one/{i}/0/{k}.pdf'
        if os.path.exists(p): shutil.copy(p, d)
os.makedirs(up, exist_ok=True)
if ix: json.dump({'units': ix}, open(up + '/index.json', 'w'), ensure_ascii=False)
json.dump({'memo': '原稿の控え。files を同じ名前で書き出して使う（scripts/kouza-room/RIKA_GUIDE.md）', 'files': {os.path.basename(p): open(p).read() for p in glob.glob(src + '/*.py') + glob.glob(src + '/*.md')}}, open(up + '/_src.json', 'w'), ensure_ascii=False)
print(up, len(ix), '単元', sum(x['n'] for x in ix), '問')
