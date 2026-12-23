#!/usr/bin/env python3
"""公開中の note 記事を「変わった所だけ」直すための変更票を作る（NOTE_DIFF_UPDATE.md）。

使い方:
  python3 notediff.py <前の原稿.html> <新しい原稿.html> <出力フォルダ> [<前の有料.html> <新しい有料.html>]

  前の原稿 = note に今入っている版（最後に note を更新した時の原稿。Drive の文書の書き出し）
  新しい原稿 = 直した後の原稿（DB の O・P列／まとめ記事は H列の今の文書の書き出し）

出力:
  票.md     … 人が読む変更票（「この段落の次で、ここだけ変える」）。Chrome にもこのまま渡せる
  ops.json  … Chrome のコードが読む変更の一覧と、直した後の本文の並び（見比べ用）
  判定は 票.md の頭：差分で直す（数か所）／まるごと入れかえる（8.3b）
"""
import sys, re, json, html, difflib, pathlib

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from retro_v2 import parse  # noqa: E402

LIMIT_RATIO = 0.25   # 変わった段落がこれより多い時は、まるごと入れかえの方が早くて確か
LIMIT_OPS = 15       # 変更のまとまりがこれより多い時も、まるごと


def tokens(blocks, start_after_hr=True):
    """原稿の段落を、note の本文に並ぶ物の単位にする。
    ('p'|'h2'|'h3'|'li', 文) / ('img', ファイル名, キャプション) / ('card', URL) / ('mark', 黄色い行) / ('qs'|'qe', '')"""
    if start_after_hr:
        i = next((n for n, b in enumerate(blocks) if b[0] == 'hr'), -1)
        blocks = blocks[i + 1:]
    out = []
    i = 0
    while i < len(blocks):
        k, t, h = blocks[i]
        if k == 'hr':
            out.append(('hr', '')); i += 1; continue
        m = re.match(r'［画像 (\S+) ([^］]+)］', t)
        if m:
            cap = ''
            if i + 1 < len(blocks) and blocks[i + 1][1].startswith('キャプション：'):
                cap = blocks[i + 1][1][len('キャプション：'):]; i += 1
            out.append(('img', m.group(2), cap)); i += 1; continue
        m = re.match(r'［カード：(\S+)', t)
        if m:
            if i + 1 < len(blocks) and blocks[i + 1][1].startswith('▶'):
                i += 1
            out.append(('card', m.group(1))); i += 1; continue
        if t.startswith('［引用ここから］'):
            out.append(('qs', '')); i += 1; continue
        if t.startswith('［引用ここまで］'):
            out.append(('qe', '')); i += 1; continue
        if t.startswith('［') and t.endswith('］') and not re.match(r'［\d', t):
            out.append(('mark', t)); i += 1; continue
        out.append((k if k in ('h2', 'h3', 'li') else 'p', t)); i += 1
    return out


def key(tok):
    return tok[0] + '|' + '|'.join(tok[1:])


def label(tok):
    k = tok[0]
    if k == 'img':
        return f'画像 {tok[1]}（キャプション：{tok[2]}）'
    if k == 'card':
        return f'カード {tok[1]}'
    if k in ('qs', 'qe'):
        return '引用の' + ('始まり' if k == 'qs' else '終わり')
    if k == 'mark':
        return f'目印 {tok[1]}'
    if k == 'hr':
        return '区切り線'
    return {'h2': '大見出し', 'h3': '小見出し', 'li': '箇条書き', 'p': '段落'}[k] + '：' + tok[1]


def textual(tok):
    return tok[0] in ('p', 'h2', 'h3', 'li')


