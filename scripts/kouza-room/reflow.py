"""
有料講座の「部屋」（講座を買った人の画面）の中身を作る道具。2026/12/22

A4 の問題・解説 PDF を、1問ずつ・スマホの幅で読める大きさの絵（webp）に組み直す。
  ・解説 PDF 1本に「問題N 題名 → 問題文 → 正解 → 解説・補足」が並んでいる形を読む（問題 PDF は印刷用に使うだけ）
  ・紙の下の帯（ページ番号・「教材作成用」の文字・QRコード）は入れない（塾長 2026/12/22：生徒が「これは何？」とならないように）
  ・行は文字のすき間で折り返す（数式・空欄の枠・図は切らない。行の頭に「、。」を置かない）
使い方：python reflow.py 一覧.json PDFの置き場 出す所
  一覧.json … { 講座: [ { t: 単元の名前, part: 科目, a: 解説PDFのファイル名, q: 問題PDFのファイル名 } ] }
★ 一覧・PDF・できた絵は有料の中身なので、このリポジトリ（公開）には絶対に入れない。置き場は Supabase の非公開バケット kouza。
"""
import json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2, pymupdf

FS = 15.0            # 画面での字の大きさ（px。もとは 11pt）
CSS_W = 340          # 画面での幅（px）
DPR = 2
Z = FS / 11 * DPR    # もとの紙からの倍率
W = CSS_W * DPR / Z  # 1行に入る幅（もとの pt）
LEFT, RIGHT, FOOT = 28.3, 566.9, 767.0
NOSTART = set('、。，．,.）)」』】〕］]｝}・：:；;？?！!ーぁぃぅぇぉっゃゅょァィゥェォッャュョ々〜～％%')
NOEND = set('（(「『【〔［[｛{')
MARK = set('①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳')
cjk = lambda c: ord(c) >= 0x2E80 or c in MARK
SEC = {'正解': 'ans', '解説・補足': 'exp'}


class Tok:
    __slots__ = ('x0', 'x1', 'text', 'math', 'img', 'cuts', 'fr')
    def __init__(s, x0, x1, text='', math=False, img=False): s.x0, s.x1, s.text, s.math, s.img, s.cuts = x0, x1, text, math, img, []; s.fr = False


