r"""理科の式を、画面に出す TeX のまま読んで確かめる。2026/12/22
  \un{m/s^2} … 単位（数の後ろ）　\ce{2H2 + O2 -> 2H2O} … 化学式・反応式（原子と電気の数が合うかも見る）　\num … なし（数はそのまま書く）
式は、文字に値を入れて1行ずつ計算する：= はぴったり同じ・\fallingdotseq（≒）は書いた桁に丸めて同じ。env は {'v_0': '2.0 m/s', 'a': '9.8/6 m/s^2'} の形"""
import re, math
import pint
U = pint.UnitRegistry(); U.define('percent = 0.01 = %'); U.define('molar_M = mol / L'); U.define('unit_1 = []'); U.define('kaiten = []')
UN = {'Ω': 'ohm', '%': 'percent', '℃': 'delta_degC', 'K': 'kelvin', 'L': 'liter', 'mL': 'milliliter', 'g': 'gram', 'kg': 'kilogram', 'cal': 'calorie', 'N': 'newton', 'J': 'joule', 'W': 'watt', 'kW': 'kilowatt', 'V': 'volt', 'A': 'ampere', 'mA': 'milliampere', 'C': 'coulomb', 'Hz': 'hertz', 'Pa': 'pascal', 'hPa': 'hectopascal', 'kPa': 'kilopascal', 's': 'second', 'min': 'minute', 'h': 'hour', 'kJ': 'kilojoule', 'kWh': 'kilowatt_hour', 'MJ': 'megajoule', 'm': 'meter', 'cm': 'centimeter', 'mm': 'millimeter', 'nm': 'nanometer', 'μm': 'micrometer', 'km': 'kilometer', 'mol': 'mole', 'mmol': 'millimole', '回': 'kaiten', '個': 'unit_1', 'T': 'tesla', 'Wb': 'weber', 'F': 'farad', 'μF': 'microfarad', 'pF': 'picofarad', 'H': 'henry', 'eV': 'electron_volt', 'MeV': 'megaelectron_volt', 'keV': 'kiloelectron_volt', 'u': 'atomic_mass_constant', 'rad': 'radian', 'atm': 'atm', 'kΩ': 'kiloohm', '分': 'minute', '秒': 'second', '時間': 'hour', '年': 'year', '日': 'day', 'bp': 'unit_1', '塩基対': 'unit_1', 'dB': 'unit_1', 'mg': 'milligram', 'μL': 'microliter', 't': 'metric_ton', 'ms': 'millisecond', 'm²': 'meter**2'}

class NG(Exception): pass
def unit(s):
    """'m/s^2'・'g/mol'・'J/(g·K)'・'N·s' → pint の単位"""
    if s in ('', '1'): return U.dimensionless
    if s.startswith('/'): s = '個' + s                       # \un{/mol}
    t = s.replace('・', '·').replace('⋅', '·').replace('\\cdot', '·').replace(' ', ''); out = ''; 
    for m in re.finditer(r'\^\{?(-?\d+)\}?|([()/·])|([^\d()/·^{}]+)', t):
        if m[1]: out += '**(' + m[1] + ')'
        elif m[2]: out += '*' if m[2] == '·' else m[2]
        else:
            if m[3] not in UN: raise NG('知らない単位 ' + m[3])
            out += UN[m[3]]
    return U.parse_units(out) if out else U.dimensionless

