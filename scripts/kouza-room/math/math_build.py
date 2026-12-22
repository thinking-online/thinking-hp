"""
原稿（リポジトリの外の Python のファイル）→ 確かめ → 部屋の形（index.json・0/unit.json）。2026/12/22
使い方：python3 math_build.py 出す所 単元の名前 分け方 原稿.py[:リストの名前] …
  1つでも合わなければ、何も書かずに止まる。できた物は有料の中身。このリポジトリ（公開）に入れない。
確かめる事：TeX の式の変形（1行ずつ前の行と等しいか・解が同じか）・文の中の式・答えの箱・facts・図（線と点が式と合うか）・文の切れ目
"""
import sys, os, json, re, importlib.util, multiprocessing
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sympy as sp, budoux
from janome.tokenizer import Tokenizer
import itertools, math as pymath
import math_tex as X, math_fig as F, math_fig2 as F2
from math_src import Node

ZW, BP = '\u200b', budoux.load_default_japanese_parser()
TK = Tokenizer()
ONE = ('太い線', '細い線', '小さい順', '大きい順', '上に凸', '下に凸', 'という', 'そのまま', '平行移動', '対称移動', '平方完成', '因数分解', '場合分け', '二次関数', '二次方程式', '二次不等式', '連立不等式', '連立方程式', '実数解', '共有点', '最大値', '最小値', '解の公式', '判別式', '1つ', '2つ', '3つ', '一の位', '十の位', '百の位', '千の位', '積の法則', '和の法則', '樹形図', '場合の数', '組合せ', '余事象', '条件付き確率', '期待値', '外接円', '内接円', '正弦定理', '余弦定理', '加法定理', '2倍角', '公約数', '公倍数', '互除法', '標準偏差', '相関係数', '四分位数', '必要条件', '十分条件', '真理集合', '数学的帰納法', '漸化式', '等差数列', '等比数列', '接線', '定積分', '増減表', '内積', '割る式', '割られる式', '恒等式', '剰余の定理', '因数定理', '二項定理', '部分分数', '虚数解', '重解', '法線', '極大値', '極小値', '不定積分', '導関数', '微分係数', '底の変換', '常用対数', '階差数列', '部分和', '無限級数', '置換積分', '部分積分', '変曲点', '漸近線', '位置ベクトル', '極形式', '極座標', '媒介変数', '焦点', '準線', '確率変数', '正規分布', '信頼区間', '帰無仮説', '有意水準')   # 途中で折らない言葉（足してよい）
CIR = '①②③④⑤⑥'
stat = dict(eq=0, hand=0, given=0, inline=0, skip=0, fact=0, fig=0, ans=0); bad = []; looklist = []

SEGS = []
def em(t):   # だいたいの幅（文字いくつ分か）
    w = 0
    for i, p in enumerate(re.split(r'\$', t)):
        if i % 2:
            q = re.sub(r'\\d?frac\{([^{}]*)\}\{([^{}]*)\}', r'\1', p); q = re.sub(r'\\(quad|times|leqq|geqq|neq|pm)', 'xx', q); q = re.sub(r'\\[a-z]+|[{}^\\ ]', '', q); w += len(q) * .62
        else: w += sum(.55 if ord(c) < 256 else 1 for c in p)
    return w
def emc(t):   # 選択肢を横に並べるか縦にするかを決める幅。sin・log・θ なども数える（em は文の折り方に使っていて、変えると今ある単元の折り目が全部動くので分ける）
    return em(re.sub(r'\\(sin|cos|tan|log|lim)(?![a-z])', 'xxx', re.sub(r'\\(sqrt|vec|alpha|beta|gamma|theta|omega|pi|infty|cdot|div|to)(?![a-z])', 'x', t)))
