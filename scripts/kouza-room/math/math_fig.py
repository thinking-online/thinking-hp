"""グラフと数直線を、式から計算して SVG にする。手で座標を書かない。2026/12/22
色は CSS の名前（kf-）だけ。文字は、線・点・ほかの文字と重ならない場所を機械がさがす（見つからなければ止まる）。
verify() は、できた SVG の線と点を読みもどして、式と合うかを確かめる。"""
import re, html, functools
import sympy as sp
import math_tex as X
x = sp.Symbol('x')
IT = dict(zip('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', [.53,.43,.43,.52,.47,.49,.48,.58,.34,.41,.52,.3,.88,.6,.48,.5,.45,.45,.47,.36,.57,.48,.72,.57,.49,.47,.75,.76,.71,.83,.74,.64,.79,.83,.44,.56,.85,.68,.97,.8,.76,.64,.79,.76,.61,.58,.68,.58,.94,.83,.58,.68]))
RM = {'(': .39, ')': .39, ',': .28, ' ': .25, **{c: .78 for c in '<>=+−≦≧'}, **{c: .5 for c in '0123456789'}, **{c: .75 for c in 'ABCDEFGHKLMNOPQRSTUVWXYZ'}, 'I': .36, 'J': .51, **{c: .5 for c in 'abcdefghjkmnopqrstuvxyz'}, 'i': .28, 'l': .28, 'w': .72, '°': .44, '×': .78, '±': .78, '∞': 1, '∠': .72, '△': .89, '∩': .67, '∪': .67, '≠': .78, '…': 1.1, '·': .28, "'": .28, '/': .5, '.': .28, ':': .28, '|': .28, '→': 1, '↗': 1, '↘': 1, '%': .83, '!': .28, '{': .5, '}': .5, '[': .28, ']': .28}
GR = {'alpha': 'α', 'beta': 'β', 'gamma': 'γ', 'theta': 'θ', 'pi': 'π', 'omega': 'ω', 'phi': 'φ', 'lambda': 'λ', 'mu': 'μ', 'sigma': 'σ'}
SY = {'infty': '∞', 'circ': '°', 'times': '×', 'pm': '±', 'angle': '∠', 'triangle': '△', 'cap': '∩', 'cup': '∪', 'neq': '≠', 'cdots': '…', 'cdot': '·', 'to': '→', 'leqq': '≦', 'geqq': '≧', 'nearrow': '↗', 'searrow': '↘', 'sin': 'sin', 'cos': 'cos', 'tan': 'tan', 'log': 'log'}
FS, JS = 14, 12.5
num = functools.lru_cache(None)(lambda v: sp.sympify(v))                       # 目もり・点の値（'3/2'・'2-sqrt(7)' は、そのままの数）
fl = lambda v: float(v) if isinstance(v, (int, float)) else float(num(v))
n1 = lambda v: f'{float(v):.2f}'.rstrip('0').rstrip('.')
fx = lambda s: sp.sympify(s, locals={'x': x, 'Rational': sp.Rational})

def brace(p, i):
    """p[i] から始まる {…} の中身と、その後ろの場所（かっこが無ければ1字か \\名前）"""
    if p[i] != '{': m = re.match(r'\\[A-Za-z]+|.', p[i:]); return m[0], i + len(m[0])
    d, j = 0, i
    while True:
        d += {'{': 1, '}': -1}.get(p[j], 0); j += 1
        if d == 0: return p[i + 1:j - 1], j
