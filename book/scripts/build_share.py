# -*- coding: utf-8 -*-
# 編集の方に見てもらう「原稿のご確認ページ」を作る。1つの入口のページから、台本・形の候補・タイトル案などへ飛べる。
#   python3 -I scripts/build_share.py   → build/共有ページ/
#     site/      そのままウェブサイトに置ける一式（index.html から始まる。Word・PDF もここに入る）
#     artifact/  同じ入口のページを、Claude の Artifact 用にしたもの（index.html だけ。ほかのページは site/ のものを使う）
# 2026-11-20：入口を、部分ごとに見る形に変えた（巻頭ページ／はじめに／第1章…。できた部分だけ読める）。下の説明は、前の形（main_old）のもの。
# 入っているページ：
#   index.html     入口（台本、形の候補、タイトル案、目次、イラストのラフ案、ご相談したいこと）
#   daihon35.html  台本・35個の版（横書きで通して読む）
#   daihon45.html  台本・45個の版（同じ）
#   book45.html / book35.html   本の形（A5・縦書き）で見る
#   katachi.html   同じ項目を、4つの形で組んだ見本
#   rough.html     イラストのラフ案（2コマの言葉の一覧）
# どのページにも、検索に出ないようにする印（noindex）を入れている。
import html, os, re, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import assemble_book as Z
import book_data as K
import v4_data as V
import assemble_v4 as B
import assemble_v6 as A6
import build_book_pdf as BP
import build_v4_pdf as P4
import build_v3_pdf as P3

ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "build", "共有ページ")
SITE = os.path.join(OUT, "site")
esc = lambda s: html.escape(s, quote=False)
DATE = "2026年11月20日"
TITLE = K.TITLES[0]
FONT = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700;900&family=Noto+Serif+JP:wght@500;700&display=swap">'
HEAD = '<meta charset="utf-8"><meta name="robots" content="noindex,nofollow,noarchive">'
BACK = '<a class="back" href="./" onclick="if(document.referrer&&history.length>1){history.back();return false}">← 一覧にもどる</a>'
# 版ごとの数（本の形のPDFで、実際に流した数。字数は、空白をのぞいた数）
FACTS = {"35": dict(pages=327, chars="約12万字", items=35), "45": dict(pages=390, chars="約13万7千字", items=45), "step": dict(pages=319)}


def write(name, text):
    with open(os.path.join(SITE, name), "w", encoding="utf-8") as f:
        f.write(text)


# ---------------------------------------------------------------- 台本を、横書きで通して読むページ
READ_CSS = P4.CSS + BP.CSS[len(P4.CSS):] + """
/* 画面で読むための上書き */
html{background:#eef0f4;color-scheme:light;font-size:11.4pt}
body{background:#fff;max-width:820px;margin:0 auto;padding:0 max(18px,env(safe-area-inset-left,0px)) 90px;box-shadow:0 0 0 1px #dfe3ea}
@media(min-width:900px){body{padding:0 58px 110px}}
.bar{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid #dfe3ea;margin:0 -18px 18px;padding:9px 18px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;font-size:9.5pt}
@media(min-width:900px){.bar{margin:0 -58px 24px;padding:10px 58px}}
.bar .back{color:#15467e;font-weight:700;text-decoration:none}
.bar b{font-weight:700}
.bar select{font:inherit;font-size:9.5pt;padding:3px 6px;border:1px solid #c9ced8;border-radius:6px;background:#fff;color:#16181d;max-width:100%}
.top h1{font-size:19pt;line-height:1.5;font-weight:900;margin:8mm 0 2mm}
.top p{color:#555;font-size:10pt;margin:0 0 2mm}
.sec{scroll-margin-top:56px}
.text,.item,.col,.toc{margin-top:22mm}
.chdoor{margin-top:26mm;padding-top:10mm;border-top:3px solid #15467e}
.grp{margin-top:18mm;padding-top:0;text-align:left;border-left:6px solid #15467e;padding-left:5mm}
.grp p,.grp .g3{text-align:left}
.cover{display:none}
pre{overflow-x:auto}
"""


def reading(mode):
    """mode: "35" か "45"。版に合わせて、組み立ての材料を入れかえてから、同じ作り方でHTMLにする。"""
    if mode == "35":
        BP.Z, BP.K, BP.V, BP.B = A6.Z6, A6.K6, A6.V6, A6.B6
        P4.B, P4.V = A6.B6, A6.V6
    else:
        BP.Z, BP.K, BP.V, BP.B = Z, K, V, B
        P4.B, P4.V = B, V
    P4.kind = lambda kk: ""     # 「新しく書いた」などの、こちらの作業用の印は出さない
    Zm, Km, Vm, Bm = BP.Z, BP.K, BP.V, BP.B
    n_all = FACTS[mode]["items"]
    parts, nav = [], []
    def add(sid, label, h):
        parts.append('<div class="sec" id="%s">%s</div>' % (sid, h))
        if label:
            nav.append((sid, label))
    for kind, name, md in Zm.sections():
        if kind == "cover":
            continue
        if kind == "toc":
            add("mokuji", "目次", BP.toc_html().replace("<p class=\"line\">45を、1枚に</p>", "<p class=\"line\">%dを、1枚に</p>" % n_all))
        elif kind == "text":
            add("t%d" % len(parts), name.replace("巻末　", "巻末｜"), BP.text_html(md))
        elif kind == "door":
            if name == "第1章":
                intro = P3.body_html(Zm.to_md(Zm.master(Km.CH1_INTRO)))
                h = ('<section class="chdoor"><div class="cno">第1章</div><h1>%s</h1><p class="fld">【%s】　01〜06番</p><div class="intro">%s</div></section>'
                     % (esc(Km.CH1_TITLE), esc(Km.CH1_SUB), intro))
                label = "第1章　" + Km.CH1_TITLE
            else:
                num, fuda, title, sub, groups = [c for c in Vm.CHAPTERS if "第%d章" % c[0] == name][0]
                ks = [kk for _, items in groups for kk in items]
                h = ('<section class="chdoor"><div class="cno">第%d章</div><h1>%s</h1><p class="fld">【%s】　%s〜%s番</p>%s<div class="intro">%s</div></section>'
                     % (num, esc(title), esc(fuda), ks[0], ks[-1], ('<p class="sub">%s</p>' % esc(sub)) if sub else "", P3.body_html(Bm.read_new("ch%d_導入" % num))))
                label = "第%d章　【%s】%s" % (num, fuda, title)
            add("ch" + name[1], label, h)
        elif kind == "group":
            num, fuda, title, sub, groups = [c for c in Vm.CHAPTERS if any(g[0] == name for g in c[4])][0]
            items = [g[1] for g in groups if g[0] == name][0]
            lines = "<br>".join("%s　%s" % (kk, esc(Vm.ITEMS[kk]["t"])) for kk in items)
            add("g%d" % len(parts), "", '<section class="grp"><p class="g1">第%d章　【%s】</p><p class="g2">%s</p><p class="g3">%s</p></section>' % (num, esc(fuda), esc(name), lines))
        elif kind == "item1":
            add("i" + name, "　%s　絶対法則%s　%s" % (name, name, Km.CH1_MOKUJI[name][0]), BP.item1_html(name))
        elif kind == "item":
            add("i" + name, "　%s　%s" % (name, Vm.ITEMS[name]["t"]), P4.item_html(name, BP.hito_html(name)))
        elif kind == "column":
            src = [(s, nm) for k, s, nm in Km.COLUMNS if (Zm.column(s, nm) or ("",))[0] == name][0]
            add("c%d" % len(parts), "", BP.column_html(Zm.column(*src)))
    BP.Z, BP.K, BP.V, BP.B = Z, K, V, B
    P4.B, P4.V = B, V
    f = FACTS[mode]
    opts = "".join('<option value="%s">%s</option>' % (sid, esc(label)) for sid, label in nav)
    return ('<!doctype html><html lang="ja"><head>%s<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>台本　%d個の版</title>%s<style>%s</style></head><body>'
            '<div class="bar">%s<b>台本　%d個の版</b><select id="jump" aria-label="読みたい所へ飛ぶ"><option value="">読みたい所へ飛ぶ</option>%s</select></div>'
            '<div class="top"><h1>%s<span style="font-size:11pt;font-weight:700;color:#555">（仮題）</span></h1><p>%s　／　%s</p>'
            '<p>%d個の版（第1章の6個 ＋ %d個）。%s。A5・縦書きで組むと、%dページの見込みです。黄色の線は、原稿のマーカーの印です。</p></div>'
            '%s<script>document.getElementById("jump").addEventListener("change",function(){if(this.value){document.getElementById(this.value).scrollIntoView();this.value=""}});</script></body></html>'
            % (HEAD, n_all, FONT, READ_CSS, BACK, n_all, opts, esc(TITLE), esc(K.AUTHOR), DATE, n_all, n_all - 6, f["chars"], f["pages"], "\n".join(parts)))


# ---------------------------------------------------------------- 本の形（縦書き）で見るページ
def book(mode):
    arg, name = {"35": ("s35", "本の形_35個の版"), "45": ("max", "本の形_マックス版")}[mode]
    subprocess.check_call([sys.executable, "-I", os.path.join(HERE, "build_tate_book.py"), arg, "--html"])
    t = open(os.path.join(ROOT, "build", name + ".html"), encoding="utf-8").read()
    extra = ('<meta name="robots" content="noindex,nofollow,noarchive"><meta name="viewport" content="width=560">' + FONT + '<style>'
             'html{background:#e8e6e1}body{margin:0 auto !important;padding:46px 0 60px}'
             '.page{margin:0 auto 14px;box-shadow:0 1px 4px rgba(0,0,0,.18)}'
             '.topbar{position:fixed;top:0;left:0;right:0;z-index:9;background:#fff;border-bottom:1px solid #d5d8de;padding:8px 14px;font:700 13px "Noto Sans JP",sans-serif;display:flex;gap:14px;align-items:center}'
             '.topbar a{color:#15467e;text-decoration:none}.topbar span{font-weight:400;color:#555;font-size:12px}'
             '@media print{.topbar{display:none}body{padding:0}.page{margin:0;box-shadow:none}}</style>')
    assert "<title>%s</title>" % name in t
    t = t.replace("<title>%s</title>" % name, "<title>本の形で見る　%s個の版</title>" % mode + extra)
    t = t.replace("<body>", '<body><div class="topbar">%s<span>%s個の版を、A5・縦書きで組んだ形です（全%dページ）。右から左へ読みます。点線の枠は、イラストが入る場所です。</span></div>' % (BACK, mode, FACTS[mode]["pages"]), 1)
    assert "topbar" in t and "noindex" in t
    return t