def seg(t, lim=14.5):
    """文を、途中で折ってはいけない固まり（文節）に切る。数式は1つの固まり。最後の行に短い言葉だけが残らないように、終わりの固まりをくっつける"""
    ms = []; s = re.sub(r'\$[^$]*\$', lambda m: ms.append(m.group()) or 'Ｘ', t); bold = False; s2 = ''; flags = []
    for p in re.split(r'(\*\*)', s):
        if p == '**': bold = not bold; continue
        s2 += p; flags += [bold] * len(p)
    if bold: bad.append('** が閉じていない：' + t[:20])
    # 折ってよい所：文節の切れ目（BudouX）のうち、言葉の切れ目（形態素）でもあり、助詞・助動詞・付け足し（する・なる など）の前でない所。
    # それに、読点・句点の後ろと、助詞の後ろの数式の前を足す。言葉の途中では絶対に折らない
    cut, p = set(), 0
    for c in (BP.parse(s2) if s2 else []): p += len(c); cut.add(p)
    word, p = set(), 0
    for tk in TK.tokenize(s2):
        ps = tk.part_of_speech.split(',')
        if tk.surface[0] == 'Ｘ' or not (ps[0] in ('助詞', '助動詞') or ps[0] in ('名詞', '動詞', '形容詞') and ps[1] in ('接尾', '非自立') or ps[0] == '記号' and tk.surface[0] not in '「『（①②③④⑤⑥→／・'): word.add(p)
        p += len(tk.surface)
    cut &= word
    cut |= {m.end() for m in re.finditer(r'[、。]|[はがをにでとのもへば] ?(?=Ｘ)|→　?', s2)}
    cut = {q for q in cut if q in word or q == len(s2) or s2[q] in 'Ｘ　 '}
    cut -= {m.start() for m in re.finditer(r'(?<=[とにをくがは])(いう|いい|いえ|して|しま|する|した|なる|なり|なっ)', s2)}
    cut -= {m.start() + i for w in ONE for m in re.finditer(w, s2) for i in range(1, len(w))}
    NO_HEAD, NO_TAIL = r'[、。，．・）」』】！？…%％ぁぃぅぇぉっゃゅょー]', r'[（「『【　]$'
    cut = {q for q in cut if 0 < q < len(s2) and not re.match(NO_HEAD, s2[q]) and not re.search(NO_TAIL, s2[:q]) and not (re.search(r'[\dＸ]$', s2[:q]) and re.match(r'(個|円|回|つ|本|点(?!線)|通|か所|倍|乗)', s2[q:]))}
    B = [0] + sorted(cut) + [len(s2)]; out = [s2[x:y] for x, y in zip(B, B[1:])]
    for i in range(1, len(out)):   # 行の頭に全角の空きを置かない
        n = len(out[i]) - len(out[i].lstrip('　 ')); out[i - 1] += out[i][:n]; out[i] = out[i][n:]
    out = [c for c in out if c]
    # 1〜2文字だけの固まりは、次（無ければ前）とくっつける
    i = 0
    while i < len(out):
        if len(out) > 1 and len(out[i]) <= 2 and 'Ｘ' not in out[i] and not re.search(r'[、。]$', out[i]):
            if i + 1 < len(out): out[i] += out.pop(i + 1)
            else: out[i - 1] += out.pop(i)
        else: i += 1
    R, k, j = [], 0, 0
    for c in out:
        b = ''; on = False
        for ch in c:
            f = flags[k]; k += 1
            if f != on: b += '\x02' if on else '\x01'; on = f
            if ch == 'Ｘ': b += ms[j]; j += 1
            else: b += ch
        if on: b += '\x02'
        R.append(b)
    # 句点ごとの終わりではなく、段落の終わりだけ：最後の固まりが6文字より短ければ、前とくっつける
    clean = lambda q: re.sub('[\x01\x02]', '', q)
    while len(R) > 1 and em(clean(R[-1])) < 6 and em(clean(R[-1])) + em(clean(R[-2])) <= lim: z = R.pop(); R[-1] += z
    for q in R:
        if em(clean(q)) > 15.5: bad.append(f'折れない固まりが長い（{em(clean(q)):.0f}文字分）：{clean(q)}')
    SEGS.append('｜'.join(clean(q) for q in R)); return ZW.join(R)

def inline(t, env, where, miss=False):
    """文の中の式：等号・不等号がある物のうち、文字の残らない物は正しいはず。文字が残る物は左右が等しければ数える"""
    for m in re.finditer(r'\$([^$]*)\$', t):
        s = m[1]
        if not re.search(r'=|<|>|\\leqq|\\geqq', s) or re.search(r'cdots|quad\)|boxed', s): continue
        try: st = X.statement(s, env)
        except (X.NoParse, TypeError): looklist.append((where, s)); stat['skip'] += 1; continue
        try: ok = X.always(st)
        except Exception: ok = False
        if ok: stat['inline'] += 1
        elif X.numeric(st) and not miss: bad.append(f'{where}：文の中の式が成り立たない {s}')
        else: looklist.append((where, s)); stat['skip'] += 1

