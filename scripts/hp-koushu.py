#!/usr/bin/env python3
"""来年のHP「どこを、目指す？」の、問題集の表紙がまだ無い大学（学習院・国公立）の絵を作る。
元：kakomon-portal/img/uni/<名前>-1280.webp（過去問ポータルの大学の絵）。大学名の文字と空を消し、表紙（夜明けのシリーズ）と同じ空と白い線に重ねる。
使い方：python3 scripts/hp-koushu.py   （要る物：opencv-python-headless・numpy）→ preview/frgm5syfp9/_src/hp/img/52〜79.webp"""
import cv2, numpy as np, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); U = R + '/kakomon-portal/img/uni/'; O = R + '/preview/frgm5syfp9/_src/hp/img/'
# 順番は hp/index.html の UV（学習院 → 国公立の並び）と同じ
N = 'gakushuin hitotsubashi tohoku nagoya hokkaido kyushu kobe osaka tufs ochanomizu tsukuba ynu chiba omu tmu ycu hiroshima okayama kanazawa kumamoto niigata saitama shinshu shizuoka gakugei narajoshi ncu kpu'.split()
FILL = {'saitama': [[(639, 371), (1280, 169), (1280, 378), (1160, 402), (641, 500)]]}  # 白い壁が空といっしょに消える所（元の絵の px）
X = {}  # 左右の切り出しをずらす大学（元の絵の px）
W, H, K = 792, 1019, .92
SKY = cv2.resize(cv2.imread(O + '51.webp'), (W, H), interpolation=cv2.INTER_CUBIC).astype(float)
TINT = np.array((.84, .74, .84))  # 朝焼けの光（B,G,R）
def cut(n):
    a = cv2.imread(U + n + '-1280.webp'); h, w = a.shape[:2]; q = a.astype(int)
    lt = (q.min(2) > 212) & (q.max(2) - q.min(2) < 34)
    e = cv2.dilate(cv2.Canny(a, 40, 90), np.ones((2, 2), np.uint8)) > 0
    free = (lt & ~e).astype(np.uint8)
    _, lab = cv2.connectedComponents(free, connectivity=4); top = set(np.unique(lab[0])) - {0}; sky = np.isin(lab, list(top))
    sky = cv2.dilate(sky.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    # 地面につながっている物だけを残す（文字・浮いた枝・雲は消える）
    _, lab = cv2.connectedComponents((~sky).astype(np.uint8), connectivity=8); ids = set(np.unique(lab[h - 3])) - {0}; fg = np.isin(lab, list(ids))
    for p in FILL.get(n, []): fg |= cv2.fillPoly(np.zeros((h, w), np.uint8), [np.array(p)], 1) > 0
    if fg[0].sum() > 60:  # 木が絵の上で平らに切れている所は、丸い木の頭にする
        xs = np.where(fg[0])[0]; x0, x1 = xs.min(), w; t = (np.arange(w) - x0) / max(x1 - x0, 1)
        d = 150 * np.clip(1 - np.clip(t, 0, 1) / .75, 0, 1) ** 1.7 + 16 + 11 * np.abs(np.sin(np.arange(w) / 13.)) + 7 * np.abs(np.sin(np.arange(w) / 5.3 + 1))
        c = (np.arange(h)[:, None] < d[None]) & (np.arange(w)[None] >= x0 - 60); fg &= ~c
        _, lab = cv2.connectedComponents(fg.astype(np.uint8), connectivity=8); fg = np.isin(lab, list(set(np.unique(lab[h - 3])) - {0}))
    m = cv2.GaussianBlur(cv2.erode(fg.astype(np.uint8) * 255, np.ones((3, 3), np.uint8)), (0, 0), .8)
    return a, m
if __name__ == '__main__':
    T = []
    for i, n in enumerate(N):
        a, m = cut(n); s = (round(1280 * K), round(720 * K)); a = cv2.resize(a, s, interpolation=cv2.INTER_AREA).astype(float); m = cv2.resize(m, s, interpolation=cv2.INTER_AREA) / 255.
        x = min(max(X.get(n, 400) * K, 0), s[0] - W); x = int(x); y = H + 40 - s[1]; h = H - y
        o = SKY.copy(); al = m[:h, x:x + W, None]; o[y:] = o[y:] * (1 - al) + np.clip(a[:h, x:x + W] * TINT, 0, 255) * al
        o = cv2.resize(np.clip(o, 0, 255).astype(np.uint8), (520, 669), interpolation=cv2.INTER_AREA); cv2.imwrite(O + '%d.webp' % (52 + i), o, [cv2.IMWRITE_WEBP_QUALITY, 74]); T.append(cv2.resize(o, (270, 347)))
    print(len(N), '枚', sum(os.path.getsize(O + '%d.webp' % (52 + i)) for i in range(len(N))) // 1024, 'KB')
    if os.environ.get('MIRU'): cv2.imwrite(os.environ['MIRU'], np.vstack([np.hstack(T[r * 7:r * 7 + 7]) for r in range(4)]))
