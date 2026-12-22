"""
古文の文法の表（活用・接続）と、漢文の返り点を読む順に直す計算。2026/12/22
原稿の「語・活用形・意味」「返り点・書き下し文」を、ここで作り直した物と照らす。人が書いた物と1字でもちがえば止まる。
"""
import re
KEI = ['未然形', '連用形', '終止形', '連体形', '已然形', '命令形']; SHORT = dict(zip('未用終体已命', KEI))
ROW = {'カ': 'かきくけこ', 'ガ': 'がぎぐげご', 'サ': 'さしすせそ', 'ザ': 'ざじずぜぞ', 'タ': 'たちつてと', 'ダ': 'だぢづでど', 'ナ': 'なにぬねの', 'ハ': 'はひふへほ', 'バ': 'ばびぶべぼ', 'マ': 'まみむめも', 'ヤ': 'やいゆえよ', 'ラ': 'らりるれろ', 'ワ': 'わゐうゑを', 'ア': 'あいうえお'}
def verb(kind, base):
    """kind 例 'ハ四'・'ダ下二'・'マ上一'・'サ変'・'カ変'・'ナ変'・'ラ変'・'ク'・'シク'・'ナリ'・'タリ' → 6つの形"""
    s = base[:-1]
    if kind == 'カ変': return ['来'] * 2 + ['来', '来る', '来れ', '来'] if base == '来' else [s + x for x in ('こ', 'き', 'く', 'くる', 'くれ', 'こ')]
    if kind == 'サ変': a, i, u, e, o = ROW['ザ' if base[-1] == 'ず' else 'サ']; return [s + e, s + i, s + u, s + u + 'る', s + u + 'れ', s + e + 'よ']
    if kind == 'ナ変': return [s + x for x in ('な', 'に', 'ぬ', 'ぬる', 'ぬれ', 'ね')]
    if kind == 'ラ変': return [s + x for x in ('ら', 'り', 'り', 'る', 'れ', 'れ')]
    if kind == 'ク': return [s + x for x in ('く', 'く', 'し', 'き', 'けれ', 'かれ')]
    if kind == 'シク': return [s + x for x in ('しく', 'しく', 'し', 'しき', 'しけれ', 'しかれ')]
    if kind in ('ク補', 'シク補'): c = 'か' if kind == 'ク補' else 'しか'; return [s + c + 'ら', s + c + 'り', '○', s + c + 'る', '○', s + c + 'れ']   # 補助活用（カリ活用）
    if kind in ('ナリに', 'タリと'): return ['○', base[:-2] + kind[-1], '○', '○', '○', '○']   # 形容動詞の、もう1つの連用形
    if kind in ('ナリ', 'タリ'): t = base[:-2]; n = 'な' if kind == 'ナリ' else 'た'; return [t + n + x for x in ('ら', 'り', 'り', 'る', 'れ', 'れ')]
    r, k = kind[0], kind[1:]; a, i, u, e, o = ROW[r]
    if k in ('四', '上二', '下二'): assert base[-1] == u, (kind, base, '終止形の最後の字が、その行のウ段ではない')
    if k == '四': return [s + a, s + i, s + u, s + u, s + e, s + e]
    if k == '上二': return [s + i, s + i, s + u, s + u + 'る', s + u + 'れ', s + i + 'よ']
    if k == '下二': return [s + e, s + e, s + u, s + u + 'る', s + u + 'れ', s + e + 'よ']
    if k in ('上一', '下一'): return [s, s, s + 'る', s + 'る', s + 'れ', s + 'よ']
    raise ValueError(kind)