def mruns(p):
    """数式の中：m 斜体・r 立体・f 分数・F 分数（中に式）・u 上つき・d 下つき・q ルート・o 上の線・v ベクトル"""
    p = p.replace('-', '−'); out, i = [], 0
    while i < len(p):
        c = p[i]
        if c in '^_':
            g, i = brace(p, i + 1)
            if g == '\\circ': out.append(('r', '°'))
            else: out.append(('u' if c == '^' else 'd', mruns(g)))
            continue
        m = re.match(r'(\d+)/(\d+)', p[i:])
        if m: out.append(('f', (m[1], m[2]))); i += m.end(); continue
        if c == '\\':
            m = re.match(r'\\([A-Za-z]+) ?', p[i:])
            if not m: out.append(('r', ' ' if p[i + 1] in ' ,;' else p[i + 1])); i += 2; continue
            k = m[1]; i += m.end()
            if k in ('frac', 'dfrac'):
                a, i = brace(p, i); b, i = brace(p, i); out.append(('f', (a, b)) if a.isdigit() and b.isdigit() else ('F', (mruns(a), mruns(b))))
            elif k in ('sqrt', 'overline', 'vec', 'overrightarrow'): g, i = brace(p, i); out.append(({'sqrt': 'q', 'overline': 'o'}.get(k, 'v'), mruns(g)))
            elif k == 'mathrm': g, i = brace(p, i); out += [('r', x) for x in g]
            elif k in GR: out.append(('m', GR[k]))
            elif k in SY: out.append(('r', SY[k]))
            else: raise ValueError('図の文字で使えない \\' + k)
            continue
        if c not in '{}': out.append(('m' if re.match('[A-Za-z]', c) else 'r', c))
        i += 1
    return out
def runs(t):
    """文字を (種類, 文字) に分ける。種類：m 数式の斜体・r 数式の立体・j 日本語・f 分数"""
    out = []
    for i, p in enumerate(re.split(r'\$', t)):
        if i % 2 == 0:
            if p: out.append(('j' if re.search(r'[^A-Z]', p) else 'r', p))
            continue
        out += mruns(p)
    return out
K = .72   # 上つき・下つきの大きさ
def width(rs):
    W = {'m': lambda v: IT.get(v, .52) * FS, 'r': lambda v: sum(RM[c] for c in v) * FS, 'j': lambda v: sum(.3 if c == ' ' else .6 if ord(c) < 128 else 1 for c in v) * JS, 'f': lambda v: max(len(v[0]), len(v[1])) * .5 * FS * .82 + 3,
         'F': lambda v: max(width(v[0]), width(v[1])) * .82 + 4, 'u': lambda v: width(v) * K, 'd': lambda v: width(v) * K, 'q': lambda v: width(v) + 10, 'o': width, 'v': lambda v: width(v) + 1}
    return sum(W[k](v) for k, v in rs)
def size(t): rs = runs(t); return width(rs), (31 if any(k == 'F' for k, _ in rs) else 25 if any(k == 'f' for k, _ in rs) else 17 if any(k in 'uqv' for k, _ in rs) else 13)
def comp(rs, X, cy):
    """入れ子の式：左の端 X・真ん中の高さ cy に書く"""
    o = ''
    for k, v in rs:
        w = width([(k, v)])
        if v == ' ': X += w; continue
        if k in 'mrj': o += f'<text x="{n1(X)}" y="{n1(cy + 4.7)}"><tspan class="{k}">{html.escape(v)}</tspan></text>'
        elif k == 'f': o += comp([('F', ([('r', v[0])], [('r', v[1])]))], X, cy)
        elif k in 'ud': o += f'<g transform="translate({n1(X)} {n1(cy + (-5.5 if k == "u" else 4))}) scale({K})">{comp(v, 0, 0)}</g>'
        elif k == 'F':
            for z, y in ((v[0], -7.6), (v[1], 8.4)): o += f'<g transform="translate({n1(X + (w - width(z) * .82) / 2)} {n1(cy + y)}) scale(.82)">{comp(z, 0, 0)}</g>'
            o += f'<path class="b" d="M{n1(X + .5)} {n1(cy)}H{n1(X + w - .5)}"/>'
        elif k == 'q': o += f'<path class="b" d="M{n1(X + .5)} {n1(cy + 1)}L{n1(X + 2.5)} {n1(cy)}L{n1(X + 5)} {n1(cy + 6)}L{n1(X + 8)} {n1(cy - 7.5)}H{n1(X + w)}"/>' + comp(v, X + 9, cy)
        elif k == 'o': o += f'<path class="b" d="M{n1(X + 1)} {n1(cy - 7.5)}H{n1(X + w - 1)}"/>' + comp(v, X, cy)
        elif k == 'v': o += f'<path class="b" d="M{n1(X)} {n1(cy - 7.5)}H{n1(X + w)}M{n1(X + w - 3)} {n1(cy - 9.7)}L{n1(X + w)} {n1(cy - 7.5)}L{n1(X + w - 3)} {n1(cy - 5.3)}"/>' + comp(v, X, cy)
        X += w
    return o
