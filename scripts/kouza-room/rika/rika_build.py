r"""理科の原稿 → 確かめ → 部屋の形（index.json・番号/unit.json）。2026/12/22
使い方：python3 rika_build.py 出す所/講座 原稿の置き場 [単元の番号,…]
  原稿の置き場に units.py：UNITS = [('単元の名前', '区分', 'ファイル名')…]。ファイル（.py）に ITEMS。番号をしぼると、その単元だけを作り直す
  1つでも合わなければ、その単元は書かずに止まる。できた物は有料の中身。このリポジトリ（公開）に入れない"""
import sys, os, json, re, importlib.util, multiprocessing, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '../math')]
import numpy as np
import math_build as MB, rika_tex as X, rika_src
MB.ONE = tuple(set(MB.ONE) | set('等加速度 加速度 運動方程式 作用反作用 つり合い 垂直抗力 静止摩擦力 動摩擦力 摩擦力 弾性力 物質量 質量数 質量パーセント濃度 モル濃度 モル質量 原子量 分子量 式量 化学反応式 標準状態 アボガドロ定数 電子配置 価電子 共有結合 イオン結合 金属結合 酸化数 酸化剤 還元剤 中和滴定 力学的エネルギー 運動エネルギー 位置エネルギー 熱容量 比熱 気柱 定常波 半減期 直列 並列 細胞 遺伝子 染色体 塩基配列 体細胞分裂 減数分裂 自然免疫 獲得免疫 適応免疫 生態系 地震波 震源 火成岩 堆積岩 変成岩 示準化石 示相化石 太陽系 恒星 銀河 有効数字 右向き 左向き 上向き 下向き 同じ 大きさ 向き 左右 上下 1つ目 2つ目 3つ目 10分の1 4分の1 5分の1 2分の1 半分 粒の数 気体の体積 右下の数 溶液の質量 溶質の質量 溶液の体積 アボガドロ数 水溶液 電子 陽子 中性子 原子核 炭酸水素ナトリウム 水酸化ナトリウム 二酸化炭素 向かい側'.split()))
seg = lambda t, lim=14.5: MB.seg(X.showtext(t), lim)
bad, look = [], []; stat = {}
def cnt(k, n=1): stat[k] = stat.get(k, 0) + n
def inline(t, env, w, miss=False):
    for m in re.finditer(r'\$([^$]*)\$', t):
        try: r = X.check_inline(m[1], env)
        except X.NG as e: r = str(e)
        if r is True: cnt('文の中の式')
        elif r is None:
            if re.search(r'[=<>]|fallingdotseq', m[1]): look.append((w, m[1]))
        elif miss: look.append((w, 'わざとまちがいの式？ ' + m[1]))
        else: bad.append(f'{w}：文の中の式 {m[1]} … {r}')
    if re.search(r'(?<![\\$])\\(un|ce)\{', re.sub(r'\$[^$]*\$', '', t)): bad.append(f'{w}：\\un・\\ce は $…$ の中に書く：{t[:30]}')
