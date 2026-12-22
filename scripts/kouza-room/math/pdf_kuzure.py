"""プリント（q.pdf・a.pdf）の、ページや列の切れ目で起きる崩れをさがす。2026/12/22
   使い方：python3 pdf_kuzure.py 出す所/sugaku-orig …   （pdftoppm・pdftotext・numpy・Pillow を使う）
   見る物：①列のいちばん下に残った、次の列の図の切れはし ②右はしの選択肢の箱の、右の線の欠け ③番号と題名が別のページに割れた見出し
   ①②は「うたがい」。問の終わりの線や、箱の下の線も出るので、出た所は目で見て決める"""
import glob, html, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

def pages(p, dpi):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['pdftoppm', '-r', str(dpi), '-gray', p, d + '/p'], check=True, stderr=subprocess.DEVNULL)
        return [np.array(Image.open(f)).astype(int) for f in sorted(glob.glob(d + '/p*.pgm'))]

def nokori(p):
    for n, a in enumerate(pages(p, 72), 1):
        w = a.shape[1]; B = 792   # 本文の下の端（A4・下の余白18mm）
        for s, (x0, x1) in (('左', (0, w // 2 - 3)), ('右', (w // 2 + 3, w))):
            ys = np.where((a[:B + 1, x0:x1] < 232).any(1))[0]
            if len(ys) == 0 or ys[-1] < B - 2: continue
            i = len(ys) - 1
            while i > 0 and ys[i] - ys[i - 1] <= 2: i -= 1
            if ys[-1] - ys[i] < 20: yield f'{p} {n}ページ {s}の列の下に、図の切れはし？（高さ{ys[-1] - ys[i] + 1}）'

def migi(p):
    for n, a in enumerate(pages(p, 150), 1):
        w = a.shape[1]; R = w - round(12 / 25.4 * 150); g = []
        for y in np.where((a[:, R - 14:R - 4] < 228).all(1))[0]:
            if g and y - g[-1][1] <= 1: g[-1][1] = y
            else: g.append([y, y])
        g = [x for x in g if x[1] - x[0] <= 4]
        for (y0, _), (y1, _) in zip(g, g[1:]):
            if 25 < y1 - y0 < 160:
                m = a[y0 + 12:y1 - 8]
                if (m[:, w // 2 + 24:R - 60] < 235).all(0).any() and not (m[:, R - 40:R + 4] < 235).all(0).any():
                    yield f'{p} {n}ページ 右の線の欠け？（上から{y0 * 100 // a.shape[0]}%）'

def midashi(p):
    x = subprocess.run(['pdftotext', '-bbox', p, '-'], capture_output=True, text=True).stdout
    for n, pg in enumerate(x.split('<page ')[1:], 1):
        W = [(*map(float, m[:4]), html.unescape(m[4])) for m in re.findall(r'<word xMin="(\S+)" yMin="(\S+)" xMax="(\S+)" yMax="(\S+)">(.*?)</word>', pg)]
        for w in W:
            if w[4] not in ('やさしい', '標準', '入試の入口'): continue
            L = [v for v in W if abs(v[3] - w[3]) < 9 and v[2] <= w[0] + 1 and w[0] - v[0] < 290 and (v[0] < 297) == (w[0] < 297)]
            if not any(re.match(r'^\d+$', v[4]) and v[3] - v[1] > 11 for v in L) or all(re.match(r'^\d+$', v[4]) for v in L):
                yield f'{p} {n}ページ 番号と題名が割れた：' + ''.join(v[4] for v in L)[:30]

if __name__ == '__main__':
    fs = [f for d in sys.argv[1:] for f in sorted(glob.glob(d + '/*/[qa].pdf'))]; k = 0
    with ThreadPoolExecutor(6) as ex:
        for r in ex.map(lambda p: [*nokori(p), *migi(p), *midashi(p)], fs):
            for s in r: print(s); k += 1
    print(len(fs), '個のPDF・うたがい', k)
