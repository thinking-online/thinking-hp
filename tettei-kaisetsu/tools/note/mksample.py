#!/usr/bin/env python3
"""サンプルPDF（無料公開）を、本の PDF から必要なページだけ抜いて作る（NOTE_TEMPLATE「サンプルPDF」）。

使い方: python3 mksample.py <本.pdf> <ページ 例 1-6,98,99> <出力.pdf> --font-dir <フォント>

各ページの下に「サンプル（全◯ページ中◯ページ｜このページは本編の◯ページ）｜本編は note で販売中」を入れる。
ページは表紙・注意・目次・全体像・時間配分と、1問まるごとで公開した1問だけ（合わせて6〜10ページ）。
"""
import sys, os, io, pathlib
from pypdf import PdfReader, PdfWriter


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
    w = PdfWriter()
    for n, o in zip(pages, ov.pages):
        g = w.add_page(r.pages[n - 1]); g.merge_page(o)  # 先に写してから重ねる（元のページに重ねると、表示が消えるページがある）
    w.compress_identical_objects(remove_unreferenced=True)
    w.write(out)
    miss = [n for n, g in zip(pages, PdfReader(out).pages) if 'サンプル（' not in g.extract_text()]
    assert not miss, f'下の「サンプル」の表示が無いページ：本編の{miss}ページ'
    print(out, len(pages), 'ページ', os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()