def P(t, env, w, miss=False): inline(t, env, w, miss); return seg(t)
def block(b, env, w, miss=False):
    if isinstance(b, str): return {'k': 'p', 't': P(b, env, w, miss)}
    k = b['k']
    if k == 'h': return {'k': 'h', 't': seg(b['t'])}
    if k == 'opt': return {'k': 'opt', 'o': [P(t, env, w, True) for t in b['o']]}
    if k == 'm': inline('$' + b['x'].replace('|', '') + '$', env, w, miss); return {'k': 'm', 'x': [X.show(x) for x in b['x'].split('|')]}
    if k == 'ce':
        try: X.balance(b['x']); cnt('反応式')
        except X.NG as e: bad.append(f'{w}：{e}')
        t = X.ce_tex(b['x']); return {'k': 'm', 'x': [t] if MB.em('$' + t.replace('\\longrightarrow', '→→') + '$') < 13 else X.ce_tex(b['x'], True)}
    if k == 'tb': return {'k': 'tb', 'r': [[P(r[0], env, w), MB.seg(X.showtext(r[1]), 8)] for r in b['r'] if inline(r[1], env, w, miss) is None]}
    if k == 'eq':
        c = dict(b['chk']); wide = c.pop('wide', 0); e = X.mkenv({**env[2], **c.pop('env', {})}); 
        for ln, ok, why in X.check_lines(b['l'], e):
            cnt('式の行')
            if not ok: (look if miss else bad).append(f'{w}：式 {ln} … {why}' if not miss else (w, ln))
        L = []
        for ln in b['l']:
            if ln.startswith('>'): L.append({'n': P(ln[1:], (*e, env[2]), w)}); continue
            m = re.match(r'(.*?)\s*#(\S+)$', ln); tag = m[2] if m else ''; ln = m[1] if m else ln; a, r = ln.split('&', 1); L.append({'a': X.show(a.strip()), 'r': X.show(r.strip()), **({'g': tag} if tag else {})})
        return {'k': 'eq', 'l': L, **({'w': 1} if wide else {})}
    if k == 'svg':
        cnt('図'); bad.extend(f'{w}：{x}' for x in b['ng']); return {'k': 'fig', 'v': b['v'], **({'c': P(b['cap'], env, w)} if b.get('cap') else {})}
    if k == 'st': F = [block(x, env, w) for x in b['f']]; return {'k': 'st', **({'al': 1} if b.get('al') else {}), 'f': [{'v': x['v'], 'c': x.get('c', '')} for x in F]}
    if k == 'mv': F = [block(x, env, w) for x in b['f']]; return {'k': 'mv', 'n': X.show(b['var']), 'v': [X.show(v) for v in b['v']], 'f': [x['v'] for x in F], 'm': [seg(m) for m in b['m']], 'i': b['i'], 'pr': b.get('pr'), **({'l': P(b['lead'], env, w)} if b.get('lead') else {})}
    if k == 'tab': return {'k': 'tab', 'h': b['head'], 'r': [[P(x, env, w) for x in r] for r in b['r']]}
    raise X.NG('知らない物 ' + k)
def rows(a, w, env):
    B, R = [], []
    for r in a:
        if r['k'] == 'T':
            def put(m):
                v = m[1]
                if not re.fullmatch(r'-?\d+(\.\d+)?', v) or len(v.lstrip('-')) > 6: bad.append(f'{w}：箱の答えは6文字までの整数か小数 {v}')
                B.append({'k': '', 'v': v, 'n': 1, **({'d': 1} if any('.' in z for z in re.findall(r'\[\[([^\]]+)\]\]', ''.join(q['x'] for q in a if q['k'] == 'T'))) else {})}); return '[[%d]]' % (len(B) - 1)
            t = re.sub(r'\[\[([^\]]+)\]\]', r'\1', r['x']).replace('|', '')
            if '->' in t: 
                try: X.balance(re.sub(r'\\ce\{|\}', '', t)); cnt('反応式')
                except X.NG as e: bad.append(f'{w}：{e}')
            else: inline('$' + t + '$', env, w)
            R.append({'l': seg(r['l']), 'x': re.sub(r'\[\[([^\]]+)\]\]', put, X.show(r['x'])).split('|')})
        else:
            n = len(r['o']) if r['k'] == 'C' else r['n']; B.append({'k': '', 'v': str(r['v']), 'c': n})
            if r['k'] == 'C': [inline(t, env, w, True) for t in r['o']]
            R.append({'l': seg(r['l']), **({'g': 1} if r.get('gate') else {}), 'i': len(B) - 1, 'o': [seg(t) for t in r['o']] if r['k'] == 'C' else list(MB.CIR[:n]), 'w': 1 if r['k'] == 'C' and max(MB.em(X.showtext(t)) for t in r['o']) > (4 if len(r['o']) < 3 else 2.5) else 0})
    return B, R
YK = {'2': r'3つ目の数字を四捨五入して、上から2つの数字で答える事。はじめの $0$ は数えず、終わりの $0$ は書く。例：$3\to3.0$、$0.4\to0.40$', '3': r'4つ目の数字を四捨五入して、上から3つの数字で答える事。はじめの $0$ は数えず、終わりの $0$ は書く。例：$3\to3.00$、$0.4\to0.400$'}
def keta(n): a = n.replace('.', '').lstrip('0'); return len(a if '.' in n else a.rstrip('0'))
def flat(x): return ' '.join(map(flat, x.values() if isinstance(x, dict) else x)) if isinstance(x, (dict, list, tuple)) else x if isinstance(x, str) else ''
def tochu(q, nd):
    """途中の桁を決めておく必要がある問題か：≒ の行・答えの桁より長い数・その桁では書ききれない分数が、解説のどこかにある（わり切れるだけの問題に付けると、かえって迷わせる）"""
    s = re.sub(r'<svg.*?</svg>', '', flat([q[k] for k in ('s', 'h', 'see', 'sol', 'ans')]), flags=re.S)
    if 'fallingdotseq' in s or any(keta(n) > nd for n in re.findall(r'\d+(?:\.\d+)?', s)): return True
    return any(float(b) and abs(float(f'{float(a) / float(b):.{nd - 1}e}') - float(a) / float(b)) > 1e-9 * float(a) / float(b) for a, b in re.findall(r'frac\{(\d+(?:\.\d+)?)[^{}]*?(?:\{[^{}]*\})?\}\{(\d+(?:\.\d+)?)', s))
