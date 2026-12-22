"""画面に出す TeX の式そのものを読んで、機械で確かめる（書いた式と確かめた式がずれないように）。2026/12/22"""
import re, random
import sympy as sp
from sympy import S, Symbol, Rational, Interval, Union, Intersection, FiniteSet, oo, solveset, simplify

class NoParse(Exception): pass
REL = {'=': '=', '<': '<', '>': '>', '\\leqq': '<=', '\\geqq': '>=', '\\neq': '!='}
GREEK = ('alpha', 'beta', 'gamma', 'theta', 'omega', 'phi', 'lambda', 'mu', 'sigma')
FN = {'\\sin': sp.sin, '\\cos': sp.cos, '\\tan': sp.tan}
TOK = re.compile(r'\s+|\\left\||\\right\||\\(?:dfrac|frac|sqrt|times|cdot|div|pm|mp|leqq|geqq|neq|left|right|qquad|quad|mathrm|sin|cos|tan|log|pi|infty|circ|vec|overrightarrow|lvert|rvert|sum|int|lim|limits|to|displaystyle|' + '|'.join(GREEK) + r')(?![A-Za-z])|\\[{} ,;!]|\d+\.\d+|\d+|[A-Za-z]|[-+*/^_(){}\[\]=<>,&!]')

def lex(s):
    out, i = [], 0
    while i < len(s):
        m = TOK.match(s, i)
        if not m: raise NoParse('読めない字 ' + s[i:i + 6])
        t = m.group(); i = m.end()
        if t.isspace() or t in ('\\left', '\\right', '\\quad', '\\qquad', '\\ ', '\\,', '\\;', '\\!', '\\limits', '\\displaystyle', '&'): continue
        out.append({'\\{': '(', '\\}': ')', '[': '(', ']': ')', '\\cdot': '\\times', '\\left|': '\\lvert', '\\right|': '\\rvert'}.get(t, t))
    return out

