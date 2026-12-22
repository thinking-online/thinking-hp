"""
原稿（リポジトリの外の Python のファイル）→ 確かめ → 部屋の形（index.json・番号/unit.json）。2026/12/22
使い方：python3 koten_build.py 出す所/kobun-orig 原文.py 単元1.py 単元2.py …
  1つでも合わなければ、何も書かずに止まる。できた物は有料の中身。このリポジトリ（公開）に入れない。
確かめる事：
  ・原文：使った文が、原文の一覧（原文.py の SRC）と1字ずつ同じか（字体・かなの直しは一覧に書いた通りか）
  ・古文の分解：つなげると元の文になるか・活用形が活用表と同じか・助動詞が正しい活用形に付いているか
  ・漢文：返り点から計算した読む順で、書き下し文が1字ずつ同じになるか
  ・文の切れ目・選択肢の重なり・答えの番号の片寄り・列の長さ
"""
import sys, os, json, re, importlib.util, collections
D = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [D, os.path.join(D, '../math')]
import koten_gram as G, math_build as MB
MB.ONE = MB.ONE + ('連用形', '終止形', '連体形', '已然形', '命令形', '未然形', '助動詞', '再読文字', '返り点', '送り仮名', '書き下し文', '現代語訳', '四段活用', 'サ行変格', 'ラ行変格', '活用形', '接続', 'もう一度', '下二段', '上二段', '〜て', 'エの音', 'アの音', 'すぐ上の音', 'ごとシ', 'すべかラク', 'よろシク', 'まさニ', 'いまダ', 'なんゾ', 'ひらがな', 'しまった', 'ている', 'てある')
seg_, bad, stat = MB.seg, [], collections.Counter()
SEQ = re.compile(r"(?:[ぁ-んァ-ヴ一-龠\x01\x02]{1,6}・){4,}[ぁ-んァ-ヴ一-龠\x02]{1,5}")
def seg(t, lim=14.5, where=''):
    n = len(MB.bad); r = seg_(re.sub(r'\{([^}]*)\}|([一-龠々]+《[^》]+》)', lambda m: '$' + (m[1] if m[1] is not None else '\x04' + m[2]) + '$', t), lim)   # \x04 … 明朝にしない、読みがなつきの言葉（途中で折らない）
    bad.extend(f'{where}：{x}' for x in MB.bad[n:] if not SEQ.search(x))
    r = SEQ.sub(lambda m: re.sub('・(?=.*・)', '・\x03', m[0]), r)   # 活用を並べた物（て・て・つ…）は、「・」の後ろで折ってよい（最後の1つだけが次の行に落ちないように、終わりは折らない）
    out, bold, mc = '', 0, 0   # 太字や古文の字の途中で折る時は、いったん閉じて開き直す
    for ch in r:
        if ch == '\x01': bold = 1
        elif ch == '\x02': bold = 0
        elif ch == '$': mc ^= 1
        out += ('$' if mc else '') + ('\x02' if bold else '') + MB.ZW + ('\x01' if bold else '') + ('$' if mc else '') if ch == '\x03' else ch
    for q in out.split(MB.ZW):
        if q.count('\x01') != q.count('\x02') or q.count('$') % 2: bad.append(f'{where}：太字か古文の字が、折る所をまたいでいる　{q}')
    return out
