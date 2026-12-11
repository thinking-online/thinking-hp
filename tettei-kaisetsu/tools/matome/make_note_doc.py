#!/usr/bin/env python3
"""まとめ記事の原稿 free_doc.html から、Google ドキュメントに上げる版（note 用の黄色い目印入り）を作る。
使い方: python3 make_note_doc.py free_doc.html free_doc_note.html
- blockquote → ［引用ここから］〜［引用ここまで］
- pre → ［コードここから］〜［コードここまで］（1行1段落、空き行は「（空き行）」）
- URL だけの段落 → 直前に［カード：…］
画像フォルダのリンクなど、公開用メモの［あとで入れる：…］は手で埋める（ID はリポジトリに書かない）。
"""
import re, sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
Y = '<p style="background:#fff3c4"><b>{}</b>{}</p>'
s = s.replace('<blockquote>', Y.format('［引用ここから］', '（ここから下、次の［引用ここまで］の前までを note の「引用」にする）') + '\n')
s = s.replace('</blockquote>', '\n' + Y.format('［引用ここまで］', ''))
def pre(m):
    lines = m.group(1).strip('\n').split('\n')
    out = [Y.format('［コードここから］', '（ここから下、［コードここまで］の前までの行を、note の「＋」→「コード」に1行ずつそのまま入れる。（空き行）は何も書かない行）')]
    out += ['<p style="font-family:monospace">' + (l if l.strip() else '（空き行）') + '</p>' for l in lines]
    out.append(Y.format('［コードここまで］', ''))
    return '\n'.join(out)
s = re.sub(r'<pre>(.*?)</pre>', pre, s, flags=re.S)
s = re.sub(r'(<p>https://note\.com/[^<\s]+</p>)', lambda m: Y.format('［カード：すぐ下のURLの行の最後で Enter を押してカードにし、この黄色い行は消す］', '') + '\n' + m.group(1), s)
open(dst, 'w', encoding='utf-8').write(s)
print('pre', s.count('［コードここから］'), 'quote', s.count('［引用ここから］'), 'card', s.count('［カード'))