# ---------- 化学式 ----------
EL = set('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pt Au Hg Tl Pb Bi Po At Rn Fr Ra U Th W Os Ir Eu Np Pu Am'.split())
STATE = re.compile(r'\((気|液|固|aq)\)$|（(気|液|固|aq)）$')
def formula(s):
    """'SO4^2-' → (原子の数, 電気)。'^{14}_{6}C'（核種）は原子だけ"""
    s = STATE.sub('', s.strip()); s = re.sub(r'^(\^\{?\d+\}?)?(_\{?-?\d+\}?)?', '', s); q = 0
    if s in ('e-', 'e^-'): return {}, -1
    m = re.search(r'\^(\d*)([+-])$', s) or re.search(r'()([+-])$', s)
    if m: q = int(m[1] or 1) * (1 if m[2] == '+' else -1); s = s[:m.start()]
    tot = {}
    for part in s.split('・'):
        mm = re.match(r'(\d+)(?=[A-Z(\[])', part); k0 = int(mm[1]) if mm else 1; part = part[mm.end():] if mm else part; st = [{}]
        i = 0
        while i < len(part):
            m = re.match(r'([A-Z][a-z]?)(\d*)|([(\[])|([)\]])(\d*)', part[i:])
            if not m: raise NG('化学式が読めない ' + s)
            if m[1]:
                if m[1] not in EL: raise NG('知らない元素 ' + m[1])
                st[-1][m[1]] = st[-1].get(m[1], 0) + int(m[2] or 1)
            elif m[3]: st.append({})
            else:
                t = st.pop()
                for a, n in t.items(): st[-1][a] = st[-1].get(a, 0) + n * int(m[5] or 1)
            i += m.end()
        for a, n in st[0].items(): tot[a] = tot.get(a, 0) + n * k0
    return tot, q
ARROW = re.compile(r'\s*(<=>|->)\s*')
def ce_tex(s, parts=False):
    def one(t):
        t = t.strip(); m = re.match(r'(\d+|\d+/\d+)\s*(?=[A-Z(\[e^_])', t); k = m[1] if m else ''; t = t[m.end():] if m else t
        st = ''; z = STATE.search(t)
        if z: st = r'\text{（' + (z[1] or z[2]) + '）}'; t = t[:z.start()]
        if '/' in k: a, b = k.split('/'); k = r'\frac{' + a + '}{' + b + '}'
        nu = re.match(r'(\^\{?\d+\}?)?(_\{?-?\d+\}?)?', t); pre = nu.group(); t = t[nu.end():]
        if nu[1] and nu[2]: pre = nu[1] + r'_{\rule{0em}{.7em}' + nu[2].strip('_{}') + '}'   # 上下の数が重ならないよう、下の数の上に少し間をあける
        t = re.sub(r'\^(\d*)([+-])$', lambda m: '^{%s%s}' % (m[1], m[2]), t) if '^' in t else re.sub(r'([+-])$', r'^{\1}', t)
        body, _, sup = t.partition('^'); body = '・'.join(re.sub(r'(?<=[A-Za-z)\]])(\d+)', r'_{\1}', p) for p in body.split('・')).replace('・', r'\cdot ')
        return (k + r'\,' if k else '') + (r'{}' + pre if pre else '') + r'\mathrm{' + body + ('^' + sup if sup else '') + '}' + st
    sides = ARROW.split(s); out = []
    for i, x in enumerate(sides):
        if i % 2: out.append({'->': r'\longrightarrow ', '<=>': r'\rightleftarrows '}[x])
        else: out.append(' + '.join(one(t) for t in re.split(r'\s+\+\s+', x.strip())))
    if parts: return [out[0]] + [out[i] + out[i + 1] for i in range(1, len(out), 2)]
    return ''.join(out)
def balance(s):
    """反応式の左右の原子と電気。合わなければ NG。式だけなら読めるかだけ"""
    sides = [x for i, x in enumerate(ARROW.split(s)) if i % 2 == 0]; T = []
    for x in sides:
        tot = {}; q = 0
        for t in re.split(r'\s+\+\s+', x.strip()):
            t = t.strip(); m = re.match(r'(\d+/\d+|\d+)\s*(?=[A-Z(\[e])', t); k = eval(m[1]) if m else 1; t = t[m.end():] if m else t
            f, c = formula(t); q += k * c
            for a, n in f.items(): tot[a] = tot.get(a, 0) + k * n
        T.append((tot, q))
    for a in T[1:]:
        if a != T[0]: raise NG(f'左右が合わない {s}：{T[0]} と {a}')
    return len(sides) > 1