def close(a, b, r=1e-6): return abs(a - b) <= r * max(abs(a), abs(b), 1e-300)
SCI = r'\[\[(-?[\d.]+)\]\]\s*\\times\s*10\^\{?\[\['   # 位の数も答えさせる箱
def kakezu(q, yk):
    """途中の桁と、□×10^□ の書き方の一言を、問題文に足す（1回だけ）。画面と、解き直し用の紙の両方で使う"""
    if yk and any(r['k'] == 'T' for r in q['a']):   # 途中まで2桁に丸めると答えが変わる問題がある（物理基礎の総点検で24問）。途中の桁を、問題文でいつも決めておく
        n3 = int(yk[1]) + 1; i = max(j for j, x in enumerate(q['s']) if isinstance(x, str) and '有効数字' in x)
        if '途中' not in ''.join(x for x in q['s'] if isinstance(x, str)) and tochu(q, int(yk[1])): q['s'] = list(q['s']); q['s'][i] += f'途中は{n3}桁で計算します。'
    if any(r['k'] == 'T' and re.search(SCI, r['x']) for r in q['a']) and '1以上10未満' not in str(q['s']): q['s'] = list(q['s']) + [r'$\square\times10^{\square}$ の形では、はじめの $\square$ に、1以上10未満の数を入れます。']
def one(i, q, tag):
    bad.clear(); look.clear(); stat.clear(); MB.bad.clear(); MB.SEGS.clear(); w = f'{tag}問{i + 1}'
    for m in re.finditer(r'.{0,8}[\x00-\x1f].{0,8}', re.sub(r'<svg.*?</svg>', '', flat(q), flags=re.S), re.S): bad.append(f'{w}：見えない文字がまじっている（r を付けない文字列の \\times・\\frac など） {m.group()!r}')
    yk = re.search(r'有効数字(\d)桁', ' '.join(x for x in q['s'] if isinstance(x, str)))
    kakezu(q, yk)
    if yk and not any('有効数字' in x[0] for x in q['w']): q['w'].append(('有効数字' + yk[1] + '桁', YK[yk[1]]))   # どの問題を1つだけ開いても読めるように
    try:
        n, z = X.mkenv(q['env']); env = (n, z, q['env']); bl = lambda L, m=False: [block(b, env, w, m) for b in L]
        sci = [m[1] for r in q['a'] if r['k'] == 'T' for m in re.finditer(SCI, r['x'])]   # 位の数も答えさせる時は、書き方を1つに決める（16×10^-4 と 1.6×10^-3）
        if sci:
            if any(not 1 <= abs(float(v)) < 10 for v in sci): bad.append(f'{w}：□×10^□ の、はじめの数は1以上10未満に')
        B, R = rows(q['a'], w, (n, z)); cnt('答えの箱', len(B)); E2 = env
        for a, _ in q['w']:
            if re.search(r'[$\\*]', a): bad.append(f'{w}：ことばの意味の言葉（左）には、数式や ** を書けない {a}')
        for f in q['facts']:
            cnt('別の計算')
            try: ok = bool(eval(f, {'math': math, 'np': np, 'close': close, **{k: v for k, v in n.items() if k.isidentifier()}, 'E': n}))
            except Exception as e: ok = False; f += ' ' + repr(e)
            if not ok: bad.append(f'{w}：別の計算が合わない {f}')
        if q['lv'] not in ('やさしい', '標準', '入試の入口'): bad.append(f'{w}：難しさの名前 {q["lv"]}')
        if not q['facts'] and any(r['k'] == 'T' for r in q['a']): bad.append(f'{w}：数の答えがあるのに、別の計算（facts）が無い')
        m = {'q': bl(q['s']), 'r': R, 'h': bl(q['h']), 'see': bl(q['see']), 'sol': bl(q['sol']), 'ans': bl(q['ans']), 'miss': [[P(a, env, w, True), P(b, env, w, True)] for a, b in q['miss']], 'key': [P(t, env, w) for t in q['key']], 'w': [[a, P(b, env, w)] for a, b in q['w']]}
    except (X.NG, KeyError, ValueError, SyntaxError) as e: return None, dict(stat), bad + [f'{w}：{e!r}'], []
    return {'t': q['t'], 'lv': q['lv'], 'b': B, 'alt': '', 'm': m}, dict(stat), bad + [f'{w}：{x}' for x in MB.bad], list(look)