def read_page(page):
    """1ページ → (行のかたまりの並び, 描いた絵)。見出しは ('h', 種類, 番号, 題名)、行は dict"""
    chars = []
    heads = []
    for b in page.get_text('rawdict', flags=pymupdf.TEXT_PRESERVE_WHITESPACE)['blocks']:
        if b['type'] != 0: continue
        for l in b['lines']:
            cs = [(c, s) for s in l['spans'] for c in s['chars']]
            txt = ''.join(c['c'] for c, _ in cs)
            big = cs and all(abs(s['size'] - 12) < .3 for _, s in cs) and cs[0][0]['bbox'][0] < 32 and l['bbox'][3] < FOOT
            if big:
                t = txt.replace('\u200b', '').strip()
                m = re.match(r'^問題\s*(\d+)\s*(.*)$', t)
                if m: heads.append((l['bbox'][1], l['bbox'][3], 'q', int(m[1]), m[2].strip())); continue
                if t in SEC: heads.append((l['bbox'][1], l['bbox'][3], SEC[t], 0, '')); continue
            for c, s in cs:
                if c['c'].strip() and c['c'] != '\u200b' and c['bbox'][1] < FOOT:
                    chars.append((c['bbox'], c['c'], 'KaTeX' in s['font'], c['origin'][1], s['size']))
    imgs = [pymupdf.Rect(i['bbox']) for i in page.get_image_info() if i['bbox'][1] < FOOT - 2 and i['bbox'][3] < FOOT + 4]
    frames, rules, seps = [], [], []
    for d in page.get_drawings():
        r = d['rect']
        if r.y0 >= FOOT: continue
        if r.width > 500 and r.height < 2: seps.append(r); continue
        if r.width > 590 or r.height > 780: continue
        if r.height >= 9 and r.width >= 9: frames.append(r)
        elif r.width > 1: rules.append(r)
    pix = page.get_pixmap(matrix=pymupdf.Matrix(Z, Z), alpha=False)
    im = np.frombuffer(pix.samples, np.uint8).reshape(pix.h, pix.w, 3)[:, :, ::-1].copy()   # cv2 は BGR
    for r in seps: im[max(0, int(r.y0 * Z) - 1):int(r.y1 * Z) + 2] = 255
    im[int(FOOT * Z):] = 255
    ink = (im.min(axis=2) < 225)
    for r in imgs: ink[int(r.y0 * Z):int(r.y1 * Z), int(max(0, r.x0) * Z):int(r.x1 * Z)] = True
    for h in heads: ink[int(h[0] * Z) - 2:int(h[1] * Z) + 3] = False
    rows = ink.any(axis=1)
    cuts = set()     # 図の上下では必ず分ける（図のすぐ下の行が、図と1つにならないように）。文の中の小さな図は分けない
    for r in imgs:
        if any(r.y0 + 1 < (c[0][1] + c[0][3]) / 2 < r.y1 - 1 and not r.contains(pymupdf.Rect(c[0])) for c in chars): continue
        for v in (int(r.y0 * Z), int(r.y1 * Z)):
            if 0 <= v < len(rows): rows[v] = False; cuts.add(v)
    for r in rules:   # 分数の線：上下の分子・分母と必ず1つの行にする（はなれると、分子の位置がずれる）
        if r.height > 1.6: continue
        near = [c for c in chars if c[0][0] < r.x1 and c[0][2] > r.x0 and abs((c[0][1] + c[0][3]) / 2 - r.y0) < 16]
        if any(c[2] for c in near) and not any(not c[2] and cjk(c[1]) and 0 <= r.y0 - c[3] < 4 for c in near):
            xs = slice(int(max(0, r.x0) * Z), int(r.x1 * Z) + 1); a, z = int(r.y0 * Z), int(r.y1 * Z) + 1
            up = next((y for y in range(a - 2, max(0, a - int(8 * Z)), -1) if ink[y, xs].any() and not ink[y + 1, xs].any()), None)   # 線のすぐ上の字（分子）の下はし
            dn = next((y for y in range(z + 1, min(len(rows), z + int(8 * Z))) if ink[y, xs].any() and not ink[y - 1, xs].any()), None)
            a, z = a if up is None else up, z if dn is None else dn
            if not cuts & set(range(a, z + 1)): rows[a:z + 1] = True
    # 行の頭（左のはし）に、数式でない字があるか。あれば、すき間がせまくても別の行
    starts = lambda a, z: any(not c[2] and c[0][0] < LEFT + 24 and c[4] > 10.5 and a / Z <= (c[0][1] + c[0][3]) / 2 <= z / Z for c in chars)
    bands, y, H = [], 0, len(rows)
    while y < H:
        if not rows[y]: y += 1; continue
        e = y
        while e < H and rows[e]: e += 1
        if bands and y - bands[-1][1] < 2.2 * Z and not (starts(*bands[-1]) and starts(y, e)) and not cuts & set(range(bands[-1][1], y + 1)) and not any(bands[-1][1] / Z <= h[0] <= y / Z for h in heads): bands[-1][1] = e
        else: bands.append([y, e])
        y = e
    # Σ・lim などの上下の小さい字だけの行は、近い方の行にくっつける
    mid = lambda a, z: [c for c in chars if a / Z - 1 <= (c[0][1] + c[0][3]) / 2 <= z / Z + 1]
    small = lambda bd: bool(mid(*bd)) and all(c[2] and c[4] < 11.5 for c in mid(*bd)) and bd[1] - bd[0] < 14 * Z
    i = 0
    while i < len(bands):
        if small(bands[i]):
            up = bands[i][0] - bands[i - 1][1] if i else 1e9; dn = bands[i + 1][0] - bands[i][1] if i + 1 < len(bands) else 1e9
            j = i - 1 if up < dn else i + 1
            if min(up, dn) < 6 * Z:
                a, z = min(i, j), max(i, j); bands[a:z + 1] = [[bands[a][0], bands[z][1]]]; i = max(0, a - 1); continue
        i += 1
    out = [(h[0], ('h',) + h[2:]) for h in heads]
    todo = []
    for y0, y1 in bands: todo += part(y0, y1, im, ink, chars, imgs, frames, rules)
    whole = im, ink, chars, frames, rules
    for y0, y1, sub in todo:
        im, ink, chars, frames, rules = sub or whole
        p0, p1 = y0 / Z, y1 / Z
        inb = lambda r: r[1] < p1 - .5 and r[3] > p0 + .5
        cs = sorted([c for c in chars if p0 - 1 <= (c[0][1] + c[0][3]) / 2 <= p1 + 1], key=lambda c: c[0][0])
        im_in = [r for r in imgs if inb(r)]
        fr = [r for r in frames if inb(r) and not any(i.contains(r) for i in im_in)]
        toks = tokens(cs, im_in, fr, [r for r in rules if inb(r)], ink[y0:y1])
        if not toks: continue
        base = [c[3] for c in cs if not c[2]] or [c[3] for c in cs if c[4] > 12.5]
        base = float(np.median(base)) if base else (float(np.median([c[3] for c in cs])) if cs else p1)
        lines = sorted(c[3] for c in cs if not c[2] and c[4] > 10.5 and c[0][0] < LEFT + 24)
        two = not im_in and any(b - a > 9 for a, b in zip(lines, lines[1:])) and toks[-1].x1 - toks[0].x0 > W   # 分けられなかった2行が、折り返しで混ざるおそれ
        out.append((p0, dict(two=two, im=im, y0=y0, y1=y1, base=base, toks=toks, img=bool(im_in))))
    out.sort(key=lambda x: x[0])
    return [o[1] for o in out], whole[0]