plain = lambda t: re.sub(r'《[^》]*》|【(?:[ア-ン]:)?|】|\||\s', '', t)
def load(p):
    s = importlib.util.spec_from_file_location('m' + re.sub(r'\W', '_', p), p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
SRC = {}
def ref(b, text, where):
    """使った文が、原文の一覧の文の中にあるか（句読点も同じ）"""
    r = SRC.get(b['ref'])
    if not r: bad.append(f'{where}：原文の一覧に {b["ref"]} が無い'); return ''
    stat['原文'] += 1
    if text.rstrip('。') not in r['use']: bad.append(f'{where}：原文の一覧とちがう「{text}」（{r["use"]}）')
    return r['cite']
def ko(b, where):
    cols = []
    for c in b['t'].split('|'):
        L = []
        for m in re.finditer(r'【(?:([ア-ン]):)?([^】]*)】|([^【]+)', c):
            t, mk = (m[2], m[1] or 1) if m[2] is not None else (m[3], 0)
            if mk and '《' in t: bad.append(f'{where}：傍線の中に読みがなを付けない（線と重なる。ことばの意味に書く）{t}')
            for x in re.finditer(r'([一-龠々]+)《([^》]+)》|([^《]+?)(?=[一-龠々]+《|$)', t): L.append([x[1] or x[3], x[2] or '', mk] if mk else [x[1] or x[3], x[2]] if x[2] else [x[1] or x[3]])
        if ''.join(x[0] for x in L) != plain(c): bad.append(f'{where}：縦書きの字が落ちた {c}')
        n = sum(len(x[0]) for x in L)
        if n > 14: bad.append(f'{where}：1列が長い（{n}字）{c}')
        cols.append(L)
    if len(cols) > 5: bad.append(f'{where}：列が多い（{len(cols)}）')
    return {'k': 'ko', 'c': cols, 's': ref(b, plain(b['t']), where)}
def kn(b, where):
    try: c, d, k = G.kan(b['t'])
    except ValueError as e: bad.append(f'{where}：{e}'); return {'k': 'kan', 'c': [], 'd': []}
    stat['書き下し'] += 1
    if k != re.sub(r'[、。]', '', b['kaki']): bad.append(f'{where}：書き下し文が、返り点から計算した物とちがう　計算「{k}」　原稿「{b["kaki"]}」')
    txt = ''.join(x['t'] + x.get('p', '') for q in c for x in q)
    return {'k': 'kan', 'c': c, 'd': d, 'a': b['kaki'], 's': ref(b, txt, where), **({'n': 1} if b['n'] else {})}
def block(b, w, lim=14.5):
    if isinstance(b, str): return {'k': 'p', 't': seg(b, lim, w)}
    k = b['k']
    if k == 'h': return {'k': 'h', 't': seg(b['t'], where=w)}
    if k == 'opt': return {'k': 'opt', 'o': [seg(t, where=w) for t in b['o']]}
    if k == 'tb': return {'k': 'tb', 'r': [[seg(x, where=w), seg(y, 8, w)] for x, y in b['r']]}
    if k == 'ko': return ko(b, w)
    if k == 'kan': return kn(b, w)
    if k == 'yaku': return {'k': 'yaku', 'r': [[x, seg(y, where=w)] for x, y in b['r']]}
    if k == 'bk':
        if ''.join(plain(r[0]) for r in b['r']) != re.sub('[、。]', '', b['of']): bad.append(f'{w}：分解をつなげても元の文にならない {b["of"]}')
        er, n = G.check([r[:2] for r in b['r']]); stat['文法'] += n; bad.extend(f'{w}：{e}' for e in er)
        return {'k': 'bk', 'r': [[r[0], re.sub('動詞(?=「)', '動詞' + MB.ZW, seg(G.show(r[1]), 11, w)), seg(r[2], 11, w) if r[2] else ''] + ([1] if len(r) > 3 else []) for r in b['r']]}
    if k == 'cj':
        F = [G.AUX[g.split(':')[1]][0] if g.startswith('助動') else G.verb(*g.split(':')) for _, g in b['w']]
        rows = [[G.KEI[i]] + [('*' if (j, s) in b['hi'] else '') + (f'[{b["blank"][(j, s)]}]' if (j, s) in b['blank'] else F[j][i]) for j in range(len(F))] for i, s in enumerate('未用終体已命')]
        return {'k': 'cj', 'h': [x for x, _ in b['w']], 'r': rows, **({'c': seg(b['cap'], where=w)} if b['cap'] else {})}
    if k == 'con': return {'k': 'con', 'g': [list(g) for g in b['g']], **({'c': seg(b['cap'], where=w)} if b['cap'] else {})}
    if k == 'fl': return {'k': 'fl', 's': [[seg(s[0], 12, w), seg(s[1], 12, w)] + list(s[2:]) for s in b['s']]}
    if k == 'tl': return {'k': 'tl', 'r': [[r[0], r[1], seg(r[2], 11, w)] for r in b['r']]}
    if k == 'ky': return {'k': 'ky', 'r': [[r[0], r[1], r[2], r[3], seg(r[4], 11, w)] for r in b['r']], **({'c': seg(b['cap'], where=w)} if b['cap'] else {})}
    raise ValueError(k)
def one(q, w):
    B, R = [], []; bl = lambda L: [block(b, w) for b in L]
    for r in q['a']:
        l = seg(r['l'], where=w) if r['l'] else ''
        if r['k'] == 'O':
            k = kn(r['kn'], w); B.append({'k': '', 'v': '.'.join(map(str, k['d'])), 'd': 1}); R.append({'l': l, 'i': len(B) - 1, 'kan': {'c': k['c']}})
        else:
            if len(set(r['o'])) != len(r['o']) or not 1 <= r['v'] <= len(r['o']): bad.append(f'{w}：選択肢 {r["l"]}')
            B.append({'k': '', 'v': str(r['v']), 'c': len(r['o'])}); em = max(MB.em(plain(t)) for t in r['o'])
            R.append({'l': l, 'i': len(B) - 1, 'o': [seg(t, where=w) for t in r['o']], **({'f': 1} if r['f'] else {}), **({'w': 1} if em > {2: 7, 3: 4.2}.get(len(r['o']), 3.4) else {})})
    for k in ('goal', 'h', 'see', 'sol', 'ans', 'miss', 'key', 'src' if any(isinstance(b, dict) and b['k'] in ('ko', 'kan') for b in q['s']) else 'key'):
        if not q[k]: bad.append(f'{w}：{k} が空')
    return {'t': q['t'], 'lv': q['lv'], 'b': B, 'alt': '', 'm': {'koten': 1, 'q': bl(q['s']), 'r': R, 'h': bl(q['h']), 'see': [block(q['see'][0], w, 10)] + bl(q['see'][1:]), 'sol': bl(q['sol']), 'ans': bl(q['ans']),
        'miss': [[seg(a, where=w), seg(b, where=w)] for a, b in q['miss']], 'key': [seg(t, where=w) for t in q['key']], 'w': [[a, seg(b, where=w)] for a, b in q['w']]}}
def strip(U):
    """答えと解説を消した紙（別の担当が解く用）と、原稿を1文ずつ読む紙（校閲用）"""
    q1, q2 = [], []
    c = lambda x: re.sub('[\u200b\x01\x02\x04$]', '', x)
    def t(b):
        k = b['k']
        if k in ('p', 'h'): return c(b['t'])
        if k == 'ko': return '〔古文〕' + ''.join((f'[{x[2]}＝' if len(x) > 2 and x[2] != 1 else '[' if len(x) > 2 and x[2] else '') + x[0] + (f'({x[1]})' if len(x) > 1 and x[1] else '') + (']' if len(x) > 2 and x[2] else '') for q in b['c'] for x in q) + '　' + b['s']
        if k == 'kan': return '〔漢文〕' + kt(b['c']) + '　' + b.get('s', '')
        if k == 'cj': return '〔活用表〕' + '／'.join('・'.join(r) for r in [['形'] + b['h']] + b['r']) + c(b.get('c', ''))
        if k == 'opt': return ' '.join('①②③④⑤⑥⑦⑧'[i] + c(o) for i, o in enumerate(b['o']))
        if k in ('tb', 'yaku'): return '〔表〕' + '／'.join(c(x) + '：' + c(y) for x, y in b['r'])
        if k == 'bk': return '〔分解〕' + '／'.join(r[0] + '＝' + c(r[1]) + ('＝' + c(r[2]) if r[2] else '') for r in b['r'])
        if k == 'con': return '〔つながりの図〕' + '／'.join(f'{g[0]}（{g[1]}）＋{"・".join(g[2])}' for g in b['g']) + c(b.get('c', ''))
        if k == 'fl': return '〔見分ける順番の図〕' + '／'.join(c(s[0]) + ' → ' + c(s[1]) for s in b['s'])
        if k == 'tl': return '〔時間の線の図〕' + '／'.join(r[0] + {'dot': '（いまより前の1点）', 'bar': '（前から、いままで続く線）', 'go': '（いまの点）'}[r[1]] + c(r[2]) for r in b['r'])
        if k == 'ky': return '〔敬語の向きの図〕' + '／'.join(f'{r[0]}（{r[1]}）{r[2]} → {r[3]}：' + c(r[4]) for r in b['r']) + c(b.get('c', ''))
    kt = lambda C: ''.join(x['t'] + (f'({x["f"]})' if x.get('f') else '') + x.get('o', '') + (f'<左:{x["l"]}>' if x.get('l') else '') + (f'[{x["r"]}]' if x.get('r') else '') + x.get('p', '') for q in C for x in q)
    for u in U:
        head = f'\n\n# {u["t"]}'; q1.append(head); q2.append(head)
        if u.get('k'): q2 += ['（単元のはじめに見せる図）' + c(u['k'].get('s', ''))] + [t(b) for b in u['k']['b']]
        for i, x in enumerate(u['items'], 1):
            m = x['m']; q = [f'\n## 問{i}（{x["t"] if 0 else x["lv"]}）'] + [t(b) for b in m['q']] + (['ことばの意味：' + '／'.join(a + '…' + c(b) for a, b in m['w'])] if m['w'] else [])
            q += [f'［答え{r["i"] + 1}］' + c(r['l']) + ('　読む順に字を並べる（再読文字は2回）：' + kt(r['kan']['c']) if 'kan' in r else '　' + ' '.join('①②③④⑤⑥⑦⑧'[z] + c(o) for z, o in enumerate(r['o']))) for r in m['r']]
            q1 += q; q2 += [q[0] + ' ' + x['t']] + q[1:] + ['正解：' + '・'.join(b['v'] for b in x['b'])]
            for k, n in (('h', 'ヒント'), ('see', 'まず何を見る？'), ('sol', '考え方'), ('ans', '答え')): q2.append(f'【{n}】'); q2 += [t(b) for b in m[k]]
            q2.append('【よくあるまちがい】'); q2 += [c(a) + ' … ' + c(b) for a, b in m['miss']]; q2.append('【ここを覚える】'); q2 += [c(k) for k in m['key']]
    return '\n'.join(q1), '\n'.join(q2)
def main():
    out, sf, fs = sys.argv[1], sys.argv[2], sys.argv[3:]; SRC.update(load(sf).SRC); U, memo = [], []
    for f in fs:
        u = load(f).UNIT; it = [one(q, f'{u["t"]} 問{i}') for i, q in enumerate(u['items'], 1)]; w = u['t'] + ' はじめ'
        U.append({'t': u['t'], 'part': u['part'], 'k': {'s': seg(u['intro']['say'], 10, w), 'b': [block(b, w) for b in u['intro']['b']]}, 'items': it})
        memo += [f'- {u["t"]} 問{i}：{q["memo"]}' for i, q in enumerate(u['items'], 1) if q['memo']]
        v = collections.Counter(b['v'] for x in it for b in x['b'] if b.get('c', 0) > 2); print(u['t'], len(it), '問　答えの番号', dict(sorted(v.items())))
    print(dict(stat))
    if os.environ.get('SEG'): open(os.environ['SEG'], 'w').write('\n'.join(MB.SEGS))
    if bad: print('直す所', len(bad)); [print(' -', b) for b in bad]; sys.exit(1)
    for i, u in enumerate(U):
        os.makedirs(f'{out}/{i}', exist_ok=True); json.dump(u['items'], open(f'{out}/{i}/unit.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump({'units': [{'t': u['t'], 'part': u['part'], 'n': len(u['items']), 'k': u['k']} for u in U]}, open(out + '/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    a, b = strip(U); p = os.path.dirname(os.path.abspath(out)); open(p + '/toku.txt', 'w').write(a); open(p + '/kouetsu.txt', 'w').write(b); open(p + '/sensei.md', 'w').write('\n'.join(memo))
    print(sum(len(u['items']) for u in U), '問')
if __name__ == '__main__': main()
