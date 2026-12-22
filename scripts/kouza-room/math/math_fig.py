"""グラフと数直線を、式から計算して SVG にする。手で座標を書かない。2026/12/22
色は CSS の名前（kf-）だけ。文字は、線・点・ほかの文字と重ならない場所を機械がさがす（見つからなければ止まる）。
verify() は、できた SVG の線と点を読みもどして、式と合うかを確かめる。"""
import re, html, functools
import sympy as sp
x = sp.Symbol('x')
IT = dict(zip('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', [.53,.43,.43,.52,.47,.49,.48,.58,.34,.41,.52,.3,.88,.6,.48,.5,.45,.45,.47,.36,.57,.48,.72,.57,.49,.47,.75,.76,.71,.83,.74,.64,.79,.83,.44,.56,.85,.68,.97,.8,.76,.64,.79,.76,.61,.58,.68,.58,.94,.83,.58,.68]))
RM = {'(': .39, ')': .39, ',': .28, ' ': .25, **{c: .78 for c in '<>=+−≦≧'}, **{c: .5 for c in '0123456789'}, 'A': .75, 'B': .71, 'O': .78}
FS, JS = 14, 12.5
num = functools.lru_cache(None)(lambda v: sp.sympify(v))                       # 目もり・点の値（'3/2'・'2-sqrt(7)' は、そのままの数）
fl = lambda v: float(v) if isinstance(v, (int, float)) else float(num(v))
n1 = lambda v: f'{float(v):.2f}'.rstrip('0').rstrip('.')
fx = lambda s: sp.sympify(s, locals={'x': x, 'Rational': sp.Rational})

def runs(t):
    """文字を (種類, 文字) に分ける。種類：m 数式の斜体・r 数式の立体・j 日本語・f 分数"""
    out = []
    for i, p in enumerate(re.split(r'\$', t)):
        if i % 2 == 0:
            if p: out.append(('j' if re.search(r'[^A-Z]', p) else 'r', p))
            continue
        p = p.replace('\\ ', ' ').replace('\\leqq', '≦').replace('\\geqq', '≧').replace('-', '−')
        for m in re.finditer(r'(−?)(\d+)/(\d+)|([A-Za-z])|([^A-Za-z])', p):
            if m[2]:
                if m[1]: out.append(('r', '−'))
                out.append(('f', (m[2], m[3])))
            elif m[4]: out.append(('m', m[4]))
            else: out.append(('r', m[5]))
    return out
def width(rs):
    w = 0
    for k, v in rs:
        w += {'m': lambda: IT[v] * FS, 'r': lambda: sum(RM[c] for c in v) * FS, 'j': lambda: len(v) * JS, 'f': lambda: max(len(v[0]), len(v[1])) * .5 * FS * .82 + 3}[k]()
    return w
def size(t): rs = runs(t); return width(rs), (25 if any(k == 'f' for k, _ in rs) else 13)
def draw(t, cx, cy, cls=''):
    """(cx, cy) を真ん中にして書く"""
    rs, w = runs(t), 0; w = width(rs); X = cx - w / 2; o = ''; buf = ''; bx = X
    def flush():
        nonlocal buf, bx
        if buf: o_.append(f'<text x="{n1(bx)}" y="{n1(cy + 4.7)}">{buf}</text>')
        buf = ''
    o_ = []
    for k, v in rs:
        if k == 'f':
            flush(); fw = max(len(v[0]), len(v[1])) * .5 * FS * .82 + 3; m = X + fw / 2
            o_.append(f'<text class="s" x="{n1(m)}" y="{n1(cy - 2.6)}">{v[0]}</text><path class="b" d="M{n1(X + .5)} {n1(cy)}H{n1(X + fw - .5)}"/><text class="s" x="{n1(m)}" y="{n1(cy + 11)}">{v[1]}</text>'); X += fw; bx = X; continue
        if not buf: bx = X
        buf += f'<tspan class="{k}">{html.escape(v)}</tspan>'; X += width([(k, v)])
    flush()
    return f'<g class="kf-t {cls}" data-t="{html.escape(t)}">' + ''.join(o_) + '</g>'