KA = {'上二': '上二段', '下二': '下二段', '四': '四段', '上一': '上一段', '下一': '下一段'}
def kname(kind): return {'カ変': 'カ行変格', 'サ変': 'サ行変格', 'ナ変': 'ナ行変格', 'ラ変': 'ラ行変格'}.get(kind) or kind[0] + '行' + KA[kind[1:]]
O = '○'
AUX = {   # 名前: (6つの形, 接続)。接続 … 上の語の活用形。'り' と、終止形につく物（ラ変型には連体形）は別に決める
    'つ': (['て', 'て', 'つ', 'つる', 'つれ', 'てよ'], '用'), 'ぬ': (['な', 'に', 'ぬ', 'ぬる', 'ぬれ', 'ね'], '用'),
    'たり': (['たら', 'たり', 'たり', 'たる', 'たれ', 'たれ'], '用'), 'り': (['ら', 'り', 'り', 'る', 'れ', 'れ'], 'り'),
    'き': (['せ', O, 'き', 'し', 'しか', O], '用'), 'けり': (['けら', O, 'けり', 'ける', 'けれ', O], '用'),
    'ず': (['ず', 'ず', 'ず', 'ぬ', 'ね', O], '未'), 'ず2': (['ざら', 'ざり', O, 'ざる', 'ざれ', 'ざれ'], '未'),
    'む': ([O, O, 'む', 'む', 'め', O], '未'), 'むず': ([O, O, 'むず', 'むずる', 'むずれ', O], '未'), 'じ': ([O, O, 'じ', 'じ', 'じ', O], '未'), 'まし': (['ましか', O, 'まし', 'まし', 'ましか', O], '未'),
    'べし': ([O, 'べく', 'べし', 'べき', 'べけれ', O], '終'), 'べし2': (['べから', 'べかり', O, 'べかる', O, O], '終'), 'まじ': ([O, 'まじく', 'まじ', 'まじき', 'まじけれ', O], '終'),
    'らむ': ([O, O, 'らむ', 'らむ', 'らめ', O], '終'), 'らし': ([O, O, 'らし', 'らし', 'らし', O], '終'), 'めり': ([O, 'めり', 'めり', 'める', 'めれ', O], '終'), 'なり伝': ([O, 'なり', 'なり', 'なる', 'なれ', O], '終'), 'けむ': ([O, O, 'けむ', 'けむ', 'けめ', O], '用'),
    'る': (['れ', 'れ', 'る', 'るる', 'るれ', 'れよ'], '未'), 'らる': (['られ', 'られ', 'らる', 'らるる', 'らるれ', 'られよ'], '未'), 'す': (['せ', 'せ', 'す', 'する', 'すれ', 'せよ'], '未'), 'さす': (['させ', 'させ', 'さす', 'さする', 'さすれ', 'させよ'], '未'), 'しむ': (['しめ', 'しめ', 'しむ', 'しむる', 'しむれ', 'しめよ'], '未'),
    'なり': (['なら', 'なり', 'なり', 'なる', 'なれ', 'なれ'], '体名'), 'なりに': ([O, 'に', O, O, O, O], '体名'), 'まほし': ([O, 'まほしく', 'まほし', 'まほしき', 'まほしけれ', O], '未'), 'たし': ([O, 'たく', 'たし', 'たき', 'たけれ', O], '用'), 'ごとし': ([O, 'ごとく', 'ごとし', 'ごとき', O, O], '体名'),
}
RA = {'り', 'たり', 'けり', 'ず2', 'べし2', 'めり', 'なり伝', 'なり'}   # ラ変型の助動詞
def parse(g):
    """'ハ四:思ふ:用' … 用言　'助動:つ:体:完了' … 助動詞　'ラ変:侍り:用:補' … 補助動詞　'ハ四:言ふ:用:ウ音便' … 音便　それ以外は名詞・助詞など（そのまま出す）"""
    p = g.split(':')
    if p[0] == '助動': return dict(aux=p[1], kei=p[2], mean=p[3], forms=AUX[p[1]][0], need=AUX[p[1]][1], ra=p[1] in RA)
    if len(p) in (3, 4): return dict(kind=p[0], base=p[1], kei=p[2], forms=verb(p[0], p[1]), ra=p[0] in ('ラ変', 'ナリ', 'タリ', 'ク補', 'シク補'), on=p[3] if len(p) > 3 and p[3].endswith('音便') else '')
    return None
