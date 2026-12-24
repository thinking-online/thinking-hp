"""usage: mk_thinking_answer.py <年度フォルダ> <大学> <方式> <年度> → up/<大学>_<方式>_<年度>_英語_THINKING解答.pdf（解答だけ。parts の answer から作る）"""
import sys, importlib.util, glob, html, os, re
from weasyprint import HTML
d, univ, fac, year = sys.argv[1:5]
out = []
sys.path.insert(0, f"{d}/content/parts")  # part1.py が分割ファイルを読み込めるように
written = False  # 記述・英作文がある本だけ、頭の注を出す
for f in sorted(x for x in glob.glob(f"{d}/content/parts/part*.py") if re.fullmatch(r"part\d+\.py", os.path.basename(x))):  # part1_qa.py などの分割ファイルは飛ばす
    sp = importlib.util.spec_from_file_location("p", f); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); P = m.PART
    out.append(f"<h2>{html.escape(str(P.get('label') or '大問' + str(P['no'])))}</h2>")
    qs = P["questions"]
    if P.get("omitted"):  # 扱わない大問（放送文のないリスニングなど）は、答えがないことを1行で書く
        out.append("<p class=n>この大問は、放送文・本文が手元にないため、解答はありません。</p>")
    for q in qs:
        written = written or not q.get("choices") and len(str(q["answer"])) > 20
        a = html.escape(re.sub(r"\*\*", "", str(q["answer_display"] if "も可" in str(q.get("answer_display", "")) else q["answer"]))).replace("\n", "<br>")
        out.append(f"<div class='q'><b>{html.escape(str(q['id']))}</b><span>{a}</span></div>")
css = "@page{size:A4;margin:18mm}body{font-family:'Noto Serif CJK JP','Liberation Serif';font-size:10.5pt;line-height:1.7}h1{font-size:15pt;font-family:'Noto Sans CJK JP'}h2{font-size:12pt;font-family:'Noto Sans CJK JP';border-bottom:1px solid #333;margin:14pt 0 6pt}.q{display:flex;gap:10pt;margin:4pt 0}.q b{flex:0 0 auto;min-width:52pt;white-space:nowrap;font-family:'Noto Sans CJK JP'}.q span{flex:1}p.n{font-size:8.5pt;color:#444}"
note = "<p class=n>記述と英作文は THINKING が書いた解答例です（別の書き方でも、内容の要素がそろっていれば正解です）。</p>" if written else ""
h = f"<html lang=ja><style>{css}</style><h1>{univ} {fac} {year}年度 英語　THINKING解答</h1>{note}{''.join(out)}</html>"
os.makedirs(f"{d}/up_ans", exist_ok=True); o = f"{d}/up_ans/{univ}_{fac}_{year}_英語_THINKING解答.pdf"
HTML(string=h).write_pdf(o); print(o, os.path.getsize(o))