NG = []   # 置き場の無かった文字（math_build が読んで止まる）
class Lay:
    """文字の置き場をさがす"""
    def __init__(s, w, h): s.w, s.h, s.obs, s.box, s.ng = w, h, [], [], NG       # obs … 線の上の点 (x, y, 太さ)
    def seg(s, x0, y0, x1, y1, r=1):
        n = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) / 2))
        s.obs += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, r) for i in range(n + 1)]
    def cost(s, cx, cy, w, h, m=2.2):
        l, r, t, b = cx - w / 2 - m, cx + w / 2 + m, cy - h / 2 - m + 1, cy + h / 2 + m - 1
        if l < 1 or r > s.w - 1 or t < 1 or b > s.h - 1: return 1e6
        c = sum(1 for (a, d, q) in s.obs if l - q < a < r + q and t - q < d < b + q)
        return c + 100 * sum(1 for (L, R, T, B) in s.box if l < R and r > L and t < B and b > T)
    def put(s, t, cands, cls='', why=''):
        w, h = size(t); best = min(((s.cost(a(w, h)[0], a(w, h)[1], w, h), i) for i, a in enumerate(cands)))
        if best[0] > 0: s.ng.append(f'図の文字が線と重なる：{t}（{why}）重なり {best[0]}')
        a, b = cands[best[1]](w, h); s.box.append((a - w / 2, a + w / 2, b - h / 2, b + h / 2))
        return draw(t, a, b, cls)
def around(px, py, r=7):
    """点のまわりの候補（近い順）"""
    L = []
    for d in (0, 5, 10, 16, 24):
        for sx, sy in ((1, 0), (-1, 0), (0, -1), (0, 1), (1, -1), (-1, -1), (1, 1), (-1, 1), (1, -.5), (-1, -.5), (1, .5), (-1, .5)):
            L.append(lambda w, h, sx=sx, sy=sy, d=d: (px + sx * (w / 2 + r + (d if sy == 0 else d * .7)) if sx else px, py + sy * (h / 2 + r + d)) if not (sx and abs(sy) == 1) else (px + sx * (w / 2 + r - 2 + d * .7), py + sy * (h / 2 + r - 3 + d * .7)))
    return L

