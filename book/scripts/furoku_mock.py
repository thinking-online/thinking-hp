# -*- coding: utf-8 -*-
# 巻末付録「45を、1枚に」のイメージ画像。2026-11-30、著者「これを付録のイメージとして画像作成して」
#   python3 -I scripts/furoku_mock.py 出す先のフォルダ   → furoku_mock.html と、付録_45を1枚に_見開き.png
# 文は、manuscript/本文/v4/案_巻末_45を1枚に.md の「文」の所を、そのまま読んで流す（ここには、文を書かない）。
# 色と書体は、著者が作った巻頭ページ（assets/巻頭_参考イメージ/）に合わせた。王様の絵も、そのPDFから取り出して使う（見本用）。
import base64, html, os, re, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "manuscript", "本文", "v4", "案_巻末_45を1枚に.md")
PDF = os.path.join(ROOT, "assets", "巻頭_参考イメージ", "巻頭ページ_参考イメージ_20261126.pdf")
NAVY, TINT = "#17467f", "#e9f0f8"
e = lambda t: html.escape(t, quote=False)


def king(n=1):
    d = tempfile.mkdtemp()
    subprocess.check_call(["pdfimages", "-png", PDF, os.path.join(d, "k")])
    with open(os.path.join(d, "k-%03d.png" % n), "rb") as f:
        return "data:image/png;base64," + base64.b64encode(f.read()).decode()


def read():
    """案のファイルの「文」を読んで、部分に分ける。"""
    t = open(SRC, encoding="utf-8").read()
    body = re.search(r"```\n(.*?)```", t, re.S).group(1)
    L = [l for l in body.split("\n")]
    i_use = L.index("【使い方】")
    i_six = next(i for i, l in enumerate(L) if l.startswith("【いつでも自分に聞く6つ】"))
    i_39 = next(i for i, l in enumerate(L) if l.startswith("【場面ごとにやる39】"))
    title = L[0].replace("⚫︎巻末　", "")
    lead = [l for l in L[1:i_use] if l.strip()]
    use = [l for l in L[i_use + 1:i_six] if re.match(r"[①②③④]", l)]
    note = [l for l in L[i_use + 1:i_six] if l.strip() and not re.match(r"[①②③④]", l)]
    six_head = L[i_six]
    six = [re.match(r"(\d\d)　(\S+?)　+(「.+」)$", l).groups() for l in L[i_six + 1:i_39] if l.strip()]
    chapters, cur, grp = [], None, None
    motto = ""
    for l in L[i_39 + 1:]:
        if not l.strip():
            continue
        m = re.match(r"(第\d章)　(.+)$", l)
        r = re.match(r"◻︎(\d\d)　(.+)$", l)
        if m:
            cur = {"no": m.group(1), "name": m.group(2), "groups": []}
            grp = None
            chapters.append(cur)
        elif r:
            if grp is None:
                grp = {"label": "", "rows": []}
                cur["groups"].append(grp)
            grp["rows"].append(r.groups())
        elif l.endswith("編"):
            grp = {"label": l, "rows": []}
            cur["groups"].append(grp)
        else:
            motto = l
    assert len(six) == 6 and sum(len(g["rows"]) for c in chapters for g in c["groups"]) == 39, "行の数が合わない"
    return dict(title=title, lead=lead, use=use, note=note, six_head=six_head, six=six, chapters=chapters, motto=motto)


def brk(t):
    """1行を、2行に分ける。「」の外の最初の読点で切る。なければ、「…」を のあとで切る。"""
    depth = 0
    for i, ch in enumerate(t):
        if ch == "「":
            depth += 1
        elif ch == "」":
            depth -= 1
        elif ch == "、" and depth == 0:
            return e(t[:i + 1]) + "<br>" + e(t[i + 1:])
    m = re.match(r"(「.+?」を)(.+)$", t)
    return e(m.group(1)) + "<br>" + e(m.group(2)) if m else e(t)


CROWN = '<svg class="crown" viewBox="0 0 40 30" aria-hidden="true"><path d="M5 25 L3 9 L13 17 L20 5 L27 17 L37 9 L35 25 Z"/><circle cx="3" cy="7" r="3"/><circle cx="20" cy="3.5" r="3"/><circle cx="37" cy="7" r="3"/></svg>'