def show(g):
    d = parse(g)
    if not d: return g
    k = SHORT[d['kei']]
    if 'aux' in d: n = re.sub(r'[伝に\d]$', '', d['aux']) if d['aux'] not in ('ぬ',) else 'ぬ'; return f'{d["mean"]}の助動詞「{n}」・{k}'
    n = {'ク': 'ク活用の形容詞', 'シク': 'シク活用の形容詞', 'ナリ': 'ナリ活用の形容動詞', 'タリ': 'タリ活用の形容動詞', 'ク補': 'ク活用の形容詞', 'シク補': 'シク活用の形容詞', 'ナリに': 'ナリ活用の形容動詞', 'タリと': 'タリ活用の形容動詞'}.get(d['kind'])
    return f'{n}「{d["base"]}」・{k}' if n else f'{kname(d["kind"])}{"補助" if g.endswith(":補") else ""}動詞「{d["base"]}」・{k}' + (f'（{d["on"]}）' if d.get('on') else '')
def check(rows):
    """文の分解を照らす：語の形が活用表と同じか・助動詞が、上の語の正しい活用形に付いているか。まちがいの一覧と、照らした数を返す"""
    bad, n, prev = [], 0, None
    for w, g in rows:
        w = re.sub(r'《[^》]*》', '', w); d = parse(g)
        if d:
            n += 1; f = d['forms']['未用終体已命'.index(d['kei'])]
            if d.get('on'):   # 音便：語幹が同じで、最後が い・う・ん・っ か（なう など）を見る
                if not (w[:max(1, len(d['base']) - 1)] == d['base'][:max(1, len(d['base']) - 1)] and w[-1] in 'いうんっ'): bad.append(f'「{w}」は「{d["base"]}」の音便ではない')
            elif f != w: bad.append(f'「{w}」は {show(g)} ではない（{f}）')
            if 'need' in d:
                n += 1; t, pk = d['need'], prev and prev.get('kei')
                if t == '体名': ok = prev is None or pk == '体'
                elif prev is None: ok = False
                elif t == 'り': ok = prev.get('kind') == 'サ変' and pk == '未' or prev.get('kind', '')[1:] == '四' and pk == '已'
                elif d['aux'] == 'き' and prev.get('kind') in ('カ変', 'サ変'): ok = pk in ('未', '用')   # 来し・せし（こし・きし）
                elif d['aux'] in ('る', 'す', 'らる', 'さす') and prev.get('kind'): ok = pk == '未' and (prev['kind'][1:] == '四' or prev['kind'] in ('ナ変', 'ラ変')) == (d['aux'] in ('る', 'す'))   # る・す は四段・ナ変・ラ変、らる・さす はそれ以外
                elif t == '終': ok = pk == ('体' if prev['ra'] else '終')
                else: ok = pk == t
                if not ok: bad.append(f'「{w}」の上の語の活用形が、接続と合わない（{pk}）')
        prev = d
    return bad, n

# ---------- 漢文 ----------
K2H = str.maketrans({chr(c): chr(c - 0x60) for c in range(0x30A1, 0x30F7)})
MARKS = 'レ一二三四上中下甲乙丙'
TOK = re.compile(r'(?P<t>[一-龠々])(?P<skip>_)?(?:\((?P<f>[ぁ-ん]+)\))?(?P<kana>\*)?(?P<o>[ァ-ヴ]*)(?:<(?P<l>[ぁ-ん]+)(?:\|(?P<lo>[ァ-ヴ]+))?>)?(?:\[(?P<r>[' + MARKS + r']+)\])?(?P<p>[、。]?)')
def kan(s):
    """漢文の書き方：字(読みがな)*送リガナ<2度目の読み|オクリ>[返り点]句読点。* … 書き下しでは平仮名にする字、_ … 読まない字（置き字）、| … 列を変える
       戻り：(列ごとの字, 読む順, 書き下し文)"""
    cols, flat = [], []
    parts, buf, dep = [], '', 0
    for c in s:
        dep += c == '<'; dep -= c == '>'
        if c == '|' and not dep: parts.append(buf); buf = ''
        else: buf += c
    for part in parts + [buf]:
        col, i = [], 0
        while i < len(part):
            m = TOK.match(part, i)
            if not m: raise ValueError(f'漢文の書き方が読めない：{part[i:i + 12]}')
            i = m.end(); col.append(m); flat.append(m)
        cols.append(col)
    od = order([(m['r'] or '', bool(m['l'])) for m in flat]); seen, out, d = set(), '', []
    for i in od:
        m = flat[i]
        if m['skip']: continue
        d.append(i)
        if i in seen: out += m['l'] + (m['lo'] or '').translate(K2H)
        else: out += (m['f'] if m['kana'] else m['t']) + m['o'].translate(K2H)
        seen.add(i)
    cs = [[{k: v for k, v in dict(t=m['t'], f=m['f'], o=m['o'], l=(m['l'] or '') + (m['lo'] or ''), r=m['r'], p=m['p']).items() if v} for m in c] for c in cols]
    return cs, d, out