# ---------------------------------------------------------------- 形の候補（同じ項目を、4つの形で）
def katachi():
    subprocess.check_call([sys.executable, "-I", os.path.join(HERE, "build_mock_patterns.py")], stdout=subprocess.DEVNULL)
    t = open(os.path.join(ROOT, "build", "見本_4つのパターン.html"), encoding="utf-8").read()
    def rep(a, b):
        nonlocal t
        if a not in t:
            raise SystemExit("形の見本：言葉が見つからない: " + a[:30])
        t = t.replace(a, b)
    rep("<h1>見本　同じ14番を、4つの形で組みました</h1>", "<h1>形の候補　同じ項目を、4つの形で組みました</h1>")
    rep("どれも、実際に文字を流しています。", "もとにしたのは、「黙って、じっと見つめて覚える」の項目です。どれも、実際に文字を流しています。")
    rep("右の3つの列は、07〜45番を全部その形で作った時の、本全体のページ数の目安です（文は削らない。第1章・前付け・巻末の145ページをふくむ）。",
        "右の3つの列は、第2章から先を全部その形で作った時の、本全体のページ数の目安です（文は削らない場合。第1章・前付け・巻末の145ページをふくむ）。")
    rep("形3で、長い項目を少し削って4ページと6ページにそろえたものが、先に送った「削った版」のPDF（45個で319ページ）です。", "形3で、長い項目を少し削って、4ページと6ページにそろえると、45個で319ページになります。")
    rep("削った版のPDF（319ページ）は、この形。", "")
    rep("全体のページ数は、07〜45番の本文を行に直して数えた目安です（<code>scripts/tate_model.py</code>）。形1の45個は、本の形のPDFで実際に流した数です。", "全体のページ数は、本文を行に直して数えた目安です。")
    rep("形4の文は、見本のために短くしたものです（実験の大学名などは、入れていません）。", "形4の文は、見本のために短くしたものです。")
    rep("<th class='c'>14番のページ</th><th class='c'>14番の本文</th>", "<th class='c'>この項目のページ</th><th class='c'>この項目の本文</th>")
    rep("今の14番の文（約1,378字）を、1字も削っていません。", "今の文（約1,378字）を、1字も削っていません。") if "今の14番の文（約1,378字）を、1字も削っていません。" in t else None
    t = t.replace("<title>見本　14番を、4つの形で</title>", "<title>形の候補</title>" + HEAD.replace('<meta charset="utf-8">', "") + '<meta name="viewport" content="width=1180">' + FONT
                  + '<style>.backbar{font:700 13px "Noto Sans JP",sans-serif;margin:0 0 14px}.backbar a{color:#15467e;text-decoration:none}</style>')
    t = t.replace("<body>", '<body><div class="backbar">%s</div>' % BACK, 1)
    assert "backbar" in t and "noindex" in t
    return t


# ---------------------------------------------------------------- イラストのラフ案（2コマの言葉）
PAGE_CSS = """
html{background:#eef0f4;color-scheme:light}
body{margin:0 auto;max-width:900px;background:#fff;padding:0 max(18px,env(safe-area-inset-left,0px)) 80px;font-family:"Noto Sans JP","Noto Sans CJK JP",sans-serif;color:#16181d;font-size:15px;line-height:1.85;box-shadow:0 0 0 1px #dfe3ea}
@media(min-width:900px){body{padding:0 48px 100px}}
.bar{position:sticky;top:0;background:#fff;border-bottom:1px solid #dfe3ea;margin:0 -18px 18px;padding:9px 18px;font-size:13px}
@media(min-width:900px){.bar{margin:0 -48px 22px;padding:10px 48px}}
.back{color:#15467e;font-weight:700;text-decoration:none}
h1{font-size:24px;font-weight:900;line-height:1.5;margin:26px 0 6px}
.lead{color:#444;margin:0 0 6px}
h2{font-size:16px;font-weight:900;color:#15467e;margin:38px 0 10px;padding-top:14px;border-top:3px solid #15467e}
.tw{overflow-x:auto}
table{border-collapse:collapse;width:100%;min-width:640px;font-size:13.5px}
th,td{border:1px solid #d5d9e0;padding:7px 10px;text-align:left;vertical-align:top;line-height:1.65}
th{background:#eef1f6;font-weight:700;white-space:nowrap}
td.no{font-weight:900;color:#15467e;white-space:nowrap;font-variant-numeric:tabular-nums}
td b{display:block;font-weight:900}
td span{color:#555;font-size:12.5px}
td.x{background:#f4f5f7}td.o{background:#eaf1fa}
"""


def rough():
    rows = []
    def row(no, title, c):
        return ('<tr><td class="no">%s</td><td>%s</td><td class="x"><b>%s</b><span>%s</span></td><td class="o"><b>%s</b><span>%s</span></td></tr>'
                % (no, esc(title), esc(c[0][0].strip()), esc(c[0][1].strip()), esc(c[1][0].strip()), esc(c[1][1].strip())))
    out = ['<h2>第1章　%s</h2>' % esc(K.CH1_TITLE), '<div class="tw"><table><tr><th>番号</th><th>項目</th><th>伸びない人のコマ</th><th>頭のいい人のコマ</th></tr>']
    for kk in sorted(K.CH1_MOKUJI):
        c = Z.ch1_koma(Z.ch1_item(kk))
        out.append(row(kk, "絶対法則%s　%s" % (kk, K.CH1_MOKUJI[kk][0]), c))
    out.append("</table></div>")
    for num, fuda, title, sub, groups in V.CHAPTERS:
        out.append('<h2>第%d章　【%s】%s</h2>' % (num, esc(fuda), esc(title)))
        out.append('<div class="tw"><table><tr><th>番号</th><th>項目</th><th>伸びない人のコマ</th><th>頭のいい人のコマ</th></tr>')
        for _, items in groups:
            for nn in items:
                out.append(row(nn, V.ITEMS[nn]["t"], B.koma(nn)))
        out.append("</table></div>")
    return ('<!doctype html><html lang="ja"><head>%s<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>イラストのラフ案</title>%s<style>%s</style></head><body>'
            '<div class="bar">%s</div><h1>イラストのラフ案（2コマの言葉）</h1>'
            '<p class="lead">各項目に、「頭のいい人と伸びない人の違い」の2コマを置く想定です。同じ場面で、2人が考えていることを、並べます。</p>'
            '<p class="lead">絵そのものは、まだありません。下の表は、コマに入れる言葉です（大きい言葉と、その下の小さい言葉）。番号は、45個の版のものです。</p>%s</body></html>'
            % (HEAD, FONT, PAGE_CSS, BACK, "\n".join(out)))


# ---------------------------------------------------------------- 入口のページ
INDEX_CSS = """
/* 並べ方：上に題。その下に、見るものを順に1列で。台本だけは、2つの版を横に並べる */
:root{--bg:#f3f5f9;--paper:#ffffff;--ink:#15181f;--sub:#566070;--line:#d9dee7;--accent:#15467e;--accent-ink:#ffffff;--tint:#e8eff8;
  --display:"Noto Serif JP","Hiragino Mincho ProN","Yu Mincho",serif;--body:"Noto Sans JP","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#10141b;--paper:#181e28;--ink:#e9edf3;--sub:#a3adbb;--line:#2c3542;--accent:#8ab6ee;--accent-ink:#0f1620;--tint:#1f2a3a;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#10141b;--paper:#181e28;--ink:#e9edf3;--sub:#a3adbb;--line:#2c3542;--accent:#8ab6ee;--accent-ink:#0f1620;--tint:#1f2a3a;color-scheme:dark}
*{box-sizing:border-box}
body{background:var(--bg);color:var(--ink);font-family:var(--body);font-size:15.5px;line-height:1.9;margin:0}
.wrap{max-width:860px;margin:0 auto;padding-block:34px 90px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));display:flex;flex-direction:column;gap:30px}
header .eyebrow{font-size:12.5px;font-weight:700;color:var(--accent);letter-spacing:.14em;margin:0}
header h1{font-family:var(--display);font-weight:700;font-size:clamp(25px,5.4vw,36px);line-height:1.45;margin:6px 0 8px;text-wrap:balance}
header h1 small{font-family:var(--body);font-size:13px;font-weight:700;color:var(--sub);margin-left:6px}
header .by{color:var(--sub);font-size:13.5px;margin:0}
header .lead{margin:16px 0 0;max-width:40em}
nav.toc{display:flex;flex-wrap:wrap;gap:8px}
nav.toc a{font-size:13px;font-weight:700;color:var(--accent);text-decoration:none;border:1px solid var(--line);background:var(--paper);border-radius:99px;padding:3px 14px}
nav.toc a:hover,nav.toc a:focus-visible{border-color:var(--accent)}
section{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:22px 24px 24px;min-width:0}
section h2{font-size:18px;font-weight:900;margin:0 0 4px;display:flex;align-items:baseline;gap:10px}
section h2 .n{font-family:var(--display);color:var(--accent);font-size:22px;font-variant-numeric:tabular-nums}
section .note{color:var(--sub);font-size:13.5px;margin:0 0 14px;max-width:44em}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
.ver{border:1px solid var(--line);border-radius:12px;padding:16px 18px 18px;display:flex;flex-direction:column;gap:8px;min-width:0}
.ver h3{font-size:17px;font-weight:900;margin:0}
.ver .fig{display:flex;gap:18px;flex-wrap:wrap;font-variant-numeric:tabular-nums}
.ver .fig div{font-size:12px;color:var(--sub);line-height:1.5}
.ver .fig b{display:block;font-size:20px;color:var(--ink);font-weight:900}
.ver p{margin:0;font-size:14px}
.btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:6px}
a.btn{display:inline-block;background:var(--accent);color:var(--accent-ink);font-weight:700;font-size:14px;text-decoration:none;border-radius:8px;padding:7px 16px;border:1px solid var(--accent)}
a.btn.sub{background:transparent;color:var(--accent)}
a.btn:focus-visible,nav.toc a:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.tw{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:14px;font-variant-numeric:tabular-nums}
th,td{border-bottom:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}
th{font-size:12.5px;color:var(--sub);font-weight:700;white-space:nowrap}
td.num{text-align:right;font-weight:900;white-space:nowrap}
ol.titles{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}
ol.titles li{font-family:var(--display);font-weight:700;font-size:clamp(18px,4vw,22px);line-height:1.6;background:var(--tint);border-radius:10px;padding:10px 16px}
details{border-top:1px solid var(--line)}
details:first-of-type{border-top:0}
summary{cursor:pointer;font-weight:700;padding:10px 0;color:var(--accent)}
.moku{margin:0 0 12px;padding:0;list-style:none}
.moku li{display:grid;grid-template-columns:2.4em 1fr;gap:2px 8px;padding:5px 0;border-bottom:1px dashed var(--line);font-size:14px;line-height:1.7}
.moku li b{color:var(--accent);font-variant-numeric:tabular-nums}
.moku li span{grid-column:2;color:var(--sub);font-size:13px}
.moku .g{display:block;font-weight:700;font-size:12.5px;color:var(--sub);padding:10px 0 2px;border:0}
ul.ask{margin:0;padding-left:1.2em;display:flex;flex-direction:column;gap:4px}
ul.ask li{max-width:44em}
footer{color:var(--sub);font-size:12.5px}
"""


def moku_chapters():
    """目次の章と項目。第1章は、今までと同じ。第2章から先は、著者の手元の原稿の並びから作る（2026-11-26 から。原稿が45項目になったため）。
    [(章の番号, 札, 題, [(小見出し, [項目の番号])])]"""
    import mokuji1 as M1
    import author_doc as AD
    out = [M1.chapters()[0]]
    for s in AD.parse():
        if s["kind"] != "chapter" or s["num"] == 1:
            continue
        m = re.match(r"^第\d*章[\s　]*【(.+?)】(.*)$", s["head"])
        fuda, title = m.group(1), re.sub(r"頭のいい人は、$", "", m.group(2)).strip()
        groups, cur = [], None
        for u in s["units"]:
            if u[0] == "group":
                cur = (u[1], [])
                groups.append(cur)
            elif u[0] == "item":
                if cur is None:
                    cur = (None, [])
                    groups.append(cur)
                cur[1].append(u[1])
        out.append((s["num"], fuda, title, groups))
    return out


