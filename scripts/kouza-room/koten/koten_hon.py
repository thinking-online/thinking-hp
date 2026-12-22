"""
原文の一覧（原稿と同じ所に置く genbun.py の SRC）を、手元に取りこんだ版の本文と1文ずつ照らす。2026/12/22
使い方：python3 koten_hon.py 本文のフォルダ genbun.py 出す一覧.md
  ・v に書いた「その版の字のまま」が、本当にその版の中にあるか（空白だけ無視）
  ・使う形（use）との字のちがいを、全部書き出す（旧字体→新字体だけなら「同じ」）。ちがいの理由が n に無い物は止まる
"""
import sys, re, os, difflib, importlib.util
OLD = dict(zip('將爲當勵應鄉郷樂髙滿澤裝萬體國學來歸對傳圖讀讚惡善會發續變與豫餘聲處辭亂嚴實寫寶禮靈譽獨觀關齒兒晝櫻廣氣兩單賣經輕勞榮營戰戲獻縣黨點驛圓團擔拂佛顏狀步每海獻眞恆爭靜淨壽從縱盡證覺擧齋濟劍儉險驗攝澁稻假拜拔敕爾巢', '将為当励応郷郷楽高満沢装万体国学来帰対伝図読讃悪善会発続変与予余声処辞乱厳実写宝礼霊誉独観関歯児昼桜広気両単売経軽労栄営戦戯献県党点駅円団担払仏顔状歩毎海献真恒争静浄寿従縦尽証覚挙斎済剣倹険験摂渋稲仮拝抜勅爾巣'))
nz = lambda t: ''.join(OLD.get(c, c) for c in re.sub(r'（〔[^〕]*〕）|[、。，．？！「」『』\s]', '', t))
s = importlib.util.spec_from_file_location('g', sys.argv[2]); g = importlib.util.module_from_spec(s); s.loader.exec_module(g)
bad, L = [], ['# 原文を照らした一覧', '', '| 番号 | 使う形 | 出典 | 照らした版と、その版の字 | 字のちがい | 直した所・版のちがい |', '|---|---|---|---|---|---|']
for k, r in g.SRC.items():
    cell, diff = [], []
    if len(r['v']) + r.get('jti', 0) < 2: bad.append(f'{k}：照らした版が1つだけ')
    for f, raw in r['v']:
        p = os.path.join(sys.argv[1], f + '.txt'); t = re.sub(r'\s+|\u200b', '', open(p).read())
        if re.sub(r'\s', '', raw) not in t: bad.append(f'{k}：{f} に「{raw}」が無い')
        a, b = nz(r['use']), nz(raw); d = [f'{a[i:j] or "（無し）"}←{b[x:y] or "（無し）"}' for op, i, j, x, y in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes() if op != 'equal']
        cell.append(f'{f}「{raw}」'); diff.append('・'.join(d) or '同じ')
        if d and not r['n']: bad.append(f'{k}：字のちがい {d} の理由が無い')
    if r.get('jti'): cell.append('バージニア大学 日本古典テキスト（目で見た）')
    L.append(f'| {k} | {r["use"]} | {r["cite"]} | {"<br>".join(cell)} | {"<br>".join(diff)} | {r["n"]} |')
open(sys.argv[3], 'w').write('\n'.join(L) + '\n'); print(len(g.SRC), '文', 'ちがう所', len(bad)); [print(' -', b) for b in bad]; sys.exit(bool(bad))
