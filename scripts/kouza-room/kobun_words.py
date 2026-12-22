"""
塾のオリジナル「イラスト古文単語300」のドキュメント（Google ドキュメントを API で読んだ JSON）→ 古文単語帳の words.json。2026/12/22
順番は動画・ドキュメントの番号どおり（塾長）。「追加 18語」（動画に入れない・書きかけ）は入れない。
1語：[番号, 単語, 漢字, [意味…], コアイメージ, [解説の段落…], 動画の開始（秒）]（絵は 講座/w/番号.webp）
使い方：python kobun_words.py ドキュメント.json 出す所/kobun 補い.json 動画の時刻.json   ★ できた物は有料の中身。リポジトリには入れない
"""
import json, os, re, sys
d = json.load(open(sys.argv[1])); d = d.get('content', d)['tabs'][0]['documentTab']
MARK = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫'
W, cur = [], None
for e in d['body']['content']:
    p = e.get('paragraph')
    if not p: continue
    rs = [x['textRun'] for x in p['elements'] if 'textRun' in x and not x['textRun'].get('textStyle', {}).get('strikethrough')]
    t = ''.join(r['content'] for r in rs).replace('\x0b', '\n').strip()
    head = p['paragraphStyle'].get('namedStyleType', '').startswith('HEADING')
    if head:
        m = re.match(r'【\s*(\d+)\s*[｜|]\s*(.+?)】?$', t)
        if '追加' in t or (not m and cur): break
        if m:
            k = re.match(r'^(.*?)\s*[（(](.+?)[）)]\s*$', m[2]); cur = {'n': int(m[1]), 'w': (k[1] if k else m[2]).strip(), 'k': k[2].strip() if k else '', 'p': []}; W.append(cur)
        continue
    if cur:
        for ln in t.split('\n'):
            ln = ln.strip()
            if ln: cur['p'].append((ln, bool(rs) and all(r.get('textStyle', {}).get('bold') for r in rs if r['content'].strip())))
SKIP = re.compile(r'^(それでは|では|じゃあ|さあ|続いて|つづいて|まず)?[、,]?.{0,14}(次|つぎ|目)の?(単語|は).{0,24}$|^古文?単語帳.{0,24}$|^単語帳.{0,24}$|^「[^」]{1,14}」$|^コアイメージ.{0,14}$|^漢字(で|だと).{0,24}$|^(とか|などなど|など).{0,24}(が|けど|けど、|\.+|…+)$')
def tidy(m):   # 意味の前後の「」を外す（「飽かず」の形で、のような途中の「」は残す）
    if m.count('「') == 1 and m[0] == '「': m = m.replace('「', '').replace('」', '')
    if m.count('」') == 1 and '「' not in m: m = re.sub(r'^([（(［]?)', r'\1「', m)   # もとの文書で「 が抜けている物
    if m.count('）') + m.count(')') == 1 and not re.search('[（(]', m): m = '（' + m
    return re.sub(r'^（([^）〕]*)〕', r'（\1）', m).strip()
FIX = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else {}   # 機械で読みきれない語の補い { 番号: { m: [意味], c: コアイメージ } }（これも中身なので、リポジトリの外に置く）
JUNK = re.compile(r'^(とか|などなど|など|って)?.{0,6}(色々と|いろいろと|意味が?)?(書いて|書いとり|載って|って書いて|って感じで書いて|って意味).{0,16}(が|けど)[、。,.…]*$|^(想像してみて|イメージして).{0,4}$')
out = []
for c in W:
    mean, core, body, stage = [], '', [], 0
    for i, (ln, b) in enumerate(c['p']):
        m = re.match('^[%s]+\\s*(.+)$' % MARK, ln)
        if not core and m and not re.fullmatch('[%s]+' % MARK, ln): mean.append(re.sub(r'[。．]$', '', m[1]).strip()); continue
        if not core and SKIP.match(ln): continue
        if not core and mean and b and len(ln) <= 44: core = re.sub(r'^[『「](.*)[』」]$', r'\1', ln); continue
        ln = re.sub(r'[\u0080-\u009f\ufffd]|ð|[\ue000-\uf8ff]', '', ln).strip()   # もとの文書でこわれている絵文字
        if ln and not re.fullmatch('[%s]+' % MARK, ln) and not (len(body) < 3 and JUNK.match(ln)): body.append(ln)
    f = FIX.get(str(c['n']), {}); mean = [tidy(m) for m in f.get('m', mean)]; core = f.get('c', core)
    body = [b for b in body if b.strip('「」『』“”') != core.strip('「」『』“”')]
    core = re.sub(r'\\', '', core)
    out.append([c['n'], c['w'], c['k'], mean, core, body])
if len(sys.argv) > 2:
    os.makedirs(sys.argv[2], exist_ok=True); json.dump(out, open(sys.argv[2] + '/words.json', 'w'), ensure_ascii=False, separators=(',', ':'))
if len(sys.argv) > 4:   # 動画の目次の時刻（秒の並び）
    T = json.load(open(sys.argv[4])); assert len(T) == len(out)
    for o, t in zip(out, T): o.append(t)
    json.dump(out, open(sys.argv[2] + '/words.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), '語・番号どおり', [x[0] for x in out] == list(range(1, len(out) + 1)))
print('意味なし', [(x[0], x[1]) for x in out if not x[3]]); print('コアなし', [(x[0], x[1]) for x in out if not x[4]])