def part(y0, y1, im, ink, chars, imgs, frames, rules):
    """分数の上下の字が次の行とかみ合っていて、横線では分けられない行を、字の基線で分ける"""
    p0, p1 = y0 / Z, y1 / Z
    cs = [c for c in chars if p0 - 1 <= (c[0][1] + c[0][3]) / 2 <= p1 + 1]
    if any(r.y0 < p1 - .5 and r.y1 > p0 + .5 for r in imgs): return [(y0, y1, None)]
    base = []
    for c in sorted((c for c in cs if not c[2] and c[4] > 10.5 and c[0][0] < LEFT + 24), key=lambda c: c[3]):   # 行の頭の字の基線
        if not base or c[3] - base[-1] > 9: base.append(c[3])
    if len(base) < 2: return [(y0, y1, None)]
    near = lambda y: int(np.argmin([abs(y - b) for b in base]))
    # つながった1つの形（字・かっこ・√・分数の線）ごとに、どの行の物かを決める（形の途中では切らない）
    n, lab, st, cen = cv2.connectedComponentsWithStats((im[y0:y1].min(axis=2) < 225).astype(np.uint8), connectivity=8)
    axis = [b - 4 for b in base]; line = np.zeros(n, int)
    for k in range(1, n):
        t, d = p0 + st[k][1] / Z, p0 + (st[k][1] + st[k][3]) / Z
        if sum(t < x - 2 and d > x + 2 for x in axis) > 1: return [(y0, y1, None)]   # 2行にまたがる形がある → 分けずにそのまま
        line[k] = near((t + d) / 2 + 4)
    own = line[lab]; own[lab == 0] = -1; out = []
    for i, b in enumerate(base):
        im2 = im.copy(); im2[y0:y1][(own >= 0) & (own != i)] = 255
        g = cv2.dilate(((own >= 0) & (own != i)).astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & (own != i); im2[y0:y1][g] = 255   # ふちのうすい点も消す
        im2[:y0] = 255; im2[y1:] = 255
        ink2 = im2.min(axis=2) < 225; r = np.where(ink2.any(axis=1))[0]
        if not len(r): continue
        out.append((int(r[0]), int(r[-1]) + 1, (im2, ink2, [c for c in cs if near(c[3]) == i], [f for f in frames if p0 < f.y1 and f.y0 < p1 and near((f.y0 + f.y1) / 2 + 4) == i], [f for f in rules if p0 < f.y1 and f.y0 < p1 and near((f.y0 + f.y1) / 2 + 4) == i])))
    return out


def tokens(cs, imgs, frames, rules, ink):
    items = [Tok(r.x0, r.x1, '', False, True) for r in imgs] + [Tok(r.x0 - .9, r.x1 + .9, '') for r in frames]
    for t in items[len(imgs):]: t.fr = True
    prev = None
    for b, c, math, _, _ in cs:
        x0, x1 = b[0], b[2]
        if prev and math and prev.math and x0 - prev.x1 < 7:
            if x0 - prev.x1 > 1.5 or c in '=≤≥<>≠≒≡⇔⇒→∴+−-×': prev.cuts.append((x0, c in '=≤≥<>≠≒≡⇔⇒→∴'))
            prev.text += c; prev.x1 = max(prev.x1, x1); continue
        if prev and not math and not prev.math and not cjk(c) and prev.text and not cjk(prev.text[-1]) and x0 - prev.x1 < 2:
            prev.text += c; prev.x1 = max(prev.x1, x1); continue
        prev = Tok(x0, x1, c, math); items.append(prev)
    mx = [(t.x0, t.x1) for t in items if t.math]
    for r in rules:   # 分数の線・根号の線（数式の字に重なる物）は切らない。下線は切ってよい
        if any(a < r.x1 and z > r.x0 for a, z in mx): items.append(Tok(r.x0, r.x1, '', True))
    if not items:
        col = np.where(ink.any(axis=0))[0]
        return [Tok(col[0] / Z, col[-1] / Z + .5, '', False, True)] if len(col) else []
    items.sort(key=lambda t: (t.x0, -t.x1))
    out = []
    for t in items:   # 横に重なる物は1つに
        if out and t.x0 < out[-1].x1 - 1.2:
            o = out[-1]; o.x1 = max(o.x1, t.x1); o.text += t.text; o.math |= t.math; o.img |= t.img; o.cuts += t.cuts; o.fr |= t.fr
        else: out.append(t)
    for a, b in zip(out, out[1:]):   # 空欄の枠の線は、必ず枠の方に入れる（となりの字の側に「|」だけ残さない）
        if a.fr: b.x0 = max(b.x0, a.x1 + .35)
        elif b.fr: a.x1 = min(a.x1, b.x0 - .35)
    res = []
    for t in out:   # 行の頭・終わりに置けない字
        if res and ((t.text and t.text[0] in NOSTART) or (res[-1].text and (res[-1].text[-1] in NOEND or res[-1].text[-1] in MARK))) and not t.img and not res[-1].img and t.x0 - res[-1].x1 < 9 and t.x1 - res[-1].x0 < W:
            o = res[-1]; o.x1 = max(t.x1, o.x1); o.text += t.text; o.math |= t.math; o.cuts += t.cuts + ([(t.x0, True)] if t.math else [])
        else: res.append(t)
    for i, t in enumerate(res):   # ベクトルの矢印などは字の枠から少しはみ出すので、となりとのすき間の分だけ広げる
        if t.math: t.x1 += min(2.6, max(0, (res[i + 1].x0 - t.x1) / 2)) if i + 1 < len(res) else 2.6
    # 字でも線でもない絵（√の記号など）が、断片のすき間に残っていたら、近い方の断片に入れる（1つも落とさない）
    col = np.where(ink.any(axis=0))[0] / Z
    for i in range(len(res) + 1):
        a, z = res[i - 1].x1 if i else -1e9, res[i].x0 if i < len(res) else 1e9
        gap = col[(col > a + .25) & (col < z - .25)]
        if not len(gap): continue
        cut = np.where(np.diff(gap) > 1.2)[0]; segs = np.split(gap, cut + 1)
        for g in segs:
            if g[0] - a < z - g[-1]: res[i - 1].x1 = max(res[i - 1].x1, g[-1] + .5)
            else: res[i].x0 = min(res[i].x0, g[0] - .5)
    return res


def split_big(t):
    """幅に入らない数式を、= などの前で分ける"""
    if t.x1 - t.x0 <= W or not t.cuts: return [t]
    cuts = sorted(set(t.cuts)); out, a = [], t.x0
    while t.x1 - a > W:
        ok = [c for c in cuts if a + W * .3 < c[0] <= a + W]
        ok = [c for c in ok if c[1]] or ok
        if not ok: break
        x = ok[-1][0] - .4; out.append(Tok(a, x, '', True)); a = x
    out.append(Tok(a, t.x1, '', True)); out[0].text = t.text
    return out


def lost(rows):
    """もとの紙のインクのうち、どの断片にも入っていない列の数（0 でないとおかしい）"""
    n = 0
    for b, im in rows:
        k = (im[b['y0']:b['y1']].min(axis=2) < 200).any(axis=0); c = np.zeros(len(k), bool)
        for t in b['toks']: c[max(0, int(round((t.x0 - .3) * Z))):int(round((t.x1 + .3) * Z))] = True
        n += int((k & ~c).sum())
    return n


def compose(rows):
    """行の並び → 組み直した絵（numpy）と文字"""
    paras, last = [], None
    for b, im in rows:
        first = b['toks'][0]
        join = last and not b['img'] and not last['img'] and first.x0 < LEFT + 14 and abs(last['toks'][0].x0 - first.x0) < 14 \
            and last['toks'][-1].x1 + (first.x1 - first.x0) > RIGHT - 3 \
            and not (re.search(r'[。:：」】]$', ''.join(t.text for t in last['toks'])) and re.match(r'^[(（【・•●○◦※→①-⑳]|^\d+[.)]', ''.join(t.text for t in b['toks'])))
        if join: paras[-1].append((b, im))
        else: paras.append([(b, im)])
        last = b
    lines, text, tops = [], [], set()     # tops … 段落の頭の行
    # lines … [(字の断片 [(im, y0, y1, x0, x1, 置く所, 倍率)], 上, 下)]
    for pa in paras:
        solo = len(pa) == 1 and (pa[0][0]['img'] or pa[0][0]['toks'][0].x0 > LEFT + 60)
        seq = []
        for b, im in pa:
            tk = [x for t in b['toks'] for x in split_big(t)]
            for i, t in enumerate(tk): seq.append((t, b, im, min(14, max(0, t.x0 - tk[i - 1].x1)) if i else 0))
        text.append(''.join(t.text for t, *_ in seq))
        total = sum(t.x1 - t.x0 + g for t, _, _, g in seq)
        ind = 0 if solo else min(28, max(0, pa[0][0]['toks'][0].x0 - LEFT))
        tops.add(len(lines)); cur, x = [], ind
        def flush():
            nonlocal cur, x
            if cur: lines.append((cur, solo and x < W))
            cur, x = [], ind
        for i, (t, b, im, g) in enumerate(seq):
            w = t.x1 - t.x0
            if cur and t.text[:1] in MARK and total > W - ind:   # 選択肢は、できるだけ1つを1行に
                ww = w
                for t2, _, _, g2 in seq[i + 1:]:
                    if t2.text[:1] in MARK: break
                    ww += t2.x1 - t2.x0 + g2
                if x + g + ww > W and ww <= W - ind: flush()
            if cur and x + g + w > W: flush()
            if not cur: g = 0
            sc = min(1, (W - (x if cur else ind)) / w)
            cur.append((im, b, t, x + g, sc)); x += g + w * sc
        flush()
    if not lines: return None, ''
    out, n = [], int(CSS_W * DPR)
    for li, (cur, center) in enumerate(lines):
        up = max((b['base'] * Z - b['y0']) * sc for _, b, _, _, sc in cur); dn = max((b['y1'] - b['base'] * Z) * sc for _, b, _, _, sc in cur)
        h = max(1, int(np.ceil(up) + np.ceil(dn))); cv = np.full((h, n, 3), 255, np.uint8)
        x1 = max(x + (t.x1 - t.x0) * sc for _, _, t, x, sc in cur); off = (W - x1) / 2 if center else 0
        for im, b, t, x, sc in cur:
            a, z = max(0, int(round((t.x0 - .3) * Z))), int(round((t.x1 + .3) * Z)); src = im[b['y0']:b['y1'], a:z]
            if sc < .999: src = cv2.resize(src, (max(1, int(src.shape[1] * sc)), max(1, int(src.shape[0] * sc))), interpolation=cv2.INTER_AREA)
            top = int(round(np.ceil(up) - (b['base'] * Z - b['y0']) * sc)); left = max(0, int(round((x + off) * Z)))
            hh, ww = min(src.shape[0], h - top), min(src.shape[1], n - left)
            if hh > 0 and ww > 0: cv[top:top + hh, left:left + ww] = np.minimum(cv[top:top + hh, left:left + ww], src[:hh, :ww])
        # 上下の白を削る（行のすき間は下でそろえる）
        r = np.where(cv.min(axis=(1, 2)) < 225)[0]
        if len(r): out.append((cv[r[0]:r[-1] + 1], li in tops))
    gap = lambda px: np.full((int(px * DPR), n, 3), 255, np.uint8)
    pad = np.full((int(3 * DPR), n, 3), 255, np.uint8); parts = [pad]
    for i, (c, top) in enumerate(out):
        if i: parts.append(gap(13 if top else 8.5))   # 段落の間は少し広く
        parts.append(c)
    return np.vstack(parts + [pad]), '\n'.join(text)


def blanks(stmt, ans):
    """正解の文字 → 空欄ごとの答えと答え方。c … 選択肢の数（押して答える）・n … 数字を打つ・どちらも無ければ自分で丸つけ"""
    ls = [re.sub(r'\s+', ' ', x.replace('\u200b', '')).strip() for x in ans.split('\n')]
    ls = [x for x in ls if x]
    got = [re.match(r'^([ァ-ヶー]{1,2})\s*[:：]\s*(.+)$', x) for x in ls]
    if not ls or not all(got): return None
    num = lambda s: max([ord(c) - 0x245F for c in s if c in MARK] or [0])
    heads = list(re.finditer(r'空欄([ァ-ヶ・、,]+)(?:の|に(?:当てはまる|入る)?)選択肢', stmt)); own = {}
    for i, m in enumerate(heads):
        part = stmt[m.end():heads[i + 1].start() if i + 1 < len(heads) else len(stmt)]
        for k in re.findall('[ァ-ヶ]', m[1]): own[k] = num(part)
    alln = num(stmt)
    digits = lambda v: [int(x) for x in re.split(r'[,，、 ]+', v) if x] if re.fullmatch(r'\d+(?:[,，、 ]+\d+)*', v) else None
    vals = [(m[1], m[2].strip()) for m in got]
    fits = alln >= 2 and all(digits(v) and max(digits(v)) <= alln for _, v in vals)
    out = []
    for k, v in vals:
        o, d = {'k': k, 'v': v}, digits(v); n = own.get(k, 0) if own else (alln if fits else 0)
        if d and n >= 2 and max(d) <= n: o['c'] = n; o['v'] = ','.join(map(str, d))
        elif re.fullmatch(r'[-−]?\d+(\.\d+)?', v) : o['n'] = 1; o['v'] = v.replace('−', '-')
        out.append(o)
    return out


def unit(job):
    kouza, idx, u, src, dst = job
    doc = pymupdf.open(os.path.join(src, u['a'])); qs, cur, sec = [], None, None
    for page in doc:
        rows, im = read_page(page)
        for r in rows:
            if isinstance(r, tuple):
                if r[1] == 'q': cur = {'n': r[2], 't': r[3], 'q': [], 'ans': [], 'exp': []}; qs.append(cur); sec = 'q'
                elif cur: sec = r[1]
            elif cur: cur[sec].append((r, r['im']))
    d = os.path.join(dst, kouza, str(idx)); os.makedirs(d, exist_ok=True); out, size, warn = [], 0, []
    for i, q in enumerate(qs):
        e = {'t': re.sub(r'（(基礎|応用|標準|発展)）$', '', q['t']), 'lv': (re.search(r'（(基礎|応用|標準|発展)）$', q['t']) or [0, ''])[1]}
        img, st = compose(q['q']); ai, at = compose(q['ans']); xi, _ = compose(q['exp'])
        bl = blanks(st, at)
        for k in ('q', 'ans', 'exp'):
            if any(b['two'] for b, _ in q[k]): warn.append((q['n'], k, '2行が混ざっている'))
            if lost(q[k]): warn.append((q['n'], k, 'インクが落ちている', lost(q[k])))
        if bl: e['b'] = bl
        for k, m in (('q', img), ('x', xi)) + ((('a', ai),) if not bl else ()):
            if m is None: warn.append((q['n'], k + ' なし')); continue
            ok, buf = cv2.imencode('.webp', m, [cv2.IMWRITE_WEBP_QUALITY, 66]); f = '%d%s.webp' % (i + 1, k)
            open(os.path.join(d, f), 'wb').write(buf.tobytes()); e[k] = m.shape[0] // DPR; size += len(buf)
        e['alt'] = re.sub(r'\s+', ' ', st)[:300]
        out.append(e)
    if [q['n'] for q in qs] != list(range(1, len(qs) + 1)): warn.append('番号がとんでいる')
    json.dump(out, open(os.path.join(d, 'unit.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    return kouza, idx, u['t'], len(out), size, warn


def main():
    src, dst = sys.argv[2], sys.argv[3]; only = sys.argv[4:] ; data = json.load(open(sys.argv[1]))
    jobs = [(k, i, u, src, dst) for k, v in data.items() for i, u in enumerate(v) if not only or k in only or k + '/' + str(i) in only]
    n = s = 0
    with ProcessPoolExecutor() as ex:
        for r in ex.map(unit, jobs):
            n += r[3]; s += r[4]
            if r[5]: print(r[0], r[1], r[2], r[5])
    print('%d 単元・%d 問・%.1f MB' % (len(jobs), n, s / 1e6))


if __name__ == '__main__': main()
