#!/usr/bin/env python3
"""サンプルPDF（無料公開）を、本の PDF から必要なページだけ抜いて作る（NOTE_TEMPLATE「サンプルPDF」）。

使い方: python3 mksample.py <本.pdf> <ページ 例 1-6,98,99> <出力.pdf> --font-dir <フォント>

各ページの下に「サンプル（全◯ページ中◯ページ｜このページは本編の◯ページ）｜本編は note で販売中」を入れる。
--mask 22:0.064:0.364 … 本編の22ページの上から6.4%〜36.4%（となりの設問の採点チェックなど、有料の所）を白くする。
そのページは画像にするので、下の文字も残らない。何か所でも書ける。
白い所に入れる文は、4つめに書くと変えられる（例 15:0.45:0.93:次の設問の解説です。空にすると文は入らない）。
ページは表紙・注意・目次・全体像・時間配分と、1問まるごとで公開した1問だけ（合わせて6〜10ページ）。
目次のリンクは消す（残すと、飛び先の本編のページが、見えないままサンプルの中に入る）。書き出した後に、隠れたページが0か確かめる。
"""
import sys, os, io, pathlib
from pypdf import PdfReader, PdfWriter


def masked(src, n, areas, fd):
    """本編の n ページを画像にし、areas（上からの割合）を白くした1ページ。"""
    import subprocess
    from PIL import Image, ImageDraw, ImageFont
    png = subprocess.run(['pdftoppm', '-r', '200', '-f', str(n), '-l', str(n), '-png', src], capture_output=True, check=True).stdout
    im = Image.open(io.BytesIO(png)).convert('RGB'); d = ImageDraw.Draw(im); W, H = im.size
    f = ImageFont.truetype(fd + '/MPLUSRounded1c-Medium.ttf', 30)
    for y0, y1, t in areas:
        d.rectangle([0, int(H * y0), W, int(H * y1)], fill='white')
        d.text((W / 2, H * (y0 + y1) / 2), f'（{t}）' if t else '', font=f, fill='#555555', anchor='mm')
    b = io.BytesIO(); im.save(b, 'PDF', resolution=200.0, quality=88)
    b.seek(0); return PdfReader(b).pages[0]


def hidden_pages(path):
    """PDF の中に入っているのに、開いても見えないページの数。"""
    from pypdf.generic import IndirectObject
    r = PdfReader(path); seen = {p.indirect_reference.idnum for p in r.pages}; n = 0
    for i in set(r.xref_objStm) | {k for g in r.xref.values() for k in g}:
        if i in seen: continue
        o = r.get_object(IndirectObject(i, 0, r))
        n += isinstance(o, dict) and o.get('/Type') == '/Page'
    return n


def main():
    src, spec, out = sys.argv[1:4]
    fd = os.path.abspath(sys.argv[sys.argv.index('--font-dir') + 1])
    pages = []
    for s in spec.split(','):
        a, _, b = s.partition('-')
        pages += range(int(a), int(b or a) + 1)
    r = PdfReader(src); total = len(r.pages)
    assert 6 <= len(pages) <= 10, f'{len(pages)}ページ（6〜10ページにする）'
    lines = ''.join(f'<div class="p"><span>サンプル（全{total}ページ中{len(pages)}ページ｜このページは本編の{n}ページ）｜本編は note で販売中</span></div>' for n in pages)
    css = ("@font-face{font-family:R;src:url('file://%s/MPLUSRounded1c-Bold.ttf')}@page{size:A4;margin:0}*{margin:0}"
           ".p{height:297mm;position:relative;page-break-after:always;overflow:hidden}.p:last-child{page-break-after:auto}"
           "span{position:absolute;bottom:3mm;left:50%%;transform:translateX(-50%%);font:9.5px R;line-height:1;padding:3px 10px;background:#fff;color:#333;white-space:nowrap}") % fd
    tmp = pathlib.Path(out).with_suffix('.tmp.html')
    tmp.write_text(f'<meta charset="utf-8"><style>{css}</style>{lines}', encoding='utf-8')
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        exe = os.environ.get('CHROMIUM_PATH', '/opt/pw-browsers/chromium')
        b = p.chromium.launch(executable_path=exe) if os.path.isfile(exe) else p.chromium.launch()
        pg = b.new_page(); pg.goto('file://' + str(tmp.resolve()))
        pdf = pg.pdf(prefer_css_page_size=True); b.close()
    tmp.unlink()
    ov = PdfReader(io.BytesIO(pdf)); assert len(ov.pages) == len(pages)
    masks = {}
    for i, a in enumerate(sys.argv):
        if a == '--mask':
            n, y0, y1, *t = sys.argv[i + 1].split(':', 3); masks.setdefault(int(n), []).append((float(y0), float(y1), t[0] if t else 'ほかの設問の解説です。サンプルでは省いています'))
    assert all(n in pages for n in masks), '--mask のページがサンプルに無い'
    for q in [*r.pages, *ov.pages]:
        for k in ('/Annots', '/B', '/AA'): q.pop(k, None)  # リンクの飛び先のページごと写るのを防ぐ
    w = PdfWriter()
    for n, o in zip(pages, ov.pages):
        g = w.add_page(masked(src, n, masks[n], fd) if n in masks else r.pages[n - 1]); g.merge_page(o)  # 先に写してから重ねる（元のページに重ねると、表示が消えるページがある）
    w.compress_identical_objects(remove_unreferenced=True)
    w.write(out)
    miss = [n for n, g in zip(pages, PdfReader(out).pages) if 'サンプル（' not in g.extract_text()]
    assert not miss, f'下の「サンプル」の表示が無いページ：本編の{miss}ページ'
    h = hidden_pages(out)
    if h: os.remove(out); sys.exit(f'見えない本編のページが {h} 枚入っている（書き出しを取り消した）')
    print(out, len(pages), 'ページ', os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()