def draw(t, cx, cy, cls=''):
    """(cx, cy) を真ん中にして書く"""
    rs, w = runs(t), 0; w = width(rs); X = cx - w / 2; o = ''; buf = ''; bx = X
    if any(k in 'FudqovV' for k, _ in rs): return f'<g class="kf-t {cls}" data-t="{html.escape(t)}">' + comp(rs, X, cy) + '</g>'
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
    def cost(s, cx, cy, w, h, g=0, m=2.2):   # g … ほかの文字との、横のすき間
        l, r, t, b = cx - w / 2 - m, cx + w / 2 + m, cy - h / 2 - m + 1, cy + h / 2 + m - 1
        if l < 1 or r > s.w - 1 or t < 1 or b > s.h - 1: return 1e6
        c = sum(1 for (a, d, q) in s.obs if l - q < a < r + q and t - q < d < b + q)
        return c + 100 * sum(1 for (L, R, T, B) in s.box if l - g < R and r + g > L and t < B and b > T)
    def put(s, t, cands, cls='', why='', own=None, others=(), gap=4, m=0):
        """own … 名前を付ける点、others … ほかの点。ほかの点の方が近い所には置かない（どの点の名前か、まちがえないように）"""
        w, h = size(t); far = lambda cx, cy, p: (max(abs(cx - p[0]) - w / 2, 0) ** 2 + (0 if p[1] is None else max(abs(cy - p[1]) - h / 2, 0)) ** 2) ** .5   # 高さ None … たての線（目もり）との、横の遠さだけ
        bad = lambda cx, cy: 50 if own and any(far(cx, cy, p) < far(cx, cy, own) + gap for p in others) else 0
        best = min(((s.cost(*a(w, h), w, h, m) + bad(*a(w, h)), round(far(*a(w, h), own) / 5) if own else 0, i) for i, a in enumerate(cands)))   # 重ならない中で、自分の点に近い所
        if best[0] > 0: s.ng.append(f'図の文字が線と重なる：{t}（{why}）重なり {best[0]}')
        a, b = cands[best[2]](w, h); s.box.append((a - w / 2, a + w / 2, b - h / 2, b + h / 2))
        return draw(t, a, b, cls)
