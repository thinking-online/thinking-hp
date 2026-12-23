"""整序（並べかえ）の誤答の例を、実際に並べて確かめる（QA_BRIEF の項目12）。

使い方: python3 tools/check_seijo.py <例の一覧.json>
JSON は設問ごとの配列（中身は本の文なので、リポジトリに置かない）：
  {"q":"大問IV 設問5", "items":{"a":"as","b":"finding",…}, "extra":["x"],   # extra＝使わない不要語の記号
   "correct":["c","e",…], "pos":[2,5] または "all", "key":{"2":"e","5":"f"},   # key＝本の正解の表示
   "ng":[{"text":"例の書き方","order":["c","b",…]}]}
  補う語は "+語"、空所内で印刷済みの語は "=語" と書く。並びでない例は order を null にする。
出る印：◆ 正解の並びと本の答えが合わない／◇ 正解の語が語群と合わない／★ 点が落ちない例（答える番号の記号が正解と同じ）／△ 例の語の過不足
"""
import json, sys
from collections import Counter as C


def main():
    data = json.load(open(sys.argv[1], encoding='utf-8')); bad = 0
    for d in data:
        q, it, c, pos, ex = d['q'], d.get('items') or {}, d['correct'], d['pos'], d.get('extra') or []
        want = C(k for k in it if k not in ex); words = lambda o: C(x for x in o if x[0] not in '+=')
        def out(*a):
            nonlocal bad; bad += 1; print(*a)
        if it and words(c) != want: out('◇', q, '足りない', dict(want - words(c)), '余分', dict(words(c) - want))
        for p in ([] if pos == 'all' else pos):
            k = (d.get('key') or {}).get(str(p))
            if k and (p > len(c) or c[p - 1].lstrip('+=') != k): out('◆', q, f'{p}番目：並びでは {c[p-1:p]}・本の答えは {k}')
        for g in d['ng']:
            o = g.get('order')
            if not o: continue
            if o == c or (pos != 'all' and all(p <= len(o) and o[p - 1] == c[p - 1] for p in pos)): out('★', q, g['text'])
            if it and words(o) != want: out('△', q, g['text'], '足りない', dict(want - words(o)), '余分', dict(words(o) - want))
    print(f'設問 {len(data)}・例 {sum(len(d["ng"]) for d in data)}・印 {bad}')


if __name__ == '__main__':
    main()
