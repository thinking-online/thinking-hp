"""
英語の講座の中身を組む道具（kouza-eigo.js が見せる形）。2026/12/27
使い方：python3 -I eigo_build.py 読み取ったデータの所 出す所 講座の名前
  読み取ったデータ … drill2.json（型のドリル）・mock2.json（本番形式）・alt.json（整序で、ほかにも正解にする並び）
  出す物 … 講座/index.json・講座/単元/unit.json・q.pdf・a.pdf・講座/try.json
  形が決まりに合わない物が1つでもあれば、書き出さずに止まる。有料の中身なので、できた物はこのリポジトリに入れない（置き場へは upload.py）
"""
import json, os, re, sys
src, dst, kid = sys.argv[1:4]
J = lambda f: json.load(open(os.path.join(src, f), encoding='utf-8'))
D, M, ALT = J('drill2.json'), J('mock2.json'), J('alt.json')
KN = {c: i + 1 for i, c in enumerate('一二三四五六七八')}
bad = []
norm = lambda t: re.sub(r'\s+', ' ', t.replace('’', "'").replace('‘', "'")).strip(' .').lower()

def order(id, ins, g, gv, ans, x):
    full = re.sub(r'（[^（）]*）$', '', ans).strip()
    lack = 1 if '足りない語が一語' in ins else 0
    more = 2 if '不要な語が二つ' in ins else 1 if '不要な語が一つ' in ins else 0
    p = re.search(r'([一二三四五六七八])番目の語', ins); at = KN[p[1]] if p else 0
    w = norm(full).split(); pool = [norm(t) for t in g]
    if at and w[at - 1:at] != [norm(gv)]: bad.append((id, '与えられた語の位置', w, gv))
    rest = [t for i, t in enumerate(w) if not (at and i == at - 1)]
    miss = []
    for t in rest:
        if t in pool: pool.remove(t)
        else: miss.append(t)
    if len(miss) != lack or len(pool) != more: bad.append((id, '語の数が合わない', miss, pool))
    note = 'すべての語を使う' if not (more or lack) else '使わない語が%dつある' % more if more else '足りない1語を補う'
    o = {'k': 'S', 'g': g, 'n': note, 'v': full, 'ex': x}
    if at: o['at'], o['gv'] = at, gv
    if lack: o['lack'] = 1
    if ALT.get(id): o['alt'] = ALT[id]
    return o

def lead(o, x, kind, again):
    """理由の頭にある「語句（意味）」を、見出しとして分ける。本番形式は、正解の語句がもう一度頭に付いているので外す"""
    if again and x.startswith(o): x = x[len(o):].lstrip()
    if kind == 'B' and not x.startswith('（') : return ['', x]
    d = 0
    for i, c in enumerate(x):
        if c == '（': d += 1
        elif c == '）':
            d -= 1
            if d == 0: return [x[:i + 1], x[i + 1:].strip()] if x[i + 1:i + 2] == ' ' and (kind == 'A' or x[0] == '（') else ['', x]
        elif d == 0 and re.match('[ぁ-ん。「]', c): return ['', x]
    return ['', x]
def gap(q, kind, again=False): return [[b['n'], b['a']] + lead(q['o'][b['a']], b['x'], kind, again)[::-1] for b in q['b']]
def table(w): return {k: [v['t'], v['x']] for k, v in w.items() if v['t'] != '正解'}
def item(s):
    k = s['k']
    if k in 'AB':
        return {'t': s['t'], 'lv': '型のドリル', 'm': {'eigo': 1, 'd': s['d'], 'q': [{'k': 'G', 'o': s['o'], 'b': gap(s, k), 'w': table(s['w'])}], 'ja': s['ja']}}
    if k == 'C':
        hd = s['hd'][len(s['o'][s['a']]):].strip()
        return {'t': s['t'], 'lv': '型のドリル', 'm': {'eigo': 1, 'd': s['d'], 'u': {'': s['u']}, 'q': [{'k': 'U', 'n': '', 'u': s['u'], 'o': s['o'], 'v': s['a'], 'hd': hd, 'x': s['x'], 'w': table(s['w'])}], 'ja': s['ja']}}
    if k == 'S':
        x = [['構文', s['kb']], ['並びの根拠', s['x']]] + [[a, b] for a, b in s['ex'].items() if a != '作れない並び'] + ([['作れない並び', s['ex']['作れない並び']]] if '作れない並び' in s['ex'] else [])
        return {'t': s['t'], 'lv': '型のドリル', 'm': {'eigo': 1, 'd': s['d'], 'q': [order(s['id'], s['in'], s['g'], s['gv'], s['ans'], x)], 'ja': s['ja']}}

