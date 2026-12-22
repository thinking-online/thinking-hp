"""グラフのほかの図：図形（geo）・ベン図（venn）・樹形図（tree）・箱ひげ図（box）・ヒストグラム（hist）・散布図（scat）。2026/12/22
どれも数から計算して SVG にし、書いてある長さ・角・個数・五数が、本当にその図と合うかを確かめる。関数の戻り値は (svg, まちがいの一覧, 確かめた数)"""
import math, html
import sympy as sp
import math_tex as X
from math_fig import Lay, around, wrap, draw, size, n1, fl

def ev(tex, val):
    """図の文字が数（か、値の決まった文字の式）なら、その値"""
    if not tex or '$' not in tex: return None
    t = tex.strip('$').replace('^\\circ', '')
    try: v = X.parse_expr(t, {k: sp.sympify(w) for k, w in val.items()})
    except Exception: return None
    return None if v.free_symbols else v

def geo(o):
    """P … 点 {名前: (x, y)}（sympy の文字でもよい）。実物と同じ形でかく（たて横の比は変えない）"""
    val, unit = o.get('val', {}), sp.sympify(o.get('unit', 1)); P = {k: (sp.sympify(a), sp.sympify(b)) for k, (a, b) in o['P'].items()}; p = {k: (float(a), float(b)) for k, (a, b) in P.items()}
    bad, n = [], 0; W, HM, mg = o.get('w', 250), o.get('h', 220), o.get('mg', 24); C = lambda c: p[c] if isinstance(c, str) else tuple(map(float, map(sp.sympify, c)))
    rad = lambda c, r: math.dist(C(c), p[r]) if isinstance(r, str) and r in p else float(sp.sympify(r)); full = [c for c in o.get('circ', []) if len(c) < 5]
    xs = [a for a, _ in p.values()] + [C(c[0])[0] + s * rad(c[0], c[1]) for c in full for s in (-1, 1)]; ys = [b for _, b in p.values()] + [C(c[0])[1] + s * rad(c[0], c[1]) for c in full for s in (-1, 1)]
    (x0, x1), (y0, y1) = o['view'] if 'view' in o else ((min(xs), max(xs)), (min(ys), max(ys))); x0, x1, y0, y1 = map(float, map(sp.sympify, (x0, x1, y0, y1)))
    k = min((W - 2 * mg) / max(x1 - x0, 1e-9), (HM - 2 * mg) / max(y1 - y0, 1e-9)); H = math.ceil(k * (y1 - y0) + 2 * mg); ox = (W - k * (x1 - x0)) / 2
    sx = lambda a: ox + (a - x0) * k; sy = lambda b: H - mg - (b - y0) * k; S = lambda c: (sx(C(c)[0]), sy(C(c)[1]))
    L, back, mid, top, lab = Lay(W, H), [], [], [], []; todo = []; cx, cy = sum(map(sx, [a for a, _ in p.values()])) / len(p), sum(map(sy, [b for _, b in p.values()])) / len(p)
    ed = lambda a, b: sp.sqrt((P[a][0] - P[b][0]) ** 2 + (P[a][1] - P[b][1]) ** 2)
    if o.get('axes'):
        for d, q in (('x', S((0, 0))[1]), ('y', S((0, 0))[0])):
            back.append(f'<path class="kf-ax" d="M3 {n1(q)}H{W - 3}"/><path class="kf-ah" d="M{W - 9} {n1(q - 3.5)}L{W - 2} {n1(q)}L{W - 9} {n1(q + 3.5)}"/>' if d == 'x' else f'<path class="kf-ax" d="M{n1(q)} {H - 2}V3"/><path class="kf-ah" d="M{n1(q - 3.5)} 9L{n1(q)} 2L{n1(q + 3.5)} 9"/>')
            L.seg(*((3, q, W - 3, q) if d == 'x' else (q, 3, q, H - 3)))
        X0, Y0 = S((0, 0)); todo += [('$x$', [lambda w, h, e=e: (W - 9, Y0 + e) for e in (13, -13, 19, -19)], 'ax'), ('$y$', [lambda w, h, a=a, b=b: (X0 + a, b) for b in (9, 16, 24) for a in (-11, 11)], 'ax')]
    for q in o.get('poly', []):
        N = q[0]; pts = [S(c) for c in N]; back.append(f'<path class="kf-{q[1]}" d="M' + 'L'.join(f'{n1(a)} {n1(b)}' for a, b in pts) + 'Z"/>')
        if len(q) > 2 and q[2]: gx, gy = sum(a for a, _ in pts) / len(pts), sum(b for _, b in pts) / len(pts); todo.append((q[2], [lambda w, h, d=d, e=e, gx=gx, gy=gy: (gx + d, gy + e) for r in (0, 5, 10, 16, 24) for d in (0, r, -r) for e in (0, r, -r)], 'pl'))
    for c in o.get('circ', []):   # (中心, 半径か円の上の点, 形[, 札]) か、弧 (中心, 半径, 形, はじめの角, 終わりの角[, 札])
        r = rad(c[0], c[1]) * k; (a, b), cl = S(c[0]), c[2] if len(c) > 2 else 'main'; u, v = (float(sp.sympify(c[3])), float(sp.sympify(c[4]))) if len(c) > 4 else (0, 360)
        at = lambda d: (a + r * math.cos(math.radians(d)), b - r * math.sin(math.radians(d))); M = max(24, int(r * math.radians(v - u) / 3))
        if len(c) > 4: q0, q1 = at(u), at(v); mid.append(f'<path class="kf-g {cl}" d="M{n1(q0[0])} {n1(q0[1])}A{n1(r)} {n1(r)} 0 {int(v - u > 180)} 0 {n1(q1[0])} {n1(q1[1])}"/>')
        else: mid.append(f'<circle class="kf-g {cl}" cx="{n1(a)}" cy="{n1(b)}" r="{n1(r)}"/>')
        for i in range(M): L.seg(*at(u + (v - u) * i / M), *at(u + (v - u) * (i + 1) / M), 1.2)
        t = c[5] if len(c) > 5 else c[3] if len(c) == 4 else ''
        if t: todo.append((t, [lambda w, h, d=d, e=e, a=a, b=b, r=r: (a + (r + e + w * abs(math.cos(math.radians(d))) / 2 + h / 2) * math.cos(math.radians(d)), b - (r + e + h / 2) * math.sin(math.radians(d))) for e in (4, 9) for d in ((u + v) / 2, *range(int(u) + 15, int(v), 15))], 'pl'))
    for g in o.get('seg', []):   # (A, B[, 札[, 形]])。形：main・thin・d（点線）・hot・ar（矢印）・hotar
        A, B = S(g[0]), S(g[1]); t, cl = (g[2] if len(g) > 2 else ''), (g[3] if len(g) > 3 else 'main'); ln = math.dist(A, B) or 1; ux, uy = (B[0] - A[0]) / ln, (B[1] - A[1]) / ln; ar = cl.endswith('ar')
        mid.append(f'<path class="kf-g {cl}" d="M{n1(A[0])} {n1(A[1])}L{n1(B[0])} {n1(B[1])}' + (f'M{n1(B[0] - 8 * ux + 4 * uy)} {n1(B[1] - 8 * uy - 4 * ux)}L{n1(B[0])} {n1(B[1])}L{n1(B[0] - 8 * ux - 4 * uy)} {n1(B[1] - 8 * uy + 4 * ux)}' if ar else '') + '"/>'); L.seg(*A, *B, .6 if cl in ('d', 'thin') else 1.2)
        if ar: L.seg(B[0] - 8 * ux, B[1] - 8 * uy, *B, 4)
        if t:
            v = ev(t, val); n += 1
            if v is not None and g[0] in P and g[1] in P and abs(float(v) - float(ed(g[0], g[1]) * unit)) > 1e-6: bad.append(f'長さ {g[0]}{g[1]} の札 {t} と、図の長さ {sp.nsimplify(ed(g[0], g[1]) * unit)} がちがう')
            side = 1 if (cx - (A[0] + B[0]) / 2) * -uy + (cy - (A[1] + B[1]) / 2) * ux <= 0 else -1   # 図の外がわを先に
            todo.append((t, [lambda w, h, f=f, d=d, z=z, A=A, ux=ux, uy=uy, ln=ln, side=side: (A[0] + ux * ln * f - uy * z * side * (abs(uy) * w / 2 + abs(ux) * h / 2 + 4 + d), A[1] + uy * ln * f + ux * z * side * (abs(uy) * w / 2 + abs(ux) * h / 2 + 4 + d)) for d in (0, 4, 8, 13) for f in (.5, .42, .58, .34, .66, .25, .75) for z in (1, -1)], 'pl'))
    for a, q, b, *t in o.get('ang', []):   # (A, 頂点, B[, 札[, 形]])。札 'R' は直角の印
        t, cl = (t + ['', ''])[:2]; Q = S(q); d1, d2 = (math.degrees(math.atan2(Q[1] - S(c)[1], S(c)[0] - Q[0])) for c in (a, b)); d = (d2 - d1) % 360
        if d > 180: d1, d = d2, 360 - d
        n += 1
        if t == 'R':
            if abs(d - 90) > 1e-6: bad.append(f'角 {a}{q}{b} は直角でない（{d:.2f}°）')
            e = 9; f = lambda g, m=1: (Q[0] + e * m * math.cos(math.radians(g)), Q[1] - e * m * math.sin(math.radians(g))); u, v, w_ = f(d1), f(d1 + 45, 2 ** .5), f(d1 + 90); mid.append(f'<path class="kf-g thin" d="M{n1(u[0])} {n1(u[1])}L{n1(v[0])} {n1(v[1])}L{n1(w_[0])} {n1(w_[1])}"/>'); L.seg(*u, *v); L.seg(*v, *w_); continue
        r = o.get('r', 17) if d > 35 else 26; u, v = ((Q[0] + r * math.cos(math.radians(g)), Q[1] - r * math.sin(math.radians(g))) for g in (d1, d1 + d)); mid.append(f'<path class="kf-g {cl or "thin"}" d="M{n1(u[0])} {n1(u[1])}A{r} {r} 0 0 0 {n1(v[0])} {n1(v[1])}"/>')
        for i in range(12): a_, b_ = d1 + d * i / 12, d1 + d * (i + 1) / 12; L.seg(Q[0] + r * math.cos(math.radians(a_)), Q[1] - r * math.sin(math.radians(a_)), Q[0] + r * math.cos(math.radians(b_)), Q[1] - r * math.sin(math.radians(b_)))
        if t:
            v = ev(t, val)
            if v is not None and abs(float(v) - d) > 1e-6 and abs(math.degrees(float(v)) - d) > 1e-6: bad.append(f'角 {a}{q}{b} の札 {t} と、図の角 {d:.3f}° がちがう')
            todo.append((t, [lambda w, h, z=z, e=e, Q=Q, d1=d1, d=d, r=r: (Q[0] + (r + e + w / 2) * math.cos(math.radians(d1 + d / 2 + z)), Q[1] - (r + e + h / 2) * math.sin(math.radians(d1 + d / 2 + z))) for e in (2, 5, 9, 14, 20, 27) for z in (0, 8, -8, 15, -15)], 'pl'))
    eq = {}
    for a, b, m in o.get('tick', []):   # 同じ長さの印（m 本）
        A, B = S(a), S(b); ln = math.dist(A, B); ux, uy = (B[0] - A[0]) / ln, (B[1] - A[1]) / ln; c0 = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); n += 1
        for i in range(m): z = (i - (m - 1) / 2) * 4; q = (c0[0] + ux * z, c0[1] + uy * z); mid.append(f'<path class="kf-g thin" d="M{n1(q[0] - uy * 5)} {n1(q[1] + ux * 5)}L{n1(q[0] + uy * 5)} {n1(q[1] - ux * 5)}"/>'); L.seg(q[0] - uy * 5, q[1] + ux * 5, q[0] + uy * 5, q[1] - ux * 5)
        if m in eq and abs(eq[m] - ln) > 1e-6: bad.append(f'同じ長さの印がついた {a}{b} の長さがちがう')
        eq.setdefault(m, ln)
    G = {k: sp.Point(*v) for k, v in P.items()}; E = {**G, 'dist': lambda a, b: a.distance(b), 'col': sp.Point.is_collinear, 'ang': lambda a, q, b: sp.acos((a - q).dot(b - q) / (a.distance(q) * b.distance(q))), 'area': lambda *a: abs(sp.Polygon(*a).area), 'sqrt': sp.sqrt, 'pi': sp.pi, 'R': sp.Rational}
    for c in o.get('chk', []):   # 図が問題の条件に合うか。'dist(A,B)==dist(A,C)' など
        n += 1; l, _, r = c.partition('==')
        try: ok = abs(float(eval(l, E)) - float(eval(r, E))) < 1e-7 if r else bool(eval(l, E))
        except Exception as e: ok = False; c += ' ' + str(e)
        if not ok: bad.append('図が条件に合わない ' + c)
    for q in o.get('dot', []): a, b = S(q); top.append(f'<circle class="kf-p" cx="{n1(a)}" cy="{n1(b)}" r="3.2"/>'); L.seg(a, b, a + .1, b, 4)
    nm = o.get('nm') if o.get('nm') is not None else {c: c for c in p if len(c) == 1 and c.isupper()}; nm = nm if isinstance(nm, dict) else {c: c for c in nm}
    for c, t in nm.items():
        a, b = S(c); far = math.hypot(a - cx, b - cy); vx, vy = ((a - cx) / far, (b - cy) / far) if far > 1 else (0, 1); cand = around(a, b, 4)
        order = sorted(range(len(cand)), key=lambda i, a=a, b=b, vx=vx, vy=vy, cand=cand: (lambda q: math.hypot(q[0] - a, q[1] - b) - 9 * ((q[0] - a) * vx + (q[1] - b) * vy) / (math.hypot(q[0] - a, q[1] - b) or 1))(cand[i](10, 13)))
        lab.append(L.put(t, [cand[i] for i in order], 'pl', '点の名前', (a, b), [S(z) for z in nm if S(z) != (a, b)]))
    for t, cand, cl in todo: lab.append(L.put(t, cand, cl, '図の札'))
    for t, a, b in o.get('tags', []): a, b = sx(float(sp.sympify(a))), sy(float(sp.sympify(b))); lab.append(L.put(t, [lambda w, h, dx=dx, dy=dy: (a + dx, b + dy) for r in (0, 5, 10, 16) for dx in (0, r, -r) for dy in (0, r, -r)], 'pl', '札'))
    return wrap(W, H, back + mid + top + lab, dict(o, alt=o.get('alt') or '図形')), bad, n

