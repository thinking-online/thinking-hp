"""理科の図を、計算と決まった部品から SVG にする。2026/12/22
手で文字の場所を決めない：文字は label() で「何のそばに置くか」だけを言い、線・物・ほかの文字と重ならない場所を機械がさがす（無ければ止まる）。
  f = Fig('図の説明（読み上げ用）', h=170)     … 横は必ず 250（スマホで縮めない）。左上が (0,0)、下が＋
  f.ground(10, 240, 130); b = f.box(90, 90, 50, 40, '$m$'); f.force(b.top, 0, -40, '$N$', 1)
色：1 青（主役）・2 赤・3 緑・4 金。色だけで区別させない（必ず名前を付ける）。文字の中の $…$ は数式（\\un{}・\\ce{}・_・^ が使える）"""
import re, math, html, os, functools
from fontTools.ttLib import TTFont
import logging; logging.getLogger('fontTools').setLevel(logging.ERROR)
import rika_tex as X
FD = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../app/vendor/katex-0.16.22/fonts/')
@functools.lru_cache(None)
def font(k): f = TTFont(FD + {'r': 'KaTeX_Main-Regular.woff2', 'm': 'KaTeX_Math-Italic.woff2'}[k]); return f.getBestCmap(), f['hmtx'], f['head'].unitsPerEm
@functools.lru_cache(None)
def cw(k, c):
    if k == 'j' or ord(c) > 0x2e80: return (.6 if ord(c) < 256 else 1) * 12.5 / 14
    m, h, u = font(k)
    return h[m[ord(c)]][0] / u if ord(c) in m else 1.0 if ord(c) > 0x2000 else .6   # 字に無い記号（℃ など）は全角の幅
FS, JS = 14, 12.5
SYM = {'\\times': '×', '\\cdot': '·', '\\circ': '°', '\\Delta': 'Δ', '\\theta': 'θ', '\\lambda': 'λ', '\\mu': 'μ', '\\rho': 'ρ', '\\Omega': 'Ω', '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\pi': 'π', '\\omega': 'ω', '\\phi': 'φ', '\\varphi': 'φ', '\\nu': 'ν', '\\sigma': 'σ', '\\leqq': '≦', '\\geqq': '≧', '\\fallingdotseq': '≒', '\\longrightarrow': ' → ', '\\rightarrow': '→', '\\rightleftarrows': ' ⇄ ', '\\ ': ' ', '\\,': ' ', '\\%': '%', '\\pm': '±', '\\!': '', '\\sin': 'sin', '\\cos': 'cos', '\\tan': 'tan', '\\infty': '∞', '\\left': '', '\\right': '', '\\bullet': '•'}
def runs(t):
    """文字 → [(種類 m斜体/r立体/j日本語, 文字, 上下 0/-1下付き/1上付き)]"""
    out = []
    for i, p in enumerate(re.split(r'\$', t)):
        if i % 2 == 0:
            if p: out.append(('j', p, 0))
            continue
        p = X.show(p)
        if re.search(r'\\d?frac|\\sqrt', p): raise X.NG('図の文字に分数・ルートは使えない（1/2 と書くか、図の外に） ' + p)
        def go(s, rm, lv):
            j = 0
            while j < len(s):
                m = re.match(r'\\(mathrm|text)\{|([_^])|\\[A-Za-z]+|\\[ ,;!%]|[{}]|.', s[j:]); a = m.group()
                if m[1]: e = X._brace(s, j + len(a) - 1); go(s[j + len(a):e], True, lv); j = e + 1; continue
                if m[2]:
                    j += 1; nl = -1 if a == '_' else 1
                    if s[j] == '{': e = X._brace(s, j); go(s[j + 1:e], rm, nl); j = e + 1
                    elif s[j] == '\\': mm = re.match(r'\\[A-Za-z]+', s[j:]).group(); go(mm, rm, 0 if mm == '\\circ' else nl); j += len(mm)
                    else: go(s[j], rm, nl); j += 1
                    continue
                j += len(a)
                if a in '{} ' : 
                    continue
                if a[0] == '\\':
                    if a not in SYM: raise X.NG('図の文字に使えない記号 ' + a)
                    a = SYM[a]
                    if a: out.append(('j' if ord(a[0]) > 0x2e80 else 'm' if a in 'θλμρφνσω' and not rm else 'r', a, lv))
                    continue
                k = 'j' if ord(a) > 0x2e80 else 'm' if a.isalpha() and not rm else 'r'; out.append((k, '−' if a == '-' else a, lv))
        go(p, False, 0)
    mg = []
    for r in out:
        if mg and mg[-1][0] == r[0] and mg[-1][2] == r[2]: mg[-1] = (r[0], mg[-1][1] + r[1], r[2])
        else: mg.append(r)
    return mg