def moku_n():
    return sum(len(items) for _, _, _, groups in moku_chapters() for _, items in groups)


def mokuji_html():
    """入口のページの目次。1行の形（scripts/mokuji1.py）の言葉を使う。左が、やらないこと。矢印の先が、かわりにやること。"""
    import mokuji1 as M1
    out = []
    for num, fuda, title, groups in moku_chapters():
        L = []
        ks = [nn for _, items in groups for nn in items]
        for name, items in groups:
            if name:
                L.append('<li class="g">%s</li>' % esc(name))
            L += ["<li><b>%s</b>%s<span>→　%s</span></li>" % (nn, esc(M1.pair(nn)[0]), esc(M1.pair(nn)[1])) for nn in items]
        out.append('<details><summary>第%d章　【%s】%s（%s〜%s番）</summary><ul class="moku">%s</ul></details>' % (num, esc(fuda), esc(title), ks[0], ks[-1], "".join(L)))
    return "".join(out)


MOKUJI_CSS = """
/* 並べ方：上に題。その下に、本の順番で1列。1項目は1行で、左に「やらないこと」、右に「かわりにやること」。せまい画面では、右を下に回す */
:root{--bg:#f3f5f9;--paper:#ffffff;--ink:#15181f;--sub:#566070;--line:#d9dee7;--accent:#15467e;--tint:#e8eff8;--ng:#6b7482;
  --display:"Noto Serif JP","Hiragino Mincho ProN","Yu Mincho",serif;--body:"Noto Sans JP","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#10141b;--paper:#181e28;--ink:#e9edf3;--sub:#a3adbb;--line:#2c3542;--accent:#8ab6ee;--tint:#1f2a3a;--ng:#9aa5b3;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#10141b;--paper:#181e28;--ink:#e9edf3;--sub:#a3adbb;--line:#2c3542;--accent:#8ab6ee;--tint:#1f2a3a;--ng:#9aa5b3;color-scheme:dark}
*{box-sizing:border-box}
body{background:var(--bg);color:var(--ink);font-family:var(--body);font-size:15px;line-height:1.8;margin:0}
.wrap{max-width:860px;margin:0 auto;padding-block:30px 80px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.back{display:inline-block;margin:0 0 16px;font-size:14px;font-weight:700;color:var(--accent);text-decoration:none}
h1{font-family:var(--display);font-weight:700;font-size:clamp(26px,5.4vw,36px);line-height:1.4;margin:0 0 4px}
.by{color:var(--sub);font-size:13.5px;margin:0 0 22px}
.sheet{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:8px 24px 20px}
.cols{display:grid;grid-template-columns:2.4em minmax(0,1fr) 1.6em minmax(0,1.15fr);gap:0 8px;position:sticky;top:env(safe-area-inset-top,0px);background:var(--paper);padding:12px 0 8px;border-bottom:2px solid var(--accent);font-size:12.5px;font-weight:700;z-index:2}
.cols .x{grid-column:2;color:var(--ng)} .cols .o{grid-column:4;color:var(--accent)}
.fm{margin:14px 0 0;padding:0;list-style:none;font-size:14.5px}
.fm li{padding:5px 0;border-bottom:1px dashed var(--line)}
.ch{margin:26px 0 2px;display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px}
.ch .no{font-family:var(--display);font-weight:700;font-size:15px;color:var(--accent);white-space:nowrap}
.ch .fd{font-size:12px;font-weight:700;color:var(--accent);background:var(--tint);border-radius:99px;padding:1px 12px;white-space:nowrap}
.ch .tt{font-family:var(--display);font-weight:700;font-size:clamp(17px,3.6vw,20px);line-height:1.5;flex-basis:100%;text-wrap:balance}
.grp{margin:12px 0 0;font-size:12.5px;font-weight:700;color:var(--sub)}
.row{display:grid;grid-template-columns:2.4em minmax(0,1fr) 1.6em minmax(0,1.15fr);gap:0 8px;align-items:baseline;padding:7px 0;border-bottom:1px solid var(--line);font-size:15px;line-height:1.6}
.row .n{font-weight:900;color:var(--accent);font-variant-numeric:tabular-nums}
.row .x{color:var(--ng)} .row .ar{color:var(--sub);text-align:center} .row .o{font-weight:700}
footer{color:var(--sub);font-size:12.5px;margin-top:18px}
@media (max-width:560px){
  .sheet{padding:6px 14px 16px}
  .cols{grid-template-columns:2.2em 1fr} .cols .o{grid-column:2}
  .row{grid-template-columns:2.2em 1fr} .row .ar{grid-column:2;text-align:left;display:inline} .row .o{grid-column:2}
  .row .ar{display:none} .row .o::before{content:"→　";font-weight:400;color:var(--sub)}
}
@media print{body{background:#fff}.sheet{border:0;padding:0}.cols{position:static}.back{display:none}}
"""


def mokuji_one_html(back=True):
    """目次を1枚で見るページ（1行の形）。back=False は、単体のファイル用（一覧にもどる、を出さない）。"""
    import mokuji1 as M1
    L = []
    N = moku_n()
    for num, fuda, title, groups in moku_chapters():
        L.append('<div class="ch"><span class="no">第%d章</span><span class="fd">%s</span><span class="tt">%s</span></div>' % (num, esc(fuda), esc(title)))
        for name, items in groups:
            if name:
                L.append('<p class="grp">■ %s</p>' % esc(name))
            L += ['<div class="row"><span class="n">%s</span><span class="x">%s</span><span class="ar">→</span><span class="o">%s</span></div>'
                  % (nn, esc(M1.pair(nn)[0]), esc(M1.pair(nn)[1])) for nn in items]
    fm = lambda xs: '<ul class="fm">%s</ul>' % "".join("<li>%s</li>" % esc(a % N if "%d" in a else a) for a in xs)
    return """<title>目次（%d項目）</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="robots" content="noindex,nofollow,noarchive">
%s
<style>%s</style>
<div class="wrap">
%s
<h1>目次</h1>
<p class="by">%s<span>（仮題）</span>　／　%d項目・%d章　／　%s 時点</p>
<div class="sheet">
<div class="cols"><span class="x">×　頭のいい人が、絶対やらないこと</span><span class="o">○　かわりに、やっていること</span></div>
%s
%s
<div style="height:10px"></div>
%s
</div>
<footer>言葉は、今の原稿に合わせています。第1章の言葉は、仮のものです。</footer>
</div>
""" % (N, FONT, MOKUJI_CSS,
       '<a class="back" href="./" onclick="if(document.referrer&&history.length>1){history.back();return false}">← 一覧にもどる</a>' if back else "",
       esc(TITLE), N, len(moku_chapters()), max(READY.values()), fm(M1.MAE), "".join(L), fm(M1.ATO))


def mokuji_page_html():
    """読むページ（巻頭ページ）に入れる目次。本の目次と同じ並びで、1行の形。"""
    import mokuji1 as M1
    L = ['<section class="toc"><h2>目次</h2>'] + ['<p class="line">%s</p>' % esc(l) for l in M1.MAE]
    for num, fuda, title, groups in M1.chapters():
        L.append('<p class="ch">第%d章　【%s】%s</p>' % (num, esc(fuda), esc(title)))
        for name, items in groups:
            if name:
                L.append('<p class="grp2">■ %s</p>' % esc(name))
            L += ['<div class="it"><b>%s</b><span><span class="t">%s</span><br><span class="xo">→　%s</span></span></div>' % (nn, esc(M1.pair(nn)[0]), esc(M1.pair(nn)[1])) for nn in items]
    L += ['<p class="line">%s</p>' % esc(a % M1.N_ALL if "%d" in a else a) for a in M1.ATO]
    return "".join(L) + "</section>"


def index_inner(downloads):
    f35, f45 = FACTS["35"], FACTS["45"]
    dl35 = ('<a class="btn sub" href="files/daihon35.docx">Word</a><a class="btn sub" href="files/daihon35_book.pdf">PDF（本の形）</a>' if downloads else "")
    dl45 = ('<a class="btn sub" href="files/daihon45.docx">Word</a><a class="btn sub" href="files/daihon45_book.pdf">PDF（本の形）</a>' if downloads else "")
    dlnote = "" if downloads else '<p class="note" style="margin:14px 0 0">WordとPDFのファイルは、メールに添えてお送りします。</p>'
    return """<title>原稿のご確認ページ</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="robots" content="noindex,nofollow,noarchive">
%s
<style>%s</style>
<div class="wrap">
<header>
<p class="eyebrow">ご確認用</p>
<h1>%s<small>（仮題）</small></h1>
<p class="by">%s　／　%s</p>
<p class="lead">原稿と、構成の案を、このページにまとめました。まずは、書いたものを全部入れた版（45個）をお出しします。ページ数が多いので、「このくらいまで減らしたい」などのご希望があれば、それに向けて調整を進めます。</p>
</header>
<nav class="toc" aria-label="このページの中身"><a href="#daihon">台本</a><a href="#katachi">形の候補</a><a href="#title">タイトル案</a><a href="#mokuji">目次</a><a href="#rough">イラストのラフ案</a><a href="#soudan">ご相談したいこと</a></nav>

<section id="daihon">
<h2><span class="n">1</span>台本（原稿）</h2>
<p class="note">まず全部書いた版が、45個の版です。項目を少なくした場合の例として、35個の版も用意しました。第1章（6つの絶対法則）、はじめに、おわりには、どちらも同じです。</p>
<div class="two">
<div class="ver"><h3>45個の版（全部入り）</h3>
<div class="fig"><div><b>%d個</b>第1章6 ＋ 39</div><div><b>%dページ</b>の見込み</div><div><b>%s</b></div></div>
<p>今ある原稿を、全部入れた版です。1項目は、5〜9ページ。まずは、こちらをご覧ください。</p>
<div class="btns"><a class="btn" href="daihon45.html">台本を読む</a><a class="btn sub" href="book45.html">本の形で見る（縦書き）</a>%s</div></div>
<div class="ver"><h3>35個の版（少なくした場合の例）</h3>
<div class="fig"><div><b>%d個</b>第1章6 ＋ 29</div><div><b>%dページ</b>の見込み</div><div><b>%s</b></div></div>
<p>中身が重なる項目を1つにまとめて、29個にした版です。1項目は5ページが基本で、柱になる9項目だけ、7〜9ページ。</p>
<div class="btns"><a class="btn" href="daihon35.html">台本を読む</a><a class="btn sub" href="book35.html">本の形で見る（縦書き）</a>%s</div></div>
</div>
<p class="note" style="margin:14px 0 0">ページ数は、A5判・縦書き・1行40字・1ページ16行で、実際に文字を流して数えた目安です。イラストは、まだ入っていません。</p>%s
</section>

<section id="katachi">
<h2><span class="n">2</span>形の候補</h2>
<p class="note">項目の数と、1項目の形と長さで、本全体のページ数が変わります。ご希望のページ数に合わせて、調整できます。同じ項目を4つの形で組んだ見本も、用意しました。</p>
<div class="tw"><table>
<tr><th>版</th><th>項目の数</th><th>1項目のページ</th><th>全体</th></tr>
<tr><td>45個・今の形（全部入り）</td><td>45</td><td>5〜9ページ</td><td class="num">%dページ</td></tr>
<tr><td>35個・今の形</td><td>35</td><td>5ページが基本（柱は7〜9）</td><td class="num">%dページ</td></tr>
<tr><td>45個・STEPを本文にする形</td><td>45</td><td>4ページか6ページ</td><td class="num">%dページ</td></tr>
</table></div>
<div class="btns" style="margin-top:14px"><a class="btn" href="katachi.html">4つの形の見本を見る</a></div>
</section>

<section id="title">
<h2><span class="n">3</span>タイトル案</h2>
<p class="note">今、考えている案です。</p>
<ol class="titles">%s</ol>
</section>

<section id="mokuji">
<h2><span class="n">4</span>目次</h2>
<p class="note">45個の版の目次です。左が「頭のいい人が絶対やらないこと」、矢印の先が「かわりにやっていること」です。</p>
%s
</section>

<section id="rough">
<h2><span class="n">5</span>イラストのラフ案</h2>
<p class="note">各項目に置く2コマ（伸びない人／頭のいい人）の、言葉の一覧です。絵そのものは、まだありません。</p>
<div class="btns"><a class="btn" href="rough.html">2コマの言葉の一覧を見る</a></div>
</section>

<section id="soudan">
<h2><span class="n">6</span>ご相談したいこと</h2>
<ul class="ask">
<li>本の大きさ（A5判か、四六判か）</li>
<li>縦書きか、横書きか</li>
<li>総ページ数の目安</li>
<li>色の数（1色、2色、フルカラー）</li>
<li>イラスト（どなたにお願いするか、点数の目安）</li>
<li>特典（本の中に、QRコードやLINEへの案内を入れてよいか）</li>
<li>今後の進め方と、入稿の時期</li>
</ul>
</section>

<footer>このページは、ご確認用にお送りしているものです。</footer>
</div>
""" % (FONT, INDEX_CSS, esc(TITLE), esc(K.AUTHOR), DATE,
       f45["items"], f45["pages"], f45["chars"], dl45, f35["items"], f35["pages"], f35["chars"], dl35, dlnote,
       f45["pages"], f35["pages"], FACTS["step"]["pages"],
       "".join("<li>%s</li>" % esc(t) for t in K.TITLES), mokuji_html())