def around(px, py, r=7):
    """点のまわりの候補（近い順）"""
    L = []
    for d in (0, 5, 10, 16, 24, 32, 42):
        for sx, sy in ((1, 0), (-1, 0), (0, -1), (0, 1), (1, -1), (-1, -1), (1, 1), (-1, 1), (1, -.5), (-1, -.5), (1, .5), (-1, .5)):
            L.append(lambda w, h, sx=sx, sy=sy, d=d: (px + sx * (w / 2 + r + (d if sy == 0 else d * .7)) if sx else px, py + sy * (h / 2 + r + d)) if not (sx and abs(sy) == 1) else (px + sx * (w / 2 + r - 2 + d * .7), py + sy * (h / 2 + r - 3 + d * .7)))
    for d in (2, 6, 10, 15, 20, 26):   # 点の真上・真下の、点線をよけた横（頂点のまわり）
        for sx, sy in ((1, -1), (-1, -1), (1, 1), (-1, 1)): L.append(lambda w, h, sx=sx, sy=sy, d=d: (px + sx * (w / 2 + 5), py + sy * (h / 2 + 4 + d)))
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
            P2 = sp.Poly(F, x) if F.is_polynomial(x) and sp.degree(F, x) <= 2 else None
            if P2 is not None:   # 二次関数・直線は、ベジエ曲線1本でぴったり描ける（近似でない）
                cs = [float(v) for v in ([0, 0, 0] + P2.all_coeffs())[-3:]]; cut = [a, b]
                for lim in (y0, y1): cut += [float(sp.re(r)) for r in sp.Poly([sp.Float(cs[0]), sp.Float(cs[1]), sp.Float(cs[2] - lim)], x).nroots()] if cs[0] and (cs[1] ** 2 - 4 * cs[0] * (cs[2] - lim)) > 1e-9 else ([(lim - cs[2]) / cs[1]] if not cs[0] and cs[1] else [])
                cut = sorted(c for c in cut if a <= c <= b)
                for u, w in zip(cut, cut[1:]):
                    if w - u < 1e-6 or not y0 - 1e-9 <= g((u + w) / 2) <= y1 + 1e-9: continue
                    m = (u + w) / 2; cy = g(u) + (2 * cs[0] * u + cs[1]) * (m - u)
                    mid.append(f'<path class="kf-c {c}" data-f="{html.escape(str(F))}" d="M{sx(u):.2f} {sy(g(u)):.2f}Q{sx(m):.2f} {sy(cy):.2f} {sx(w):.2f} {sy(g(w)):.2f}"/>')
                    if c != 'hide':
                        for i in range(60): p, q = u + (w - u) * i / 60, u + (w - u) * (i + 1) / 60; L.seg(sx(p), sy(g(p)), sx(q), sy(g(q)), 1.4)
                return
            N = 180
            for i in range(N + 1):
                u = a + (b - a) * i / N
                try: v = float(g(u))
                except (ValueError, ZeroDivisionError, OverflowError, TypeError): v = 1e9
                if y0 <= v <= y1: seg.append((sx(u), sy(v)))
                else:
                    if len(seg) > 1: pts.append(seg)
                    seg = []
            if len(seg) > 1: pts.append(seg)
            for q in pts:
                mid.append(f'<path class="kf-c {c}" data-f="{html.escape(str(F))}" d="M' + 'L'.join(f'{p:.2f} {r:.2f}' for p, r in q) + '"/>')
                for (a1, b1), (a2, b2) in zip(q, q[1:]): L.seg(a1, b1, a2, b2, 1.4)
        if dom and not o.get('noout'):
            if lo > x0: path(x0, lo, 'out')
            if hi < x1: path(hi, x1, 'out')
        path(max(lo, x0), min(hi, x1), cls)
    # 面積の色：fill=[(上の式, 下の式, はじめ, 終わり[, 色 f1〜f4])]。x 軸との間なら、片方を 0 に
    for up, dn, a, b, *c in o.get('fill', []):
        U, D_ = (sp.lambdify(x, fx(str(q)) + 0 * x, 'math') for q in (up, dn)); a, b = fl(a), fl(b); T = [a + (b - a) * i / 80 for i in range(81)]
        cl = lambda v: min(max(v, y0), y1); P_ = [(sx(t), sy(cl(U(t)))) for t in T] + [(sx(t), sy(cl(D_(t)))) for t in reversed(T)]
        back.insert(0, f'<path class="kf-{(c or ["f1"])[0]}" d="M' + 'L'.join(f'{p:.2f} {q:.2f}' for p, q in P_) + 'Z"/>')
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
    for a, b, t, k in o.get('pts', []): top.append(f'<circle class="kf-p {k}{" ex" if t in ("最大", "最小") else ""}" data-x="{a}" data-y="{b}" cx="{n1(sx(a))}" cy="{n1(sy(b))}" r="{3 if k == "g" else 4}"/>'); L.seg(sx(a), sy(b), sx(a) + .1, sy(b), 4.5)
    # 文字：軸の名前 → 目もり → 点の名前
    lab.append(L.put(f"${o.get('jiku', 'xy')[0]}$", [lambda w, h: (W - 9, Y0 + 13), lambda w, h: (W - 9, Y0 - 13), lambda w, h: (W - 9, Y0 + 19), lambda w, h: (W - 9, Y0 - 19), lambda w, h: (W - 9, Y0 + 26)], 'ax', 'x軸'))
    if yax: lab.append(L.put(f"${o.get('jiku', 'xy')[1]}$", [lambda w, h, a=a, b=b: (X0 + a, b) for b in (9, 14, 20, 26, 34, 42) for a in (-10, 11, -13, 14)], 'ax', 'y軸'))
    def tick(px, t):
        C = []
        for d in (0, 3, 7, 12): C += [lambda w, h, d=d: (px, Y0 + h / 2 + 5 + d), lambda w, h, d=d: (px + w / 2 + 4 + d, Y0 + h / 2 + 4), lambda w, h, d=d: (px - w / 2 - 4 - d, Y0 + h / 2 + 4), lambda w, h, d=d: (px, Y0 - h / 2 - 5 - d), lambda w, h, d=d: (px + w / 2 + 4 + d, Y0 - h / 2 - 4), lambda w, h, d=d: (px - w / 2 - 4 - d, Y0 - h / 2 - 4)]
        for e in (0, 5, 10, 15):   # 目もりどうしが近い時：横に少しずらす・段を分ける
            for z in (1, -1):
                for c in (1, -1):
                    for r in (4, 7, 10, 13): C.append(lambda w, h, e=e, z=z, c=c, r=r: (px + c * r, Y0 + z * (h / 2 + 5 + e)))
        return C
    ticks = [(v, t) for v, t in o.get('xt', []) + o.get('vl', []) if t]
    for v, t in ticks:
        if not o.get('hi') and not any(num(a) == num(v) and num(b) == 0 for a, b, *_ in o.get('pts', [])): back.append(f'<path class="kf-ax" d="M{n1(sx(v))} {n1(Y0 - 2.5)}V{n1(Y0 + 2.5)}"/>')
        C = tick(sx(v), t) + ([lambda w, h, v=v, z=z, b=b: (sx(v) + z * (w / 2 + 3.6), b) for b in (H - 12, 12, H - 24, 24) for z in (-1, 1)] if (v, t) in o.get('vl', []) else [])   # 軸の名前は、点線の下か上の端でもよい
        lab.append(L.put(t, C, 'tk', 'x の目もり', (sx(v), None), [(sx(u), None) for u, _ in ticks if num(u) != num(v)] + [(sx(c), None) for c, d, *_ in o.get('pts', []) if abs(sy(d) - Y0) < 14 and num(c) != num(v)], .5, 1.5))
    for v, t in o.get('yt', []): lab.append(L.put(t, [lambda w, h, d=d, s=s, e=e: (X0 + s * (w / 2 + 5 + d), sy(v) + e) for d in (0, 4, 8) for s in (-1, 1) for e in (0, -5, 5, -9, 9)], 'tk', 'y の目もり'))
    if yax and not o.get('noO') and not any(num(v) == 0 for v, t in ticks): lab.append(L.put('O', [lambda w, h, a=a, b=b, d=d, e=e: (X0 + a * (9 + d), Y0 + b * (11 + e)) for d in (0, 3) for e in (0, 2) for b in (1, -1) for a in (-1, 1)], 'ax', '原点'))
    for a, b, t, k in o.get('pts', []):
        if t: me = (sx(a), sy(b)); lab.append(L.put(t, around(*me), 'pl' + (' ex' if t in ('最大', '最小') else ''), '点', me, [p for c, d, *_ in o['pts'] for p in [(sx(c), sy(d))] if p != me]))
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
    """目もりの文字が数（ルート・π・分数もよい）なら、その数。文字が残る物は None"""
    if not re.fullmatch(r'\$[^$]*\$', t): return None
    try: v = X.parse_expr(re.sub(r'(\d+)/(\d+)', r'\\dfrac{\1}{\2}', t[1:-1]), {})
    except Exception: return None
    return None if v.free_symbols else v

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
            if tval(t) != num(v) and not (tval(t) is None and re.search('[a-zA-Z]', t)): bad.append('目もり ' + t)   # 文字（$a$ など）の目もりは、置いた数が代わり
        return bad, len(ms) + 1
    W, H, P = o.get('w', 250), o.get('h', 190), 8; (x0, x1), (y0, y1) = o['x'], o['y']; fs = [fx(c[0]) for c in o['cv']]
    ux = lambda p: x0 + (p - P) / (W - 2 * P) * (x1 - x0); uy = lambda p: y0 + (H - P - p) / (H - 2 * P) * (y1 - y0)
    for m in re.finditer(r'data-f="([^"]*)" d="M([^"]*)"', svg):
        g = sp.lambdify(x, fx(m[1]), 'math')
        P_ = [tuple(map(float, q.split())) for q in m[2].split('L')] if 'Q' not in m[2] else None
        if P_ is None:
            c = list(map(float, m[2].replace('Q', ' ').split())); P_ = [tuple((1 - t) ** 2 * c[k] + 2 * t * (1 - t) * c[k + 2] + t * t * c[k + 4] for k in (0, 1)) for t in [i / 40 for i in range(41)]]
        for a, b in P_:
            n += 1
            if abs(g(ux(a)) - uy(b)) > (y1 - y0) * .004: bad.append(f'曲線がずれている {m[1]} {a},{b}')
    on = lambda a, b: any(sp.simplify(F.subs(x, num(a)) - num(b)) == 0 for F in fs)
    quad = lambda F: F.is_polynomial(x) and sp.degree(F, x) == 2
    vx = [sp.solve(sp.diff(F, x), x)[0] for F in fs if quad(F)]; flat = lambda a: any(sp.simplify(sp.diff(F, x).subs(x, num(a))) == 0 for F in fs)   # 頂点・山と谷（傾き0）
    for a, b, t, kd in o.get('pts', []):
        n += 1
        if not on(a, b): bad.append(f'点 ({a},{b}) が曲線の上に無い')
        if kd[0] == 'v' and not (flat(a) and on(a, b)): bad.append(f'({a},{b}) は頂点でない')
        m = re.fullmatch(r'\$\((.+),\\ (.+)\)\$', t)
        if m and any(w is not None and not X.zero(w - num(z)) for w, z in ((tval(f'${m[1]}$'), a), (tval(f'${m[2]}$'), b))): bad.append('点の名前 ' + t)
        m = re.fullmatch(r'\$f\((-?\d+)\)([<>])0\$', t)
        if m and (num(m[1]) != num(a) or not {'<': num(b) < 0, '>': num(b) > 0}[m[2]]): bad.append('点の名前 ' + t)
        if t == '最大' or t == '最小':
            F, dom = [(fx(c[0]), c[1]) for c in o['cv'] if c[1]][0]; I = [num(dom[0]), num(dom[1])] + [v for v in vx if num(dom[0]) <= v <= num(dom[1])]
            g = sp.lambdify(x, F, 'math'); p, q = float(I[0]), float(I[1]); M = [g(p + (q - p) * i / 400) for i in range(1, 400)] + [float(F.subs(x, v)) for v in I]
            if (max(M) > float(num(b)) + 1e-9) if t == '最大' else (min(M) < float(num(b)) - 1e-9): bad.append(f'{t} の印がちがう')
    for v, t in o.get('vl', []):
        n += 1
        if any(map(quad, fs)) and num(v) not in vx and not o.get('vlany'): bad.append(f'軸 {v} がちがう')   # 軸でないたての点線（漸近線など）は vlany=1
    for v, t in o.get('xt', []) + o.get('vl', []) + o.get('yt', []):
        n += 1
        if t and tval(t) is not None and not X.zero(tval(t) - num(v)): bad.append('目もり ' + t)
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