def diff(old, new, part):
    sm = difflib.SequenceMatcher(a=[key(t) for t in old], b=[key(t) for t in new], autojunk=False)
    ops = []
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        if op == 'equal':
            continue
        # 目印：前の、本文の文がある段落（note の画面で探せる所）。同じ文が2つ以上ある時は「◯番目」
        j = a0 - 1
        while j >= 0 and not textual(old[j]):
            j -= 1
        anchor = old[j][1] if j >= 0 else ''
        nth = sum(1 for t in old[:j + 1] if textual(t) and t[1] == anchor) if anchor else 0
        o, n = old[a0:a1], new[b0:b1]
        kinds = {t[0] for t in o + n}
        # キャプションだけが変わった画像は「キャプションだけ」
        cap_only = len(o) == len(n) and all(x[0] == 'img' and y[0] == 'img' and x[1] == y[1] for x, y in zip(o, n))
        hand = sorted(k for k in kinds if k in ('img', 'card', 'mark', 'qs', 'qe', 'hr'))
        ops.append({
            'part': part, 'kind': 'caption' if cap_only else op, 'anchor': anchor, 'anchor_nth': nth,
            'old': [list(t) for t in o], 'new': [list(t) for t in n],
            'hand': [] if cap_only else hand,   # 文の貼り付けで済まない物（画像・カード・引用の形・動画など）
        })
    return ops


def main():
    if len(sys.argv) < 4:
        print(__doc__); sys.exit(1)
    of, nf, outd = sys.argv[1:4]
    pairs = [('無料部分', of, nf, True)]
    if len(sys.argv) >= 6:
        pairs.append(('有料部分', sys.argv[4], sys.argv[5], False))
    out = pathlib.Path(outd); out.mkdir(parents=True, exist_ok=True)
    allops, total, changed, expected = [], 0, 0, {}
    memo_changes = []
    for part, a, b, hr in pairs:
        A, B = parse(a), parse(b)
        if hr:  # 公開用メモのタイトル・ハッシュタグ
            def memo(bl, head):
                for k, t, h in bl:
                    if k == 'hr':
                        break
                    if t.startswith(head):
                        return t[len(head):]
                return ''
            for head in ('タイトル：', 'ハッシュタグ：'):
                x, y = memo(A, head), memo(B, head)
                if x != y:
                    memo_changes.append((head.rstrip('：'), x, y))
        ta, tb = tokens(A, hr), tokens(B, hr)
        ops = diff(ta, tb, part)
        allops += ops
        total += max(len(ta), 1)
        changed += sum(max(len(o['old']), len(o['new'])) for o in ops)
        expected[part] = [list(t) for t in tb]
    ratio = changed / total
    whole = ratio > LIMIT_RATIO or len(allops) > LIMIT_OPS
    lines = [f'# 変更票（{pathlib.Path(nf).name}）', '']
    lines.append(f'- 判定：**{"まるごと入れかえる（NOTE_UPDATE_CHROME.md の 8.3b）" if whole else "差分で直す（NOTE_DIFF_UPDATE.md）"}**'
                 f'（変わった物 {changed}／全体 {total} ＝ {ratio:.0%}、変更のまとまり {len(allops)}か所）')
    for h, x, y in memo_changes:
        lines.append(f'- {h}を変える：「{x}」→「{y}」')
    if not allops and not memo_changes:
        lines.append('- 本文の変更はありません。')
    lines.append('')
    for n, o in enumerate(allops, 1):
        where = f'「{o["anchor"][:40]}」' + (f'（同じ文の{o["anchor_nth"]}番目）' if o['anchor_nth'] > 1 else '') if o['anchor'] else '本文のいちばん上'
        lines.append(f'## {n}. {o["part"]}：{where} の次')
        if o['kind'] == 'caption':
            for x, y in zip(o['old'], o['new']):
                lines.append(f'- 画像 {x[1]} のキャプションを「{x[2]}」→「{y[2]}」')
        else:
            for t in o['old']:
                lines.append(f'- 消す：{label(t)}')
            for t in o['new']:
                lines.append(f'- 入れる：{label(t)}')
            if o['hand']:
                lines.append(f'- 手で入れる物：{"・".join(o["hand"])}（画像は Drive の U列のフォルダから、カードは URL を打って Enter、引用は範囲を選んで「引用」）')
        lines.append('')
    lines.append('ここに書いていない所は、変えない（見比べのコードで、直した後の本文が新しい原稿と同じになることを確かめる）。')
    (out / '票.md').write_text('\n'.join(lines), encoding='utf-8')
    (out / 'ops.json').write_text(json.dumps({'whole': whole, 'ratio': ratio, 'memo': memo_changes, 'ops': allops, 'expected': expected},
                                             ensure_ascii=False, indent=1), encoding='utf-8')
    print('\n'.join(lines[:3 + len(memo_changes)]))


if __name__ == '__main__':
    main()