# ================================================================ 2026-11-20：部分ごとに見る形（著者の指示）
# 入口のページに、本の順番で、部分を並べる（巻頭ページ／はじめに／第1章…／コラム候補／最後に）。
# できた部分だけ、クリックで読める。まだの部分は、「準備中」と出す。更新したら、UPDATES に1行足して、READY に足す。
PARTS = [  # (記号, 題, 中身の説明)
    ("all", "全体（まとめて見る）", "巻頭ページから巻末付録までを、1つにまとめたものです"),   # 2026-11-30、著者「全部まとめて確認する用のものも、一番上に設置しておきたい」
    ("kantou", "巻頭ページ", "はじめにの前まで（巻頭ページ、目次）"),
    ("hajimeni", "はじめに", "はじめに、この本の使い方"),
    ("ch1", "第1章", ""), ("ch2", "第2章", ""), ("ch3", "第3章", ""), ("ch4", "第4章", ""), ("ch5", "第5章", ""), ("ch6", "第6章", ""), ("ch7", "第7章", ""),
    ("owari", "おわりに", ""),
    ("column", "コラム候補", "章の間に入れるコラムの候補"),
    ("furoku", "巻末付録", "付録のイメージ"),
    ("bunken", "参考文献（巻末に載せる形）", "著者のアルファベット順です。紙面に、そのまま載せる用です"),      # 2026-12-11、著者「参考文献を、サイトの中でも見られるように」。全体原稿の最後の「参考文献」
    ("bunken_no", "参考文献（番号ごと）", "本文の番号ごとに、そこで使っている文献を並べています。出どころを引く用です"),   # 文は、manuscript/本文/v4/参考文献_番号ごと_….txt
]
BUNKEN_KEYS = ("bunken", "bunken_no")   # 入口のページでは、「参考文献」の欄に分けて出す
BUNKEN_NO = os.path.join(ROOT, "manuscript", "本文", "v4", "参考文献_番号ごと_2026-12-11.txt")   # 2026-11-30：並びを、ドライブのフォルダ（【2026/11/30時点 最新版】）の 01〜12 の順に合わせた
# 2026-11-26：著者が、巻頭から第7章（45番）までの最新の原稿を貼った。「文字だけで読む」を、第7章まで、この原稿に入れかえた
# 2026-11-30：著者「共有用のリンクのやつも最新版にして」→ 全体原稿（11/30時点）の文に入れかえた。おわりに・コラム候補・巻末付録も出す
READY = {k: "2026/12/11" for k, _, _ in PARTS}   # 読める部分 → いつの時点か
UPDATES = [("2026/11/20", "巻頭ページ、はじめに、第1章〜第4章と、書名・項目の言葉の案のページを掲載しました。"),
           ("2026/11/26", "巻頭ページに、参考イメージ（絵と組んだ時の見え方）を足しました。"),
           ("2026/11/26", "第5章〜第7章を掲載しました。巻頭ページから第4章も、最新の原稿に入れかえました。イラスト付き（Word）は、巻頭ページから第4章までが、11月20日時点のものです。第5章から先は、準備中です。"),
           ("2026/12/11", "原稿を、12月11日時点のものに入れかえました。参考文献に合わせて、本文の細かい言い回しと表記を調整しています。参考文献を、2つの形（巻末に載せる形／番号ごと）で足しました。このページの中でも、Wordでも、ご覧いただけます。")]
# 巻頭ページの参考イメージ（2026-11-26、著者「杉浦さんに共有している巻頭ページの所に、参考イメージとして、このPDFを見られるようにしたい」）
# 著者が作った、絵と組み方のラフ（PDF。1ページが、見開き1つ）。巻頭ページの文のあとに、見開きごとの画像で出す。PDFそのものも、開けるようにする
KANTOU_PDF = os.path.join(ROOT, "assets", "巻頭_参考イメージ", "巻頭ページ_参考イメージ_20261126.pdf")
KANTOU_PDF_NAME = "kantou_image.pdf"
KANTOU_BTN = '<a class="btn sub pdfb" href="%s" target="_blank" rel="noopener">参考イメージ（PDF）</a>' % KANTOU_PDF_NAME


def kantou_image_html():
    """参考イメージのPDFを、見開きごとの画像（site/fig/kantou-NN.jpg）にして、巻頭ページに入れるHTMLを返す。"""
    fig = os.path.join(SITE, "fig")
    os.makedirs(fig, exist_ok=True)
    subprocess.check_call(["pdftoppm", "-r", "160", "-jpeg", "-jpegopt", "quality=80", KANTOU_PDF, os.path.join(fig, "kantou")])
    files = sorted(f for f in os.listdir(fig) if re.match(r"kantou-\d+\.jpg$", f))
    assert files, "参考イメージの画像が、できていない"
    shutil.copyfile(KANTOU_PDF, os.path.join(SITE, KANTOU_PDF_NAME))
    figs = "".join('<figure class="mi"><img src="fig/%s" alt="巻頭ページの参考イメージ　見開き%d（%d〜%dページ）" loading="lazy" width="1600" height="1184"><figcaption>見開き%d（%d〜%dページ）</figcaption></figure>'
                   % (f, i, 2 * i - 1, 2 * i, i, 2 * i - 1, 2 * i) for i, f in enumerate(files, 1))
    return ('<h1 class="part">参考イメージ（巻頭ページを、絵と組んだ時の見え方）</h1>'
            '<p>上の「10秒だけ、付き合ってください」を、絵と組んだ時のイメージです（ラフ。見開き%d枚、%dページ）。右のページから、左へ読みます。</p>'
            '<p class="pdfl"><a href="%s" target="_blank" rel="noopener">PDFで開く</a></p>%s' % (len(files), 2 * len(files), KANTOU_PDF_NAME, figs))
# あわせて見てもらう資料（記号, 題, 説明, 作るスクリプト, できるファイル）。3つとも、今の項目の数に合わせて作り直す
# イラスト付きの原稿（Word）。著者が、Googleドキュメントを、部分ごとに分けて作っている（2026-11-20 に、フォルダのリンクをもらった）。
#   フォルダ：【書籍】頭のいい人がやらないこと（https://drive.google.com/drive/folders/1N8TWbTzo9H6CAg3ZUDKFDWUn4DgA2_Ls）
#   下は、その中の「｜2026/11/20」と日付が入った6つ。【全体原稿】（書いている途中のもの）は、つながない
#   杉浦さんが開くには、著者が、6つを「リンクを知っている全員・閲覧者」で共有する必要がある
WORD = {   # 2026-12-11：フォルダ「【2026/12/11時点 最新版】」の 00〜12 に入れかえた（12/10版の原本の写し。写しには修正のコメントが付かない）。前は 2026-11-30：ドライブのフォルダ「【2026/11/30時点 最新版】頭のいい人が絶対やらないこと」の 01〜12（全体原稿の写しから、部分ごとに分けたもの）
    "all": "18b6pu2pP-WTjA_WQg7TM1sq19_O11g8oqBELTcrL0ME",      # 00【全体原稿】（12/11時点の、丸ごとの写し。約169MBあり、Wordでの保存には時間がかかる）
    "kantou": "10qRp9ecIDDG5_pUWNl039e7Nn5f3-rstvxO5cyG3umM",
    "hajimeni": "1-sI5Q3bPkYPdvV0o6vSs9y80ZxE3ebq-xB246QDAfXc",
    "ch1": "1Y7GU6oRWyfvHedRSFYXKSwz3-5KuGlnnOxFLMjQ-0Rg",
    "ch2": "1t7VIRWH2U2UJy6TLy188HdMeg1eaUHKOuEmDuiQevzo",
    "ch3": "1cbBa-XHjPtRUrgWohKM6kAY_KLlM12fBvlFVhnsUlqU",
    "ch4": "1MwsgaYQGUS_GBG93nsTHY4pAXLG3GTVxaTU92vIhk_M",
    "ch5": "1x5pdVBWvg9iOJouuaQGSumohW2wLPyMMAVBv4bYs0rM",
    "ch6": "1h_K62Ek8V6lq-A-nsurYxQGRqKgplkhnNX2Lts_Q_3w",
    "ch7": "17YnUH-J5xep8cxwbF4Qitjl1wb0qFY4-AIZGbo6xnIo",
    "owari": "10kuq21PtKfYE91HT7iNZJllgVoCtjxsasWP9xHMAIdo",
    "column": "1ToC2ng8Zu08Jjy5Va__aWTEZaQLNQRDbfWt8BtxW9f4",
    "furoku": "1ejccO_TSAgb0JUXJrYOAZPF9ESQldMD3UAZycpB_85I",
    "bunken": "1atG2AHdVTm_mYgc7LEvW4voseQ5euOkvIQUb4mqlXAE",      # 13【参考文献｜巻末に載せる形】
    "bunken_no": "19Dcy5BbbTe-iZFOO6r4r_CZXgg0G2glYW8KUNfk2wns",   # 14【参考文献｜番号ごと】
}
# 11/20の時の6つ（巻頭ページ、はじめに、第1章〜第4章）は、前のフォルダに残っている（ここからは、もうつないでいない）
# 2026-11-26、著者「イラスト付きは、1〜30番までは、前のドキュメントでやっていたから、見せていい」
#   → Wordがある部分（巻頭ページ〜第4章。11月20日時点の文）は、リンクを出す。Wordがまだない部分（第5章から先）は、「準備中」と出す
WORD_DATE = "12月11日"
# 2026-11-26、著者「巻頭ページの、イラスト付きWordのボタンは、『Word』だけの表記にしてほしい」（巻頭ページは、絵の見え方を、参考イメージのほうで見せているため）
WORD_LABEL = {"kantou": "Word", "owari": "Word", "bunken": "Word", "bunken_no": "Word"}   # おわりには、絵が入っていないので、「Word」だけの表記（2026-11-30）
EXT = ' target="_blank" rel="noopener"'
word_save = lambda key: "https://docs.google.com/document/d/%s/export?format=docx" % WORD[key]   # 押すと、Wordのファイルとして保存される
word_open = lambda key: "https://docs.google.com/document/d/%s/edit?usp=sharing" % WORD[key]      # ブラウザで、Googleドキュメントとして開く
SHIRYO = [
    ("shomei", "書名の方向性　3案", "表紙の見本と、その書名にした時の中身を、3つの方向で比べます", "build_title3.py", "書名の方向性_3案.html"),
    ("kotoba", "やらない言葉の3パターン", "項目それぞれに、「やらない言葉」の案を3つずつ並べています", "build_sanpattern.py", "やらない言葉_3パターン.html"),
    ("kata", "項目タイトルの型　2案", "1ページ目と目次での見え方を、2つの型で比べます", "build_katachi.py", "タイトルの型_2案.html"),
]


