"""
有料講座の印刷用 PDF を作る道具。2026/12/22
紙の下の帯（QRコード・「教材作成用」の文字）を本当に消して（上から白く塗るだけにしない）、「THINKING｜単元の名前｜ページ」と「複製・配布・転載は禁止」に置きかえる（塾長 2026/12/22）。
問題 PDF が無い単元（一覧の q が空）は、解説 PDF の問題文だけを並べて作る。
使い方：python print_pdf.py 一覧.json PDFの置き場 出す所   → 出す所/講座/単元の番号/q.pdf（問題）・a.pdf（解答と解説）
★ できた PDF は有料の中身。このリポジトリ（公開）には入れない。
"""
import json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import pymupdf

TOP = 765.0   # 帯の上の線（769）ごと消す


RULE = '購入した方だけが使えるプリントです。複製・配布・転載は禁止です。'


def foot(p, title, i, n):
    """帯：THINKING｜単元の名前｜ページ ＋ 複製・配布の禁止（塾長 2026/12/22）"""
    c = (.3, .35, .42)
    p.draw_line((28.3, 786), (566.9, 786), color=(.75, .78, .82), width=.6)
    x = 28.3; p.insert_text((x, 803), 'THINKING', fontname='hebo', fontsize=9.5, color=(.1, .16, .27)); x += pymupdf.get_text_length('THINKING', 'hebo', 9.5) + 2
    for t, f in [(z, 'helv' if z.isascii() else 'japan') for z in re.findall(r'[ -~]+|[^ -~]+', '｜' + title)]:   # 数字は細い字で（和文の数字は幅が広い）
        p.insert_text((x, 803), t, fontname=f, fontsize=9, color=c); x += pymupdf.get_text_length(t, f, 9)
    t = '%d / %d' % (i, n); p.insert_text((566.9 - pymupdf.get_text_length(t, 'helv', 9), 803), t, fontname='helv', fontsize=9, color=c)
    p.insert_text((28.3, 817), RULE, fontname='japan', fontsize=7.5, color=(.42, .47, .54))


def clean(src, dst, title):
    d = pymupdf.open(src)
    for i, p in enumerate(d):
        p.add_redact_annot(pymupdf.Rect(0, TOP, p.rect.width, p.rect.height), fill=(1, 1, 1))
        p.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_REMOVE if not any(b['bbox'][1] < TOP < b['bbox'][3] for b in p.get_image_info()) else pymupdf.PDF_REDACT_IMAGE_PIXELS, graphics=pymupdf.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED)
        for l in p.get_links(): p.delete_link(l)
        foot(p, title, i + 1, len(d))
    d.set_metadata({'title': title, 'author': 'THINKING'}); d.save(dst, garbage=4, deflate=True)


def questions(src, dst, title):
    """解説 PDF から問題文だけを抜き出して並べる"""
    s = pymupdf.open(src); parts = []; cur = None
    for i, p in enumerate(s):
        heads = []
        for b in p.get_text('dict')['blocks']:
            for l in b.get('lines', []):
                t = ''.join(x['text'] for x in l['spans']).replace('\u200b', '').strip()
                if l['bbox'][0] < 32 and l['spans'] and abs(l['spans'][0]['size'] - 12) < .3 and l['bbox'][3] < TOP and (re.match(r'^問題\s*\d', t) or t in ('正解', '解説・補足')): heads.append((l['bbox'][1], t[:2] == '問題'))
        y = 26.0
        for hy, isq in sorted(heads) + [(TOP, None)]:
            if cur is not None and hy - 26 > y: cur.append((i, y, hy - (4 if isq is None else 24)))
            if isq is None: break
            if isq: cur = []; parts.append(cur); y = hy - 4
            else: cur = None
    o = pymupdf.open(); pg, y = None, 0
    for q in parts:
        h = sum(b - a for _, a, b in q)
        if pg is None or y + h > TOP: pg = o.new_page(width=595.3, height=841.9); y = 28
        for i, a, b in q:
            pg.show_pdf_page(pymupdf.Rect(0, y, 595.3, y + b - a), s, i, clip=pymupdf.Rect(0, a, 595.3, b)); y += b - a
        y += 18
    for i, p in enumerate(o): foot(p, title, i + 1, len(o))
    o.set_metadata({'title': title, 'author': 'THINKING'}); o.save(dst, garbage=4, deflate=True)


def go(j):
    k, i, u, src, dst = j; d = os.path.join(dst, k, str(i)); os.makedirs(d, exist_ok=True)
    name = (u['part'] + ' ' if u.get('part') else '') + u['t']
    if u['q']: clean(os.path.join(src, u['q']), d + '/q.pdf', name + '（問題）')
    else: questions(os.path.join(src, u['a']), d + '/q.pdf', name + '（問題）')
    clean(os.path.join(src, u['a']), d + '/a.pdf', name + '（解答・解説）')


if __name__ == '__main__':
    data = json.load(open(sys.argv[1])); only = sys.argv[4:]
    js = [(k, i, u, sys.argv[2], sys.argv[3]) for k, v in data.items() for i, u in enumerate(v) if not only or k + '/' + str(i) in only]
    with ProcessPoolExecutor() as ex: list(ex.map(go, js))
    print(len(js), '単元の PDF を作りました')