def size(t): 
    R = runs(t); return sum(cw(k, c) * FS * (.7 if lv else 1) for k, s, lv in R for c in s), 13 + (2 if any(lv for *_, lv in R) else 0)
def text(t, cx, cy, cls=''):
    R = runs(t); w = sum(cw(k, c) * FS * (.7 if lv else 1) for k, s, lv in R for c in s); o = ''; y = 0; x = cx - w / 2
    for k, s, lv in R:
        ny = {0: 0, -1: 3.2, 1: -5}[lv]; o += f'<tspan class="{k}{" s2" if lv else ""}" x="{x:.1f}"' + (f' dy="{ny - y:g}"' if ny != y else '') + f'>{html.escape(s)}</tspan>'; y = ny
        x += sum(cw(k, c) * FS * (.7 if lv else 1) for c in s)
    return f'<g class="kf-t {cls}" data-t="{html.escape(t)}"><text x="{cx - w / 2:.1f}" y="{cy + 4.7:.1f}" xml:space="preserve">{o}</text></g>'

class Box:
    def __init__(s, x, y, w, h): s.x, s.y, s.w, s.h = x, y, w, h; s.cx, s.cy, s.r, s.b = x + w / 2, y + h / 2, x + w, y + h; s.top, s.bot, s.left, s.right, s.mid = (s.cx, y), (s.cx, s.b), (x, s.cy), (s.r, s.cy), (s.cx, s.cy)