def venn(o):
    """2つの集合。sets … (A, B) の名前・num … {'a': A だけ, 'ab': 両方, 'b': B だけ, 'o': 外} の札・on … 色をぬる所（'a','ab','b','o' の並び）・tot … {'A': 18, 'U': 40 …} は合計の確かめ"""
    W, H, r, cy, ca, cb = 250, 150, 48, 82, 95, 155; Y = (r * r - 30 ** 2) ** .5; t_, b_, m = cy - Y, cy + Y, (ca + cb) / 2; A = f'A{r} {r} 0 '
    D = {'ab': f'M{m} {n1(t_)}{A}0 1 {m} {n1(b_)}{A}0 1 {m} {n1(t_)}Z', 'a': f'M{m} {n1(t_)}{A}1 0 {m} {n1(b_)}{A}0 1 {m} {n1(t_)}Z', 'b': f'M{m} {n1(t_)}{A}1 1 {m} {n1(b_)}{A}0 0 {m} {n1(t_)}Z'}
    D['o'] = f'M12 8H{W - 12}V{H - 8}H12Z' + f'M{m} {n1(t_)}{A}1 0 {m} {n1(b_)}{A}1 0 {m} {n1(t_)}Z'
    out = [f'<path class="kf-f1" fill-rule="evenodd" d="{D[k]}"/>' for k in o.get('on', [])] + [f'<path class="kf-g thin" d="M12 8H{W - 12}V{H - 8}H12Z"/>'] + [f'<circle class="kf-g main" cx="{c}" cy="{cy}" r="{r}"/>' for c in (ca, cb)]
    s = o['sets']; out += [draw(s[0], ca - 30, 25, 'pl'), draw(s[1], cb + 30, 25, 'pl')] + ([draw(o['U'], 24, 20, 'pl')] if o.get('U') else []); N = o.get('num', {}); at = {'a': (75, cy), 'ab': (m, cy), 'b': (175, cy), 'o': (222, 128)}
    out += [draw(v, *at[k], 'pl') for k, v in N.items()]; g = lambda k: int(N[k].strip('$')); bad = []; T = o.get('tot', {})
    for k, parts in (('A', ('a', 'ab')), ('B', ('b', 'ab')), ('or', ('a', 'ab', 'b')), ('U', ('a', 'ab', 'b', 'o'))):
        if k in T and T[k] != sum(map(g, parts)): bad.append(f'ベン図の合計 {k}')
    return wrap(W, H, out, dict(o, alt=o.get('alt') or 'ベン図')), bad, len(T) + 1

