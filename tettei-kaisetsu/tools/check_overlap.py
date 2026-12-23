"""解説PDFの文字の重なり（表の記号の列が長くて、となりの列にかぶるなど）を、画像を見ずに探す。

使い方: python3 tools/check_overlap.py <本.pdf> [<本.pdf> …]     （pip install pymupdf）
  1冊1秒ほど。重なりのあるページと、重なった2つの文字を出す（1ページに1つだけ）。無ければ「なし」。
"""
import sys
import pymupdf


def overlaps(path):
    found = []
    for n, page in enumerate(pymupdf.open(path), 1):
        spans = sorted(((s['bbox'], s['text']) for b in page.get_text('dict')['blocks'] if b['type'] == 0
                        for l in b['lines'] for s in l['spans'] if s['text'].strip()), key=lambda x: x[0][1])
        hit = next(((a, b) for i, (A, a) in enumerate(spans) for B, b in spans[i + 1:]
                    if B[1] <= A[3] and min(A[2], B[2]) - max(A[0], B[0]) > 8 and min(A[3], B[3]) - max(A[1], B[1]) > 5), None)
        if hit: found.append((n, hit[0][:20], hit[1][:20]))
    return found


for f in sys.argv[1:]:
    r = overlaps(f); print(f.split('/')[-1], '：', r or 'なし')
