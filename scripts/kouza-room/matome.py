"""スタッフの確認用：講座のプリント（単元ごとの q.pdf・a.pdf）を、問題1冊・解答1冊にまとめて、非公開の置き場 kouza/_kakunin/ へ入れる。2026/12/23
   使い方：SUPABASE_URL=… SUPABASE_SECRET_KEY=… python3 scripts/kouza-room/matome.py [講座…]   （無ければ全部。pip の pymupdf を使う）
   確認ページ（app/ui/kakunin.html）の「プリントを開く」が開く。プリントを直したら作り直す"""
import json, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import pymupdf
B, KEY = os.environ['SUPABASE_URL'], os.environ['SUPABASE_SECRET_KEY']
H = {'apikey': KEY, 'Authorization': 'Bearer ' + KEY}
req = lambda p, **k: urllib.request.urlopen(urllib.request.Request(B + '/storage/v1/object/' + p, headers={**H, **k.pop('h', {})}, **k), timeout=120).read()
ids = sys.argv[1:] or re.findall(r"'([a-z0-9]+)'\]", re.search(r'REAL: \[(.*?)\n    \]', open(os.path.join(os.path.dirname(__file__), '../../app/ui/kakunin-data.js'), encoding='utf8').read(), re.S)[1])
for k in ids:
    U = json.loads(req(f'authenticated/kouza/{k}/index.json'))['units']
    for d in 'qa':
        with ThreadPoolExecutor(12) as t: fs = list(t.map(lambda i: req(f'authenticated/kouza/{k}/{i}/{d}.pdf'), range(len(U))))
        o, toc = pymupdf.open(), []
        for u, f in zip(U, fs): toc.append([1, u['t'], len(o) + 1]); o.insert_pdf(pymupdf.open(stream=f, filetype='pdf'))
        o.set_toc(toc)
        req(f'kouza/_kakunin/{k}-{d}.pdf', data=o.tobytes(garbage=4, deflate=True), method='POST', h={'x-upsert': 'true', 'Content-Type': 'application/pdf', 'cache-control': 'max-age=3600'})
        print(k, d, len(U), '単元', len(o), 'ページ')