START = {'(', '\\frac', '\\dfrac', '\\sqrt', '\\mathrm', '\\pi', '\\lvert', '\\log', '\\vec', '\\overrightarrow', '\\sum', '\\int', '\\lim', *FN, *('\\' + g for g in GREEK)}
class P:
    def __init__(s, toks, env, sign): s.t, s.i, s.env, s.sign, s.stop = toks, 0, env, sign, None
    def pk(s): return s.t[s.i] if s.i < len(s.t) else None
    def eat(s, x=None):
        t = s.pk()
        if t is None or (x and t != x): raise NoParse(f'{x} が無い')
        s.i += 1; return t
    def expr(s):
        v = s.term(first=True)
        while s.pk() in ('+', '-', '\\pm', '\\mp'):
            o = s.eat(); w = s.term()
            v = v + w if o == '+' or (o == '\\pm' and s.sign > 0) or (o == '\\mp' and s.sign < 0) else v - w
        return v
    def term(s, first=False):
        neg = 1
        while s.pk() in ('+', '-', '\\pm'):
            o = s.eat(); neg *= -1 if o == '-' or (o == '\\pm' and s.sign < 0) else 1
        v = s.power()
        while True:
            p = s.pk()
            if p == '\\times': s.eat(); v = v * s.power()
            elif p in ('\\div', '/'): s.eat(); v = v / s.power()
            elif p and (p in START or p[0].isalnum() or p == '{' and s.t[s.i:s.i + 3] == ['{', '}', '_']) and not (s.stop and s.t[s.i:s.i + 2] == ['d', s.stop]): v = v * s.power()
            else: return neg * v
    def power(s):
        if s.pk() == '-': s.eat(); return -s.power()
        b = s.atom()
        while s.pk() in ('^', '!'):
            if s.eat() == '!': b = sp.factorial(b); continue
            if s.pk() == '\\circ' or s.t[s.i:s.i + 3] == ['{', '\\circ', '}']: s.i += 1 if s.pk() != '{' else 3; b = b * sp.pi / 180; continue
            b = b ** s.sup()
        return b
    def sup(s):
        if s.pk() == '{': return s.group()
        return s.atom()
    def name(s):
        """添え字：_{…} か _x の、書いてあるとおりの字"""
        s.eat('_')
        if s.pk() != '{': return s.eat()
        s.eat(); o = ''
        while s.pk() != '}': o += s.eat()
        s.eat('}'); return o
    def arg(s):
        """sin・log の中身：かっこか、+−・関係・ほかの関数の前まで（2θ・x/2・60° など）"""
        v = s.power()
        while s.pk() and (s.pk() in ('\\frac', '\\dfrac', '\\pi', '\\sqrt') or s.pk()[0].isalnum() or s.pk()[1:] in GREEK): v = v * s.power()
        return v
    def group(s): s.eat('{'); v = s.expr(); s.eat('}'); return v
    def atom(s):
        t = s.eat()
        if t == '(': v = s.expr(); s.eat(')'); return v
        if t in ('\\frac', '\\dfrac'): a = s.group(); return a / s.group()
        if t == '\\sqrt': return sp.sqrt(s.group())
        if t[1:] in GREEK: t = t[1:]; return s.env.get(t, Symbol(t))
        if t == '\\pi': return sp.pi
        if t == '\\infty': return oo
        if t == '\\lvert': v = s.expr(); s.eat('\\rvert'); return sp.Abs(v)
        if t in FN:
            e = 1
            if s.pk() == '^': s.eat(); e = s.sup()
            return FN[t](s.arg()) ** e
        if t == '\\log':
            b = sp.E
            if s.pk() == '_': s.eat(); b = s.sup()
            return sp.log(s.arg()) / sp.log(b)
        if t in ('\\vec', '\\overrightarrow'):
            s.eat('{'); n = ''; d = 1
            while d:                                         # \\overrightarrow{\\mathrm{AB}}：かっこの深さを数えて、自分の分だけ食べる
                c = s.eat(); d += (c == '{') - (c == '}')
                if c not in ('{', '}', '\\mathrm'): n += c
            return s.env.get('vec_' + n, Symbol('vec_' + n, real=True))
        if t == '{' and s.pk() == '}':                       # {}_5\\mathrm{C}_2
            s.eat(); s.eat('_'); n = s.sup(); s.eat('\\mathrm'); s.eat('{'); k = s.eat(); s.eat('}'); s.eat('_'); r = s.sup()
            return {'C': sp.binomial, 'P': sp.ff, 'H': lambda n, r: sp.binomial(n + r - 1, r)}[k](n, r)
        if t == '\\sum':
            s.eat('_'); s.eat('{'); k = s.eat(); s.eat('='); a = s.expr(); s.eat('}'); s.eat('^'); b = s.sup(); return sp.summation(s.term(), (Symbol(k), a, b))
        if t == '\\int':
            s.eat('_'); a = s.sup(); s.eat('^'); b = s.sup(); d = [i for i in range(s.i, len(s.t) - 1) if s.t[i] == 'd']
            if not d: raise NoParse('dx が無い')
            old, s.stop = s.stop, s.t[d[0] + 1]; v = s.expr(); s.eat('d'); k = s.eat(); s.stop = old; return sp.integrate(v, (Symbol(k), a, b))
        if t == '\\lim':
            s.eat('_'); s.eat('{'); k = s.eat(); s.eat('\\to'); a = s.expr(); d = '+-'
            if s.pk() == '}': s.eat()
            return sp.limit(s.term(), Symbol(k), a, d) if a not in (oo, -oo) else sp.limit(s.term(), Symbol(k), a)
        if t == '\\mathrm':
            s.eat('{'); n = ''
            while s.pk() != '}': n += s.eat()
            s.eat('}'); return s.env.get(n, Symbol(n))
        if t[0].isdigit(): return Rational(t)
        if t.isalpha():
            if s.pk() == '_':                                # a_n・x_1。env の 'a_' に一般項（n の式）を書けば、a_{n+1} も計算する
                j = s.i; s.eat()
                if t + '_' in s.env:
                    k = s.sup(); return sp.sympify(s.env[t + '_']).subs(Symbol('n'), k)
                s.i = j; n = t + '_' + s.name(); return s.env.get(n, Symbol(n))
            if t == 'e' and 'e' not in s.env: return sp.E
            if t in 'fgFGh' and s.pk() == '(':
                s.eat(); v = s.expr(); s.eat(')')
                if t in s.env: return s.env[t].subs(Symbol('x'), v)
                return sp.Function(t)(v)
            return s.env.get(t, Symbol(t))
        raise NoParse('式でない ' + t)

def parse_expr(s, env, sign=1):
    p = P(lex(s), env, sign); v = p.expr()
    if p.pk() is not None: raise NoParse('余り ' + str(p.t[p.i:]))
    return v

def split_top(t, seps):
    out, cur, d, ops = [], [], 0, []
    for x in t:
        if x in '({' and len(x) == 1: d += 1
        if x in ')}' and len(x) == 1: d -= 1
        if d == 0 and x in seps: out.append(cur); ops.append(x); cur = []
        else: cur.append(x)
    return out + [cur], ops

def statement(tex, env):
    """'x<0,\\ 2<x' → [[(左, 記号, 右)…]…]（外側は「または」、内側は「かつ」）"""
    t = lex(tex); alts = []; parts, _ = split_top(t, (',',)); last = None
    for part in parts:
        es, ops = split_top(part, REL)
        if not ops:                                    # 'x=1, 4' の 4
            if last is None: raise NoParse('関係の記号が無い')
            es, ops = [last[0], es[0]], [last[1]]
        elif len(ops) == 1: last = (es[0], ops[0])
        for sign in (1, -1) if '\\pm' in part else (1,):
            vs = []
            for e in es:
                p = P(e, env, sign); vs.append(p.expr())
                if p.pk() is not None: raise NoParse('余り')
            alts.append([(vs[i], REL[ops[i]], vs[i + 1]) for i in range(len(ops))])
    return alts

