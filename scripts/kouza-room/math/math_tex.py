"""画面に出す TeX の式そのものを読んで、機械で確かめる（書いた式と確かめた式がずれないように）。2026/12/22"""
import re
import sympy as sp
from sympy import S, Symbol, Rational, Interval, Union, Intersection, FiniteSet, oo, solveset, simplify

class NoParse(Exception): pass
REL = {'=': '=', '<': '<', '>': '>', '\\leqq': '<=', '\\geqq': '>=', '\\neq': '!='}
TOK = re.compile(r'\s+|\\(?:dfrac|frac|sqrt|times|cdot|div|pm|leqq|geqq|neq|left|right|quad|mathrm|alpha|beta)|\\[{} ,]|\d+\.\d+|\d+|[A-Za-z]|[-+*/^(){}=<>,&]')

def lex(s):
    out, i = [], 0
    while i < len(s):
        m = TOK.match(s, i)
        if not m: raise NoParse('読めない字 ' + s[i:i + 6])
        t = m.group(); i = m.end()
        if t.isspace() or t in ('\\left', '\\right', '\\quad', '\\ ', '\\,', '&'): continue
        out.append({'\\{': '(', '\\}': ')', '\\cdot': '\\times'}.get(t, t))
    return out

class P:
    def __init__(s, toks, env, sign): s.t, s.i, s.env, s.sign = toks, 0, env, sign
    def pk(s): return s.t[s.i] if s.i < len(s.t) else None
    def eat(s, x=None):
        t = s.pk()
        if t is None or (x and t != x): raise NoParse(f'{x} が無い')
        s.i += 1; return t
    def expr(s):
        v = s.term(first=True)
        while s.pk() in ('+', '-', '\\pm'):
            o = s.eat(); w = s.term()
            v = v + w if o == '+' or (o == '\\pm' and s.sign > 0) else v - w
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
            elif p and (p in ('(', '\\frac', '\\dfrac', '\\sqrt', '\\mathrm', '\\alpha', '\\beta') or p[0].isalnum()): v = v * s.power()
            else: return neg * v
    def power(s):
        if s.pk() == '-': s.eat(); return -s.power()
        b = s.atom()
        if s.pk() == '^':
            s.eat()
            if s.pk() == '{': s.eat(); e = s.expr(); s.eat('}')
            else: e = s.atom()
            b = b ** e
        return b
    def group(s): s.eat('{'); v = s.expr(); s.eat('}'); return v
    def atom(s):
        t = s.eat()
        if t == '(': v = s.expr(); s.eat(')'); return v
        if t in ('\\frac', '\\dfrac'): a = s.group(); return a / s.group()
        if t == '\\sqrt': return sp.sqrt(s.group())
        if t in ('\\alpha', '\\beta'): return Symbol(t[1:])
        if t == '\\mathrm':
            s.eat('{'); n = ''
            while s.pk() != '}': n += s.eat()
            s.eat('}'); return Symbol(n)
        if t[0].isdigit(): return Rational(t)
        if t.isalpha():
            if t in 'fg' and s.pk() == '(':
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

def zero(e): 
    e = sp.expand(e)
    return e == 0 or simplify(e) == 0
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