def order(M):
    """M … [(返り点, 再読か)]。上から見て、返り点がある字は待たせ、後ろを読んでから戻る"""
    n = len(M); out, wait = [], {}      # wait … 待っている字
    seq = ['一二三四', '上中下', '甲乙丙']
    nxt = {a: b for s in seq for a, b in zip(s, s[1:])}; nxt['上'] = '中下'   # 上の次は中、中が無ければ下
    def done(i):
        """i を読み終わった：すぐ上の字がレ点で待っていれば、その字へ。i に 一・上・甲 などがあれば、次の印の字へ"""
        out.append(i); wait.pop(i, None)
        if i - 1 in wait and 'レ' in M[i - 1][0]: return done(i - 1)
        for c in M[i][0]:
            if c in nxt:
                for t in nxt[c]:
                    for j in range(i - 1, -1, -1):
                        if j in wait and t in M[j][0]: return done(j)
                if c in '一上甲': raise ValueError(f'{c}点の戻る先が無い')
    for i, (r, sai) in enumerate(M):
        hold = any(c in r for c in 'レ二三四中下乙丙')
        if sai or hold:
            if sai: out.append(i)
            wait[i] = 1
            if sai and not hold: raise ValueError('再読文字に返り点が無い')
        else: done(i)
    if wait: raise ValueError('読み残した字がある ' + str(sorted(wait)))
    return out
if __name__ == '__main__':   # 計算そのものの確かめ（よく知られた形。印だけ）
    T = [([('レ', 0), ('', 0)], [1, 0]), ([('二', 0), ('', 0), ('一', 0)], [1, 2, 0]), ([('レ', 0), ('レ', 0), ('', 0)], [2, 1, 0]), ([('下', 0), ('二', 0), ('', 0), ('一', 0), ('上', 0)], [2, 3, 1, 4, 0]),
         ([('下', 1), ('二', 0), ('', 0), ('一', 0), ('中', 0), ('', 0), ('上', 0)], [0, 2, 3, 1, 5, 6, 4, 0]), ([('二', 0), ('', 0), ('一レ', 0), ('', 0)], [1, 3, 2, 0]), ([('レ', 1), ('二', 0), ('', 0), ('一', 0)], [0, 2, 3, 1, 0]), ([('三', 0), ('二', 0), ('', 0), ('一', 0)], [2, 3, 1, 0])]
    for m, w in T: assert order(m) == w, (m, order(m), w)
    assert verb('ナ変', '死ぬ') == ['死な', '死に', '死ぬ', '死ぬる', '死ぬれ', '死ね'] and verb('ダ下二', '出づ')[1] == '出で' and verb('サ変', '存す')[0] == '存せ'
    assert check([('知れ', 'ラ四:知る:已'), ('る', '助動:り:体:存続')])[0] == [] and check([('知ら', 'ラ四:知る:未'), ('る', '助動:り:体:存続')])[0]
    assert check([('言う', 'ハ四:言ふ:用:ウ音便'), ('たり', '助動:たり:終:完了')])[0] == [] and check([('来', 'カ変:来:未'), ('し', '助動:き:体:過去')])[0] == [] and check([('見', 'マ上一:見る:未'), ('る', '助動:る:終:受身')])[0]
    print('OK')