# 3つの資料の、置いてあるものの写し（2026-11-21 に置いたもの）。ここにファイルがある間は、作り直さずに、これを使う
SHIRYO_FIXED = os.path.join(ROOT, "assets", "ご確認ページ_資料_固定")


def shiryo_pages():
    """3つの資料を作り直して、ご確認ページの中のページにする（一覧にもどる、の行を足す）。"""
    for key, ttl, ds, script, out in SHIRYO:
        fixed = os.path.join(SHIRYO_FIXED, key + ".html")
        if os.path.exists(fixed):
            shutil.copyfile(fixed, os.path.join(SITE, key + ".html"))
            continue
        subprocess.check_call([sys.executable, "-I", os.path.join(HERE, script)], cwd=ROOT, stdout=subprocess.DEVNULL)
        with open(os.path.join(ROOT, "build", out), encoding="utf-8") as f:
            doc = f.read()
        back = '<p style="margin:0 0 18px;font-size:14px;font-weight:700"><a href="./" style="color:var(--accent);text-decoration:none" onclick="if(document.referrer&&history.length>1){history.back();return false}">← 一覧にもどる</a></p>'
        assert doc.count('<div class="wrap">') == 1, out
        doc = doc.replace('<div class="wrap">', '<div class="wrap">' + back)
        write(key + ".html", '<!doctype html><html lang="ja"><head>%s<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
              '<style>:root{color-scheme:light}body{margin:0}img{max-width:100%%}[hidden]{display:none!important}</style></head><body>%s</body></html>' % (HEAD, doc))   # 新しいものを、下に足していく
PART_CSS = """
.qpage{text-align:left}
.qpage .pr{font-size:14.5pt;font-weight:900;line-height:1.75;text-align:left;margin:0 !important}
.qpage .px{opacity:.82}
figure.fig{margin:8mm 0;padding:0;text-align:center}
figure.fig img{max-width:100%;height:auto;border:1px solid #dfe3ea;border-radius:8px}
figure.fig figcaption{font-size:9pt;color:#555;margin-top:2mm}
.pintro{margin:6mm 0 0;padding:5mm 6mm;background:#f5f7fa;border-radius:8px}
.pintro h4{margin-top:0}
.st{grid-template-columns:20mm 1fr}
.toc .grp2{font-size:9.5pt;font-weight:700;color:#555;margin:3mm 0 1mm}
"""


def body_fig(md, kk):
    """本文をHTMLに。挿絵の印（［挿絵：説明（assets/figures/…）］）は、絵にする。絵のファイルは site/fig/ に写す。"""
    figs = []
    def f(m):
        src = os.path.join(ROOT, m.group(2))
        if not os.path.exists(src):
            return m.group(0)
        os.makedirs(os.path.join(SITE, "fig"), exist_ok=True)
        name = "%s_%d%s" % (kk, len(figs) + 1, os.path.splitext(src)[1])
        shutil.copyfile(src, os.path.join(SITE, "fig", name))
        figs.append('<figure class="fig"><img src="fig/%s" alt="%s"><figcaption>挿絵（ラフ）：%s</figcaption></figure>' % (name, esc(m.group(1)), esc(m.group(1))))
        return "FIGFIGFIG%d" % (len(figs) - 1)
    md = re.sub(r"(?m)^［挿絵：(.+?)（(assets/figures/[^）]+)）］$", f, md)
    h = P3.body_html(md)
    for n, fig in enumerate(figs):
        h = h.replace("<p>FIGFIGFIG%d</p>" % n, fig)
    return h


def item_now(kk):
    """今の項目の形（頭の2行 → 本文 → 2コマのラフ → 3STEP → まとめ）。"""
    it = V.ITEMS[kk]
    x, o = B.pair_lines(it)
    c = B.koma(kk)
    ttl, steps, king = B.sheet(kk)
    one, pts, dakara, toi = B.matome(kk)
    st = "".join('<div class="st"><div class="lab">STEP<b>0%d</b></div><div><p class="do">%s</p></div></div>' % (n, esc(h)) for n, (h, v, note) in enumerate(steps, 1))
    return """<section class="item">
<div class="qpage"><div class="no">%s</div><p class="ttl">%s</p><p class="pr px">%s</p><p class="pr po">%s</p></div>
%s
<div class="tag">イラストのラフ案（2コマ）</div>
<div class="koma"><div class="k x"><span>伸びない人</span><b>%s</b><i>%s</i></div><div class="k o"><span>頭のいい人</span><b>%s</b><i>%s</i></div></div>
<div class="tag">今日からできる3STEP</div>
<div class="sheet">%s<div class="king"><span>「できた」の基準</span><p>%s</p></div></div>
<div class="mwrap"><div class="tag">まとめ</div>
<div class="matome"><p class="one">%s</p><p>%s</p><p>迷ったら、自分に聞きます。「%s」</p></div>
%s</div></section>""" % (kk, esc(it["t"]), esc(x), esc(o), body_fig(B.body(kk), kk),
                 esc(c[0][0]), esc(c[0][1]), esc(c[1][0]), esc(c[1][1]), st, esc(king), esc(one), esc(dakara), esc(toi), BP.hito_html(kk))


def part_bodies():
    """部分ごとの中身。{記号: (ページの題, [(id, 飛ぶ先の名前, html)])}"""
    P4.kind = lambda kk: ""
    BP.hito_html = lambda kk: ""     # 王様の一言は、いったん出さない（2026-11-20、著者の指示）。第1章の項目にも効く
    n_all = 6 + len(V.ITEMS)
    out = {k: [] for k, _, _ in PARTS}
    names = {}
    cur = None
    for kind, name, md in Z.sections():
        if kind == "cover":
            continue
        if kind == "toc":
            out["kantou"].append(("mokuji", "目次", mokuji_page_html()))
        elif kind == "text":
            key = "kantou" if name.startswith("10秒") else "hajimeni" if name in ("はじめに", "この本の使い方") else "owari"
            out[key].append(("t%d" % len(out[key]), name.replace("巻末　", "巻末｜"), BP.text_html(md)))
        elif kind == "door":
            cur = "ch" + name[1]
            if name == "第1章":
                intro = P3.body_html(Z.to_md(Z.master(K.CH1_INTRO)))
                h = ('<section class="chdoor"><div class="cno">第1章</div><h1>%s</h1><p class="fld">【%s】　01〜06番</p><div class="intro">%s</div></section>' % (esc(K.CH1_TITLE), esc(K.CH1_SUB), intro))
                names[cur] = ("第1章　" + K.CH1_TITLE, "01〜06番　6つの絶対法則")
            else:
                num, fuda, title, sub, groups = [c for c in V.CHAPTERS if "第%d章" % c[0] == name][0]
                ks = [kk for _, items in groups for kk in items]
                h = ('<section class="chdoor"><div class="cno">第%d章</div><h1>%s</h1><p class="fld">【%s】　%s〜%s番</p>%s<div class="intro">%s</div></section>'
                     % (num, esc(title), esc(fuda), ks[0], ks[-1], ('<p class="sub">%s</p>' % esc(sub)) if sub else "", P3.body_html(B.read_new("ch%d_導入" % num))))
                gs = "・".join(g for g, _ in groups if g)
                names[cur] = ("第%d章　【%s】%s" % (num, fuda, title), "%s〜%s番%s" % (ks[0], ks[-1], ("　" + gs) if gs else ""))
            out[cur].append(("door", "章の導入", h))
        elif kind == "group":
            num, fuda, title, sub, groups = [c for c in V.CHAPTERS if any(g[0] == name for g in c[4])][0]
            items = [g[1] for g in groups if g[0] == name][0]
            lines = "<br>".join("%s　%s" % (kk, esc(V.ITEMS[kk]["t"])) for kk in items)
            pi = B.part_intro(num, name)
            out[cur].append(("g%d" % len(out[cur]), "■ " + name,
                             '<section class="grp"><p class="g1">第%d章　【%s】</p><p class="g2">%s</p><p class="g3">%s</p></section>%s'
                             % (num, esc(fuda), esc(name), lines, ('<div class="pintro">%s</div>' % P3.body_html(pi)) if pi else "")))
        elif kind == "item1":
            out[cur].append(("i" + name, "　%s　絶対法則%s　%s" % (name, name, K.CH1_MOKUJI[name][0]), BP.item1_html(name)))
        elif kind == "item":
            out[cur].append(("i" + name, "　%s　%s" % (name, V.ITEMS[name]["t"]), item_now(name)))
        elif kind == "column":
            src = [(s, nm) for k, s, nm in K.COLUMNS if (Z.column(s, nm) or ("",))[0] == name][0]
            out["column"].append(("c%d" % len(out["column"]), name, BP.column_html(Z.column(*src))))
    return out, names


def part_page(key, title, secs):
    opts = "".join('<option value="%s">%s</option>' % (sid, esc(label)) for sid, label, _ in secs)
    body = "\n".join('<div class="sec" id="%s">%s</div>' % (sid, h) for sid, _, h in secs)
    return ('<!doctype html><html lang="ja"><head>%s<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>%s</title>%s<style>%s%s</style></head><body>'
            '<div class="bar">%s<b>%s</b><select id="jump" aria-label="読みたい所へ飛ぶ"><option value="">読みたい所へ飛ぶ</option>%s</select></div>'
            '<div class="top"><p>%s<span style="font-weight:700">（仮題）</span>　／　%s　／　%s 時点</p>'
            '<p>黄色の線は、原稿のマーカーの印です。「イラストのラフ案（2コマ）」は、絵にする前の、言葉の案です。</p></div>'
            '%s<script>document.getElementById("jump").addEventListener("change",function(){if(this.value){document.getElementById(this.value).scrollIntoView();this.value=""}});</script></body></html>'
            % (HEAD, esc(title), FONT, READ_CSS, PART_CSS, BACK, esc(title), opts, esc(TITLE), esc(K.AUTHOR), READY[key], body))