# ---------- 画面に出す TeX へ ----------
def un_tex(s): return r'\ \mathrm{' + s.replace('・', '·').replace('·', r'\!\cdot\!').replace('Ω', r'\Omega ').replace('℃', r'\text{℃}').replace('μ', r'\text{μ}').replace('%', r'\%').replace('Ω', r'\Omega ') + '}'
def _brace(s, i):
    d = 0
    for j in range(i, len(s)):
        d += {'{': 1, '}': -1}.get(s[j], 0)
        if d == 0: return j
    raise NG('かっこが閉じていない ' + s)
def macro(s, name, fn):
    while (i := s.find('\\' + name + '{')) >= 0:
        a = i + len(name) + 1; j = _brace(s, a); s = s[:i] + fn(s[a + 1:j]) + s[j + 1:]
    return s
def show(s):
    t = macro(macro(s, 'ce', ce_tex), 'un', un_tex); t = re.sub(r'(?<=[A-Za-z])(_(?:\{[^{}]*\}|[0-9A-Za-z]))(?=\^)', r'\1{}', t); return t[2:] if s.startswith('\\un{') else t   # 単位だけの時は、前に空きを入れない
def showtext(t):
    return re.sub(r'\$([^$]*)\$', lambda m: '$' + show(m[1]) + '$', t)

# ---------- 式の計算 ----------
TOK = re.compile(r'\s+|\\un\{|\\ce\{|\\(?:text|mathrm)\{[^{}]*\}|\\[A-Za-z]+|\\[ ,;!%{}]|\d+\.\d+|\d+|[A-Za-z]|[-+*/^_(){}=<>,&|\[\]′\']')
GREEK = set('alpha beta gamma delta theta lambda mu nu rho sigma phi varphi omega Delta Omega eta pi varepsilon epsilon Phi'.split())
RELS = {'=': '=', '\\fallingdotseq': '~', '\\approx': '~', '<': '<', '>': '>', '\\leqq': '<=', '\\geqq': '>=', '\\neq': '!='}
def lex(s):
    out, i = [], 0
    while i < len(s):
        m = TOK.match(s, i)
        if not m: raise NG('読めない字 ' + s[i:i + 8])
        t = m.group()
        if t in ('\\un{', '\\ce{'): j = _brace(s, m.end() - 1); out.append((t[1:3], s[m.end():j])); i = j + 1; continue
        i = m.end()
        if t.isspace() or t in ('\\left', '\\right', '\\quad', '\\ ', '\\,', '\\;', '\\!', '&', '\\displaystyle', '|'): continue
        out.append({'\\{': '(', '\\}': ')', '[': '(', ']': ')', '\\cdot': '\\times', '\\dfrac': '\\frac', '\\tfrac': '\\frac'}.get(t, t))
    return out
