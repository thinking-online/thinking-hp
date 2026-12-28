#!/usr/bin/env python3
"""徹底解説の PDF のしおりから、大問の始まりのページを取り出して app/ippan/gakubu-pages.js を作る。2026/12/28
  使い方：python3 scripts/kouza-room/kaisetsu_pages.py PDFを置いたフォルダ（ファイル名は「学部の id_年度.pdf」「学部の id_年度-月日.pdf」）
  公開リポジトリなので、書くのは大問の番号とページだけ（本文の題名は書かない）。しおりの無い本は出さない（画面は1ページ目から開く）"""
import glob, json, os, re, sys
import pymupdf
PAT = r'大問\s*(\[\d\]|[0-9０-９IVXⅠ-Ⅻ]+(?:\s*[-－]?\s*[A-DＡ-Ｄ](?![a-z]))?|[A-D](?![a-z]))'
R = {}; none = []
def toc(d):   # しおり。無い本は、各ページのいちばん上の大きな見出しから
    t = d.get_toc()
    if t: return t
    for i, p in enumerate(d):
        S = [(s['size'], s['bbox'][1], s['text']) for b in p.get_text('dict')['blocks'] for l in b.get('lines', []) for s in l['spans'] if s['text'].strip()]
        if not S: continue
        big = max(x[0] for x in S); h = ''.join(x[2] for x in S if x[0] > big - 1 and x[1] < p.rect.height * .4)
        if big >= 15 and h and re.match(r'大問[\sIVX\d]+$', S[0][2].strip()): h = re.sub(r'\s', '', S[0][2]) + ' ' + h   # 小さな「大問I」の行の下に、大きな題名
        if big >= 15 and (re.match(PAT, h.strip()) or '解答一覧' in h): t.append([1, h.strip(), i + 1])
        elif any('解答一覧' in x[2] and x[0] > 11 for x in S): t.append([2, '解答一覧', i + 1])
    return t
for f in sorted(glob.glob(sys.argv[1] + '/*.pdf')):
    s, y = os.path.basename(f)[:-4].split('_'); d = pymupdf.open(f); L = []; end = 0; last = 0
    for lv, t, p in toc(d):
        m = re.match(PAT, t.strip())
        if lv == 1 and m and p > last: L.append([re.sub(r'\s+', ' ', m.group(1).strip('[]')).translate(str.maketrans('０１２３４５６７８９ＡＢＣＤ', '0123456789ABCD')), p]); last = p
        if not end and re.search('解答一覧', t) and p > 3: end = p
    if len(L) < 1 or [x[0] for x in L] != sorted(set(x[0] for x in L), key=[x[0] for x in L].index) or L[-1][1] > d.page_count: none.append(s + '_' + y + ' ' + str([x[1][:18] for x in toc(d)][:9])); continue
    R.setdefault(s, {})[y] = [L, end]
out = '/* 徹底解説（PDF）の、大問の始まりのページ。scripts/kouza-room/kaisetsu_pages.py が PDF のしおりから作る（手で直さない）。{ 学部: { 年度: [[[大問, ページ]…], 答えの一覧のページ（無ければ0）] } } */\nwindow.GAKUBU_PAGES = ' + json.dumps(R, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(os.path.dirname(__file__), '../../app/ippan/gakubu-pages.js'), 'w').write(out)
RO = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
for s in R:   # 途中の大問が抜けていないか（I の次が V など）
    for y, (L, e) in R[s].items():
        n = [re.sub(r'\s*[A-D]$', '', x[0]) or x[0] for x in L]; n = [RO['ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ'.index(x)] if x in 'ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ' else x for x in n]; n = list(dict.fromkeys(n))
        if n[0] == 'I' and n != RO[:len(n)] or not e: print('★ 確かめる：', s, y, L, e)
print(sum(len(v) for v in R.values()), '冊', len(out), 'バイト。大問が取れなかった本：', len(none)); print('\n'.join(none))