LIST_CSS = """
.parts{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.parts li{display:grid;grid-template-columns:1fr auto;gap:4px 16px;align-items:center;padding:14px 0;border-bottom:1px solid var(--line);min-width:0}
.parts li:first-child{padding-top:4px}
.parts li:last-child{border-bottom:0;padding-bottom:2px}
.parts .nm{font-weight:900;font-size:16.5px;line-height:1.6;min-width:0}
.parts .ds{grid-column:1;color:var(--sub);font-size:13px;line-height:1.6}
.parts .dt{font-size:12px;color:var(--sub);font-variant-numeric:tabular-nums;white-space:nowrap}
.parts .act{grid-column:2;grid-row:1 / span 2;display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.parts .wait{font-size:13px;font-weight:700;color:var(--sub);border:1px dashed var(--line);border-radius:8px;padding:6px 14px;white-space:nowrap}
.parts li.off .nm{color:var(--sub)}
.parts li.all,.parts li.all:first-child{border:2px solid var(--accent);border-radius:12px;padding:14px 16px;margin:2px 0 10px}
.parts .bb{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
.parts .lk{color:var(--accent);font-weight:700;text-decoration:none}
.parts .lk:hover{text-decoration:underline}
.parts .lk:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.how{list-style:none;margin:0 0 14px;padding:12px 16px;background:var(--tint);border-radius:10px;display:flex;flex-direction:column;gap:6px;font-size:13.5px;line-height:1.7}
.how li{display:grid;grid-template-columns:10.5em 1fr;gap:2px 12px}
.how b{white-space:nowrap}
.how span{color:var(--sub)}
@media (max-width:640px){
  .parts li{grid-template-columns:1fr}
  .parts .act{grid-column:1;grid-row:auto;align-items:flex-start;margin-top:6px}
  .parts .bb{justify-content:flex-start}
  .parts .bb .btn{padding:7px 11px;font-size:13.5px}
  .how li{grid-template-columns:1fr}
}
.log{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.log li{display:grid;grid-template-columns:6.4em 1fr;gap:10px;font-size:14px}
.log b{font-variant-numeric:tabular-nums;color:var(--accent)}
"""


def index_now(names):
    rows, brows = [], []
    for key, ttl, ds in PARTS:
        name, sub = names.get(key, (ttl, ds))
        if key in BUNKEN_KEYS:
            brows.append('<li><span class="nm">%s</span><span class="ds">%s</span><span class="act"><span class="bb"><a class="btn sub" href="%s"%s>Word</a><a class="btn" href="%s.html">このページで読む</a></span><span class="dt"><a class="lk" href="%s"%s>ブラウザで開く</a>　／　%s 時点</span></span></li>'
                         % (esc(name.replace("参考文献（", "").replace("）", "")), esc(sub), word_save(key), EXT, key, word_open(key), EXT, READY[key]))
            continue
        if key in READY:
            w = ('<a class="btn sub" href="%s"%s>%s</a>' % (word_save(key), EXT, WORD_LABEL.get(key, "イラスト付き（Word）"))) if key in WORD else '<span class="wait">イラスト付き：準備中</span>'
            o = ('<a class="lk" href="%s"%s>ブラウザで開く</a>　／　' % (word_open(key), EXT)) if key in WORD else ""
            r = (KANTOU_BTN if key == "kantou" and os.path.exists(KANTOU_PDF) else "")   # 2026-11-26、著者「参考イメージを押したら、PDFが開く形がいい」
            rows.append('<li%s><span class="nm">%s</span><span class="ds">%s</span><span class="act"><span class="bb">%s<a class="btn" href="%s.html">文字だけで読む</a>%s</span><span class="dt">%s%s 時点</span></span></li>'
                        % (' class="all"' if key == "all" else "", esc(name), esc(sub), w, key, r, o, READY[key]))
        else:
            rows.append('<li class="off"><span class="nm">%s</span><span class="ds">%s</span><span class="act"><span class="wait">準備中</span></span></li>' % (esc(name), esc(sub)))
    log = "".join("<li><b>%s</b><span>%s</span></li>" % (d, esc(s)) for d, s in UPDATES)
    return """<title>原稿のご確認ページ</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="robots" content="noindex,nofollow,noarchive">
%s
<style>%s%s</style>
<div class="wrap">
<header>
<p class="eyebrow">ご確認用</p>
<h1>%s<small>（仮題）</small></h1>
<p class="by">%s　／　%s 時点</p>
<p class="lead">原稿を、ひと通り、このページに置きました。巻頭ページから、おわりに・巻末付録まで、お読みいただけます（12月11日時点の原稿です）。コラムは、候補を多めに置いています。どれを入れるか、文章の量をどうするかは、ご相談させてください。</p>
</header>

<section id="genko">
<h2>原稿</h2>
<p class="note">本の順番に並べています。一番上の「全体」からは、全部をまとめてご覧いただけます。</p>
<ul class="how"><li><b>文字だけで読む</b><span>このページの中で、文だけを読めます。図とイラストは、入っていません。</span></li>
<li><b>イラスト付き（Word）</b><span>図とイラストのラフ案が入った原稿を、Wordのファイルとして保存します。「ブラウザで開く」を押すと、保存せずに、そのまま見られます。全部の部分に、あります（12月11日時点のものです）。</span></li>
<li><b>参考イメージ（PDF）</b><span>巻頭ページを、絵と組んだ時の見え方です（ラフ）。</span></li></ul>
<ul class="parts">%s</ul>
</section>

<section id="bunken">
<h2>参考文献</h2>
<p class="note">本文で紹介している実験や調査の、出どころです。中身は同じで、並べ方だけが違います。「このページで読む」を押すと、そのまま読めます。「Word」を押すと、Wordのファイルとして保存します。</p>
<ul class="parts">%s</ul>
</section>

<section id="shiryo">
<h2>書名と、項目の言葉の案</h2>
<p class="note">書名の方向と、項目に入れる言葉を比べるためのページです。11月20日の時点の項目で、作っています。言葉は、どれも仮のものです。</p>
<ul class="parts">%s</ul>
</section>

<section id="kiroku">
<h2>更新の記録</h2>
<p class="note">更新したら、ここに足していきます。</p>
<ul class="log">%s</ul>
</section>

<section id="mokuji">
<h2>目次（今の案）</h2>
<p class="note">左が「頭のいい人が絶対やらないこと」、矢印の先が「かわりにやっていること」です。</p>
<div class="btns" style="margin:0 0 12px"><a class="btn" href="mokuji.html">目次を、1枚で見る</a></div>
%s
</section>

<footer>このページは、ご確認用にお送りしているものです。</footer>
</div>
""" % (FONT, INDEX_CSS, LIST_CSS, esc(TITLE), esc(K.AUTHOR), max(READY.values()), "".join(rows),
       "".join(brows),
       "".join('<li><span class="nm">%s</span><span class="ds">%s</span><span class="act"><a class="btn" href="%s.html">見る</a></span></li>' % (esc(a), esc(b), k) for k, a, b, _, _ in SHIRYO),
       log, mokuji_html())


ONE_NAME = "原稿のご確認ページ.html"
ONE_CSS = """
#viewer{position:fixed;inset:0;background:#fff;z-index:50}
#viewer iframe{display:block;width:100%;height:100%;border:0}
html.open,html.open body{overflow:hidden}
.nojs{margin:0 0 16px;padding:12px 14px;border:1px solid var(--line);border-radius:8px;font-size:14px}
"""
# 中のページに足す。ページの中のリンクを押したら、外側のページに「どのページを開くか」を伝える
ONE_CHILD_JS = """<script>(function(){var P=%s;
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href");
if(h.charAt(0)==="#"){var t=document.getElementById(h.slice(1));if(t){e.preventDefault();t.scrollIntoView()}return}
if(/^[a-z]+:/i.test(h)){a.target="_blank";a.rel="noopener";return}
var m=/^(?:\\.\\/)?([a-z0-9]*)(?:\\.html)?(?:#(.*))?$/.exec(h);if(!m)return;var n=m[1]||"index";if(P.indexOf(n)<0)return;
e.preventDefault();e.stopPropagation();parent.postMessage({gokakunin:n,hash:m[2]||""},"*")},true);
window.addEventListener("message",function(e){var d=e.data;if(d&&d.gokakuninHash){var t=document.getElementById(d.gokakuninHash);if(t)t.scrollIntoView()}});
})();</script>"""
# 外側（一覧）のページに足す。中のページは、画面いっぱいの枠（iframe）に出す。一覧は下に残るので、もどった時に、読んでいた場所のまま
# 枠は、開くたびに新しく作る（同じ枠の中身を入れかえると、ブラウザの「戻る」の履歴に、余分な1回が入るため）
ONE_JS = """<script>(function(){
var D=JSON.parse(document.getElementById("pages").textContent),f=document.getElementById("viewer"),R=document.documentElement,cur="index",depth=0;
function push(n){var u=n==="index"?location.pathname+location.search:"#"+n;try{history.pushState({p:n},"",u);return true}catch(e){try{history.pushState({p:n},"");return true}catch(e2){return false}}}
function render(n,h){if(!D[n])n="index";cur=n;f.textContent="";if(n==="index"){f.hidden=true;R.classList.remove("open");return}
var i=document.createElement("iframe");i.title="原稿";i.addEventListener("load",function(){try{if(h)i.contentWindow.postMessage({gokakuninHash:h},"*");i.contentWindow.focus()}catch(e){}});
i.srcdoc=D[n];f.appendChild(i);f.hidden=false;R.classList.add("open")}
function go(n,h){if(!D[n]&&n!=="index")return;
if(n==="index"){if(depth>0){depth--;history.back();return}render("index");try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}return}
render(n,h);if(push(n))depth++}
window.addEventListener("message",function(e){var d=e.data;if(d&&d.gokakunin)go(d.gokakunin,d.hash)});
window.addEventListener("popstate",function(e){var n=(e.state&&e.state.p)||location.hash.slice(1)||"index";if(n==="index")depth=0;render(n,"")});
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;
var m=/^([a-z0-9]+)\\.html(?:#(.*))?$/.exec(a.getAttribute("href"));if(!m||!D[m[1]])return;e.preventDefault();go(m[1],m[2]||"")});
var h0=location.hash.slice(1);if(h0&&D[h0])render(h0,"");
})();</script>"""