POS = set()   # 正と決まっている文字の名前（Q の env の '>0'）
def zero(e):
    """いつも 0 か。展開して 0 でなければ、でたらめな数を5回入れて30けたで見る（1回でも 0 でなければ、ちがう式）"""
    e = sp.expand(e)
    if e == 0: return True
    fs, rnd = sorted(e.free_symbols, key=str), random.Random(7); got = 0
    for _ in range(12):
        sub = {f: Rational(rnd.randint(1, 60), rnd.choice((7, 11, 13))) * (1 if f.name in POS or rnd.random() < .5 else -1) for f in fs}
        try: v = complex(sp.N(e.subs(sub), 30, chop=False)); r = abs(sp.N(e.subs(sub), 30))
        except Exception: continue
        if v != v or not r.is_number: continue
        if r > sp.Float('1e-18'): return False
        got += 1
        if got == (5 if fs else 1): return True
    return simplify(e) == 0
def holds(r):
    a, o, b = r
    if o == '=': return zero(a - b)
    d = simplify(a - b)
    if d.free_symbols: return False
    return bool({'<': d < 0, '>': d > 0, '<=': d <= 0, '>=': d >= 0, '!=': d != 0}[o])
def always(alts): return any(all(holds(r) for r in a) for a in alts)
def numeric(alts): return not any((r[0] - r[2]).free_symbols or r[0].atoms(sp.Function) & r[0].atoms(sp.core.function.AppliedUndef) for a in alts for r in a)

def solset(alts, var, sub):
    out = S.EmptySet
    for a in alts:
        k = S.Reals
        for l, o, r in a:
            e = sp.expand((l - r).subs(sub))
            if not e.has(var):
                ok = holds((e, o, S.Zero)); k = k if ok else S.EmptySet; continue
            k = Intersection(k, solveset({'=': sp.Eq(e, 0), '<': e < 0, '>': e > 0, '<=': e <= 0, '>=': e >= 0, '!=': sp.Ne(e, 0)}[o], var, S.Reals))
        out = Union(out, k)
    return sp.simplify(out) if out not in (S.EmptySet, S.Reals) else out
def same(A, B, var, par):
    import itertools
    syms = sorted({s for q in (A, B) for a in q for r in a for s in (r[0] - r[2]).free_symbols} - {var}, key=str)
    vals = [[sp.sympify(v) for v in par.get(str(s), ['-3', '-1', '1/2', '2', '5'])] for s in syms]
    return all(solset(A, var, dict(zip(syms, c))) == solset(B, var, dict(zip(syms, c))) for c in itertools.product(*vals))

def check_eq(lines, env, var=None, mode='auto', par=None):
    """1行ずつ確かめる。戻り値：[(行, 'ok'/'given'/'NG', 理由)]"""
    out, prev, rhs = [], None, None
    for ln in lines:
        if ln.startswith('>'): continue
        ln = re.sub(r'\s*#.*$', '', ln).strip()
        try:
            if ln.startswith('&'):
                t = lex(ln)
                if t[0] != '=': raise NoParse('= で始まらない')
                vs = []
                for sign in (1, -1) if '\\pm' in t else (1,):
                    p = P(t[1:], env, sign); vs.append(p.expr())
                    if p.pk() is not None: raise NoParse('余り')
                ok = rhs is not None and all(any(zero(a - b) for b in rhs) for a in vs) and all(any(zero(a - b) for b in vs) for a in rhs)
                out.append((ln, 'ok' if ok else 'NG', '前の行の右辺と等しい')); rhs = vs; continue
            st = statement(ln, env); rhs = [a[-1][2] for a in st]
            if mode == 'given': out.append((ln, 'given', 'おいた式')); prev = st; continue
            if always(st): out.append((ln, 'ok', '左辺と右辺が等しい')); continue
            if mode in ('id', 'at'): out.append((ln, 'NG', '成り立たない')); continue
            if prev is None: out.append((ln, 'given', '始めの式')); prev = st; continue
            syms = {s for q in (prev, st) for a in q for r in a for s in (r[0] - r[2]).free_symbols}
            v = sp.Symbol(var) if var else (syms.pop() if len(syms) == 1 else sp.Symbol('x'))
            ok = same(prev, st, v, par or {}); out.append((ln, 'ok' if ok else 'NG', f'{v} の解が、前の式と同じ')); prev = st
        except (NoParse, TypeError, NotImplementedError) as e: out.append((ln, 'NG', '読めない：' + str(e)))
    return out