def graph(o):
    W, H, P = o.get('w', 250), o.get('h', 190), 8
    (x0, x1), (y0, y1) = o['x'], o['y']
    sx = lambda v: P + (fl(v) - x0) / (x1 - x0) * (W - 2 * P)
    sy = lambda v: H - P - (fl(v) - y0) / (y1 - y0) * (H - 2 * P)
    L, back, mid, top, lab = Lay(W, H), [], [], [], []
    X0, Y0, noy = sx(0) if x0 < 0 < x1 else None, sy(0), o.get('noy')
    # 軸
    back.append(f'<path class="kf-ax" d="M2 {n1(Y0)}H{W - 3}"/><path class="kf-ah" d="M{W - 9} {n1(Y0 - 3.5)}L{W - 2} {n1(Y0)}L{W - 9} {n1(Y0 + 3.5)}"/>'); L.seg(2, Y0, W - 2, Y0)
    yax = X0 is not None and not noy
    if yax: back.append(f'<path class="kf-ax" d="M{n1(X0)} {H - 2}V3"/><path class="kf-ah" d="M{n1(X0 - 3.5)} 9L{n1(X0)} 2L{n1(X0 + 3.5)} 9"/>'); L.seg(X0, 2, X0, H - 2)
    # 曲線：60 こまに分けて、範囲から出る所は切る
    fs = []
    for f, dom, cls in o['cv']:
        F = fx(f); fs.append(F); g = sp.lambdify(x, F, 'math'); lo, hi = (float(num(dom[0])), float(num(dom[1]))) if dom else (x0, x1)
        def path(a, b, c):
            pts, seg = [], []
            N = 90
            for i in range(N + 1):
                u = a + (b - a) * i / N; v = g(u)
                if y0 <= v <= y1: seg.append((sx(u), sy(v)))
                else:
                    if len(seg) > 1: pts.append(seg)
                    seg = []
            if len(seg) > 1: pts.append(seg)
            for q in pts:
                mid.append(f'<path class="kf-c {c}" data-f="{html.escape(str(F))}" d="M' + 'L'.join(f'{p:.2f} {r:.2f}' for p, r in q) + '"/>')
                for (a1, b1), (a2, b2) in zip(q, q[1:]): L.seg(a1, b1, a2, b2, 1.4)
        if dom:
            if lo > x0: path(x0, lo, 'out')
            if hi < x1: path(hi, x1, 'out')
        path(max(lo, x0), min(hi, x1), cls)
    # 点線
    for v, t in o.get('vl', []): back.append(f'<path class="kf-d" d="M{n1(sx(v))} 4V{H - 4}"/>'); L.seg(sx(v), 4, sx(v), H - 4, .6)
    for a, b in o.get('drop', []):
        if num(b) != 0: back.append(f'<path class="kf-d" d="M{n1(sx(a))} {n1(sy(b))}V{n1(Y0)}"/>'); L.seg(sx(a), sy(b), sx(a), Y0, .6)
    for v, a, b in o.get('hl', []): back.append(f'<path class="kf-d" d="M{n1(sx(a))} {n1(sy(v))}H{n1(sx(b))}"/>'); L.seg(sx(a), sy(v), sx(b), sy(v), .6)
    for a, b in o.get('hi', []):
        A, B = 3 if a is None else sx(a), W - 12 if b is None else sx(b); mid.append(f'<path class="kf-hi" d="M{n1(A)} {n1(Y0)}H{n1(B)}"/>'); L.seg(A, Y0, B, Y0, 2.5)
    for a, b in o.get('seg', []): mid.append(f'<path class="kf-hi" d="M{n1(sx(a))} {n1(Y0)}H{n1(sx(b))}"/>'); L.seg(sx(a), Y0, sx(b), Y0, 2.5)
    for a, b, c, d in o.get('arrow', []):
        A, B, C, D = sx(a), sy(b), sx(c), sy(d); ln = ((C - A) ** 2 + (D - B) ** 2) ** .5; ux, uy = (C - A) / ln, (D - B) / ln
        A, B, C, D = A + ux * 7, B + uy * 7, C - ux * 7, D - uy * 7
        mid.append(f'<path class="kf-ar" d="M{n1(A)} {n1(B)}L{n1(C)} {n1(D)}M{n1(C - 7 * ux + 4 * uy)} {n1(D - 7 * uy - 4 * ux)}L{n1(C)} {n1(D)}L{n1(C - 7 * ux - 4 * uy)} {n1(D - 7 * uy + 4 * ux)}"/>'); L.seg(A, B, C, D, 2)
    for a, b, t, k in o.get('pts', []): top.append(f'<circle class="kf-p {k}" data-x="{a}" data-y="{b}" cx="{n1(sx(a))}" cy="{n1(sy(b))}" r="{3 if k == "g" else 4}"/>'); L.seg(sx(a), sy(b), sx(a) + .1, sy(b), 4.5)
    # 文字：軸の名前 → 目もり → 点の名前
    lab.append(L.put('$x$', [lambda w, h: (W - 9, Y0 + 13), lambda w, h: (W - 9, Y0 - 13)], 'ax', 'x軸'))
    if yax: lab.append(L.put('$y$', [lambda w, h, a=a, b=b: (X0 + a, b) for b in (9, 14, 20, 26, 34, 42) for a in (-10, 11, -13, 14)], 'ax', 'y軸'))
    def tick(px, t):
        C = []
        for d in (0, 3, 7, 12): C += [lambda w, h, d=d: (px, Y0 + h / 2 + 5 + d), lambda w, h, d=d: (px + w / 2 + 4 + d, Y0 + h / 2 + 4), lambda w, h, d=d: (px - w / 2 - 4 - d, Y0 + h / 2 + 4), lambda w, h, d=d: (px, Y0 - h / 2 - 5 - d), lambda w, h, d=d: (px + w / 2 + 4 + d, Y0 - h / 2 - 4), lambda w, h, d=d: (px - w / 2 - 4 - d, Y0 - h / 2 - 4)]
        return C
    ticks = [(v, t) for v, t in o.get('xt', []) + o.get('vl', []) if t]
    for v, t in ticks:
        if not o.get('hi') and not any(num(a) == num(v) and num(b) == 0 for a, b, *_ in o.get('pts', [])): back.append(f'<path class="kf-ax" d="M{n1(sx(v))} {n1(Y0 - 2.5)}V{n1(Y0 + 2.5)}"/>')
        lab.append(L.put(t, tick(sx(v), t), 'tk', 'x の目もり'))
    for v, t in o.get('yt', []): lab.append(L.put(t, [lambda w, h, d=d, s=s, e=e: (X0 + s * (w / 2 + 5 + d), sy(v) + e) for d in (0, 4, 8) for s in (-1, 1) for e in (0, -5, 5, -9, 9)], 'tk', 'y の目もり'))
    if yax and not o.get('noO') and not any(num(v) == 0 for v, t in ticks): lab.append(L.put('O', [lambda w, h, a=a, b=b, d=d, e=e: (X0 + a * (9 + d), Y0 + b * (11 + e)) for d in (0, 3) for e in (0, 2) for b in (1, -1) for a in (-1, 1)], 'ax', '原点'))
    for a, b, t, k in o.get('pts', []):
        if t: lab.append(L.put(t, around(sx(a), sy(b)), 'pl', '点'))
    for t, a, b in o.get('tags', []): lab.append(L.put(t, [lambda w, h, dx=dx, dy=dy: (sx(a) + dx, sy(b) + dy) for r in (0, 5, 10, 16) for dx in (0, r, -r) for dy in (0, r, -r)], 'pl', '札'))
    return wrap(W, H, back + mid + top + lab, o)