def one_file():
    """ご確認ページを、1つのHTMLファイルにまとめる（2026-11-20、著者の指示）。site/ の全部のページと絵を、このファイルの中に入れる。
    メールに添えたり、どこかに置いたりしても、この1つだけで、全部が読める。"""
    import base64, json
    names = sorted(fn[:-5] for fn in os.listdir(SITE) if fn.endswith(".html") and fn != "index.html")
    mime = {".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml"}

    def img(m):
        with open(os.path.join(SITE, m.group(1)), "rb") as f:
            return 'src="data:%s;base64,%s"' % (mime[os.path.splitext(m.group(1))[1]], base64.b64encode(f.read()).decode())
    pages = {}
    for n in names:
        with open(os.path.join(SITE, n + ".html"), encoding="utf-8") as f:
            doc = f.read()
        doc = re.sub(r'src="(fig/[^"]+)"', img, doc)
        doc = re.sub(r'<p class="pdfl">.*?</p>', "", doc)
        doc = doc.replace(' onclick="if(document.referrer&&history.length>1){history.back();return false}"', "")
        assert doc.count("</body>") == 1, n
        pages[n] = doc.replace("</body>", ONE_CHILD_JS % json.dumps(names + ["index"]) + "</body>")
    with open(os.path.join(OUT, "artifact", "index.html"), encoding="utf-8") as f:
        inner = f.read()
    inner = inner.replace(KANTOU_BTN, "")      # 1つにまとめたファイルでは、PDFを開けない（参考イメージは、巻頭ページの中にある）
    head, body = inner.split('<div class="wrap">', 1)
    assert "<style>" in head and "</style>" in head
    head = head.replace("</style>", ONE_CSS + "</style>", 1)
    doc = ('<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
           '<style>:root{color-scheme:light}body{margin:0}img{max-width:100%%}[hidden]{display:none!important}</style>%s</head><body>'
           '<div class="wrap"><noscript><p class="nojs">このファイルは、ブラウザ（Chrome、Safari、Edge など）で開いてください。</p></noscript>%s'
           '<div id="viewer" hidden></div>'
           '<script type="application/json" id="pages">%s</script>%s</body></html>'
           % (head, body, json.dumps(pages, ensure_ascii=False).replace("<", "\\u003c"), ONE_JS))
    p = os.path.join(ROOT, "build", ONE_NAME)
    with open(p, "w", encoding="utf-8") as f:
        f.write(doc)
    return p


