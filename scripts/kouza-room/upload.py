"""
できた中身を Supabase の非公開バケット kouza に入れる道具（同じ名前は入れかえ）。2026/12/22
使い方：SUPABASE_URL と SUPABASE_SECRET_KEY を環境変数に入れて python upload.py 出す所 [講座 …]
★ 鍵はコードにも文書にも書かない。
"""
import os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
B, KEY, root = os.environ['SUPABASE_URL'], os.environ['SUPABASE_SECRET_KEY'], sys.argv[1]
T = {'.webp': 'image/webp', '.pdf': 'application/pdf', '.json': 'application/json'}
fs = [os.path.relpath(os.path.join(d, f), root) for k in (sys.argv[2:] or sorted(os.listdir(root))) for d, _, x in os.walk(os.path.join(root, k)) for f in x]
def put(f):
    for t in range(5):
        try:
            r = urllib.request.Request(B + '/storage/v1/object/kouza/' + f, data=open(os.path.join(root, f), 'rb').read(), method='POST',
                headers={'apikey': KEY, 'Authorization': 'Bearer ' + KEY, 'x-upsert': 'true', 'Content-Type': T[os.path.splitext(f)[1]], 'cache-control': 'max-age=21600'})
            urllib.request.urlopen(r, timeout=60).read(); return None
        except Exception as e: err = getattr(e, 'read', lambda: b'')()[:200] or e; time.sleep(1 + t * 2)
    return f, err
with ThreadPoolExecutor(12) as ex: bad = [x for x in ex.map(put, fs) if x]
print(len(fs) - len(bad), '個を入れた・失敗', len(bad), bad[:3])