def wrap(W, H, parts, o):
    alt = o.get('alt') or re.sub(r'[$\\]', '', o.get('cap') or '') or 'グラフ'
    return f'<svg class="kf" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="{html.escape(alt)}">' + ''.join(parts) + '</svg>'

def numline(o):
    W, R = 250, len(o['rows']); H = 26 + 24 * R + 26; ms = [num(v) for v, _ in o['marks']]; L = Lay(W, H); n = len(ms); Y = 14 + 24 * R + 6; out, lab = [], []
    px = {v: 34 + (W - 34 - 26) * (i + .75) / (n + .5) for i, v in enumerate(ms)}
    for a, b, ca, cb in o['both']: A, B = (24 if a is None else px[num(a)]), (W - 10 if b is None else px[num(b)]); out.append(f'<rect class="kf-both" x="{n1(A)}" y="8" width="{n1(B - A)}" height="{n1(Y - 8)}"/>')
    out.append(f'<path class="kf-ax" d="M22 {Y}H{W - 3}"/><path class="kf-ah" d="M{W - 9} {Y - 3.5}L{W - 2} {Y}L{W - 9} {Y + 3.5}"/>')
    for i, (t, iv) in enumerate(o['rows']):
        y = 18 + 24 * i; lab.append(draw(t, 11, y, 'pl'))
        for a, b, ca, cb in iv:
            A, B = 26 if a is None else px[num(a)], W - 8 if b is None else px[num(b)]
            out.append(f'<path class="kf-iv" d="M{n1(A)} {y}H{n1(B)}"/>')
            for v, c, q in ((a, ca, A), (b, cb, B)):
                if v is not None: out.append(f'<path class="kf-d" d="M{n1(q)} {y + 4}V{Y}"/>'); lab.append(f'<circle class="kf-p {"on" if c else "o"}" data-v="{v}" cx="{n1(q)}" cy="{y}" r="4"/>')
    for v, t in o['marks']: lab.append(draw(t, px[num(v)], Y + 14, 'tk'))
    lab.append(draw('$' + o['var'] + '$', W - 9, Y + 13, 'ax'))
    return wrap(W, H, out + lab, dict(o, alt='数直線'))

def tval(t):
    """目もりの文字が数なら、その数"""
    m = re.fullmatch(r'\$(-?\d+(?:/\d+)?)\$', t); return num(m[1]) if m else None