class P:
    def __init__(s, t, env): s.t, s.i, s.env, s.lit, s.unit = t, 0, env, None, None
    def pk(s): return s.t[s.i] if s.i < len(s.t) else None
    def eat(s, x=None):
        t = s.pk()
        if t is None or (x and t != x): raise NG(f'{x} が無い')
        s.i += 1; return t
    def expr(s):
        v = s.term()
        while s.pk() in ('+', '-'): v = v + s.term() if s.eat() == '+' else v - s.term()
        return v
    def term(s):
        n = 1
        while s.pk() in ('+', '-'): n *= -1 if s.eat() == '-' else 1
        v = s.power()
        while True:
            p = s.pk()
            if p == '\\times': s.eat(); v = v * s.power()
            elif p in ('\\div', '/'): s.eat(); v = v / s.power()
            elif isinstance(p, tuple) and p[0] == 'un': s.eat(); s.unit = p[1]
            elif isinstance(p, tuple) or p and (p in ('(', '\\frac', '\\sqrt', '\\sin', '\\cos', '\\tan') or p[0].isalpha() or p[0].isdigit() or p[1:] in GREEK or p.startswith(('\\mathrm', '\\text'))): v = v * s.power()
            else: return n * v
    def power(s):
        if s.pk() == '-': s.eat(); return -s.power()
        b = s.atom()
        if s.pk() == '^':
            s.eat()
            if s.pk() == '\\circ': s.eat(); return b
            if s.pk() == '{':
                s.eat()
                if s.pk() == '\\circ': s.eat(); s.eat('}'); return b
                e = s.expr(); s.eat('}')
            else: e = s.atom()
            b = b ** e
        return b
    def group(s): s.eat('{'); v = s.expr(); s.eat('}'); return v
    def atom(s):
        t = s.eat()
        if isinstance(t, tuple):
            if t[0] == 'ce' and t[1] in s.env: return s.env[t[1]]
            raise NG('値の無い物 ' + str(t))
        if t == '(': v = s.expr(); s.eat(')'); return v
        if t == '\\frac': a = s.group(); return a / s.group()
        if t == '\\sqrt': return s.group() ** 0.5
        if t in ('\\sin', '\\cos', '\\tan'): v = s.power(); return getattr(math, t[1:])(math.radians(float(v)))
        if t == '\\pi' and 'pi' not in s.env: return math.pi
        if t[0].isdigit(): return float(t)
        nm = t[1:] if t[1:] in GREEK else re.sub(r'^\\(mathrm|text)\{(.*)\}$', r'\2', t) if t.startswith('\\') else t
        if t == '\\Delta' and s.pk(): nm = 'Δ' + s.eat()
        while s.pk() in ('_', "'", '′'):
            if s.eat() != '_': nm += "'"; continue
            if s.pk() == '{':
                s.eat(); x = ''
                while s.pk() != '}': x += str(s.eat())
                s.eat(); nm += '_' + re.sub(r'^\\(mathrm|text)\{(.*)\}$', r'\2', x)
            else: nm += '_' + re.sub(r'^\\(mathrm|text)\{(.*)\}$', r'\2', s.eat())
        if nm in s.env: return s.env[nm]
        raise NG('値の無い文字 ' + nm)
def ev(toks, env):
    p = P(toks, env); v = p.expr()
    if p.pk() is not None: raise NG('余り ' + str(p.t[p.i:]))
    return v, p.unit
def ends(toks):
    """書いた数の、いちばん下の位の半分。'6.0×10^{23}' → 0.05×10^23。数だけでなければ None"""
    t = [x for x in toks if not isinstance(x, tuple)]
    if t and t[0] == '-': t = t[1:]
    if not t or not re.fullmatch(r'\d+(\.\d+)?', str(t[0])): return None
    d = 10.0 ** -(len(t[0].split('.')[1]) if '.' in t[0] else 0) / 2; r = ''.join(t[1:])
    if not r: return d
    m = re.fullmatch(r'\\times10(?:\^(?:\{(-?\d+)\}|(\d)))?', r); return d * 10.0 ** int(m[1] or m[2] or 1) if m else None
