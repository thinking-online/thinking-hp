# -*- coding: utf-8 -*-
# 内容確認用のPDFを作る（スマホで読みやすい大きさ。2026-11-30、著者「移動しながらでも最終チェックできるように、内容確認用のPDFがほしい。写真も入れてほしい」）。
#   もと：全体原稿のGoogleドキュメントの中身（documents.get の形のJSON）。文字は、足さないし、直さない。太字・下線・色のついた所は、そのまま出す
#   絵：<絵のフォルダ>/<絵のID>.jpg があれば、その場所に入れる。なければ、「［図・写真］」と出す
#   使い方：python3 -I scripts/build_check_pdf.py <JSON> <出すHTML> [絵のフォルダ]
#           そのあと、NODE_PATH=$(npm root -g) node scripts/check_pdf_print.js <HTML> <PDF>
#   できたPDFと絵は、リポジトリには入れない（写真が入っているため）
import html, json, os, re, sys

ESC = lambda t: html.escape(t, quote=False)
ITEM = re.compile(r"^\s*(\d\d)\s*(×|【)")
LAB = {"章最初のページ", "導入文", "質問ページ", "本文", "頭のいい人と伸びない人の違い", "今日からできる3STEP", "まとめ", "参考イメージ",
       "伸びない人", "頭のいい人", "できた基準", "「できた」の基準"}

CSS = """
@page{size:120mm 213mm;margin:9mm 8mm 13mm}
*{box-sizing:border-box}
html{font-family:"Noto Sans CJK JP","Noto Sans JP",sans-serif;font-size:10.5pt;line-height:1.85;color:#16181d}
body{margin:0;overflow-wrap:anywhere}
.cover{height:185mm;display:flex;flex-direction:column;justify-content:center;break-after:page}
.cover .eye{color:#15467e;font-weight:900;font-size:9pt;letter-spacing:.08em;margin:0 0 3mm}
.cover h1{font-family:"Noto Serif CJK JP",serif;font-size:19pt;line-height:1.5;margin:0 0 5mm;break-before:auto;border:0;padding:0}
.cover p{color:#566070;font-size:9pt;line-height:1.8;margin:0 0 2mm}
nav{break-after:page}
nav h2{font-size:12pt;margin:0 0 3mm;color:#15467e}
nav a{display:block;color:#16181d;text-decoration:none;font-size:8.6pt;line-height:1.55;padding:.6mm 0}
nav a.p{font-weight:900;font-size:9.4pt;margin-top:2.6mm;color:#15467e}
h1{font-family:"Noto Serif CJK JP",serif;font-size:15.5pt;line-height:1.6;margin:0 0 6mm;padding-top:4mm;border-top:1.2mm solid #15467e;break-before:page;break-after:avoid}
h2{font-size:11.5pt;line-height:1.7;font-weight:900;margin:8mm 0 3mm;padding-left:2.5mm;border-left:1.1mm solid #15467e;break-after:avoid}
h2.item{break-before:page;border:0;padding:3mm 0 0;border-top:.4mm solid #c9ced8;margin:0 0 1mm;font-size:12.5pt}
h2.item .no{display:block;font-family:"Noto Serif CJK JP",serif;font-size:21pt;line-height:1.2;color:#15467e}
p{margin:0 0 3.6mm;white-space:pre-wrap}
p.maru{font-weight:900;font-size:12.5pt;line-height:1.7;margin:0 0 6mm}
p.sub{font-weight:900;font-size:11pt;margin:7mm 0 2.5mm;padding-left:2.5mm;border-left:1.1mm solid #15467e;break-after:avoid}
p.lab{font-weight:900;font-size:8.6pt;color:#15467e;letter-spacing:.06em;margin:6mm 0 1.5mm;break-after:avoid}
p.tab{font-size:8pt;line-height:1.7}
.sp{height:2.2mm}
b{font-weight:900}
mark{background:#fff2cc;color:inherit}
figure{margin:2mm 0 5mm;text-align:center;break-inside:avoid}
figure img{max-width:100%;max-height:165mm;border:.2mm solid #dfe3ea}
p.noimg{color:#8a93a3;font-size:8.6pt;text-align:center;border:.2mm dashed #c9ced8;padding:2mm;margin:2mm 0 5mm}
"""


def run_html(tr):
    ts, t = tr.get("textStyle", {}), tr["content"].rstrip("\n").replace("\u000b", "\n")
    if not t:
        return ""
    h = ESC(t)
    if ts.get("backgroundColor", {}).get("color"):
        h = "<mark>%s</mark>" % h
    if ts.get("underline") and not ts.get("link"):
        h = "<u>%s</u>" % h
    if ts.get("bold"):
        h = "<b>%s</b>" % h
    return h