def tree(o):
    """樹形図。t … [('A', [('B', []), …]), …]。head … 段の名前。n … 枝の先の数（確かめ）"""
    rows, out, lab = [], [], []; hd = 24 if o.get('head') else 6; dep = lambda t: 1 + max([dep(c) for _, c in t] or [0]) if t else 0; D = dep(o['t']); dx = o.get('dx', min(62, 214 / max(D - 1, 1))); x0 = (250 - dx * (D - 1)) / 2
    def go(t, d):
        ys = []
        for name, ch in t:
            if ch: z = go(ch, d + 1); y = (z[0] + z[-1]) / 2
            else: y = hd + 11 + o.get('dy', 21) * len(rows); rows.append(y); z = []
            w = size(name)[0] / 2 + 4; cl = 'pl'; lab.append(draw(name, x0 + dx * d, y, cl)); ys.append(y)
            for v, (nm, _) in zip(z, ch): out.append(f'<path class="kf-g thin" d="M{n1(x0 + dx * d + w)} {n1(y)}L{n1(x0 + dx * (d + 1) - size(nm)[0] / 2 - 4)} {n1(v)}"/>')
        return ys
    go(o['t'], 0); H = hd + 11 + o.get('dy', 21) * len(rows); lab += [draw(h, x0 + dx * i, 12, 'tk') for i, h in enumerate(o.get('head') or [])]
    return wrap(250, math.ceil(H), out + lab, dict(o, alt=o.get('alt') or '樹形図')), ([f"樹形図の枝の先は {len(rows)}（{o['n']} のはず）"] if len(rows) != o['n'] else []), 1