n1 = lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')
class Fig:
    W = 250
    def __init__(s, alt, h=170): s.alt, s.H, s.back, s.mid, s.top, s.L, s.obs, s.box_, s.ng, s.ys = alt, h, [], [], [], [], [], [], [], []
    # ---- 線と形 ----
    def _obs(s, P, r=1):
        for (a, b), (c, d) in zip(P, P[1:]):
            n = max(1, int(max(abs(c - a), abs(d - b)) / 2)); s.obs += [(a + (c - a) * i / n, b + (d - b) * i / n, r) for i in range(n + 1)]
    def path(s, P, cls='kr-ln', close=False, at=None, solid=True):
        """折れ線。P … [(x, y), …]。solid=False は、文字と重なってよい線"""
        (s.mid if at is None else getattr(s, at)).append(f'<path class="{cls}" d="M' + 'L'.join(f'{n1(a)} {n1(b)}' for a, b in P) + ('Z' if close else '') + '"/>')
        if solid: s._obs(P + ([P[0]] if close else []))
        return s
    def line(s, a, b, c, d, cls='kr-ln', **k): return s.path([(a, b), (c, d)], cls, **k)
    def dash(s, a, b, c, d): return s.path([(a, b), (c, d)], 'kf-d')
    def rect(s, x, y, w, h, cls='kr-obj', rx=2, solid=True):
        s.back.append(f'<rect class="{cls}" x="{n1(x)}" y="{n1(y)}" width="{n1(w)}" height="{n1(h)}" rx="{rx}"/>')
        s.ys += [y, y + h]
        if solid: s._obs([(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)])
        return Box(x, y, w, h)
    def fill(s, P, cls='kr-soft'): s.back.append(f'<path class="{cls}" d="M' + 'L'.join(f'{n1(a)} {n1(b)}' for a, b in P) + 'Z"/>'); return s
    def circle(s, x, y, r, cls='kr-obj', solid=True, at='mid'):
        getattr(s, at).append(f'<circle class="{cls}" cx="{n1(x)}" cy="{n1(y)}" r="{n1(r)}"{' fill="none"' if cls.split()[0].startswith('kf-') or cls.split()[0] in ('kr-ln', 'kr-gr') else ''}/>')   # 線だけの印（kf-d など）は、中をぬらない
        if solid: s._obs([(x + r * math.cos(k * math.pi / 12), y + r * math.sin(k * math.pi / 12)) for k in range(25)])
        return Box(x - r, y - r, 2 * r, 2 * r)
    def dot(s, x, y, cls='kf-p', r=3.5): s.top.append(f'<circle class="{cls}" cx="{n1(x)}" cy="{n1(y)}" r="{r}"/>'); s.obs.append((x, y, r + .5)); return s
    def arc(s, x, y, r, a0, a1, cls='kr-th', t=None):
        """角の印。角度は度・右が0・上が＋"""
        P = [(x + r * math.cos(math.radians(a0 + (a1 - a0) * k / 16)), y - r * math.sin(math.radians(a0 + (a1 - a0) * k / 16))) for k in range(17)]; s.path(P, cls)
        if t: m = math.radians((a0 + a1) / 2); s.label(t, (x + r * math.cos(m), y - r * math.sin(m)), d=(math.cos(m), -math.sin(m)))
        return s
    def head(s, x, y, ux, uy, cls, k=7):
        s.mid.append(f'<path class="{cls} kr-hd" d="M{n1(x - k * ux + .5 * k * uy)} {n1(y - k * uy - .5 * k * ux)}L{n1(x)} {n1(y)}L{n1(x - k * ux - .5 * k * uy)} {n1(y - k * uy + .5 * k * ux)}Z"/>')
    # ---- 矢印 ----
    def force(s, p, dx, dy, t=None, c=1, side=None):
        """力の矢印。p … 働く点（●が付く）、(dx, dy) … 画面の向き（下が＋）、t … 名前。長さは 力 × 一定 で計算して渡す"""
        (x, y), l = p, math.hypot(dx, dy); ux, uy = dx / l, dy / l; X1, Y1 = x + dx, y + dy
        s.mid.append(f'<path class="kf-ar kr-f{c}" d="M{n1(x)} {n1(y)}L{n1(X1 - 5 * ux)} {n1(Y1 - 5 * uy)}"/>'); s._obs([(x, y), (X1, Y1)], 2.2); s.head(X1, Y1, ux, uy, f'kr-f{c}'); s.top.append(f'<circle class="kr-dt kr-f{c}" cx="{n1(x)}" cy="{n1(y)}" r="2.6"/>')
        if t: s.label(t, (X1, Y1) if side is None else (x + dx * side, y + dy * side), d=(ux, uy) if side is None else None, cls=f'kr-t{c}')
        return s
    def vec(s, x, y, dx, dy, t=None, c=0, dashed=False, side=.5):
        """速度・向き・流れなどの細い矢印（●なし）"""
        l = math.hypot(dx, dy); ux, uy = dx / l, dy / l; s.mid.append(f'<path class="kf-ar kr-v{c}{" kr-da" if dashed else ""}" d="M{n1(x)} {n1(y)}L{n1(x + dx - 4 * ux)} {n1(y + dy - 4 * uy)}"/>'); s._obs([(x, y), (x + dx, y + dy)], 1.6); s.head(x + dx, y + dy, ux, uy, f'kr-v{c}', 6)
        if t: s.label(t, (x + dx * side, y + dy * side), cls=f'kr-t{c}' if c else '')
        return s
    def dim(s, x0, y0, x1, y1, t):
        """長さの印（両矢印）"""
        l = math.hypot(x1 - x0, y1 - y0); ux, uy = (x1 - x0) / l, (y1 - y0) / l; s.path([(x0, y0), (x1, y1)], 'kr-th'); s.head(x1, y1, ux, uy, 'kr-v0', 5); s.head(x0, y0, -ux, -uy, 'kr-v0', 5); s.label(t, ((x0 + x1) / 2, (y0 + y1) / 2)); return s
    # ---- 文字 ----
    def label(s, t, p, d=None, cls='', far=26): s.L.append((t, p, d, cls, far)); return s      # p のそば。d … できればこの向き
    def put(s, t, x, y, cls=''): s.L.append((t, (x, y), 'c', cls, 0)); return s                # ちょうどここ（箱の真ん中・表の中など）。重なれば止まる
    # ---- 物 ----
    def ground(s, x0, x1, y, up=False):
        s.path([(x0, y), (x1, y)], 'kr-ln'); k = -1 if up else 1; s.back.append('<path class="kr-hat" d="' + ''.join(f'M{n1(a + 6)} {n1(y)}l-6 {6 * k}' for a in range(int(x0), int(x1) - 5, 8)) + '"/>'); s._obs([(x0, y + 5 * k), (x1, y + 5 * k)], 2); return s
    def box(s, x, y, w, h, t=None, cls='kr-obj'):
        b = s.rect(x, y, w, h, cls)
        if t: s.put(t, b.cx, b.cy)
        return b
    def slope(s, x0, y0, L, deg):
        """斜面。(x0, y0) … 左下の角、L … 底の長さ、右へ登る。戻り値：斜面に沿って u だけ登った所の (x, y) を返す関数"""
        a = math.radians(deg); P = [(x0, y0), (x0 + L, y0), (x0 + L, y0 - L * math.tan(a))]; s.fill(P, 'kr-ob2'); s.path(P, 'kr-ln', close=True); return lambda u, off=0: (x0 + u * math.cos(a) - off * math.sin(a), y0 - u * math.sin(a) - off * math.cos(a))
    def onslope(s, at, u, w, h, deg, t=None):
        """斜面の上の箱。at … slope の戻り値。戻り値 Box ではなく (真ん中, 接する面の真ん中)"""
        P = [at(u), at(u + w), at(u + w, h), at(u, h)]; s.back.append('<path class="kr-obj" d="M' + 'L'.join(f'{n1(a)} {n1(b)}' for a, b in P) + 'Z"/>'); s._obs(P + [P[0]]); c = at(u + w / 2, h / 2)
        if t: s.put(t, *c)
        return c, at(u + w / 2)
    def spring(s, x0, y0, x1, y1, n=8, r=6):
        l = math.hypot(x1 - x0, y1 - y0); ux, uy = (x1 - x0) / l, (y1 - y0) / l; e = min(8, l * .12); P = [(x0, y0), (x0 + ux * e, y0 + uy * e)]
        for k in range(n * 2): q = e + (l - 2 * e) * (k + .5) / (2 * n); z = r if k % 2 else -r; P.append((x0 + ux * q - uy * z, y0 + uy * q + ux * z))
        return s.path(P + [(x1 - ux * e, y1 - uy * e), (x1, y1)], 'kr-ln')
    def pulley(s, x, y, r=12): s.circle(x, y, r); s.dot(x, y, 'kr-pt', 2); return Box(x - r, y - r, 2 * r, 2 * r)
    # ---- 回路 ----
    def wire(s, *P): return s.path(list(P), 'kr-ln')
    def resistor(s, x, y, t=None, w=34, v=False):
        """抵抗。(x, y) が真ん中。v … たて向き。線は、箱の端 (w/2) までで止める"""
        a, b = (12, w) if v else (w, 12); q = s.rect(x - a / 2, y - b / 2, a, b, 'kr-obj', 0)
        if t: s.label(t, (x, y), far=40)
        return q
    def battery(s, x, y, t=None, plus='right'):
        """電池（よこ向きの線の上）。長い線が＋。plus … ＋極の向き"""
        k = 1 if plus == 'right' else -1; s.path([(x + 3 * k, y - 11), (x + 3 * k, y + 11)], 'kr-ln'); s.path([(x - 3 * k, y - 6), (x - 3 * k, y + 6)], 'kr-bt')
        if t: s.label(t, (x, y), far=40)
        return Box(x - 3, y - 11, 6, 22)
    def meter(s, x, y, t, r=11): b = s.circle(x, y, r); s.put('$\\mathrm{' + t + '}$', x, y); return b
    def bulb(s, x, y, r=11): b = s.circle(x, y, r); q = r * .7071; s.path([(x - q, y - q), (x + q, y + q)], 'kr-ln'); s.path([(x - q, y + q), (x + q, y - q)], 'kr-ln'); return b
    # ---- 原子・粒子 ----
    def atom(s, x, y, shells, core, r0=None, gap=9, ring=None):
        """電子配置。shells … [2, 8, 1]。core … '11+' など。電子は等しい間かく（数は shells から）"""
        r0 = r0 or (14.5 if len(str(core).strip('$')) > 2 else 13)   # 「11+」など3文字は、丸を少し大きく
        s.back.append(f'<circle class="kr-core" cx="{n1(x)}" cy="{n1(y)}" r="{r0}"/>'); s.put(core, x, y); s.obs += [(x + r0 * math.cos(k * .5), y + r0 * math.sin(k * .5), 1) for k in range(13)]
        for i, n in enumerate(shells):
            r = r0 + gap * (i + 1); s.circle(x, y, r, 'kr-sh' + (' hot' if ring == i else ''), at='back')
            for k in range(n): a = -math.pi / 2 + 2 * math.pi * k / n; s.dot(x + r * math.cos(a), y + r * math.sin(a), 'kr-el', 2.7)
        return s
    def ball(s, x, y, t=None, r=10, c=1): 
        b = s.circle(x, y, r, f'kr-b{c}', at='mid')
        if t: s.put(t, x, y)
        return b
    # ---- 器具 ----
    def beaker(s, x, y, w, h, level=.6, cls='kr-wat'):
        """(x, y) が左上。level … 液の高さの割合"""
        yl = y + h * (1 - level); s.fill([(x, yl), (x + w, yl), (x + w, y + h), (x, y + h)], cls); s.path([(x, yl), (x + w, yl)], 'kr-wl'); s.path([(x - 4, y), (x, y + 3), (x, y + h), (x + w, y + h), (x + w, y + 3), (x + w + 4, y)], 'kr-ln'); return Box(x, y, w, h)
    # ---- グラフ ----
    def axes(s, xr, yr, xl, yl, box=None, grid=None, xt=(), yt=(), O=True, arrow=True):
        """xr・yr … 目もりの範囲 (0, 10)。xl・yl … 軸の名前。xt・yt … [値 か (値, '文字')]。戻り値 g：g.p(x, y) が画面の点・g.plot(…)"""
        x0, y0, w, h = box or (38, 29, 192, s.H - 67); return Axes(s, xr, yr, xl, yl, x0, y0, w, h, grid, xt, yt, O, arrow)
    # ---- しあげ ----
    def _cost(s, cx, cy, w, h, m=2):
        l, r, t, b = cx - w / 2 - m, cx + w / 2 + m, cy - h / 2 - m + 1.5, cy + h / 2 + m - 1.5
        if l < 0 or r > s.W or t < 0 or b > s.H: return 1e6
        return sum(1 for a, d, q in s.obs if l - q < a < r + q and t - q < d < b + q) + 100 * sum(1 for L, R, T, B in s.box_ if l < R and r > L and t < B and b > T)
    def draw(s):
        """文字を置いて、中身と、上下の使っている範囲を返す"""
        if hasattr(s, 'done'): return s.done
        out = []
        for t, (px, py), d, cls, far in sorted(s.L, key=lambda z: z[2] != 'c'):
            w, h = size(t)
            if d == 'c': c, bx, by = s._cost(px, py, w, h, -1), px, py
            else:
                C = []
                for q in [z * .5 for z in range(8, 2 * far)]:
                    for k in range(24):
                        a = k * math.pi / 12; ux, uy = math.cos(a), math.sin(a); e = min((w / 2) / abs(ux) if abs(ux) > 1e-6 else 1e9, (h / 2) / abs(uy) if abs(uy) > 1e-6 else 1e9)
                        bias = 0 if not d else 6 * (1 - (ux * d[0] + uy * d[1])); C.append((q + bias + (0 if k % 6 == 0 else 1.5), px + ux * (e + q), py + uy * (e + q)))
                C.sort(); c = 1e9
                for z, a, b in C:
                    k = s._cost(a, b, w, h)
                    if k < c: c, bx, by = k, a, b
                    if k == 0: break
            if c > 0: s.ng.append(f'図の文字が重なる：{t}（重なり {c}）')
            s.box_.append((bx - w / 2, bx + w / 2, by - h / 2 + 1, by + h / 2 - 1)); out.append(text(t, bx, by, cls))
        Y = [b for _, b, _ in s.obs] + [z for b in s.box_ for z in b[2:]] + s.ys or [0, s.H]; s.done = (''.join(s.back + s.mid + s.top + out), max(0, min(Y) - 6), min(s.H, max(Y) + 6)); return s.done
    def svg(s, a=None, b=None):
        """上下の余りは自動で切る。a・b … コマ送りで高さをそろえる時の上下"""
        t, y0, y1 = s.draw(); a, b = math.floor(y0 if a is None else a), math.ceil(y1 if b is None else b)
        return f'<svg class="kf kr" viewBox="0 {a} {s.W} {b - a}" width="{s.W}" height="{b - a}" role="img" aria-label="{html.escape(s.alt)}">' + t + '</svg>'