def verify(k, o, svg):
    """できた図を読みもどして確かめる。戻り値：まちがいの一覧と、確かめた数"""
    bad, n = [], 0
    if k == 'nl':
        iv = lambda L: sp.Union(*[sp.Interval(-sp.oo if a is None else num(a), sp.oo if b is None else num(b), not ca, not cb) for a, b, ca, cb in L])
        I = sp.S.Reals
        for _, r in o['rows']: I = sp.Intersection(I, iv(r))
        if o['both'] and I != iv(o['both']): bad.append(f'数直線の重なり {I}')
        ms = [num(v) for v, _ in o['marks']]
        if ms != sorted(ms): bad.append('目もりの順')
        for v, t in o['marks']:
            if tval(t) != num(v): bad.append('目もり ' + t)
        return bad, len(ms) + 1
    W, H, P = o.get('w', 250), o.get('h', 190), 8; (x0, x1), (y0, y1) = o['x'], o['y']; fs = [fx(c[0]) for c in o['cv']]
    ux = lambda p: x0 + (p - P) / (W - 2 * P) * (x1 - x0); uy = lambda p: y0 + (H - P - p) / (H - 2 * P) * (y1 - y0)
    for m in re.finditer(r'data-f="([^"]*)" d="M([^"]*)"', svg):
        g = sp.lambdify(x, fx(m[1]), 'math')
        for q in m[2].split('L'):
            a, b = map(float, q.split()); n += 1
            if abs(g(ux(a)) - uy(b)) > (y1 - y0) * .004: bad.append(f'曲線がずれている {m[1]} {a},{b}')
    on = lambda a, b: any(sp.simplify(F.subs(x, num(a)) - num(b)) == 0 for F in fs)
    vx = [sp.solve(sp.diff(F, x), x)[0] for F in fs]
    for a, b, t, kd in o.get('pts', []):
        n += 1
        if not on(a, b): bad.append(f'点 ({a},{b}) が曲線の上に無い')
        if kd[0] == 'v' and not any(num(a) == v and on(a, b) for v in vx): bad.append(f'({a},{b}) は頂点でない')
        m = re.fullmatch(r'\$\((.+),\\ (.+)\)\$', t)
        if m and (tval(f'${m[1]}$'), tval(f'${m[2]}$')) != (num(a), num(b)): bad.append('点の名前 ' + t)
        m = re.fullmatch(r'\$f\((-?\d+)\)([<>])0\$', t)
        if m and (num(m[1]) != num(a) or not {'<': num(b) < 0, '>': num(b) > 0}[m[2]]): bad.append('点の名前 ' + t)
        if t == '最大' or t == '最小':
            F, dom = [(fx(c[0]), c[1]) for c in o['cv'] if c[1]][0]; I = [num(dom[0]), num(dom[1])] + [v for v in vx if num(dom[0]) <= v <= num(dom[1])]
            if num(b) != (max if t == '最大' else min)(F.subs(x, v) for v in I): bad.append(f'{t} の印がちがう')
    for v, t in o.get('vl', []):
        n += 1
        if num(v) not in vx: bad.append(f'軸 {v} がちがう')
    for v, t in o.get('xt', []) + o.get('vl', []) + o.get('yt', []):
        n += 1
        if t and tval(t) is not None and tval(t) != num(v): bad.append('目もり ' + t)
    for v, t in o.get('yt', []):
        if not on(0, v): bad.append(f'y軸との交点 {v}')
    for a, b in o.get('drop', []):
        if not on(a, b): bad.append(f'点線 ({a},{b})')
    for v, a, b in o.get('hl', []):
        if not (on(a, v) and on(b, v)): bad.append(f'横の点線 {v}')
    for a, b in o.get('hi', []) + o.get('seg', []):
        for v in (a, b):
            if v is not None and not on(v, 0): bad.append(f'x軸との交点 {v}')
    for a, b, c, d in o.get('arrow', []):
        if not (on(a, b) and on(c, d)): bad.append('矢印')
    return bad, n