CSS = """
*{box-sizing:border-box}
body{margin:0;background:#d9dde4;font-family:"Noto Sans CJK JP",sans-serif;color:#16181d}
.sheet{width:1180px;padding:34px 40px 44px;background:#d9dde4}
.cap{display:flex;align-items:baseline;gap:16px;margin:0 0 6px}
.cap b{font-size:25px;color:%(navy)s}.cap span{font-size:15px;font-weight:700}
.sub{font-size:13.5px;line-height:1.75;color:#30343c;margin:0 0 18px;max-width:1040px}
.sp{display:flex;justify-content:center;filter:drop-shadow(0 8px 18px rgba(20,30,50,.22))}
.pg{position:relative;width:508px;height:752px;background:#fff;overflow:hidden}
.pg.L{padding:25px 32px 0 36px;box-shadow:inset -14px 0 18px -14px rgba(0,0,0,.16)}
.pg.R{padding:34px 36px 0 32px;box-shadow:inset 14px 0 18px -14px rgba(0,0,0,.16)}
.crown{width:1.5em;height:1.1em;fill:currentColor;vertical-align:-.12em}
.tab{position:absolute;top:0;width:15px;height:104px;background:%(navy)s;color:#fff;font-size:8.2px;font-weight:700;letter-spacing:.18em;writing-mode:vertical-rl;display:flex;align-items:center;justify-content:center}
.L .tab{left:0}.R .tab{right:0}
/* 題 */
.pill{display:inline-flex;align-items:center;gap:5px;background:%(navy)s;color:#fff;font-size:9.6px;font-weight:700;letter-spacing:.14em;padding:3px 11px 3px 9px;border-radius:99px}
h1{margin:7px 0 6px;font-size:30px;line-height:1.1;font-weight:700;color:%(navy)s;letter-spacing:.02em;white-space:nowrap}
h1 b{font-size:44px;letter-spacing:0;margin-right:2px}
.lead{margin:0;font-size:10.5px;line-height:1.72}
.lead b{color:%(navy)s}
.king{position:absolute;top:20px;right:32px;width:106px}
/* 使い方 */
.use{margin-top:10px;background:%(tint)s;border-radius:8px;padding:9px 13px 9px}
.use h2,.six h2{margin:0 0 6px;font-size:11.2px;font-weight:700;letter-spacing:.12em;color:%(navy)s;display:flex;align-items:baseline;gap:10px}
.use ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:5px 16px}
.use li{display:flex;align-items:flex-start;gap:7px;font-size:10.2px;line-height:1.45;font-weight:700}
.use li i{flex:none;margin-top:.5px;width:15px;height:15px;border-radius:50%%;background:%(navy)s;color:#fff;font-style:normal;font-size:9.6px;font-weight:700;display:grid;place-items:center}
.use .note{margin:6px 0 0;padding-top:5px;border-top:1px dashed #9db4d3;font-size:10.2px;line-height:1.6;color:#30343c}
.cbi{display:inline-block;width:.86em;height:.86em;border:1.3px solid %(navy)s;border-radius:2px;background:#fff;vertical-align:-.08em;margin:0 .12em}
/* 6つの問い */
.six{margin-top:10px;background:%(navy)s;color:#fff;border-radius:8px;padding:10px 15px 11px}
.six h2{color:#fff;margin-bottom:7px}
.six h2 small{font-size:9px;font-weight:400;letter-spacing:.08em;color:#bcd3ef}
.six .grid{display:grid;grid-template-rows:repeat(3,auto);grid-auto-flow:column;grid-template-columns:1fr 1fr;gap:5px 18px}
.six .q{display:grid;grid-template-columns:auto 1fr;column-gap:7px;align-items:baseline;border-top:1px solid rgba(255,255,255,.28);padding-top:5px}
.six .q .n{font-size:9.4px;font-weight:700;color:#bcd3ef;letter-spacing:.04em}
.six .q b{font-size:12.2px;letter-spacing:.08em}
.six .q p{grid-column:1/-1;margin:1px 0 0;font-size:10.7px;line-height:1.45;white-space:nowrap}
/* 39の行動 */
.ch{margin-top:9px}
.L .ch{margin-top:11px}
.R .rows li{padding:3.9px 0}
.ch h3 em{margin-left:auto;font-style:normal;font-size:9.4px;letter-spacing:.12em}
.ch h3{margin:0 0 5px;padding-bottom:4px;border-bottom:1.6px solid %(navy)s;font-size:12.6px;font-weight:700;color:%(navy)s;display:flex;align-items:center;gap:8px;letter-spacing:.06em}
.ch h3 span{background:%(navy)s;color:#fff;font-size:8.8px;letter-spacing:.08em;padding:1.5px 7px;border-radius:3px}
.lab{display:inline-block;margin:4px 0 1px;font-size:8.8px;font-weight:700;color:%(navy)s;background:%(tint)s;border-radius:3px;padding:1px 7px;letter-spacing:.1em}
.rows{list-style:none;margin:0;padding:0}
.rows li{display:grid;grid-template-columns:12px 17px 1fr;column-gap:6px;align-items:start;padding:3px 0 3px;border-bottom:1px dotted #c3ccd9;font-size:10.1px;line-height:1.36}
.rows li:last-child{border-bottom:0}
.rows .cb{width:12px;height:12px;margin-top:1px;border:1.4px solid %(navy)s;border-radius:2.5px;background:#fff}
.rows .n{font-size:10.2px;font-weight:700;color:%(navy)s;letter-spacing:.02em}
.two{display:grid;grid-template-columns:1fr 1fr;column-gap:18px}
.cols{display:grid;grid-template-columns:1fr 1fr;column-gap:20px}
.cols .ch:first-child{margin-top:0}
/* 最後の一言 */
.motto{position:absolute;left:32px;right:36px;bottom:22px;display:flex;align-items:center;gap:12px;color:%(navy)s}
.motto::before,.motto::after{content:"";flex:1;height:1.2px;background:%(navy)s;opacity:.55}
.motto p{margin:0;font-family:"Noto Serif CJK JP",serif;font-weight:700;font-size:15.5px;letter-spacing:.14em;white-space:nowrap}
"""