def mock(s):
    qs = []
    for q in s['q']:
        if q['ty'] in 'AB': qs.append({'k': 'G', 'l': '設問%d' % q['no'], 'o': q['o'], 'b': gap(q, q['ty'], True), 'w': table(q['w'])})
        elif q['ty'] == 'C':
            for c, o in q['it'].items():
                r = q['ans'][c]; qs.append({'k': 'U', 'l': '設問%d' % q['no'], 'n': c, 'u': s['u'][c], 'o': o, 'v': r['a'], 'hd': r['hd'][len(o[r['a']]):].strip(), 'x': r['x'], 'w': table(r['w'])})
        else:
            raw = ''.join(q['raw']); g = re.search(r'〔 ([^〔〕]*/[^〔〕]*) 〕$', raw); F = ['正解', '構文', '並びの根拠', 'ほかの正解', '不要語', '補う語', '作れない並び', 'よくある誤答', '本書の採点']; r, c = {}, None
            for l in q['sol']:
                h = re.match(r'^(%s) (.*)$' % '|'.join(F), l)
                if h and h[1] not in r: c = h[1]; r[c] = [h[2]]
                else: r[c].append(l)
            j = lambda ls: re.sub(r'(?<=[A-Za-z0-9,.’]) ?\n(?=[A-Za-z0-9“])', ' ', '\n'.join(ls)).replace('\n', '')
            at = {'D14': 'them', 'D17': 'Maybe'}.get(s['id'], '')
            x = [[f, j(r[f])] for f in F if f in r and f not in ('正解', '作れない並び', '本書の採点')] + [['作れない並び', r['作れない並び']]]
            qs.append(dict(order(s['id'] + '-X', raw, g[1].split(' / '), at, j(r['正解']), x), l='設問%d' % q['no']))
    a = re.search(r'目標(\d+)／(\d+)', s['meta']); n = sum(len(q['b']) if q['k'] == 'G' else 1 for q in qs)
    if int(a[2]) != n: bad.append((s['id'], '欄の数', a[2], n))
    return {'t': s['t'], 'lv': '本番形式', 'm': {'eigo': 1, 'sc': s['sc'], 'd': s['d'], 'q': qs, 'go': int(a[1]), 'min': 8, 'fl': s['flow'], 'sa': s['sa'], 'ja': s['ja'], 'wd': s['go']}}

U = []
by = lambda k: [s for s in D if s['k'] == k]
def cut(a, n): return [a[i:i + n] for i in range(0, len(a), n)]
for z, c in enumerate(cut(by('A'), 5)): U.append(('前置詞・副詞 %d' % (z + 1), '型のドリル', [item(s) for s in c]))
for z, c in enumerate(cut(by('B'), 4)): U.append(('返事の文を選ぶ %d' % (z + 1), '型のドリル', [item(s) for s in c]))
for z, c in enumerate(cut(by('C'), 20)): U.append(('口語の言い換え %d' % (z + 1), '型のドリル', [item(s) for s in c]))
for z, c in enumerate(cut(by('S'), 15)): U.append(('会話の整序 %d' % (z + 1), '型のドリル', [item(s) for s in c]))
for z, c in enumerate(cut(M[:12], 4)): U.append(('2026年度の形 %d' % (z + 1), '本番と同じ形', [mock(s) for s in c]))
for z, c in enumerate(cut(M[12:], 4)): U.append(('2022〜2025年度の形 %d' % (z + 1), '本番と同じ形', [mock(s) for s in c]))
for t, p, L in U:
    for i, q in enumerate(L):
        T = ' '.join(x for _, x in q['m']['d'])
        for r in q['m']['q']:
            if r['k'] == 'G' and any(T.count('( %s )' % b[0]) != 1 or b[1] not in r['o'] for b in r['b']): bad.append((t, i + 1, '空所'))
            if r['k'] == 'U' and (T.count(('(%s)' % r['n'] if r['n'] else '') + r['u']) != 1 or r['v'] not in r['o']): bad.append((t, i + 1, '下線', r['u']))
            if r['k'] == 'S' and T.count('【 X 】') != 1: bad.append((t, i + 1, '空所X'))
if bad: print('止めました：', len(bad)); [print(x) for x in bad]; sys.exit(1)
out = os.path.join(dst, kid)
for u, (t, p, L) in enumerate(U):
    d = os.path.join(out, str(u)); os.makedirs(d, exist_ok=True)
    json.dump([dict(q, b=[], alt='') for q in L], open(os.path.join(d, 'unit.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump({'units': [{'t': t, 'part': p, 'n': len(L)} for t, p, L in U]}, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
json.dump({'q': [[5, 1], [10, 1], [16, 1]]}, open(os.path.join(out, 'try.json'), 'w'))
print('単元', len(U), '・画面の問題', sum(len(L) for _, _, L in U), '・答える所', sum(len(r['b']) if r['k'] == 'G' else 1 for _, _, L in U for q in L for r in q['m']['q']))