def build(src, imgdir=None, date="2026/11/30"):
    with open(src, encoding="utf-8") as f:
        d = json.load(f)
    d = d.get("content", d)
    body = d["tabs"][0]["documentTab"]["body"]["content"]
    out, toc, n, blank, after_item, shown, missing = [], [], 0, True, False, 0, 0
    for e in body:
        p = e.get("paragraph")
        if p is None:
            continue
        text = "".join(x.get("textRun", {}).get("content", "") for x in p["elements"]).rstrip("\n")
        key = text.strip().strip("　")
        style = p.get("paragraphStyle", {}).get("namedStyleType", "NORMAL_TEXT")
        imgs = [x["inlineObjectElement"]["inlineObjectId"] for x in p["elements"] if "inlineObjectElement" in x]
        inner = "".join(run_html(x["textRun"]) for x in p["elements"] if "textRun" in x)
        if not key and not imgs:
            if not blank:
                out.append('<div class="sp"></div>')
            blank = True
            continue
        blank = False
        if key:
            n += 1
            hid = "h%d" % n
            if style == "HEADING_1":
                ttl = re.sub(r"^[⚫●]︎?", "", key)
                out.append('<h1 id="%s">%s</h1>' % (hid, ESC(ttl)))
                toc.append(("p", hid, ttl))
                after_item = False
            elif ITEM.match(key) and style != "NORMAL_TEXT":
                m = ITEM.match(key)
                rest = key[m.start(2):] if m.group(2) == "×" else key[m.end(1):]
                out.append('<h2 class="item" id="%s"><span class="no">%s</span>%s</h2>' % (hid, m.group(1), ESC(rest)))
                toc.append(("i", hid, key))
                after_item = True
            elif style != "NORMAL_TEXT":
                out.append('<h2 id="%s">%s</h2>' % (hid, ESC(re.sub(r"^[⚫●◻□]︎?", "", key))))
                after_item = False
            elif after_item and key.startswith("→○"):
                out.append('<p class="maru">%s</p>' % ESC(key))
                toc[-1] = ("i", toc[-1][1], toc[-1][2] + "　" + key)
                after_item = False
            elif re.match(r"^(?:[⚫●]︎?|■)\s*\S", key):
                out.append('<p class="sub">%s</p>' % ESC(re.sub(r"^(?:[⚫●]︎?|■)\s*", "", key)))
                after_item = False
            elif key in LAB or re.match(r"^STEP0\d$", key):
                out.append('<p class="lab">%s</p>' % ESC(key))
            else:
                tab = "\n" not in text and len(text) <= 60 and re.search(r"\S　{2,}\S", text)
                out.append('<p%s>%s</p>' % (' class="tab"' if tab else "", inner))
                after_item = False
        for iid in imgs:
            fn = iid.replace(".", "_") + ".jpg"
            if imgdir and os.path.exists(os.path.join(imgdir, fn)):
                out.append('<figure><img src="%s"></figure>' % (os.path.join(os.path.abspath(imgdir), fn)))
                shown += 1
            else:
                out.append('<p class="noimg">［図・写真］</p>')
                missing += 1
    nav = "".join('<a class="%s" href="#%s">%s</a>' % (k, hid, ESC(re.sub(r"\s+", " ", t))) for k, hid, t in toc)
    cover = ('<div class="cover"><p class="eye">内容確認用</p><h1>頭のいい人が絶対やらない勉強法<br><span style="font-size:11pt">（仮題）</span></h1>'
             '<p>朝倉 徹大（受験の王様）　／　%s 時点の原稿</p><p>全体原稿の文を、そのまま載せています（%s）。</p>'
             '<p>次のページの目次から、読みたい所へ飛べます。</p></div>'
             % (date, "図と写真も、入れています" if shown and not missing else ("図と写真は、一部だけ入っています" if shown else "図と写真は、入っていません")))
    doc = ('<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>内容確認用｜頭のいい人が絶対やらない勉強法（%s時点）</title><style>%s</style></head><body>'
           '%s<nav><h2>目次</h2>%s</nav>%s</body></html>' % (date, CSS, cover, nav, "\n".join(out)))
    return doc, shown, missing


if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    imgdir = sys.argv[3] if len(sys.argv) > 3 else None
    doc, shown, missing = build(src, imgdir)
    with open(dst, "w", encoding="utf-8") as f:
        f.write(doc)
    print("絵：入れた %d　ない %d　→ %s" % (shown, missing, dst))