def close(a, o, b, tol=None):
    a, b = float(a), float(b); z = max(abs(a), abs(b), 1e-300)
    if o == '=': return abs(a - b) <= 1e-9 * z or (a == 0 or b == 0) and z < 1e-11      # 0 = … の行は、小数の計算の誤差だけ許す
    if o == '~': return abs(a - b) <= (tol * (1 + 1e-9) if tol else .011 * z) and True
    return {'<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b, '!=': a != b}[o]
def mkenv(e):
    """{'a': '9.8/6 m/s^2'} → 数の表と、単位つきの表"""
    n, q = {}, {}
    for k, s in (e or {}).items():
        a, _, u = str(s).partition(' '); v = float(eval(a, {'sqrt': math.sqrt, 'pi': math.pi, 'sin': lambda d: math.sin(math.radians(d)), 'cos': lambda d: math.cos(math.radians(d)), 'tan': lambda d: math.tan(math.radians(d))})); n[k] = v; q[k] = U.Quantity(v, unit(u)) if u else v
    return n, q
def split(toks):
    out, cur, ops, d = [], [], [], 0
    for x in toks:
        if x in ('(', '{'): d += 1
        if x in (')', '}'): d -= 1
        if d == 0 and isinstance(x, str) and x in RELS: out.append(cur); ops.append(RELS[x]); cur = []
        else: cur.append(x)
    return out + [cur], ops
def chain(parts, ops, env, q, first=None, soft=False):
    """a=b=c… を左から。first … 前の行から続く値。戻り値：最後の (値, 単位の合う量)"""
    bad = []; prev = first; pu = None
    for i, t in enumerate(parts):
        if not t:
            if i == 0 and first is not None: continue
            raise NG('空の辺')
        v, u = ev(t, env); Q = None
        try: Q = ev(t, q)[0]; Q = Q if hasattr(Q, 'to') and u is None else None
        except NG: pass
        except pint.DimensionalityError as e:
            if not any(isinstance(z, str) and z[0].isdigit() for z in t): raise NG('単位が足し引きできない ' + str(e))   # 数だけの項がまざる行は、値だけを見る
        if prev is not None:
            o = ops[i - 1]
            if u and pu and u != pu:
                try: f = U.Quantity(1.0, unit(pu)).to(unit(u)).magnitude
                except pint.DimensionalityError: f = 1
                if f != 1: prev = (prev[0] * f, prev[1])
            if soft and o == '=' and len(parts[0]) < 6 and ends(t): o = '~'      # 文の中の 'a=3.9' は、丸めた答えとして書いてよい
            if not close(prev[0], o, v, ends(t) if o == '~' else None): bad.append(f'{prev[0]:.6g} {o} {v:.6g} が合わない')
            W = Q if Q is not None else prev[1]
            if u and prev[1] is not None:
                try:
                    w = float(prev[1].to(unit(u)).magnitude); same = o in '=~'
                    if same and not close(w, '~', v, max(ends(t) or 0, abs(v) * 1e-9) * (1 if o == '~' else 1)): bad.append(f'単位まで計算すると {w:.6g} {u}。書いた数は {v:.6g} {u}')
                except pint.DimensionalityError: bad.append(f'単位がちがう：式からは {prev[1].units:~}、書いたのは {u}')
        prev = (v, Q if Q is not None else prev[1] if prev else None); pu = u
    return prev, bad
def check_lines(lines, env):
    """EQ の行。'左辺&=右辺'・'&=右辺'・'>何をしたか'。戻り値 [(行, ok, 理由)]"""
    n, q = env[:2]; out = []; prev = None
    for ln in lines:
        if ln.startswith('>'): continue
        s = re.sub(r'\s*#\S+$', '', ln)
        if '\\ce{' in s and '->' in s: continue
        try:
            t = lex(s); parts, ops = split(t)
            if not ops: raise NG('= が無い')
            prev, bad = chain(parts, ops, n, q, prev if not parts[0] else None); out.append((ln, not bad, '・'.join(bad)))
        except (NG, ZeroDivisionError, OverflowError, TypeError, AttributeError) as e: out.append((ln, False, '読めない：' + str(e)))
    return out
def check_inline(s, env):
    """文の中の式。True 正しい・None 値の無い文字がある（人が見る）・文 まちがい"""
    n, q = env[:2]
    for m in re.finditer(r'\\ce\{', s): balance(s[m.end():_brace(s, m.end() - 1)])
    for m in re.finditer(r'\\un\{', s): unit(s[m.end():_brace(s, m.end() - 1)])
    if not any(r in s for r in RELS): return None
    try: parts, ops = split(lex(s))
    except NG as e: return None
    if not ops or not all(parts): return None
    try: _, bad = chain(parts, ops, n, q, soft=len(ops) == 1 and not str(parts[0][0])[0].isdigit())
    except (NG, TypeError, ZeroDivisionError, OverflowError, AttributeError): return None
    return '・'.join(bad) if bad else True