def main_design():
    """こちらで組んだ項目の形（頭の2行、2コマのラフ、3STEP、まとめの枠つき）で作る。2026-11-20 の途中まで、これを出していた。今は main()（文字だけの形）。"""
    if os.path.isdir(SITE):
        shutil.rmtree(SITE)
    os.makedirs(SITE)
    os.makedirs(os.path.join(OUT, "artifact"), exist_ok=True)
    bodies, names = part_bodies()
    for key, ttl, ds in PARTS:
        if key in READY:
            write(key + ".html", part_page(key, names.get(key, (ttl, ds))[0], bodies[key]))
    shiryo_pages()
    wrapdoc = lambda inner: ('<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
                             '<style>:root{color-scheme:light}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style></head><body>' + inner + "</body></html>")
    write("mokuji.html", wrapdoc(mokuji_one_html()))
    with open(os.path.join(ROOT, "build", "目次_最新.html"), "w", encoding="utf-8") as f:   # 単体で開けるファイル
        f.write(wrapdoc(mokuji_one_html(back=False)))
    inner = index_now(names)
    write("index.html", '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + inner + "</body></html>")
    with open(os.path.join(OUT, "artifact", "index.html"), "w", encoding="utf-8") as f:
        f.write(inner)
    one = one_file()
    for root, _, fs in os.walk(OUT):
        for fn in sorted(fs):
            q = os.path.join(root, fn)
            print("%8.1fKB  %s" % (os.path.getsize(q) / 1024, os.path.relpath(q, OUT)))
    print("%8.1fKB  %s（1つにまとめたファイル）" % (os.path.getsize(one) / 1024, os.path.relpath(one, ROOT)))


# ---------------------------------------------------------------- 文字だけの形（著者の手元の原稿を、そのまま出す）
TEXT_CSS = """
/* 並べ方：上に、もどる行と「飛ぶ」の箱。その下に、原稿の文字を、1列で、上から順に。枠や絵は入れない */
:root{--bg:#eef0f4;--paper:#ffffff;--ink:#16181d;--sub:#566070;--line:#dfe3ea;--accent:#15467e;--tint:#f2f5fa;color-scheme:light;
  --display:"Noto Serif JP","Hiragino Mincho ProN","Yu Mincho",serif;--body:"Noto Sans JP","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif}
*{box-sizing:border-box}
html{background:var(--bg)}
body{background:var(--paper);color:var(--ink);font-family:var(--body);font-size:16px;line-height:2;max-width:780px;margin:0 auto;
  padding-block:0 110px;padding-left:max(18px,env(safe-area-inset-left,0px));padding-right:max(18px,env(safe-area-inset-right,0px));box-shadow:0 0 0 1px var(--line);overflow-wrap:anywhere}
.bar{position:sticky;top:env(safe-area-inset-top,0px);z-index:5;background:var(--paper);border-bottom:1px solid var(--line);margin:0 -18px;padding:9px 18px;display:flex;gap:6px 14px;align-items:center;flex-wrap:wrap;font-size:13px;line-height:1.6}
@media(min-width:860px){body{padding-left:56px;padding-right:56px}.bar{margin:0 -56px;padding:10px 56px}}
.bar .back{color:var(--accent);font-weight:700;text-decoration:none;white-space:nowrap}
.bar b{font-weight:700;min-width:0}
.bar select{font:inherit;font-size:13px;padding:4px 6px;border:1px solid #c9ced8;border-radius:6px;background:#fff;color:var(--ink);max-width:100%}
.bar .back:focus-visible,.bar select:focus-visible,a:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.top{margin:24px 0 0}
.top p{color:var(--sub);font-size:13px;line-height:1.7;margin:0 0 4px;white-space:normal}
.sec{scroll-margin-top:70px}
h1.part{font-family:var(--display);font-weight:700;font-size:clamp(21px,4.6vw,27px);line-height:1.6;margin:52px 0 20px;padding-top:20px;border-top:3px solid var(--accent);text-wrap:balance}
p.grp{margin:64px 0 0;padding:6px 14px;background:var(--tint);border-left:5px solid var(--accent);font-weight:900;font-size:15px}
.ihead{margin:64px 0 24px;padding-top:18px;border-top:1px solid var(--line)}
.ihead .no{display:block;font-family:var(--display);font-weight:700;font-size:30px;line-height:1.2;color:var(--accent);font-variant-numeric:tabular-nums}
.ihead p{margin:6px 0 0;font-weight:900;font-size:clamp(16.5px,3.8vw,19px);line-height:1.7}
.ihead .hx{color:var(--sub)}
h3{font-size:17px;font-weight:900;line-height:1.7;margin:40px 0 10px;padding-left:12px;border-left:4px solid var(--accent)}
p{margin:0 0 18px;white-space:pre-wrap}
p.tab{white-space:pre;overflow-x:auto;overflow-wrap:normal;padding-bottom:4px}
p.lab{margin:36px 0 8px;font-size:13px;font-weight:900;color:var(--accent);letter-spacing:.06em}
p.lab.s{margin-top:16px;color:var(--sub)}
a{color:var(--accent)}
figure.mi{margin:0 0 26px}
figure.mi img{display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:4px;background:#fff}
figure.mi figcaption{font-size:12.5px;color:var(--sub);line-height:1.6;margin-top:4px}
p.pdfl{font-size:14px;margin:0 0 22px}
h3.bh{margin:56px 0 14px;padding:8px 14px;background:var(--tint);border-left:5px solid var(--accent);font-size:clamp(15px,3.8vw,17px);line-height:1.6}
p.ref{margin:0 0 12px;padding-left:1.6em;text-indent:-1.6em;font-size:14.5px;line-height:1.75;overflow-wrap:anywhere}
p.bt{margin:20px 0 6px;font-size:13.5px;font-weight:700;color:var(--accent)}
p.bnote{margin:0 0 8px;font-size:14px;line-height:1.8}
h3.col{margin:64px 0 16px;padding:16px 0 0 0;border-left:0;border-top:1px solid var(--line);font-size:clamp(17px,4vw,20px)}
h3.col span{display:block;font-family:var(--display);font-size:22px;color:var(--accent);font-variant-numeric:tabular-nums;line-height:1.3}
"""
# 原稿の中の、印（しるし）の行。文字は変えずに、小さな見出しの見た目にする
TEXT_LAB = {"章最初のページ", "導入文", "質問ページ", "本文", "頭のいい人と伸びない人の違い", "今日からできる3STEP", "まとめ", "参考イメージ"}
TEXT_LAB_S = {"伸びない人", "頭のいい人", "できた基準", "「できた」の基準"}
# 印（⚫︎や■）のない見出しの行。原稿で、見出しとわかっているものだけ（見つからなければ、ふつうの行として出る）
TEXT_HEAD = {"口だけ野郎の、ダサい男でした", "「努力の天才」と呼ばれて、全部落ちました。", "受験の先まで効く、一生モノの武器です", "この本に書いてあること", "悩みから、探す索引",
             "「あとで見よう」と保存したもの。本当に、見返しましたか？", "何度も読むと、頭に入った感じがするのは、なぜか"}


def text_html(lines):
    """原稿の行を、そのままHTMLに。空の行で、段落を分ける。⚫︎と■で始まる行は、見出し。文字は、足さないし、削らない（行の頭の ⚫︎ ■ の印だけ、見出しの形に置きかえる）。"""
    out, para = [], []
    link = lambda t: re.sub(r"(https?://[^\s<）)]+)", r'<a href="\1" target="_blank" rel="noopener">\1</a>', t)

    def flush():
        if para:
            # 全角の空白で、たてにそろえてある行（表の形）は、折り返さずに、横に送れるようにする
            tab = len(para) >= 2 and max(len(x) for x in para) <= 60 and sum(1 for x in para if re.search(r"\S\u3000{2,}\S", x)) * 2 >= len(para)
            out.append("<p%s>%s</p>" % (' class="tab"' if tab else "", link(esc("\n".join(para)))))
            del para[:]
    for raw in lines:
        s = raw.rstrip()
        key = s.strip().strip("　")
        m = re.match(r"^(?:[⚫●]︎?|■)\s*(.+)$", s)
        if not key:
            flush()
        elif m or key in TEXT_HEAD or re.match(r"^【(?!絶対法則)[^】]{1,8}】.{4,40}$", key):
            flush()
            out.append("<h3>%s</h3>" % esc(m.group(1).strip() if m else key))
        elif key in TEXT_LAB or key in TEXT_LAB_S or re.match(r"^STEP0\d$", key):
            flush()
            out.append('<p class="lab%s">%s</p>' % ("" if key in TEXT_LAB else " s", esc(key)))
        elif re.match(r"^(STEP0\d)\u3000+(.+)$", key) or re.match(r"^(「できた」の基準|できた基準)：(.+)$", key):
            # 「STEP01　…」「『できた』の基準：…」と、1行に書いてある所は、ほかの項目と同じ並び（印の行と、文の行）にそろえる
            m2 = re.match(r"^(STEP0\d)\u3000+(.+)$", key) or re.match(r"^(「できた」の基準|できた基準)：(.+)$", key)
            flush()
            out.append('<p class="lab s">%s</p><p>%s</p>' % (esc(m2.group(1)), link(esc(m2.group(2)))))
        else:
            para.append(s)
    flush()
    return "\n".join(out)


def text_chapter_name(s):
    """章の題。原稿で「頭のいい人は、」の先がまだ空いている章は、札（【…】）までを出す。"""
    rest = re.sub(r"^第\d*章[\s　]*", "", s["head"])
    rest = re.sub(r"頭のいい人は、$", "", rest).strip()
    return "第%d章　%s" % (s["num"], rest)


def text_bodies():
    """著者の手元の原稿から、部分ごとの中身を作る。{記号: [(id, 飛ぶ先の名前, html)]} と、一覧に出す名前。"""
    import author_doc as AD
    out = {k: [] for k, _, _ in PARTS}
    names = {}
    h1 = lambda t: '<h1 class="part">%s</h1>' % esc(t)
    for s in AD.parse():
        k = s["kind"]
        if k in ("title", "kantou", "mokuji", "hajimeni", "tsukaikata"):
            if not any(x.strip() for x in s["lines"]):
                continue                     # 中身がまだない所（目次）は、出さない
            key = "kantou" if k in ("title", "kantou", "mokuji") else "hajimeni"
            out[key].append((k, s["head"], h1(s["head"]) + text_html(s["lines"])))
            continue
        if k == "owari":                    # おわりに（題は、原稿の行のまま）
            out["owari"].append(("owari", "おわりに", h1(s["head"]) + text_html(s["lines"])))
            names["owari"] = ("おわりに", re.sub(r"^(終わりに|おわりに)[\s　]*", "", s["head"]))
            continue
        if k == "furoku":
            out["furoku"].append(("furoku", "巻末付録", h1(s["head"]) + text_html(s["lines"])))
            continue
        if k == "bunken":                   # 参考文献（全体原稿の最後。巻末に載せる形）
            out["bunken"] = bunken_secs(s["lines"], "参考文献")
            continue
        if k == "column":                   # コラム候補。「・」で始まる行が、1本ずつの題（原稿では見出しの形）。題ごとに、飛べるようにする
            cur, n = ["top", "はじめの説明", h1("コラム候補"), []], 0
            def close():
                out["column"].append((cur[0], cur[1], cur[2] + text_html(cur[3])))
            for line in s["lines"]:
                if line.startswith("・"):
                    close()
                    n += 1
                    ttl = line[1:].strip()
                    cur = ["c%02d" % n, "　%02d　%s" % (n, re.split(r"[―ー]|\u3000", ttl)[0][:28]), '<h3 class="col"><span>%02d</span>%s</h3>' % (n, esc(ttl)), []]
                else:
                    cur[3].append(line)
            close()
            names["column"] = ("コラム候補", "%d本（章の間に入れるコラムの候補）" % n)
            continue
        key, name, its = "ch%d" % s["num"], text_chapter_name(s), AD.items(s)
        groups = [u[1] for u in s["units"] if u[0] == "group"]
        if not its:
            names[key] = (name, "")
            continue
        names[key] = (name, "%s〜%s番%s" % (its[0][1], its[-1][1], ("　" + "・".join(groups)) if groups else ""))
        out[key].append(("door", "章の導入", h1(name) + text_html(s["intro"])))
        for u in s["units"]:
            if u[0] == "group":
                out[key].append(("g%d" % len(out[key]), "■ " + u[1], '<p class="grp">%s</p>' % esc(u[1])))
            elif u[0] == "item":
                no, head, body = u[1], u[2], u[3]
                if len(head) == 1:           # 第1章（01【絶対法則】疑う）
                    hh = '<p>%s</p>' % esc(head[0])
                    label = "　%s　%s" % (no, head[0])
                else:
                    hh = '<p class="hx">%s</p><p class="ho">%s</p>' % (esc(head[0]), esc(head[1]))
                    x, o = AD.heads().get(no, ("", ""))
                    label = "　%s　「%s」→「%s」" % (no, x, o)
                out[key].append(("i" + no, label, '<div class="ihead"><span class="no">%s</span>%s</div>%s' % (no, hh, text_html(body))))
    if os.path.exists(KANTOU_PDF):
        at = next((i for i, x in enumerate(out["kantou"]) if x[0] == "kantou"), len(out["kantou"]) - 1) + 1
        out["kantou"].insert(at, ("image", "参考イメージ（絵と組んだ時の見え方）", kantou_image_html()))
    names["kantou"] = ("巻頭ページ", "表紙・タイトルの案、「10秒だけ、付き合ってください」")
    names["hajimeni"] = ("はじめに", "はじめに、この本の使い方")
    # 全体（まとめて見る）：部分ごとのページの中身を、本の順番に、1つのページに並べる。文字は、部分ごとのページと同じ（参考イメージの絵だけは、入れない）
    with open(BUNKEN_NO, encoding="utf-8") as f:
        L = f.read().split("\n")
    out["bunken_no"] = bunken_secs(L[L.index("参考文献（本文の番号ごと）") + 1:], "参考文献（本文の番号ごと）")
    for key, ttl, ds in PARTS:
        if key in ("all", "bunken_no"):      # 番号ごとの版は、全体には入れない（中身が重なるため）
            continue
        for i, (sid, label, html) in enumerate(out[key]):
            if sid == "image":
                continue
            out["all"].append(("%s-%s" % (key, sid), ("◆ " + names.get(key, (ttl, ds))[0]) if i == 0 else label, html))
    names["all"] = ("全体（まとめて見る）", "巻頭ページから巻末付録までを、1つにまとめたものです。Wordは、画像が多く重いため、保存に時間がかかります")
    return out, names


def bunken_secs(lines, head):
    """参考文献の文を、読みやすい形にする。「■」の行ごとに、飛べるようにする。文は、1字も変えない。"""
    secs, cur, n = [], ["top", "はじめ", '<h1 class="part">%s</h1>' % esc(head)], 0
    for line in lines:
        t = line.strip()
        if not t or t.startswith("━"):
            continue
        if t.startswith("■"):
            secs.append(tuple(cur))
            n += 1
            ttl = t[1:].strip()
            cur = ["b%02d" % n, ttl.split("　")[0] if "番　" in ttl else ttl, '<h3 class="bh">%s</h3>' % esc(ttl)]
        elif t.startswith("※"):
            cur[2] += '<p class="bnote">%s</p>' % esc(t)
        elif t.startswith("・"):
            cur[2] += '<p class="bt">%s</p>' % esc(t[1:])
        else:
            cur[2] += '<p class="ref">%s</p>' % esc(t)
    secs.append(tuple(cur))
    return secs


def text_part_page(key, title, secs):
    opts = "".join('<option value="%s">%s</option>' % (sid, esc(label)) for sid, label, _ in secs)
    body = "\n".join('<div class="sec" id="%s">%s</div>' % (sid, h) for sid, _, h in secs)
    return ('<!doctype html><html lang="ja"><head>%s<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>%s</title>%s<style>%s</style></head><body>'
            '<div class="bar">%s<b>%s</b><select id="jump" aria-label="読みたい所へ飛ぶ"><option value="">読みたい所へ飛ぶ</option>%s</select></div>'
            '<div class="top"><p>%s（仮題）　／　%s　／　%s 時点</p><p>原稿の文字だけを、載せています。図とイラストは、入っていません。%s</p>%s</div>'
            '%s<script>document.getElementById("jump").addEventListener("change",function(){if(this.value){document.getElementById(this.value).scrollIntoView();this.value=""}});</script></body></html>'
            % (HEAD, esc(title), FONT, TEXT_CSS, BACK, esc(title), opts, esc(TITLE), esc(K.AUTHOR), READY[key],
               ('%sの原稿（%s時点の文です）は、<a href="%s"%s>Wordで保存する</a>か、<a href="%s"%s>ブラウザで開く</a>と、見られます。' % ("Word" if key in WORD_LABEL else "イラスト付き", WORD_DATE, word_save(key), EXT, word_open(key), EXT)) if key in WORD else "イラスト付きの原稿は、準備中です。",
               '<p><a href="#image">巻頭ページの参考イメージ（絵と組んだ時の見え方）は、こちら</a></p>' if any(sid == "image" for sid, _, _ in secs) else "", body))


def main():
    """文字だけの形で作る（2026-11-20、著者の指示）。中身は、著者の手元の原稿（manuscript/著者の最新原稿/）を、そのまま出す。
    こちらで組んだ項目の形（2コマのラフ、3STEPの枠つき）は main_design()。その前の形は main_old()。"""
    if os.path.isdir(SITE):
        shutil.rmtree(SITE)
    os.makedirs(SITE)
    os.makedirs(os.path.join(OUT, "artifact"), exist_ok=True)
    bodies, names = text_bodies()
    have = {k for k, v in bodies.items() if v}
    assert set(READY) <= have, sorted(set(READY) - have)          # READY にあるのに、原稿に中身がない
    hold = sorted(have - set(READY))                              # 原稿に中身はあるが、まだ出さない部分（READY に足すと、出る）
    if hold:
        print("まだ出していない部分（準備中のまま）: " + " ".join(hold))
    for key, ttl, ds in PARTS:
        if key in READY:
            write(key + ".html", text_part_page(key, names.get(key, (ttl, ds))[0], bodies[key]))
    shiryo_pages()
    wrapdoc = lambda inner: ('<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
                             '<style>:root{color-scheme:light}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style></head><body>' + inner + "</body></html>")
    write("mokuji.html", wrapdoc(mokuji_one_html()))
    with open(os.path.join(ROOT, "build", "目次_最新.html"), "w", encoding="utf-8") as f:
        f.write(wrapdoc(mokuji_one_html(back=False)))
    inner = index_now(names)
    write("index.html", '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + inner + "</body></html>")
    with open(os.path.join(OUT, "artifact", "index.html"), "w", encoding="utf-8") as f:
        f.write(inner)
    one = one_file()
    for root, _, fs in os.walk(OUT):
        for fn in sorted(fs):
            q = os.path.join(root, fn)
            print("%8.1fKB  %s" % (os.path.getsize(q) / 1024, os.path.relpath(q, OUT)))
    print("%8.1fKB  %s（1つにまとめたファイル）" % (os.path.getsize(one) / 1024, os.path.relpath(one, ROOT)))


def main_old():

    os.makedirs(os.path.join(SITE, "files"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "artifact"), exist_ok=True)
    write("daihon35.html", reading("35"))
    write("daihon45.html", reading("45"))
    write("book45.html", book("45"))
    write("book35.html", book("35"))
    write("katachi.html", katachi())
    write("rough.html", rough())
    write("index.html", '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>'
          + index_inner(True) + "</body></html>")
    with open(os.path.join(OUT, "artifact", "index.html"), "w", encoding="utf-8") as f:
        f.write(index_inner(False))
    # Word と PDF（ウェブサイトに置く時だけ使う）
    for mode, md, pdf in (("35", "manuscript/35個版/完全版_35個.md", "build/本の形_35個の版.pdf"), ("45", "manuscript/完全版/完全版_仮.md", "build/本の形_マックス版.pdf")):
        subprocess.check_call(["pandoc", os.path.join(ROOT, md), "-f", "markdown+mark+hard_line_breaks-yaml_metadata_block", "-o", os.path.join(SITE, "files", "daihon%s.docx" % mode)])
        shutil.copyfile(os.path.join(ROOT, pdf), os.path.join(SITE, "files", "daihon%s_book.pdf" % mode))
    for root, _, fs in os.walk(OUT):
        for fn in sorted(fs):
            p = os.path.join(root, fn)
            print("%8.1fKB  %s" % (os.path.getsize(p) / 1024, os.path.relpath(p, OUT)))


if __name__ == "__main__":
    main_design() if "design" in sys.argv[1:] else main()