class Axes:
    def __init__(g, f, xr, yr, xl, yl, x0, y0, w, h, grid, xt, yt, O, arrow):
        g.f, g.xr, g.yr, g.B = f, xr, yr, (x0, y0, w, h); X0, Y0 = g.p(max(xr[0], 0) if xr[0] <= 0 <= xr[1] else xr[0], max(yr[0], 0) if yr[0] <= 0 <= yr[1] else yr[0]); g.X0, g.Y0 = X0, Y0
        if grid:
            gx, gy = grid; d = ''
            k = math.ceil(xr[0] / gx - 1e-9)
            while k * gx <= xr[1] + 1e-9: d += f'M{n1(g.p(k * gx, 0)[0])} {n1(y0)}V{n1(y0 + h)}'; k += 1
            k = math.ceil(yr[0] / gy - 1e-9)
            while k * gy <= yr[1] + 1e-9: d += f'M{n1(x0)} {n1(g.p(0, k * gy)[1])}H{n1(x0 + w)}'; k += 1
            f.back.append(f'<path class="kr-gr" d="{d}"/>')
        e = 9 if arrow else 0
        f.path([(x0, Y0), (x0 + w + e, Y0)], 'kf-ax'); f.path([(X0, y0 + h), (X0, y0 - e)], 'kf-ax')
        if arrow: f.head(x0 + w + e + 1, Y0, 1, 0, 'kr-v0', 5); f.head(X0, y0 - e - 1, 0, -1, 'kr-v0', 5)
        if xl: wx = size(xl)[0]; f.put(xl, min(x0 + w + e + 2 - wx / 2, 247 - wx / 2), Y0 + (29 if xt and Y0 >= y0 + h - 1 else 14))
        if yl: wy = size(yl)[0]; f.put(yl, max(wy / 2 + 3, min(X0, 247 - wy / 2)), y0 - e - 11)
        for v in xt:
            v, t = v if isinstance(v, tuple) else (v, f'${v}$'); a = g.p(v, 0)[0]; f.back.append(f'<path class="kf-ax" d="M{n1(a)} {n1(Y0 - 2.5)}V{n1(Y0 + 2.5)}"/>'); f.put(t, a, Y0 + 13) if t else None
        for v in yt:
            v, t = v if isinstance(v, tuple) else (v, f'${v}$'); b = g.p(0, v)[1]; f.back.append(f'<path class="kf-ax" d="M{n1(X0 - 2.5)} {n1(b)}H{n1(X0 + 2.5)}"/>'); f.put(t, X0 - 6 - size(t)[0] / 2, b) if t else None
        if O: f.put('$\\mathrm{O}$', X0 - 9, Y0 + (10 if Y0 >= y0 + h - 1 else 10))
    def p(g, x, y): x0, y0, w, h = g.B; return x0 + (x - g.xr[0]) / (g.xr[1] - g.xr[0]) * w, y0 + h - (y - g.yr[0]) / (g.yr[1] - g.yr[0]) * h
    def plot(g, F, a=None, b=None, c=1, n=120, dashed=False):
        """F … 関数か [(x, y), …]。範囲の外は切る"""
        P = F if isinstance(F, list) else [(a + (b - a) * i / n, F(a + (b - a) * i / n)) for i in range(n + 1)]; seg = []; e = 1e-9 * abs(g.yr[1] - g.yr[0])
        for q in P + [None]:
            if q and g.yr[0] - e <= q[1] <= g.yr[1] + e: seg.append(g.p(*q))
            else:
                if len(seg) > 1: g.f.path(seg, f'kf-c kr-c{c}' + (' kr-da' if dashed else ''))
                seg = []
        return g
    def area(g, F, a, b, n=60, base=0, cls='kr-soft'): g.f.fill([g.p(a, base)] + [g.p(a + (b - a) * i / n, F(a + (b - a) * i / n)) for i in range(n + 1)] + [g.p(b, base)], cls); return g
    def pt(g, x, y, t=None, drop=False, d=None):
        if drop: a, b = g.p(x, y); g.f.dash(a, b, a, g.Y0); g.f.dash(a, b, g.X0, b)
        g.f.dot(*g.p(x, y))
        if t: g.f.label(t, g.p(x, y), d)
        return g
    def label(g, t, x, y, d=None, cls=''): g.f.label(t, g.p(x, y), d, cls); return g