def block(b, env, where, miss=False):
    if isinstance(b, str): inline(b, env, where, miss); return {'k': 'p', 't': seg(b)}
    k = b['k']
    if k == 'h': return {'k': 'h', 't': seg(b['t'])}
    if k == 'opt':
        for t in b['o']: inline(t, env, where, True)
        return {'k': 'opt', 'o': [seg(t) for t in b['o']]}
    if k == 'm': return {'k': 'm', 'x': b['x'].split('|')}
    if k == 'sys': return {'k': 'sys', 'l': b['l']}
    if k == 'tab':
        for r in b['r']: [inline(t, env, where) for t in r]
        return {'k': 'tab', 'h': b['head'], 'r': [[seg(t, 6) for t in r] for r in b['r']]}
    if k == 'tb':
        for r in b['r']: [inline(t, env, where) for t in r]
        return {'k': 'tb', 'r': [[seg(r[0]), seg(r[1], 8)] for r in b['r']]}
    if k == 'eq':
        c = dict(b['chk']); wide = c.pop('wide', 0); hand = c.pop('hand', ''); e = {**env, **{a: sp.sympify(v, locals={'D': sp.Symbol('D')}) for a, v in c.pop('env', {}).items()}}
        for ln, st, why in X.check_eq(b['l'], e, **c):
            if st == 'NG' and hand and why.startswith('読めない'): stat['hand'] += 1; looklist.append((where, f'機械で読めない式（{hand}） ' + ln)); continue   # hand='どう確かめたか'。facts に、同じ事を数で確かめる式を必ず書く
            stat['given' if st == 'given' else 'eq'] += 1
            if st == 'NG': bad.append(f'{where}：式 {ln} … {why}')
            if st == 'given': looklist.append((where, '始めの式 ' + ln))
        L = []
        for ln in b['l']:
            if ln.startswith('>'): inline(ln[1:], e, where); L.append({'n': seg(ln[1:])}); continue
            m = re.match(r'(.*?)\s*#(\S+)$', ln); tag = m[2] if m else ''; ln = m[1] if m else ln
            a, r = ln.split('&', 1); L.append({'a': a.strip(), 'r': r.strip(), **({'g': tag} if tag else {})})
        return {'k': 'eq', 'l': L, **({'w': 1} if wide else {})}
    if k == 'st': return {'k': 'st', 'f': [block(f, env, where + f'のコマ{i + 1}') for i, f in enumerate(b['f'])]}
    if k == 'mv':
        fs = [(block(f, env, f"{where}の図 {b['var']}={v}"), inline(t, env, where, True) or seg(t)) for v, (f, t) in zip(b['v'], b['f'])]
        return {'k': 'mv', 'n': b['var'], 'v': b['v'], 'f': [f['v'] for f, _ in fs], 'm': [t for _, t in fs], 'i': b['i'], **({'c': seg(b['cap'])} if b['cap'] else {}), **({'pr': b['pr']} if b['pr'] is not None else {}), **({'l': seg(b['lead'])} if b['lead'] else {})}
    if k in F2.DRAW: svg, er, n = F2.DRAW[k](b['o'])
    else: svg = F.graph(b['o']) if k == 'fig' else F.numline(b['o']); er, n = F.verify(k, b['o'], svg)
    stat['fig'] += n; bad.extend(f'{where}：図 {x}' for x in er + F.NG); F.NG.clear()
    return {'k': 'fig', 'v': svg, **({'c': seg(b['o']['cap'])} if b['o'].get('cap') else {})}