def chapter(c, two=False, tag=""):
    def group(g):
        lab = '<div class="lab">%s</div>' % e(g["label"]) if g["label"] else ""
        rows = "".join('<li><i class="cb"></i><b class="n">%s</b><span>%s</span></li>' % (n, brk(t)) for n, t in g["rows"])
        return '<div>%s<ul class="rows">%s</ul></div>' % (lab, rows)
    gs = "".join(group(g) for g in c["groups"])
    return '<section class="ch"><h3><span>%s</span>%s%s</h3>%s</section>' % (e(c["no"]), e(c["name"]), "<em>%s</em>" % e(tag) if tag else "", '<div class="two">%s</div>' % gs if two else gs)


def build(k):
    d = read()
    m = re.match(r"(\d+)(.+)$", d["title"])
    lead = "<br>".join(e(l) for l in d["lead"]).replace("残すのは、○だけです。", "<b>残すのは、○だけです。</b>").replace("コピーして、", "<br>コピーして、")
    cut = ["に、", "選んで、", "開いて、", "こえたら"]   # 使い方の4行を、2行に分ける所（言葉の途中で折れないように）
    def step(i, l):
        t = l[1:]
        k = t.find(cut[i]) + len(cut[i])
        return (e(t[:k]) + "<br>" + e(t[k:])).replace("◻︎", '<span class="cbi"></span>')
    use = "".join('<li><i>%d</i><span>%s</span></li>' % (i + 1, step(i, l)) for i, l in enumerate(d["use"]))
    sh = re.match(r"【(.+?)】(.*)$", d["six_head"])
    six = "".join('<div class="q"><span class="n">%s</span><b>%s</b><p>%s</p></div>' % (n, e(kw), e(q)) for n, kw, q in d["six"])
    ch = d["chapters"]
    left = """<div class="pg L"><div class="tab">巻末付録</div>
<div class="pill">%s巻末付録</div><h1><b>%s</b>%s</h1><p class="lead">%s</p><img class="king" src="%s" alt="">
<section class="use"><h2>使い方</h2><ol>%s</ol><p class="note">%s</p></section>
<section class="six"><h2>%s<small>%s</small></h2><div class="grid">%s</div></section>
%s</div>""" % (CROWN, m.group(1), e(m.group(2)), lead, k, use, e("".join(d["note"])), e(sh.group(1)), e(sh.group(2)), six, chapter(ch[0], two=True, tag="場面ごとにやる39"))
    right = """<div class="pg R"><div class="tab">巻末付録</div><div class="cols"><div>%s%s</div><div>%s%s%s</div></div>
<div class="motto">%s<p>%s</p></div></div>""" % (chapter(ch[1]), chapter(ch[2]), chapter(ch[3]), chapter(ch[4]), chapter(ch[5]), "", e(d["motto"]))
    cap = """<div class="cap"><b>巻末付録</b><span>45を、1枚に（イメージ）</span></div>
<p class="sub">巻末の見開き2ページです。開いたままコピーすると、A4の紙1枚になります。色と書体と王様の絵は、巻頭ページに合わせました。紺の1色（と黒）で刷れます。</p>"""
    return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>巻末付録のイメージ</title><style>%s</style></head><body><div class="sheet" id="a">%s<div class="sp">%s%s</div></div></body></html>' % (
        CSS % dict(navy=NAVY, tint=TINT), cap, left, right)


SHOT = """
const { chromium } = require('playwright');
(async () => {
  const [f, out, scale] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1180, height: 1000 }, deviceScaleFactor: Number(scale || 2) });
  await p.goto('file://' + f); await p.waitForTimeout(600);
  const over = await p.evaluate(() => [...document.querySelectorAll('.pg')].map(g => {
    const b = g.getBoundingClientRect();
    const kids = [...g.querySelectorAll('section,.motto,.cols')].map(k => Math.round(k.getBoundingClientRect().bottom - b.top));
    return { h: Math.round(b.height), bottoms: kids };
  }));
  console.log(JSON.stringify(over));
  await (await p.$('#a')).screenshot({ path: out });
  await b.close();
})();
"""

if __name__ == "__main__":
    out = sys.argv[1]
    scale = sys.argv[2] if len(sys.argv) > 2 else "2"
    os.makedirs(out, exist_ok=True)
    p = os.path.join(out, "furoku_mock.html")
    open(p, "w", encoding="utf-8").write(build(king(1)))
    js = os.path.join(out, "_shot.js")
    open(js, "w", encoding="utf-8").write(SHOT)
    subprocess.check_call(["node", js, os.path.abspath(p), os.path.join(os.path.abspath(out), "付録_45を1枚に_見開き.png"), scale])
    os.remove(js)
    print("出しました：", os.path.join(out, "付録_45を1枚に_見開き.png"))