def five(d):
    """五数（日本の高校の教科書の決め方：中央値を除いて前半・後半の中央値）"""
    d = sorted(map(sp.sympify, d)); n = len(d); med = lambda a: a[len(a) // 2] if len(a) % 2 else (a[len(a) // 2 - 1] + a[len(a) // 2]) / 2
    return [d[0], med(d[:n // 2]), med(d), med(d[(n + 1) // 2:]), d[-1]]
def scale(lo, hi, step, sx, y, H, out, lab):
    v = lo
    while v <= hi: out.append(f'<path class="kf-ax" d="M{n1(sx(v))} {y}v4"/>'); lab.append(draw(f'${v}$', sx(v), y + 13, 'tk')); v += step
def box(o):
    """箱ひげ図。rows … [(名前, 五数 か, もとのデータ)]・ax … (はじめ, 終わり, 目もり)"""
    lo, hi, st = o['ax']; W, L_ = 250, 12 + max([size(r[0])[0] for r in o['rows']] + [0]); sx = lambda v: L_ + 14 + (float(v) - lo) / (hi - lo) * (W - L_ - 28); out, lab, bad = [], [], []; H = 16 + 40 * len(o['rows']) + 26
    for i, r in enumerate(o['rows']):
        y = 26 + 40 * i; q = list(map(sp.sympify, r[1] if len(r[1]) == 5 and len(r) < 3 else five(r[2] if len(r) > 2 else r[1])))
        if len(r) > 2 and list(map(sp.sympify, r[1])) != q: bad.append(f'箱ひげ図 {r[0]} の五数 {q}')
        if q != sorted(q) or q[0] < lo or q[4] > hi: bad.append('箱ひげ図の数の順・はんい')
        a, b, c, d, e = map(sx, q); out.append(f'<path class="kf-g main" d="M{n1(a)} {y}H{n1(b)}M{n1(d)} {y}H{n1(e)}M{n1(a)} {y - 6}v12M{n1(e)} {y - 6}v12"/><rect class="kf-bx" x="{n1(b)}" y="{y - 11}" width="{n1(d - b)}" height="22"/><path class="kf-g hot" d="M{n1(c)} {y - 11}v22"/>'); lab.append(draw(r[0], L_ / 2 + 2, y, 'pl'))
    y = H - 24; out.append(f'<path class="kf-ax" d="M{n1(sx(lo))} {y}H{n1(sx(hi))}"/>'); scale(lo, hi, st, sx, y, H, out, lab)
    return wrap(W, H, out + lab, dict(o, alt=o.get('alt') or '箱ひげ図')), bad, len(o['rows'])
def hist(o):
    """ヒストグラム。bins … [はじめ, 幅]・f … 度数の並び・data を付けると度数を数えて確かめる"""
    a, w = o['bins']; f = o['f']; W, H = 250, 160; top = max(f); st = o.get('ystep', 1 if top <= 6 else 2 if top <= 12 else 5); sx = lambda v: 30 + (v - a) / (w * len(f)) * (W - 44); sy = lambda v: H - 26 - v / (top + .6) * (H - 40); out, lab = [], []; bad = []
    for v in range(0, top + 1, st): out.append(f'<path class="kf-d" d="M30 {n1(sy(v))}H{W - 14}"/>'); lab.append(draw(f'${v}$', 18, sy(v), 'tk'))
    out += [f'<rect class="kf-bx" x="{n1(sx(a + w * i))}" y="{n1(sy(v))}" width="{n1(sx(a + w) - sx(a))}" height="{n1(sy(0) - sy(v))}"/>' for i, v in enumerate(f) if v]; out.append(f'<path class="kf-ax" d="M30 {H - 26}H{W - 8}M30 {H - 26}V8"/>'); scale(a, a + w * len(f), w, sx, H - 26, H, out, lab)
    if 'data' in o and [sum(a + w * i <= d < a + w * (i + 1) for d in o['data']) for i in range(len(f))] != list(f): bad.append('ヒストグラムの度数')
    return wrap(W, H, out + lab, dict(o, alt=o.get('alt') or 'ヒストグラム')), bad, len(f)
def scat(o):
    """散布図。d … [(x, y)]・x, y … (はじめ, 終わり, 目もり)"""
    (a, b, c), (d, e, f) = o['x'], o['y']; W, H = o.get('w', 230), o.get('h', 200); sx = lambda v: 34 + (float(v) - a) / (b - a) * (W - 48); sy = lambda v: H - 26 - (float(v) - d) / (e - d) * (H - 40); out, lab = [], []
    v = d
    while v <= e: out.append(f'<path class="kf-d" d="M34 {n1(sy(v))}H{W - 14}"/>'); lab.append(draw(f'${v}$', 20, sy(v), 'tk')); v += f
    out.append(f'<path class="kf-ax" d="M34 {H - 26}H{W - 8}M34 {H - 26}V8"/>'); scale(a, b, c, sx, H - 26, H, out, lab); out += [f'<circle class="kf-p" cx="{n1(sx(p))}" cy="{n1(sy(q))}" r="3.6"/>' for p, q in o['d']]
    return wrap(W, H, out + lab, dict(o, alt=o.get('alt') or '散布図')), ['散布図の点がはみ出す'] * any(not (a <= p <= b and d <= q <= e) for p, q in o['d']), len(o['d'])
DRAW = dict(geo=geo, venn=venn, tree=tree, box=box, hist=hist, scat=scat)