def strip(x):
    """図の下書き（Fig）を外す"""
    if isinstance(x, dict): x.pop('fig', None); [strip(v) for v in x.values()]
    elif isinstance(x, (list, tuple)): [strip(v) for v in x]
def load(p, n='ITEMS'):
    sys.path.insert(0, os.path.dirname(os.path.abspath(p))); s = importlib.util.spec_from_file_location('u_' + re.sub(r'\W', '_', p), p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return getattr(m, n)
def main():
    out, src = sys.argv[1], sys.argv[2]; U = load(src + '/units.py', 'UNITS'); only = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(len(U)); ng = 0
    for u in only:
        t, part, f = U[u][:3]
        if not os.path.exists(f'{src}/{f}.py'): print(u, t, '（原稿がまだ無い）'); continue
        I = load(f'{src}/{f}.py')
        with multiprocessing.Pool() as p: [strip(q) for q in I]; R = p.starmap(one, [(i, q, '') for i, q in enumerate(I)], chunksize=1)
        st = {}; [st.__setitem__(k, st.get(k, 0) + v) for r in R for k, v in r[1].items()]; B = [x for r in R for x in r[2]]
        print(u, t, len(I), '問', st)
        if os.environ.get('LOOK'): [print('  見る', *x) for r in R for x in r[3]]
        if B: ng = 1; print(f'  直す所 {len(B)}'); [print('   -', x) for x in B]; continue
        os.makedirs(f'{out}/{u}', exist_ok=True); json.dump([r[0] for r in R], open(f'{out}/{u}/unit.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        # 1単元だけの形（check_math.mjs・math_pdf.mjs にそのまま渡せる）
        one_ = f'{out}/_one/{u}'; os.makedirs(one_ + '/0', exist_ok=True); json.dump([r[0] for r in R], open(one_ + '/0/unit.json', 'w'), ensure_ascii=False); json.dump({'units': [{'t': t, 'part': part, 'n': len(I)}]}, open(one_ + '/index.json', 'w'), ensure_ascii=False)
        json.dump([{'問': i + 1, '題': q['t'], '問題': q['s_txt']} for i, q in enumerate(plain(I))], open(f'{one_}/toku.json', 'w'), ensure_ascii=False, indent=1)
    done = [(U[i], f'{out}/{i}/unit.json') for i in range(len(U)) if os.path.exists(f'{out}/{i}/unit.json')]
    if len(done) == len(U): json.dump({'units': [{'t': x[0], 'part': x[1], 'n': len(json.load(open(p)))} for x, p in done]}, open(out + '/index.json', 'w'), ensure_ascii=False)
    sys.exit(ng)
def plain(I):
    """答えと解説を消した紙（答えを見ない担当に渡す）。図は写真で見る"""
    tx = lambda b: b if isinstance(b, str) else ' / '.join(f'{MB.CIR[i]}{t}' for i, t in enumerate(b['o'])) if b['k'] == 'opt' else '式：' + b['x'] if b['k'] in ('m', 'ce') else '表：' + '／'.join('｜'.join(r) for r in b['r']) if b['k'] in ('tb', 'tab') else '（図あり：写真を見る）' + (b.get('cap') or '')
    for q in I: kakezu(q, re.search(r'有効数字(\d)桁', ' '.join(x for x in q['s'] if isinstance(x, str)))); yield {'t': q['t'], 's_txt': [tx(b) for b in q['s']] + ['答える所：' + (r['l'] + ' ' + re.sub(r'\[\[[^\]]+\]\]', '□', r['x']) if r['k'] == 'T' else r['l'] + ' 選ぶ：' + ' / '.join(r['o'] if r['k'] == 'C' else MB.CIR[:r['n']])) for r in q['a']]}
if __name__ == '__main__': main()
