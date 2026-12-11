"""free_doc_src.html の【画像: 名前】に、記事に出る順で M番号を付け、img/ を作り直し、free_doc.html を書く。"""
import re, shutil, sys
from pathlib import Path
H = Path(__file__).resolve().parent
src = (H / 'free_doc_src.html').read_text()
keys = [k for k in re.findall(r'【画像: ([^】]+)】', src) if k != '…']
assert len(keys) == len(set(keys)), 'dup'
img = H / 'img'
if img.exists(): shutil.rmtree(img)
img.mkdir()
names = {}
for i, k in enumerate(keys, 1):
    f = H / 'work' / 'shots2' / f'{k}.png'
    if not f.exists(): f = H / 'work' / 'keep' / f'{k}.png'
    assert f.exists(), k
    n = f'M{i:02d}_{k}.png'; names[k] = n
    shutil.copy(f, img / n)
out = re.sub(r'【画像: ([^】]+)】', lambda m: f'【画像: {names[m.group(1)]}】' if m.group(1) in names else m.group(0), src)
out = out.replace('{{COVER}}', names['見出し画像'])
chars = sys.argv[1] if len(sys.argv) > 1 else '{{CHARS}}'
out = out.replace('{{CHARS}}', chars)
(H / 'free_doc.html').write_text(out)
print(len(keys), 'images'); print('\n'.join(names.values()))