def rows(a, where):
    B, R = [], []
    for r in a:
        if r['k'] == 'T':
            def put(m):
                v = m[1]; op = v in ('<', '<=', '>', '>=')
                if not op and not re.fullmatch(r'-?\d+(\.\d*[1-9])?', v): bad.append(f'{where}：箱の答えは整数・小数か、不等号だけ {v}')
                B.append({'k': '', 'v': v, 'o' if op else 'n': 1}); return '[[%d]]' % (len(B) - 1)
            R.append({'l': seg(r['l']), 'x': re.sub(r'\[\[([^\]]+)\]\]', put, r['x']).split('|')})
        else:
            n = len(r['o']) if r['k'] == 'C' else r['n']; B.append({'k': '', 'v': str(r['v']), 'c': n})
            R.append({'l': seg(r['l']), 'i': len(B) - 1, 'o': [seg(t) for t in r['o']] if r['k'] == 'C' else list(CIR[:n]), 'w': 1 if r['k'] == 'C' and max(emc(t) for t in r['o']) > 4 else 0, **({'g': 1} if r.get('gate') else {})})
    return B, R

def one(i, q):
    """1問分（別々のプロセスで同時に動く）"""
    for k in stat: stat[k] = 0
    bad.clear(); looklist.clear(); F.NG.clear()
    sy = {c: sp.Symbol(c) for c in 'abcdfghjklmnopqrstuvwxyzD'}; sy.update({c: sp.Symbol(c) for c in X.GREEK if c != 'lambda'}); pos = q['env'].pop('>0', ''); X.POS.clear(); X.POS.update(pos.split()); w = f'問{i + 1}'; env = {k: v if k.endswith('_') else sp.sympify(v, locals=sy) for k, v in q['env'].items()}; bl = lambda L, m=False: [block(b, env, w, m) for b in L]
    B, R = rows(q['a'], w); stat['ans'] += len(B)
    for f in q['facts']:
        stat['fact'] += 1
        try: ok = bool(eval(f, {**vars(sp), **sy, 'it': itertools, 'math': pymath, 'five': F2.five, 'R': sp.Rational}))
        except Exception as e: ok = False; f += ' ' + str(e)
        if not ok: bad.append(f'{w}：facts {f}')
    u = {'t': q['t'], 'lv': q['lv'], 'b': B, 'alt': '', 'm': {
        'q': bl(q['s']), 'r': R, 'h': [block(t, env, w) for t in q['h']], 'see': bl(q['see']), 'sol': bl(q['sol']), 'ans': bl(q['ans']),
        'miss': [[seg(a), seg(b)] for a, b in q['miss']], 'key': [seg(t) for t in q['key']], 'w': [[a, seg(b)] for a, b in q['w']]}}
    for a, b in q['miss']: inline(a, env, w, True); inline(b, env, w, True)
    for t in q['key']: inline(t, env, w, True)
    if os.environ.get('LOOK') == '2': open(os.environ['SEGFILE'] + f'.{i:02d}', 'w').write('\n'.join(SEGS))
    SEGS.clear()
    return u, dict(stat), [x if x.startswith('問') else w + '：' + x for x in bad], list(looklist)

def main():
    out, title, part, srcs = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]; items = []
    for s in srcs:
        p, _, n = s.partition(':'); sys.path.insert(0, os.path.dirname(os.path.abspath(p))); sp_ = importlib.util.spec_from_file_location('src_' + str(len(items)), p); m = importlib.util.module_from_spec(sp_); sp_.loader.exec_module(m); items += getattr(m, n or 'ITEMS')
    with multiprocessing.Pool() as p: R = p.starmap(one, [(i, q) for i, q in enumerate(items)], chunksize=1)
    U = [r[0] for r in R]
    for _, st, bd, lk in R:
        for k in st: stat[k] += st[k]
        bad.extend(bd); looklist.extend(lk)
    print(json.dumps(stat, ensure_ascii=False))
    if os.environ.get('LOOK'): [print('  見る', *x) for x in looklist]
    if bad: print(f'直す所 {len(bad)}'); [print(' -', b) for b in bad]; sys.exit(1)
    os.makedirs(out + '/0', exist_ok=True)
    json.dump(U, open(out + '/0/unit.json', 'w'), ensure_ascii=False, separators=(',', ':')); json.dump({'units': [{'t': title, 'part': part, 'n': len(U)}]}, open(out + '/index.json', 'w'), ensure_ascii=False)
    print(len(U), '問', os.path.getsize(out + '/0/unit.json') // 1024, 'KB')
if __name__ == '__main__': main()
