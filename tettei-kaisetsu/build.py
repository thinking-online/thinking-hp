#!/usr/bin/env python3
"""THINKING 学部別徹底解説シリーズ  PDF ビルダー

  data/<univ>_<year>.py（BOOK 辞書） → HTML → PDF（WeasyPrint）

使い方:
  python3 build.py sample/sample_dummy.py                 # 見本（ダミー）
  python3 build.py waseda-shogaku_2026                     # 中身置き場の <id>.py を使う
  python3 build.py waseda-shogaku_2026 --out x.pdf --html  # HTML も残す
  python3 build.py waseda-shogaku_2026 --png /path/to/dir  # ページ画像も出す（pdftoppm）

中身（解説・全訳・正解を含む data）はリポジトリに置かない。
このリポジトリは Netlify で publish="." のため、置いた物はすべてサイトに公開される。
中身置き場は --content-dir か環境変数 TETTEI_CONTENT_DIR で指定（既定は DEFAULT_CONTENT_DIR）。
PDF の既定の出力先も <中身置き場>/out/。

ビルド後に必ず検査を行い、1 つでも ERROR があれば終了コード 1 を返す:
  - 必要フォント（Noto Sans/Serif CJK JP, Liberation Serif）が入っているか
  - 本文の全文字がフォントに収録されているか（豆腐・代替フォント落ちの防止）
  - PDF の全フォントが埋め込まれているか、想定外のフォントが混ざっていないか（pdffonts）
  - PDF から抜いた文字に U+FFFD（文字化け）がないか、見出し文字列が読み戻せるか（pdftotext）
  - 禁止語（他社のシリーズ名）が入っていないか
  - 英文の載せすぎ（本文転載）になっていないか（中身の形 v2）：
      引用 1 つは原則 1 文（目安 45 語。超えたら WARN、80 語超は ERROR）
      大問ごとの英語（根拠の文・下線部・選択肢・精読・[[...]]。同じ文の重複は 1 回）が
      本文語数（大問の "body_words"）の約 3 割以内（30% 超で WARN、35% 超で ERROR）
  - 大問の出典（"source"）があるか（無ければ ERROR）
  - 欠け：負の text-indent の中の背景・枠つき inline-block、本文領域からはみ出した背景・枠

本文の記法（data 内の文字列で使える）:
  **太字**   __下線（設問の下線部の引用）__   [[英語の語句・短い引用]]
  根拠の文（evidence）の英文・訳の中の **…** は「決め手の語句」として蛍光ペンで強調される
  【札】 は自動で色付きの太字になる（推定＝金、罠・注意・誤答＝朱、正解・根拠＝緑、ほか＝紺）

見た目（templates/style.css）：Web 版解説と同じ配色（紺＋金・緑・朱）。地は白で、色は
見出しの帯・設問カードの左線・札の文字色・正解の強調・表の見出し行など要所だけに使う。
欠けの防止のため、負の text-indent と、背景・枠つきの inline-block は使わない（check_clipping が検査）。
"""
from __future__ import annotations

import argparse
import html
import importlib.util
import os
import re
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
CSS_PATH = HERE / "templates" / "style.css"
# 中身（data/<univ>_<year>.py）の置き場所。リポジトリの外に置くこと。
DEFAULT_CONTENT_DIR = Path(
    "/tmp/claude-0/-home-user-thinking-hp/fe35a45f-1f03-5054-8c22-5fcd44116fc2/scratchpad/content"
)

SERIES_NAME = "THINKING 学部別徹底解説シリーズ"
COVER_TOP_LINE = "学部別・逆算個別戦略塾 THINKING"

REQUIRED_FONTS = ["Noto Sans CJK JP", "Noto Serif CJK JP", "Liberation Serif"]
# PDF に出てきてよいフォント名（サブセット接頭辞を除いた名前の一部）
ALLOWED_PDF_FONTS = ["NotoSansCJK", "NotoSerifCJK", "LiberationSerif"]
BANNED_WORDS = ["赤本", "青本", "黒本", "緑本", "教学社", "駿台文庫", "河合出版", "東京書籍"]
# 英語の量（中身の形 v2）。本文は載せず、引用は根拠の文・下線部・選択肢・精読だけ。
QUOTE_WARN_WORDS = 45         # 引用 1 つは原則 1 文。目安 45 語を超えたら WARN
QUOTE_MAX_WORDS = 80          # これを超える引用は段落の転載とみなして ERROR
QUOTE_WARN_SENTENCES = 3      # 引用 1 つに 4 文以上（根拠の文は前後 1 文まで）→ WARN
EN_RATIO_WARN = 0.30          # 大問の英語 ÷ 本文語数（body_words）。約 3 割以内
EN_RATIO_MAX = 0.35           # これを超えたら ERROR（本文の通し掲載に近い）
EN_RATIO_HARD = 0.70          # en_over_reason（目安を超える理由）を書いた大問でも、これを超えたら ERROR
FALLBACK_MAX_EN_WORDS = 260   # body_words が無い大問の上限（旧来の絶対値。超えたら ERROR）
EN_WORD_RE = re.compile(r"[A-Za-z]+(?:['’][A-Za-z]+)?")

MARU = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳㉑㉒㉓㉔㉕㉖㉗㉘㉙㉚"


# ---------------------------------------------------------------- 記法
# 設問番号のまとまり。「問1(B)」「問3 A群4」「問3-B群」「問1-(B)」「大問IV問7」など
QID_RE = re.compile(
    r"(?<![A-Za-z0-9])(?:大問\s?(?:[IVX]+|\d+)(?:[-‐]\d+)?(?:問\d+)?"
    r"|問\s?\d+(?:\s?[-‐]?\s?[A-D]群\s?\d*|\s?[-‐]?\s?\([A-Za-zア-ン\d]{1,2}\)|[-‐][A-Za-z\d](?![A-Za-z]))*)"
)


# 音の印（ディクテーションの章）：印の字 → (色の番号, 意味)
SOUND_MARKS = {"弱": (0, "弱く短く読む"), "つ": (1, "となりの語とつながる"), "消": (2, "音が消える・はっきり鳴らない"),
               "変": (3, "別の音に変わる"), "尾": (4, "語尾"), "数": (5, "数字")}
IPA_RE = re.compile(r"\{/([^{}]+?)/\}")


def md(text) -> str:
    """data の文字列 → インライン HTML。リストなら段落の並びにする。"""
    if text is None:
        return ""
    if isinstance(text, (list, tuple)):
        return "".join(f"<p{kome_cls(t)}>{md(t)}</p>" for t in text)
    s = html.escape(str(text), quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"__(.+?)__", r"<u>\1</u>", s)
    s = re.sub(r"\[\[(.+?)\]\]", r'<span class="en">\1</span>', s)
    s = re.sub(r"【([^】]{1,20})】", lambda m: f'<span class="tag {tag_class(m.group(1))}">【{m.group(1)}】</span>', s)
    # 設問番号（問1(B)・問3 A群4・大問IV問7 など）は途中で改行させない（タグの属性には「問」が無いので安全）
    s = QID_RE.sub(lambda m: f'<span class="nw">{m.group(0)}</span>', s)
    # {{…}} の中は途中で改行させない（冒頭の「【解答数】50（マーク45＋記述5）」など。data 側で囲む）
    s = re.sub(r"\{\{(.+?)\}\}", r'<span class="nw">\1</span>', s)
    # 発音記号：{/ðə/}（Liberation Serif で組む）／音の印：{弱|of}・{つ|is about}・{消|t}・{変|t}・{尾|s}（色＋字の両方で区別）
    s = IPA_RE.sub(lambda m: f'<span class="ipa">/{m.group(1)}/</span>', s)
    s = re.sub(r"\{([弱つ消変尾数])\|(.+?)\}",
               lambda m: f'<span class="sm sm{SOUND_MARKS[m.group(1)][0]}">{m.group(2)}<span class="sm-k">{m.group(1)}</span></span>', s)
    s = s.replace("\u203f", '<span class="lk"></span>')  # ‿（つながる印）は書体に無いので弧を描く
    # 答案の中の採点の要素：〔①…〕 → 要素の番号つきの色の帯（①〜⑧で色が回る。自己採点で「どこが何点か」を見せる）
    s = re.sub(r"〔([①-⑳])(.+?)〕",
               lambda m: f'<span class="emk emk{(ord(m.group(1)) - 0x2460) % 4}"><span class="emk-n">{m.group(1)}</span>{m.group(2)}</span>', s)
    return s


# 札（【…】）の色。札は inline の色付き太字（inline-block や枠は使わない＝欠けの原因になるため）
TAG_COLORS = [
    (("推定",), "t-gold"),
    (("罠", "注意", "減点", "誤答", "NG", "ダメ"), "t-verm"),
    (("正解", "根拠", "答案例", "訳"), "t-teal"),
]


def tag_class(label: str) -> str:
    for keys, cls in TAG_COLORS:
        if any(k in label for k in keys):
            return cls
    return "t-navy"


def callout(kind: str, label: str, inner: str, extra: str = "") -> str:
    """色付きの囲み（薄い背景＋左の色線）。札はブロックの見出し行として置く。
    kind: navy / gold / teal / verm / blue"""
    lab = f'<div class="co-lbl">{md(label)}</div>' if label else ""
    return f'<div class="co co-{kind} {extra}">{lab}{inner}</div>'


def kome_cls(text) -> str:
    """「※」で始まる注記の段落は左寄せにする（両端そろえだと「※ 」の空白だけが大きく伸びる）。"""
    return ' class="kome"' if isinstance(text, str) and text.lstrip().startswith("※") else ""


def paras(text) -> str:
    if isinstance(text, (list, tuple)):
        return md(text)
    return f"<p{kome_cls(text)}>{md(text)}</p>" if text else ""


def mark_sno(h: str) -> str:
    """全訳の文番号（①②…）を金の太字にする（md 済みの HTML に掛ける）。"""
    return re.sub(f"([{MARU}])", r'<span class="sn">\1</span>', h)


def maru(n: int) -> str:
    return MARU[n - 1] if 1 <= n <= len(MARU) else f"({n})"


RUN_MAX = 26  # 右上の柱（章名）の最大の字数。これを超えると柱が語の途中で折り返すので短くする


def run_title(p) -> str:
    """右上の柱に出す章名。題の「 ― 」より前（主題）だけにし、まだ長ければ「・」「、」などの切れ目で切って「…」を付ける
    （CLAUDE.md：短い言葉を途中で改行しない。柱は1行に収める）。"""
    t = re.sub(r"\*\*|\[\[|\]\]|__", "", str(p.get("title", "")))
    t = re.split(r"\s*[―—]\s*", t)[0].strip()
    head = part_label(p) + "\u3000"
    room = RUN_MAX - len(head)
    if len(t) > room:
        cut = max((t.rfind(ch, 0, room) for ch in "・、，　 「（"), default=-1)
        t = (t[:cut] if cut >= room // 2 else t[:room - 1]).rstrip("・、，　 「（") + "…"
    return head + t


def css_str(s) -> str:
    return str(s).replace("\\", "\\\\").replace('"', '\\"').replace("\n", " ")


def esc(s) -> str:
    return html.escape(str(s), quote=True)


# ---------------------------------------------------------------- 部品
def table(head, rows, cls="", col_cls=None) -> str:
    """head: 見出しのリスト / rows: セル（記法文字列）のリストのリスト"""
    col_cls = col_cls or []
    th = "".join(
        f'<th class="{col_cls[i] if i < len(col_cls) else ""}">{md(h)}</th>' for i, h in enumerate(head)
    )
    body = []
    for r in rows:
        tds = "".join(
            f'<td class="{col_cls[i] if i < len(col_cls) else ""}">{md(c)}</td>' for i, c in enumerate(r)
        )
        body.append(f"<tr>{tds}</tr>")
    return f'<table class="{cls}"><thead><tr>{th}</tr></thead><tbody>{"".join(body)}</tbody></table>'


EMK_RE = re.compile(r"〔([①-⑳])(.+?)〕")


def plain_answer(text: str) -> str:
    """答案の文から採点の要素の印（〔①…〕）を外した物。字数はこれで数える。"""
    return EMK_RE.sub(lambda m: m.group(2), text or "")


def masu_cells(text: str):
    """マス目に入れる (文字, 要素の色の番号 or None) の並び。〔①…〕の中の字はその要素の色のマスになる。"""
    out, pos = [], 0
    for m in EMK_RE.finditer(text or ""):
        out += [(c, None) for c in text[pos:m.start()]]
        k = (ord(m.group(1)) - 0x2460) % 4
        out += [(c, k) for c in m.group(2)]
        pos = m.end()
    out += [(c, None) for c in (text or "")[pos:]]
    return out


def masu(chars: int, text: str = "", per_row: int = 20, caption: str = "", example: bool = False) -> str:
    """字数指定の記述用マス目。text を入れると答案例として 1 字 1 マスで埋める。〔①…〕は要素の色のマス（印は字数に入れない）。"""
    rows = -(-chars // per_row)
    cells = masu_cells(text)
    out = [f'<div class="masu-wrap{" example" if example else ""}">']
    if caption:
        out.append(f'<div class="masu-caption">{md(caption)}</div>')
    out.append('<table class="masu"><tbody>')
    for r in range(rows):
        tds = []
        for c in range(per_row):
            i = r * per_row + c
            ch = esc(cells[i][0]) if i < len(cells) else ""
            k = cells[i][1] if i < len(cells) else None
            cls = ' class="dead"' if i >= chars else (f' class="emkc{k}"' if k is not None else "")
            tds.append(f"<td{cls}>{ch}</td>")
        upto = min((r + 1) * per_row, chars)
        tds.append(f'<td class="count">{upto}</td>')
        out.append(f"<tr>{''.join(tds)}</tr>")
    out.append("</tbody></table></div>")
    return "".join(out)


MARK_CLASS = {"S": "m-s", "V": "m-v", "O": "m-o", "C": "m-c", "M": "m-m"}


def mark_class(tok: str) -> str:
    """S / V / O / C / M（O1・S′ なども）なら色、それ以外（関係詞・接続詞など）は灰。"""
    t = tok.strip("()（）")
    return MARK_CLASS.get(t[:1], "m-x") if t and len(t) <= 3 else "m-x"


def mark_html(mark: str) -> str:
    """働きの記号を色分け（S＝紺、V＝朱、O・C＝緑、M＝金、その他＝灰）。inline の色付き太字のみ。"""
    out = []
    for tok in str(mark or "").split():
        out.append(f'<span class="mk {mark_class(tok)}">{esc(tok)}</span>')
    return " ".join(out)


def parse_table(lines) -> str:
    """精読の構文の図：1 行 = 英文の区切り / 働き / 訳。level で従属の深さを字下げ。"""
    rows = []
    for ln in lines:
        lv = int(ln.get("level", 0))
        lvc = f" lv{lv}" if lv else ""
        mk = str(ln.get("mark", "")).split()
        role = mark_class(mk[0]) if mk else "m-x"
        rows.append(
            f'<tr class="row-{role}"><td class="en-chunk{lvc}">{md(ln["en"])}</td>'
            f'<td class="mark">{mark_html(ln.get("mark", ""))}</td>'
            f'<td class="ja-chunk{lvc}">{md(ln["ja"])}</td></tr>'
        )
    return (
        '<table class="parse"><thead><tr><th>英文の区切り</th><th class="c">働き</th><th>訳</th></tr></thead>'
        f'<tbody>{"".join(rows)}</tbody></table>'
    )


# ---------------------------------------------------------------- 章
def cover_year_line(b) -> str:
    """表紙の「年度　科目」。科目に（…）の補足があれば、補足は次の行に小さく出す。
    どちらも途中で改行しない（短い言葉を途中で切らない決まり）。"""
    subj = str(b["subject"])
    m = re.fullmatch(r"(.+?)（(.+)）", subj)
    main, note = (m.group(1), m.group(2)) if m else (subj, "")
    line = f'<span class="nw">{esc(b["year"])}年度&#x3000;{esc(main)}</span>'
    if note:
        line += f'<span class="c-year-note nw">（{esc(note)}）</span>'
    return line


def render_cover(b) -> str:
    fac = b.get("faculty", "")
    # cover_faculty（任意）：表紙の学部名だけを、語の切れ目で行に分けて出す（行のリスト）。
    # 学部名が長くて「B・C方式」などが途中で改行する時に使う（CLAUDE.md：短い言葉を途中で改行しない）。
    cf = b.get("cover_faculty")
    fac_html = ("<br>".join(f'<span class="nw">{esc(x)}</span>' for x in cf) if cf else esc(fac))
    return f"""
<section class="cover">
  <div class="c-top">{esc(COVER_TOP_LINE)}</div>
  <div class="c-title">
    <div class="c-univ">{esc(b['univ'])}</div>
    {f'<div class="c-faculty">{fac_html}</div>' if fac else ''}
    <div class="c-year">{cover_year_line(b)}</div>
  </div>
  <div class="c-band"></div>
  <div class="c-series">{esc(SERIES_NAME)}</div>
  {f'<div class="c-sub">{esc(b["cover_sub"])}</div>' if b.get("cover_sub") else ''}
</section>"""


# 表紙の次のページ：ご利用上の注意（無断共有・転載への注意。購入者・塾生どちらにも向ける）。
# ここに書く「取り組み」は、実際に動いているものだけにする（tools/briefs/DELIVERY_POLICY.md）。
NOTICE = {
    "alert": "この解説の共有・転載・転売は禁止です",
    "lead": "この解説は、購入された方・THINKINGの塾生の方が、ご自身の学習に使うためのものです。",
    "ban": [
        "PDF・共有リンク・ページの画像を、ほかの人に渡すこと（友人・SNS・グループへの共有を含みます）",
        "転載・転売、フリマアプリやオークションへの出品",
        "内容を書き写して、別の教材や投稿として公開すること",
    ],
    "do": [
        "インターネット上の無断掲載・無断共有を、AI を使って定期的に調べています。",
        "流出を確認した場合は、共有リンクを停止します（正しく利用している方には新しいリンクでご案内します）。",
        "無断での共有・転載・転売を確認した場合は、著作権法に基づき、削除の請求・損害賠償の請求などの法的措置をとります。",
    ],
    "contact": [
        "使い方についてのご質問は、THINKING の公式LINEからお問い合わせください。",
        "無断で共有・出品されているものを見つけた方も、公式LINEまでお知らせください。",
    ],
    "copy": "© THINKING（合同会社ARC）　無断転載・複製・再配布を禁じます。",
}


def render_notice(b) -> str:
    if b.get("notice") is False:
        return ""
    n = NOTICE
    ul = lambda cls, xs: f'<ul class="{cls}">' + "".join(f"<li>{md(x)}</li>" for x in xs) + "</ul>"
    return "".join([
        '<h1 id="notice">ご利用上の注意</h1>',
        '<div class="notice">',
        f'<div class="nt-alert"><div class="nt-alert-sm">必ずお読みください</div>{md(n["alert"])}</div>',
        f'<p class="nt-lead">{md(n["lead"])}</p>',
        f'<div class="nt-box nt-ban"><div class="nt-h">禁止していること</div>{ul("nt-x", n["ban"])}</div>',
        f'<div class="nt-box nt-do"><div class="nt-h">THINKING の取り組み</div>{ul("nt-dot", n["do"])}</div>',
        f'<div class="nt-box nt-q"><div class="nt-h">お問い合わせ</div>{paras(n["contact"])}</div>',
        f'<p class="nt-copy">{md(n["copy"])}</p>',
        '</div>',
    ])


def part_label(p) -> str:
    """大問の呼び名。既定は「大問」＋ no。冊子が2つある本（例：東京都立大 文系・理系の「第1問」）は、大問に
    `label`（例「文系 第1問」）を書くと、見出し・目次・解答一覧・復習動線・自己採点表がその呼び名になる。"""
    return p.get("label") or f"大問{p.get('no', '')}"


def toc_entries(b):
    ents = [] if b.get("chapter_only") else [("overview", "この年度の全体像", [])]
    for i, p in enumerate(b["parts"], 1):
        # 精読（core）は小さく扱う：目次には出さない（本文では設問の前に短く置く）
        trans_label = ("全訳（段落ごとの全訳と「つまり」）" if is_v2_translation(p)
                       else "全訳（原文に忠実な訳・かみくだいた訳）")
        if p.get("sections"):
            ents.append((f"part{i}", f"{part_label(p)}　{p['title']}",
                         [(f"p{i}-s{k}", sec["title"]) for k, sec in enumerate(p["sections"], 1)]))
            continue
        if p.get("omitted"):
            ents.append((f"part{i}", f"{part_label(p)}　{p['title']}", [(f"p{i}-identity", "設問の形と配点")]))
            continue
        subs = [
            (f"p{i}-identity", f'{p.get("identity_title", "この文章の正体")}／設問タイプと攻め方'),
            (f"p{i}-map", p.get("map_toc", "英文マップ")),
            (f"p{i}-qs", "設問ごとの解説"),
        ] + ([(f"p{i}-trans", trans_label)] if p.get("translation") else [])
        ents.append((f"part{i}", f"{part_label(p)}　{p['title']}", subs))
    if b.get("chapter_only"):
        return ents
    ents.append(("summary", "総まとめ", [
        ("sum-answers", "解答一覧"),
        ("sum-review", "失点の型別の復習動線"),
        ("sum-self", "自己採点表"),
    ]))
    return ents


def render_toc(b) -> str:
    items = []
    for anchor, label, subs in toc_entries(b):
        items.append(f'<li class="lv1"><a href="#{anchor}">{md(label)}</a></li>')
        for a2, l2 in subs:
            items.append(f'<li class="lv2"><a href="#{a2}">{md(l2)}</a></li>')
    return f"""
<h1 id="toc">目次</h1>
<div class="chapter-lead">{md(b['univ'])} {md(b.get('faculty', ''))} {md(b['year'])}年度 {md(b['subject'])}</div>
<div class="toc{' tight' if b.get('toc_tight') else ''}"><ul>{''.join(items)}</ul></div>
"""


def render_howto(b) -> str:
    """「この本の使い方」。目次の下に置くと目次が 1 ページを超えたときに 2 ページ目がほぼ空白になるので、
    全体像の章の冒頭に置く。"""
    howto = b.get("howto") or [
        "問題冊子を印刷して手元に置いてください。この解説には問題文・英文本文を載せていません。",
        "各大問は「出典 → 正体 → 攻め方 → 英文マップ → 設問 → 全訳」の順です。設問の解説は「手順 → 根拠の文 → 全選択肢の検討」で、正解へのたどり着き方を示します。",
    ]
    return f'<div class="toc-howto">{callout("navy", "【この本の使い方】", paras(howto))}</div>'



def render_overview(b) -> str:
    ov = b["overview"]
    out = [f'<h1 id="overview">この年度の全体像</h1>']
    if ov.get("lead"):
        out.append(f'<div class="chapter-lead">{md(ov["lead"])}</div>')
    out.append(render_howto(b))
    def extra_tables(first):
        # 任意：学部ごとの配点・解く大問の違いなどの表（国公立で学部により違う大学。title・head・rows・cls・note）
        # "first": True の表だけ、大問構成の前に出す（学部で問題冊子が違い、最初に読む章を選んでほしい本）
        for tb in ov.get("tables", []):
            if bool(tb.get("first")) == first:
                out.append(f'<h2>{md(tb["title"])}</h2>')
                out.append(table(tb["head"], tb["rows"], "structure", tb.get("cls")))
                if tb.get("note"):
                    out.append(paras(tb["note"]))

    extra_tables(True)
    out.append('<h2>大問構成</h2>')
    out.append(f'<div class="hero">{md(ov["exam_line"])}</div>')
    # 見出し・列の書式は data で上書きできる（structure_head / structure_cls）
    pts_head = "配点" if points_official(b) else "自己採点の点"
    out.append(table(ov.get("structure_head", ["大問", "形式・テーマ", "設問", pts_head, "目安時間"]),
                     ov["structure"], "structure",
                     ov.get("structure_cls", ["c key", "", "", "c nowrap", "c nowrap"])))
    extra_tables(False)
    out.append('<h2>時間配分</h2>')
    out.append(table(["順番", "やること", ov.get("time_col", "時間"), "ねらい"], ov["time_plan"], "", ["c key", "", "c nowrap", ""]))
    out.append('<h2>差がつく所</h2>')
    out.append(table(["どこで", "何が起きるか", "対策"], ov["diff_points"], "diff", ["key", "", ""]))
    if ov.get("notes"):
        out.append(callout("gold", "【注記】", paras(ov["notes"]), "small"))
    return "".join(out)


def q_anchor(pi: int, qi: int) -> str:
    """設問の id 属性。大問ごとに設問番号が重なる（設問1 が各大問にある）ので、
    大問の通し番号と大問内の順番から作って文書全体で一意にする。"""
    return f"q-p{pi}-{qi}"


def min_chars(q):
    """字数の下限。data の "min_chars" か、なければ設問の type（「説明（100字以上120字以内）」など）から読む。"""
    if q.get("min_chars"):
        return int(q["min_chars"])
    m = re.search(r"(\d+)\s*字以上", str(q.get("type", "")))
    return int(m.group(1)) if m else None


def chars_rule(q) -> str:
    lo = min_chars(q)
    return f"{lo}字以上{q['chars']}字以内" if lo else f"{q['chars']}字以内"


_OFFICIAL = False  # render_html が本ごとに決める（配点を大学が公表している本だけ True）
_KIJUTSU_BOOK = False  # render_html が本ごとに決める（記述の設問がある本と、data に nerai_heading: True がある本だけ True）


def render_question(q, anchor: str = "") -> str:
    if q.get("kijutsu_v3") and full_examples(q):
        # 記述：満点の答案例は設問のすぐ下に出るので、見出しの札はそこを指す（data の ans_show より優先）
        q = dict(q, ans_label="答案例", ans_show="すぐ下の【満点の答案例】")
    ans = q.get("answer_display", q["answer"])
    id_attr = f' id="{esc(anchor)}"' if anchor else ""
    out = [f'<div class="question"{id_attr}>']
    out.append(
        f'<div class="q-top"><div class="q-head{" long-ans" if len(str(ans)) > 24 else ""}"><span class="q-ans">{q.get("ans_label", "正解")}<span class="q-ans-v">{md(q.get("ans_show", ans))}</span></span>'
        f'<span class="q-no">{"設問" if re.match(r"(?!Question)[0-9０-９(（A-Za-z]", str(q["id"])) else ""}{md(q["id"])}</span><span class="q-type">{md(q["type"])}</span></div>'
    )
    out.append('<div class="q-body">')
    if q.get("target"):
        out.append(f'<p class="q-target">{md(q["target"])}</p>')
    # 出題意図（短い）も塊に入れる：見出し＋要約だけがページ末に残るのを防ぐ
    if q.get("intent"):
        # 記述（国公立）では「出題意図」が大学の公表した物に見えるので、THINKING の読みだと分かる見出しにする
        # 同じ本の選択問題も同じ見出しにそろえる（_KIJUTSU_BOOK。記述の設問が1つもない本＝私立は前のまま）
        lbl = "【この設問のねらい（THINKING の読み）】" if (_KIJUTSU_BOOK or q.get("kijutsu_v3")) else "【出題意図】"
        out.append(callout("navy", q.get("intent_label", lbl), paras(q["intent"])))
    # 記述：下線部と満点の答案例も見出しと同じ塊に入れる（答案例だけが次のページに送られて、下に大きな空白ができるのを防ぐ）
    if q.get("underline"):
        out.append(render_underline(q))
    if q.get("kijutsu_v3"):
        out.append(render_top_answer(q))
    out.append("</div></div>")  # q-body と q-top（見出し＋設問の要約＋出題意図を割らない塊）を閉じる
    out.append('<div class="q-body q-rest">')
    if q.get("asks"):
        # 記述：何が問われているか（答えること・条件・字数・採点で見られる物）
        out.append(callout("navy", "【何が問われているか】",
                           table(["項目", "内容"], q["asks"], "asks", ["key", ""])))
    if q.get("official"):
        # 大学が公表した出題意図・採点基準（公式）。THINKING の推定と見分けがつくように別の囲みにする
        src = q.get("official_src", "大学公表の「出題意図・採点基準」による")
        out.append(f'<div class="co co-official"><div class="co-lbl">{esc(q.get("official_label", "大学の出題意図・採点基準"))}'
                   f'<span class="off-src">（{md(src)}）</span></div>{paras(q["official"])}</div>')
    if q.get("extra"):
        out.append(render_blocks(q["extra"]))
    if q.get("steps"):
        lis = "".join(f"<li>{md(s)}</li>" for s in q["steps"])
        out.append(callout("gold", "【解く人の頭の中の手順】", f'<ol class="steps">{lis}</ol>'))
    if q.get("evidence"):
        out.append(render_evidence(q, ans))
    elif q.get("basis"):
        head = f'<p class="basis-ans">{q.get("ans_label", "正解")} <span class="ok">{md(q.get("ans_show", ans))}</span></p>' if not q.get("chars") else ""
        out.append(callout("teal", "【正解の根拠】", head + paras(q["basis"]), "basis"))
    if q.get("choices"):
        # v2：全選択肢の表。旧の誤答表（wrong）が残っていても出さない（重複させない）
        out.append(render_choices(q["choices"], q.get("why_label", ""), q.get("choices_title", "")))
    elif q.get("wrong"):
        rows = [[f'× {w["choice"]}', w["why"], w["lack"]] for w in q["wrong"]]
        # 誤答が語句・文（整序の誤答例など）のときは選択肢の列を折り返せる幅にする（nowrap だと他の列が潰れる）
        long_choice = any(len(str(w["choice"])) > 16 for w in q["wrong"])
        out.append(callout("verm", "【誤答の検討】",
                           table(["選択肢", "ダメな理由", "これを選ぶ人に足りないもの"], rows,
                                 "wrong long-choice" if long_choice else "wrong",
                                 ["choice", "why", "lack"])))
    if q.get("parse"):
        # 和訳：英文の骨組み（まとまり｜働き｜訳｜注意）。英語は断片だけ（英語の量の検査に入る）
        rows = [[f'[[{r["en"]}]]' if r.get("en") else "", r.get("role", ""), r.get("ja", ""), r.get("note", "")]
                for r in q["parse"]]
        out.append(callout("navy", "【英文の骨組み】",
                           table(["英語のまとまり", "働き", "訳", q.get("parse_col", "ここで差がつく")], rows, "kparse",
                                 ["en", "role", "", ""])))
    if q.get("words"):
        out.append(callout("navy", "【語句の訳し分け】",
                           table(["語句", "この文脈での訳", "避けたい訳とその理由"], q["words"], "kwords",
                                 ["key", "", ""])))
    if q.get("rephrase"):
        # 和文英訳：日本語を英語にしやすい日本語に言い換える（和文和訳）→ 英語の骨組み
        out.append(callout("navy", "【日本語を英語にしやすい形に（和文和訳）】",
                           table(["もとの日本語", "英語にしやすい日本語", "英語の骨組み"], q["rephrase"], "krephrase",
                                 ["", "", "en-sk"])))
    if q.get("en_tools"):
        out.append(callout("teal", "【使える語法・構文】",
                           table(["表現", "使い方と例", "どこで使うか"], q["en_tools"], "ktools", ["en-sk", "", ""])))
    if q.get("rubric"):
        deduct = any(r.get("deduct") for r in q["rubric"])
        # 記述（kijutsu_v3）は、設問の配点を大学が公表していても、要素ごとの内訳は THINKING の推定（東京外国語大学など）
        est_split = _OFFICIAL and q.get("kijutsu_v3")
        lbl = ("【採点基準（要素の内訳は THINKING の推定）】" if est_split
               else "【採点の要素】" if _OFFICIAL else "【採点基準（THINKING の推定）】")
        head = ["要素", "要素の点" if est_split else "配点" if _OFFICIAL else "自己採点の点", "ここまで書けていれば可"]
        rows = [[r["element"], self_points(r["points"], _OFFICIAL), r["criteria"]] + ([r.get("deduct", "")] if deduct else [])
                for r in q["rubric"]]
        if deduct:
            head.append("よくある減点と減り方")
        out.append(callout("gold", q.get("rubric_label", lbl), table(head, rows, "rubric" + (" r4" if deduct else ""), ["el", "pt", "", ""])))
    graded = any("score" in ex for ex in q.get("examples", []))
    if graded:
        out.append(render_graded_examples(q))
    elif q.get("chars"):
        per_row = q.get("per_row", 20)
        inner = "".join(masu(q["chars"], ex["text"], per_row, ex.get("label", ""), True)
                        for ex in q.get("examples", []))
        out.append(callout("teal", "【答案例】", inner, "nobreak"))
        if q.get("blank_masu", True):
            out.append(masu(q["chars"], "", per_row, f"自分の答案（{chars_rule(q)}）"))
    elif q.get("examples"):
        inner = "".join(f'<p>{md(ex.get("label", ""))}　{md(ex["text"])}</p>' for ex in q["examples"])
        out.append(callout("teal", "【答案例】", inner))
    if q.get("ng"):
        out.append(callout("verm", f'【{q.get("ng_label", "減点される書き方")}】',
                           table(q.get("ng_head") or ["答案", "どこが足りないか"], [[n["text"], n["why"]] for n in q["ng"]], "ng",
                                 ["", ""])))
    if q.get("pitfalls"):
        out.append(callout("verm", "【減点されやすい誤り】",
                           table(["誤りの型", "よくある誤り", "直し方", "減り方"], q["pitfalls"], "kpit",
                                 ["key", "", "", "pt"])))
    if q.get("rubric") and q.get("selfcheck", True):
        out.append(render_selfcheck(q))
    if q.get("note"):
        # 罠でない補足（配点の理由・語の説明など）は note_label で見出しを変える（紺の枠。例 "補足"）
        if q.get("note_label"):
            out.append(callout("navy", f'【{q["note_label"]}】', paras(q["note"])))
        else:
            out.append(callout("verm", "【要注意の罠】", paras(q["note"]), "trap"))
    if q.get("alt_note"):
        # 市販の解答と異なる読みも成り立つ場合の補足（正解の説明より目立たせない）
        out.append(callout("navy", "【別の解釈について】", paras(q["alt_note"]), "small"))
    out.append("</div></div>")
    return "".join(out)


GRADE_NAME = {"full": "満点の答案", "part": "部分点の答案", "low": "大きく減点される答案"}


def is_mostly_english(t) -> bool:
    """英作文の答案例など、英語が主の文か（英文の書体で組む）。"""
    t = _plain(t)
    return len(re.findall(r"[A-Za-z]", t)) > 0.6 * max(1, len(re.sub(r"\s", "", t)))


def q_max_points(q):
    """設問の点（"15【推定】" などの最初の数）。無ければ None。"""
    m = re.search(r"\d+", str(q.get("points", "")))
    return int(m.group(0)) if m else None


def render_underline(q) -> str:
    """設問の下線部をそのまま載せる（問題冊子と行き来しないため。塾長 2026-12-23）。
    underline：文字列か、{"label": 見出し, "text": 本文} の並び。英語は英文の書体、日本語はそのまま。"""
    items = q["underline"] if isinstance(q["underline"], list) else [q["underline"]]
    rows = []
    for it in items:
        lab, t = (it.get("label", ""), it.get("text", "")) if isinstance(it, dict) else ("", it)
        cls = "ul-text ul-en" if is_mostly_english(t) else "ul-text"
        rows.append((f'<div class="ul-lbl">{md(lab)}</div>' if lab else "") + f'<div class="{cls}">{md(t)}</div>')
    # 下線部の無い設問は、設問の文を label「設問の文」で載せる → 札も【設問】にする
    is_q = bool(items) and all(isinstance(it, dict) and it.get("label", "").startswith("設問の文") for it in items)
    return callout("navy", "【設問】" if is_q else "【下線部】", "".join(rows), "underline-co nobreak")


def full_examples(q):
    return [ex for ex in q.get("examples", []) if ex.get("grade", "full") == "full" and "score" in ex]


def render_top_answer(q) -> str:
    """記述：満点の答案例を設問のすぐ下に出す（まず自分の答案と比べる）。〔①…〕は採点基準の要素の番号。"""
    fx = full_examples(q)
    if not fx:
        return ""
    ex = fx[0]
    cls = "top-ans ex-en" if is_mostly_english(ex["text"]) else "top-ans"
    legend = ""
    if "〔" in ex["text"]:
        legend = '<p class="emk-legend">色の帯の①②…は【採点基準】の要素の番号。自分の答案に同じ中身があるかを1つずつ見る。</p>'
    return callout("teal", "【満点の答案例】", f'<div class="{cls}">{md(ex["text"])}</div>{legend}', "top-ans-co nobreak")


def render_graded_examples(q) -> str:
    """記述の答案例を段階で：満点／部分点／大きく減点。各答案に点と、なぜその点か。"""
    mx = q_max_points(q)
    blocks = []
    fx = full_examples(q)
    top = fx[0] if (q.get("kijutsu_v3") and fx) else None
    for ex in q.get("examples", []):
        g = ex.get("grade", "full")
        name = ex.get("label") or GRADE_NAME.get(g, "答案例")
        sc = ex.get("score", "")
        sc_txt = f"{sc}／{mx}点" if mx is not None and str(sc) != "" else str(sc)
        body = (masu(q["chars"], ex["text"], q.get("per_row", 20), "", True) if q.get("chars")
                else f'<div class="ex-text{" ex-en" if is_mostly_english(ex["text"]) else ""}">{md(ex["text"])}</div>')
        if ex is top:
            body = '<div class="ex-ref">答案は設問のすぐ下の【満点の答案例】</div>'
        why = f'<div class="ex-why"><span class="ex-why-lbl">なぜこの点か</span>{md(ex["why"])}</div>' if ex.get("why") else ""
        blocks.append(f'<div class="ex-g ex-{esc(g)}"><div class="ex-head"><span class="ex-name">{md(name)}</span>'
                      f'<span class="ex-score">{md(sc_txt)}</span></div>{body}{why}</div>')
    out = callout("teal", q.get("graded_label", "【答案例を段階で（自己採点の物差し）】"), "".join(blocks), "graded")
    if q.get("chars") and q.get("blank_masu", True):
        out += masu(q["chars"], "", q.get("per_row", 20), f"自分の答案（{chars_rule(q)}）")
    return out


def render_selfcheck(q) -> str:
    """自分の答案を丸つけする欄：採点の要素ごとに □・点・自分の点、見直しの項目、この設問の合計。"""
    mx = q_max_points(q)
    trs = []
    for r in q["rubric"]:
        trs.append(f'<tr><td class="box">□</td><td>{md(r["element"])}</td>'
                   f'<td class="pt">{md(self_points(r["points"], _OFFICIAL))}</td><td class="blank"></td></tr>')
    for c in q.get("checks", []):
        trs.append(f'<tr class="chk"><td class="box">□</td><td>{md(c)}</td><td class="pt">見直し</td><td class="blank"></td></tr>')
    total = f"／{mx}点" if mx is not None else ""
    trs.append(f'<tr class="total"><td></td><td>この設問の点（要素の点の合計から、減点を引く）</td>'
               f'<td class="pt"><span class="nw">{total}</span></td><td class="blank"></td></tr>')
    t = ('<table class="selfcheck"><thead><tr><th class="c">確認</th><th>自分の答案にあるか（採点の要素・見直し）</th>'
         '<th class="c">点</th><th class="c">自分の点</th></tr></thead><tbody>' + "".join(trs) + "</tbody></table>")
    return callout("gold", "【自己採点チェック】", t, "selfcheck-co nobreak")


def render_evidence(q, ans) -> str:
    """根拠の文：場所 → 英文｜訳（並べる。**…** は決め手の語句として強調）→ 決め手。"""
    inner = ['<div class="co-lbl">【根拠の文】</div>']
    if not q.get("chars") and not q.get("kijutsu_v3"):
        inner.append(f'<p class="basis-ans">{q.get("ans_label", "正解")} <span class="ok">{md(q.get("ans_show", ans))}</span></p>')
    if q.get("basis"):
        inner.append(f'<div class="ev-sum">{paras(q["basis"])}</div>')
    for ev in q["evidence"]:
        blk = ['<div class="ev">']
        if ev.get("loc"):
            # el が①②…を含まない時（「（加えてよい）」「（名前が出る所）」など）は「要素」を付けない
            pre = "要素" if re.search(r"[①-⑳]", str(ev.get("el", ""))) else ""
            el = f'<span class="ev-el">→ {pre}{md(ev["el"])}</span>' if ev.get("el") else ""
            blk.append(f'<div class="ev-loc">{md(ev["loc"])}{el}</div>')
        blk.append('<table class="ev-pair"><tbody><tr>'
                   f'<td class="ev-en">{md(ev.get("en", ""))}</td>'
                   f'<td class="ev-ja">{md(ev.get("ja", ""))}</td></tr></tbody></table>')
        if ev.get("point"):
            blk.append(f'<div class="ev-point"><span class="ev-point-lbl">決め手</span>{md(ev["point"])}</div>')
        blk.append("</div>")
        inner.append("".join(blk))
    # 札・正解・最初の根拠の文は割らない塊にする（札と正解だけがページ末に残るのを防ぐ）
    n_head = len(inner) - len(q["evidence"]) + 1
    head = '<div class="nobreak">' + "".join(inner[:n_head]) + "</div>"
    return callout("teal", "", head + "".join(inner[n_head:]), "evidence")


def render_choices(choices, ng_label="", title="") -> str:
    """title：設問に書いた choices_title。一部の選択肢だけを扱う時に見出しを替える（例「まぎらわしい選択肢の検討」）。
    ng_label：設問に書いた why_label。×の行のうち、選択肢ごとの why_label が無い行の見出しに使う。
    全選択肢の表：記号（正解＝緑の ○、誤答＝朱の ×）｜英語と訳｜理由（誤答は「選ぶ人の思考」も）。"""
    trs = []
    for c in choices:
        ok = bool(c.get("ok"))
        mark = c.get("mark") or ("○" if ok else "×")  # mark（任意）：読み方が分かれる設問で、別の解釈の選択肢を「△」にする
        en = f'<div class="c-en">{md(c.get("en", ""))}</div>' if c.get("en") else ""
        ja = f'<div class="c-ja">{md(c["ja"])}</div>' if c.get("ja") else ""
        why_lbl = c.get("why_label") or ("なぜ正解か" if ok else ng_label or "どこがずれるか")
        why = f'<div class="c-why"><span class="c-lbl">{why_lbl}</span>{md(c.get("why", ""))}</div>'
        who = ""
        if not ok and c.get("who"):
            who = f'<div class="c-who"><span class="c-lbl">{c.get("who_label") or "選ぶ人の思考"}</span>{md(c["who"])}</div>'
        trs.append(f'<tr class="{"c-ok" if ok else "c-alt" if c.get("mark") else "c-ng"}"><td class="ck">{mark}&#x2009;{md(c.get("key", ""))}</td>'
                   f'<td class="cen">{en}{ja}</td><td class="cwhy">{why}{who}</td></tr>')
    # 冊子に記号が無く語そのものを key にした表（会話文の空所など）は、記号の欄を広くする（2026-12-23）
    wide = any(len(str(c.get("key", "")).strip("()（）")) > 4 for c in choices)
    cls, head = ("choices choices-word", "語") if wide else ("choices", "記号")
    if any(re.match(r"[(（].{1,3}[)）]\s*→|\w\s*→\s*\w\s*→", str(c.get("key", ""))) for c in choices):
        head = "記号"  # 記号の並べかえ（例「(c)→(a)→(b)」「c→a→b」）は語ではない
    t = (f'<table class="{cls}"><thead><tr><th class="c">{head}</th><th>選択肢と訳</th>'
         '<th>正解・不正解の理由</th></tr></thead><tbody>' + "".join(trs) + "</tbody></table>")
    return callout("navy", f"【{title or '全選択肢の検討'}】", t, "choices-co")


def is_v2_translation(p) -> bool:
    tr = p.get("translation") or []
    return bool(tr) and all("full" in x for x in tr)


def para_label(para) -> str:
    v = str(para.get("para", ""))
    return f"第{v}段落" if v.isdigit() else v


def render_translation_v2(p) -> str:
    """全訳（v2）：段落ごとに全訳 → その下に色を変えた「つまり」の囲み。"""
    out = [f'<p class="trans-note">{md(p.get("trans_note") or "段落ごとに、全訳（文頭の①②…は段落内の文番号）と、その段落が「つまりどういうことか」を示します。英文本文は問題冊子で確認してください。訳はTHINKINGのオリジナルです。")}</p>']
    for para in p["translation"]:
        label = para_label(para)
        if para.get("label"):
            label += f'｜{para["label"]}'
        qs = f'<span class="para-qs">{md(para["qs"])}</span>' if para.get("qs") else ""
        out.append('<div class="tp">')
        out.append(f'<div class="tp-head">{md(label)}{qs}</div>')
        out.append(f'<div class="tp-full">{mark_sno(paras(para["full"]))}</div>')
        if para.get("gist"):
            out.append(f'<div class="gist"><div class="gist-lbl">つまり</div>{paras(para["gist"])}</div>')
        out.append("</div>")
    return "".join(out)


def render_translation_legacy(p) -> str:
    """旧：文単位の 2 列（原文に忠実な訳・かみくだいた訳）。v2 の形でない data 用（互換）。"""
    out = [f'<p class="trans-note">{md(p.get("trans_note") or "左＝原文に忠実な訳（構造を写した訳）、右＝かみくだいた訳（言いたいことを日本語の順で言い直した訳）。番号は段落番号と段落内の文番号。英文本文は問題冊子で確認してください。訳はTHINKINGのオリジナルです。")}</p>']
    out.append('<table class="trans"><thead><tr><th class="c">文</th><th class="h-faithful">原文に忠実な訳</th>'
               '<th class="h-plain">かみくだいた訳</th></tr></thead><tbody>')
    for para in p["translation"]:
        label = f'第{para["para"]}段落'
        if para.get("label"):
            label += f'｜{para["label"]}'
        qs = f'<span class="para-qs">{md(para["qs"])}</span>' if para.get("qs") else ""
        out.append(f'<tr class="para-row"><td class="para-head" colspan="3">{md(label)}{qs}</td></tr>')
        for n, st in enumerate(para["sentences"], 1):
            out.append(
                f'<tr><td class="sno">{para["para"]}{maru(n)}</td>'
                f'<td class="faithful">{md(st["faithful"])}</td><td class="plain">{md(st["plain"])}</td></tr>'
            )
    out.append("</tbody></table>")
    return "".join(out)


def render_core(i, p) -> str:
    """精読（構文の図）。v2 では小さく扱う：目次に出さない小さめの見出しで、設問の前に短く置く。"""
    out = []
    # 見出しだけがページ末に取り残されないよう、見出し＋前置き＋最初の構文の図を一塊にする。
    # 各精読ブロックは「小見出し＋構文の図＋凡例」だけを割らない塊にし、訳・解説の囲みは続けて流す
    # （ブロック全体を割らない塊にすると、ページ末に大きな空白ができる）。
    out.append('<div class="nobreak">')
    out.append(f'<h2 id="p{i}-core" class="minor">構文の確認（精読）</h2>')
    if p.get("core_lead"):
        out.append(paras(p["core_lead"]))
    for ci, c in enumerate(p["core"]):
        if ci > 0:
            out.append('<div class="core-block">')
        out.append('<div class="core-head">' if ci == 0 else '<div class="core-head nobreak">')
        out.append(f'<h3 class="core-title">{md(c["title"])}</h3>')
        out.append(parse_table(c["lines"]))
        if c.get("legend"):
            out.append(f'<p class="parse-legend">{md(c["legend"])}</p>')
        out.append("</div>")
        if ci == 0:
            out.append("</div>")  # 章頭の nobreak を閉じる
        out.append(callout("blue", "【訳】", f'<p class="core-trans">{md(c["translation"])}</p>'))
        if c.get("points"):
            out.append(callout("gold", "【ここで止まって考える】", paras(c["points"])))
        if ci > 0:
            out.append("</div>")
    return "".join(out)


def render_blocks(blocks, p=None, i=0) -> str:
    """自由に並べる部品（大問の `sections`・設問の `extra`）。1つ＝辞書：
    {"p": 段落（リスト可）}／{"h": 小見出し}／{"q": 設問の番号（questions の何番目か。1から）}／
    {"head": [...], "rows": [...], "cls": 表のクラス, "col_cls": [...]}（表）。"label"（と "kind"）を付けると囲みに入る。
    "keep": True でページをまたがせない。"""
    out = []
    for bl in blocks:
        if "q" in bl:
            out.append(render_question(p["questions"][bl["q"] - 1], q_anchor(i, bl["q"])))
            continue
        inner = ""
        if bl.get("h"):
            inner += f'<h3>{md(bl["h"])}</h3>'
        if bl.get("line"):
            inner += f'<div class="sound-line">{md(bl["line"])}</div>'
        if bl.get("p"):
            inner += paras(bl["p"])
        if bl.get("steps"):
            inner += '<ol class="steps">' + "".join(f"<li>{md(x)}</li>" for x in bl["steps"]) + "</ol>"
        if bl.get("rows"):
            inner += table(bl["head"], bl["rows"], bl.get("cls", "guide"), bl.get("col_cls"))
        if bl.get("after"):
            inner += paras(bl["after"])
        keep = "nobreak" if bl.get("keep") else ""
        if bl.get("label"):
            out.append(callout(bl.get("kind", "navy"), bl["label"], inner, keep))
        else:
            out.append(f'<div class="{keep}">{inner}</div>' if keep else inner)
    return "".join(out)


def render_part(i, p) -> str:
    out = [f'<h1 id="part{i}" data-run="{esc(run_title(p))}"><span class="h1-eyebrow">{md(part_label(p))}&#x3000;</span>{md(p["title"])}</h1>']
    if p.get("source"):
        out.append(f'<div class="part-source"><span class="src-lbl">出典</span>{md(p["source"])}</div>')
    out.append(f'<div class="chapter-lead">{md(p["lead"])}</div>')
    if p.get("sections"):
        # 自由な節の並びで組む章（ディクテーションの章など）。正体・英文マップ・全訳の枠は出さない
        for k, sec in enumerate(p["sections"], 1):
            cls = ' class="pagebreak"' if sec.get("pagebreak") else ""
            out.append(f'<h2 id="p{i}-s{k}"{cls}>{md(sec["title"])}</h2>')
            out.append(render_blocks(sec["blocks"], p, i))
        return "".join(out)
    if p.get("omitted"):
        # 本文が手元に無い大問（大学も本文を非公開など）：設問の形と配点だけを示し、解説・全訳は作らない
        out.append(f'<h2 id="p{i}-identity">設問の形と配点</h2>')
        out.append(table(["設問", "形式", "メモ"], p["types"], "types", ["key c", "nowrap", ""]))
        if p.get("types_note"):
            out.append(paras(p["types_note"]))
        return "".join(out)

    # identity_title（任意）：文法・会話など1つの文章ではない大問で、見出しを「この大問の正体」などに変える
    out.append(f'<h2 id="p{i}-identity">{md(p.get("identity_title", "この文章の正体"))}</h2>')
    out.append(f'<div class="identity">{md(p["identity"])}</div>')
    if p.get("identity_note"):
        out.append(paras(p["identity_note"]))

    out.append('<h2>設問タイプと攻め方</h2>')
    out.append(table(["設問", "タイプ", "攻め方"], p["types"], "types", ["key c", "nowrap", ""]))
    if p.get("types_note"):
        out.append(callout("verm", f'【{p.get("types_note_label", "要注意の罠")}】', paras(p["types_note"]), "trap"))

    out.append(f'<h2 id="p{i}-map">{md(p.get("map_title", "英文マップ ― 段落の流れと設問の在りか"))}</h2>')
    if p.get("map_flow"):
        out.append(f'<div class="flow">{md(p["map_flow"])}</div>')
    out.append(table(p.get("map_head", ["段落", "役割", "内容", "設問"]), p["map"], "map", ["para", "role", "", "qs"]))
    if p.get("map_note"):
        out.append(callout("navy", "", paras(p["map_note"])))

    if p.get("core"):
        out.append(render_core(i, p))

    out.append(f'<h2 id="p{i}-qs">設問ごとの解説</h2>')
    if p.get("questions_lead"):
        out.append(paras(p["questions_lead"]))
    for qi, q in enumerate(p["questions"], 1):
        out.append(render_question(q, q_anchor(i, qi)))

    if p.get("translation"):
        out.append(f'<h2 id="p{i}-trans" class="pagebreak">全訳 ― {md(part_label(p))}</h2>')
        out.append(render_translation_v2(p) if is_v2_translation(p) else render_translation_legacy(p))
    return "".join(out)


# 失点の型の名前を折ってよい所：助詞（を・の・が…）の後ろで次が漢字・カタカナなどの所、「・」「、」の後ろ、
# 閉じかっこの後ろ（次がひらがなでない時）、開きかっこの前。それ以外（語の途中）では折らない。
_HIRA = "\u3041-\u309f"
_TYPE_BREAK_RE = re.compile(
    rf"(?:(?<=から)|(?<=まで)|(?<=より)|(?<=[をのがでにとへはも]))(?=[^{_HIRA}ー、。・）」』])"
    rf"|(?<=[・、])(?=[^）」』])"
    rf"|(?<=[）」』])(?=[^{_HIRA}ー、。・）」』])"
    rf"|(?=[（「『])(?<!^)"
)


def type_name_chunks(name: str) -> str:
    """失点の型の名前を語の切れ目ごとの {{…}}（改行させないまとまり）にする。"""
    parts = [x for x in _TYPE_BREAK_RE.split(str(name)) if x]
    return "".join("{{" + x + "}}" for x in parts)


# 解答一覧・自己採点表の点の列。大学が配点を公表している本（例：早稲田政経の大問ごとの配点）だけ「配点」、
# それ以外は THINKING が決めた自己採点の数え方なので「自己採点の点」とし、点に付いた【推定】（＝実際の配点の推定に
# 見えてしまう）と「（自己採点用）」（見出しと重なる）は表の中では外す。data の summary["points_official"] で上書きできる。
def points_official(b) -> bool:
    s = b.get("summary", {})
    if "points_official" in s:
        return bool(s["points_official"])
    line = b.get("overview", {}).get("exam_line", "")
    line = "　".join(line) if isinstance(line, (list, tuple)) else str(line)
    m = re.search(r"【配点】(.*)", line)
    if not m:
        return False
    seg = re.split(r"　【", m.group(1))[0]
    if re.search(r"非公表|自己採点|記載なし|記載がない|ダミー", seg):
        return False
    # 合計の点だけ（例：「200点（2022年度 一般選抜要項による）」）は、大問・設問ごとの配点の公表ではない。
    # 大問ごとの点（「大問」の語がある、または点が2つ以上並ぶ）がある時だけ「配点」にする。
    return bool(re.search(r"大問", seg) and re.search(r"\d+\s*点", seg)) or len(re.findall(r"\d+\s*点", seg)) >= 2


def self_points(v, official: bool) -> str:
    v = "—" if v is None else str(v)
    if official:
        return v
    return re.sub(r"\s*(?:【推定】|（自己採点用）)", "", v).strip() or "—"


def all_questions(b):
    for p in b["parts"]:
        for q in p["questions"]:
            yield p, q


def render_summary(b) -> str:
    s = b["summary"]
    out = ['<h1 id="summary">総まとめ</h1>']
    out.append(f'<div class="chapter-lead">{md(s.get("lead", "まず自己採点。落とした問題を「型」で分けて、型ごとに復習する。"))}</div>')

    official = points_official(b)
    pts_head = "配点" if official else "自己採点の点"
    out.append('<h2 id="sum-answers">解答一覧</h2>')
    rows = []
    for p, q in all_questions(b):
        a = str(q.get("answer_display", q["answer"]))
        # 記述の長い答案（和訳・説明・英作文）は、マークの答えと同じ太字の色にすると重いので普通の文字で出す
        a = "{{LONG}}" + a if len(a) > 40 or q.get("sum_type") else a
        rows.append([part_label(p), q["id"], a,
                     self_points(q.get("sum_points", q.get("points", "—")), official), q.get("checked", "未照合")])
    html_t = table(["大問", "設問", "解答", pts_head, s.get("check_head", "照合（資料との一致・不一致・推定の別）")], rows, "answers",
                   ["key nowrap", "c nowrap qid", "ans", "c nowrap", "chk"])
    html_t = re.sub(r'<td class="ans"><span class="nw">LONG</span>', '<td class="ans ans-long">', html_t)
    # 資料と食い違った設問の行を目立たせる
    html_t = re.sub(r'<tr>(<td class="key nowrap">(?:(?!</tr>).)*?不一致)', r'<tr class="mismatch">\1', html_t)
    out.append(html_t)
    out.append(f'<h3>{esc(s.get("sources_head", "照合した資料と注記"))}</h3>')
    src_rows = [[x["name"], x["status"], x.get("note", "")] for x in b.get("sources", [])]
    out.append(table(["資料", "扱い", "注記"], src_rows, "", ["key", "nowrap", ""]))
    if s.get("answer_notes"):
        out.append(callout("gold", "【注記】", paras(s["answer_notes"]), "small"))

    out.append('<h2 id="sum-review">失点の型別の復習動線</h2>')
    if s.get("review_lead"):
        # 見出しと前置きだけがページ末に残らないよう、次の表と離さない
        out.append(paras(s["review_lead"]).replace("<p", '<p style="break-after: avoid"'))
    # 該当設問は大問ごとに 1 行にまとめ、行の中では折り返してよい（nowrap にしない＝はみ出し防止）
    trs = []
    for t in s["miss_types"]:
        groups = []
        for p in b["parts"]:
            ids = [q["id"] for q in p["questions"] if t["key"] in q.get("miss_types", [])]
            if ids:
                groups.append(f'<div class="hit-grp"><span class="hit-part">{md(part_label(p))}：</span>'
                              f'{"　".join('<span class="nw">' + md(re.sub(r"^Question (?=[0-9])", "Q", str(x))) + "</span>" for x in ids)}</div>')
        n = sum(1 for _p, q in all_questions(b) if t["key"] in q.get("miss_types", []))
        hits = "".join(groups) + f'<div class="hit-n">計{n}問</div>' if groups else "—"
        trs.append(f'<tr><td class="key">{md("【" + t["key"] + "】")}{md(type_name_chunks(t["name"]))}</td><td class="hits">{hits}</td>'
                   f'<td>{md(t["lack"])}</td><td>{md(t["action"])}</td></tr>')
    out.append('<table class="review"><thead><tr><th>失点の型</th><th>該当設問（大問別）</th><th>足りないもの</th>'
               '<th>次にやること</th></tr></thead><tbody>' + "".join(trs) + "</tbody></table>")

    # 配点（「2【推定】」など）は短い言葉なので折らない（塾長の決まり：短い言葉を途中で改行しない）
    # 表は 1 ページに収まらないので nobreak で包まない（包むと前のページ末が大きく空く）。見出しは break-after: avoid
    out.append('<div><h2 id="sum-self">自己採点表</h2>')
    rows = []
    for p, q in all_questions(b):
        rows.append(f'<tr><td class="key nowrap">{md(part_label(p))}</td><td class="c{" nowrap" if len(str(q["id"])) <= 8 or re.fullmatch(r"Question [0-9A-Z()]{1,5}(?: [①-⑳(][A-Za-zぁ-んァ-ヶ0-9)]{0,3})?", str(q["id"])) else ""}">{md(q["id"])}</td>'
                    f'<td>{md(q.get("sum_type", q["type"]))}</td><td class="c nowrap">{md(self_points(q.get("sum_points", q.get("points", "—")), official))}</td>'
                    f'<td class="blank"></td><td class="blank"></td><td class="blank"></td>'
                    f'<td class="blank"></td></tr>')
    total = self_points(s.get("total_points", ""), official) if s.get("total_points") else ""
    groups = s.get("self_groups")  # 任意：学科・学部でやる大問が違う本。全部の点の合計には意味がないので、合計の行の代わりに下に学科ごとの合計の表を出す
    if not groups:
        rows.append(f'<tr class="total"><td colspan="3">合計</td><td class="c"><span class="nw">{md(total)}</span></td>'
                    f'<td class="blank"></td><td class="blank"></td><td class="blank"></td><td class="blank"></td></tr>')
    out.append('<table class="selfscore"><thead><tr><th>大問</th><th class="c">設問</th><th>タイプ</th>'
               f'<th class="c nw">{pts_head}</th><th class="c">1回目</th><th class="c">2回目</th><th class="c">3回目</th>'
               '<th class="c">失点の型</th></tr></thead><tbody>' + "".join(rows) + "</tbody></table></div>")
    if groups:
        pts = {part_label(p): sum(q_max_points({"points": q.get("sum_points", q.get("points", 0))}) or 0 for q in p["questions"]) for p in b["parts"]}
        g_rows = []
        for g in groups:  # {"name": 学科名, "parts": [大問の呼び名（label）, ...]}
            detail = "　＋　".join("{{" + f"{lb} {pts[lb]}点" + "}}" for lb in g["parts"])
            g_rows.append(f'<tr><td class="key nowrap">{md(g["name"])}</td><td>{md(detail)}</td>'
                          f'<td class="c nowrap">{sum(pts[lb] for lb in g["parts"])}点</td>'
                          '<td class="blank"></td><td class="blank"></td><td class="blank"></td></tr>')
        out.append(f'<div class="nobreak"><h3>{md(s.get("self_groups_title", "学科ごとの合計（自分の学科の行だけを使う）"))}</h3>'
                   f'<table class="selfscore"><thead><tr><th>{md(s.get("self_groups_head", "学科"))}</th><th>足す大問</th><th class="c nw">合計</th>'
                   '<th class="c">1回目</th><th class="c">2回目</th><th class="c">3回目</th></tr></thead><tbody>'
                   + "".join(g_rows) + "</tbody></table></div>")
    if s.get("closing"):
        out.append(paras(s["closing"]))
    if b.get("copyright"):
        out.append(f'<div class="notes muted">{paras(b["copyright"])}</div>')
    return "".join(out)


def nowrap_short_th(src: str) -> str:
    """表の見出しのうち短いもの（タグを除いて5文字以下）は改行させない（縦割れの防止）。"""
    def fix(m):
        attrs, inner = m.group(1), m.group(2)
        if len(re.sub(r"<[^>]+>", "", inner)) > 5 or "nw" in attrs:
            return m.group(0)
        if 'class="' in attrs:
            attrs = attrs.replace('class="', 'class="nw ', 1)
        else:
            attrs += ' class="nw"'
        return f"<th{attrs}>{inner}</th>"
    return re.sub(r"<th([^>]*)>(.*?)</th>", fix, src)


def render_html(b) -> str:
    global _OFFICIAL, _KIJUTSU_BOOK
    # 本の data に "nerai_heading": True（任意）と書くと、記述の設問が1つもない国公立の本（マーク式）でも同じ見出しになる
    _KIJUTSU_BOOK = b.get("nerai_heading") is True or any(q.get("kijutsu_v3") for _, q in all_questions(b))
    _OFFICIAL = points_official(b)  # 採点の要素の表の見出し（render_question は本 b を受け取らないのでここで決める）
    css = CSS_PATH.read_text(encoding="utf-8")
    color = b.get("cover_color", "#1f2d3d")
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", color):
        raise SystemExit(f"cover_color は #RRGGBB で指定してください: {color}")
    book_title = f'{b["univ"]} {b.get("faculty", "")} {b["year"]}年度 {b["subject"]}｜{SERIES_NAME}'
    foot = b.get("footer_note", "")
    # 柱（各ページ上の書名）：学部名が長い本は「シリーズ」の途中で折り返さないよう、
    # シリーズ名の前で改行する（CLAUDE.md：短い言葉を途中で改行しない）
    head_title = css_str(book_title)
    if len(book_title) > 40:
        head_title = head_title.replace("｜", "\\A ")
    body = [
        render_cover(b),
        render_notice(b),
        render_toc(b),
    ]
    if not b.get("chapter_only"):  # chapter_only: True（章だけの見本）は、全体像と総まとめを出さない
        body.append(render_overview(b))
    for i, p in enumerate(b["parts"], 1):
        body.append(render_part(i, p))
    if not b.get("chapter_only"):
        body.append(render_summary(b))
    return f"""<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<title>{esc(book_title)}</title>
<meta name="author" content="THINKING">
<style>{css}
@page {{ @top-left {{ content: "{head_title}"; white-space: pre; }} @bottom-right {{ content: "{css_str(foot)}"; }} }}
@page cover {{ background: {color}; @top-left {{ content: none; }} @bottom-right {{ content: none; }} }}
</style></head>
<body>{nowrap_short_th(''.join(body))}</body></html>"""


# ---------------------------------------------------------------- 検査
class Report:
    def __init__(self):
        self.errors, self.warns, self.oks, self.notes = [], [], [], []

    def err(self, m): self.errors.append(m)
    def warn(self, m): self.warns.append(m)
    def ok(self, m): self.oks.append(m)
    def note(self, m): self.notes.append(m)  # 参考：止めない・直せるなら直す

    def print(self):
        for m in self.oks:
            print(f"  OK    {m}")
        for m in self.notes:
            print(f"  参考  {m}")
        for m in self.warns:
            print(f"  WARN  {m}")
        for m in self.errors:
            print(f"  ERROR {m}")


def check_fonts_installed(rep: Report):
    if not shutil.which("fc-list"):
        rep.warn("fc-list が無いのでフォントの有無を確認できません")
        return
    fams = subprocess.run(["fc-list", ":", "family"], capture_output=True, text=True).stdout
    for f in REQUIRED_FONTS:
        if f in fams:
            rep.ok(f"フォントあり: {f}")
        else:
            rep.err(f"フォントが見つかりません: {f}（README の「準備」参照：apt-get install fonts-noto-cjk fonts-liberation）")


def _font_cmaps():
    """本文で使う 3 書体の cmap（収録文字集合）を集める。"""
    try:
        from fontTools.ttLib import TTCollection, TTFont
    except ImportError:
        return None
    cov = set()
    for fam in ["Noto Sans CJK JP", "Noto Serif CJK JP", "Noto Sans CJK JP:bold", "Noto Serif CJK JP:bold"]:
        path = subprocess.run(["fc-match", "-f", "%{file}", fam], capture_output=True, text=True).stdout.strip()
        if not path:
            continue
        if path.endswith(".ttc"):
            fonts = TTCollection(path).fonts
            # JP のフェイスを探す（無ければ先頭）
            pick = [f for f in fonts if "JP" in (f["name"].getDebugName(1) or "")] or fonts[:1]
            for f in pick[:1]:
                cov |= set(f.getBestCmap().keys())
        else:
            cov |= set(TTFont(path).getBestCmap().keys())
    return cov


def visible_text(html_src: str) -> str:
    t = re.sub(r"<style.*?</style>", "", html_src, flags=re.S)
    t = re.sub(r"<title.*?</title>", "", t, flags=re.S)
    t = re.sub(r"<[^>]+>", " ", t)
    return html.unescape(t)


def check_glyphs(html_src: str, rep: Report):
    cov = _font_cmaps()
    if cov is None:
        rep.warn("fontTools が無いので収録文字の検査を省略")
        return
    # 発音記号（.ipa）は Liberation Serif で組むので、そちらの収録文字で見る
    ipa = "".join(re.findall(r'<span class="ipa">(.*?)</span>', html_src.replace('<span class="lk"></span>', "")))
    if ipa:
        from fontTools.ttLib import TTFont
        path = subprocess.run(["fc-match", "-f", "%{file}", "Liberation Serif"], capture_output=True, text=True).stdout.strip()
        lib = set(TTFont(path).getBestCmap().keys())
        lost = sorted({ch for ch in ipa if not ch.isspace() and ord(ch) not in lib})
        if lost:
            rep.err(f"発音記号の書体（Liberation Serif）に無い文字: {' '.join(lost)}")
        html_src = re.sub(r'<span class="ipa">.*?</span>', " ", html_src.replace('<span class="lk"></span>', ""))
    text = visible_text(html_src)
    # U+2060（改行させない印。幅も形もない）はフォントに無くてよい：「80字」などの数字と単位を割らない時に data に入れる
    missing = sorted({ch for ch in text if not ch.isspace() and ch != "\u2060" and ord(ch) not in cov})
    if missing:
        desc = ", ".join(f"{c}(U+{ord(c):04X} {unicodedata.name(c, '?')})" for c in missing[:20])
        rep.err(f"Noto CJK JP に無い文字が {len(missing)} 種: {desc}")
    else:
        rep.ok(f"本文 {len(set(text))} 種の文字はすべて Noto CJK JP に収録")


def check_banned_and_english(b, html_src: str, rep: Report):
    text = visible_text(html_src)
    hit = [w for w in BANNED_WORDS if w in text]
    if hit:
        rep.err(f"禁止語が入っています: {'、'.join(hit)}")
    else:
        rep.ok("禁止語（他社シリーズ名など）なし")
    # 組版用の言葉（part*.json の欄の名前）が、読者の見る文に出ていないか（2026-12-24 青学 経済2026 の全訳の注で見つかった）
    leak = [text[max(0, m.start() - 12):m.end() + 12].replace("\n", " ") for m in re.finditer(
        r"\b(?:gist|full)\b(?=\s*[＝=])|\b(?:en_over_reason|body_words|opt_table|why_wrong)\b", text)]
    if leak:
        rep.err(f"組版用の言葉が本に出ています: {'／'.join(leak[:5])}")
    # 「大学は公表していない」と言い切らない（司令塔の決まり 2026-12-23・24）。見た資料の名前で書くか「確かめられていない」に
    ngs = []
    for m in re.finditer(r"非公表|公表していま?せん|公表していない|公表されていま?せん|公表されていない", text):
        ngs.append(re.sub(r"\s+", " ", text[max(0, m.start() - 18):m.end() + 6]))
    if ngs:
        rep.warn(f"「公表していない」と言い切っている所が {len(ngs)} か所。「大学の◯◯（見た資料の名前）には載っていません」か"
                 f"「確かめられていません」に直す（大学の発表そのものを写した文ならそのままでよい）：{'／'.join(ngs[:5])}")
    # 解説の作り方（だれがどう答えを出したか）は本に書かない
    mk = [re.sub(r"\s+", " ", text[max(0, m.start() - 14):m.end() + 14])
          for m in re.finditer(r"答えを見ずに|解答を見ずに|見ないで(?:解|作)|私たちが解|別の係", text)]
    if mk:
        rep.warn(f"解説の作り方を書いた所が {len(mk)} か所。読者には要らないので消すか「参考の解答と照合し、本文の根拠で確かめています」の形に直す："
                 f"{'／'.join(mk[:5])}")
    for p in b["parts"]:
        check_part_english(p, rep)
        if not str(p.get("source") or "").strip():
            rep.err(f"大問{p['no']}: 出典（source）がありません。大問の冒頭に 1 行で出す")
        if len(p.get("core") or []) > 3:
            rep.warn(f"大問{p['no']}: 構文の図（core）が {len(p['core'])} 個。v2 では構造が決め手の設問に限って 0〜3 個")


def _strings(obj):
    """data の中の文字列をすべて取り出す（dict・list を辿る）。"""
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from _strings(v)
    elif isinstance(obj, (list, tuple)):
        for v in obj:
            yield from _strings(v)


def _plain(s: str) -> str:
    return re.sub(r"\*\*|__|\[\[|\]\]", "", str(s))


def en_words(s: str) -> int:
    return len(EN_WORD_RE.findall(_plain(s)))


def part_quotes(p):
    """大問に載せている英語の引用を (種類, 英文) で集める。
    根拠の文・選択肢・精読（構文の図 1 つ＝1 文）・下線部 __...__・[[...]]（英語を含むものだけ）。"""
    qs = []
    for q in p.get("questions", []):
        for ev in q.get("evidence", []) or []:
            qs.append((f"設問{q['id']} 根拠の文", ev.get("en", "")))
        for c in q.get("choices", []) or []:
            qs.append((f"設問{q['id']} 選択肢{c.get('key', '')}", c.get("en", "")))
        uls = q.get("underline") or []
        for it in (uls if isinstance(uls, list) else [uls]):
            qs.append((f"設問{q['id']} 設問の下線部", it.get("text", "") if isinstance(it, dict) else it))
        for r in q.get("parse", []) or []:
            qs.append((f"設問{q['id']} 英文の骨組み", r.get("en", "")))
        for w in q.get("words", []) or []:
            qs.append((f"設問{q['id']} 語句", w[0] if w else ""))
    for c in p.get("core", []) or []:
        qs.append(("精読", " ".join(ln.get("en", "") for ln in c.get("lines", []))))
    for s in _strings(p):
        for m in re.findall(r"__(.+?)__", s):
            qs.append(("下線部", m))
        for m in re.findall(r"\[\[(.+?)\]\]", s):
            qs.append(("引用", m))
    return [(k, t) for k, t in qs if en_words(t) > 0]


def check_part_english(p, rep: Report):
    """v2 の英語量の検査。引用 1 つは原則 1 文（目安 45 語）。大問の英語の合計（同じ文の重複は 1 回）が
    本文語数（body_words）の約 3 割以内。"""
    no = p["no"]
    if p.get("body_lang") == "ja":
        # 和文英訳など本文が日本語の大問：載せる英語は THINKING の答案例・語法だけ（英文の転載は起きない）
        rep.ok(f"大問{no}: 本文が日本語の大問（英語の量の検査は対象外）")
        return
    if p.get("sections"):
        rep.ok(f"大問{no}: 自由な節で組む章（ディクテーションなど。英語の量の検査は対象外）")
        return
    if p.get("omitted"):
        rep.ok(f"大問{no}: 本文が手元に無い大問（扱わない。英語の量の検査は対象外）")
        return
    quotes = part_quotes(p)
    # 1 引用ごと
    for kind, t in quotes:
        if "設問の下線部" in kind:  # 設問そのもの（下線部）は長くても載せてよい（塾長 2026-12-23）
            continue
        w = en_words(t)
        head = _plain(t)[:50]
        if w > QUOTE_MAX_WORDS:
            rep.err(f"大問{no} {kind}: 引用が {w} 語（{QUOTE_MAX_WORDS} 語超＝段落の転載）: {head}…")
        elif w > QUOTE_WARN_WORDS:
            rep.warn(f"大問{no} {kind}: 引用が {w} 語（原則 1 文・目安 {QUOTE_WARN_WORDS} 語まで）: {head}…")
        n_sent = len(re.findall(r"[.!?](?:[\"'”’)]*)(?:\s|$)", _plain(t).strip()))
        if n_sent > QUOTE_WARN_SENTENCES:
            rep.warn(f"大問{no} {kind}: 引用に {n_sent} 文（原則 1 文、必要なら前後 1 文まで）: {head}…")
    # 合計（同じ文・その一部の重複は 1 回だけ数える）
    # 選択肢は設問（大学の作成部分）で本文ではないので、本文の何割を載せたかの計算には入れない
    norm = sorted({" ".join(x.lower() for x in EN_WORD_RE.findall(_plain(t))) for _k, t in quotes
                   if "選択肢" not in _k},
                  key=len, reverse=True)
    kept = []
    for n in norm:
        if not any(f" {n} " in f" {k} " for k in kept):
            kept.append(n)
    total = sum(len(k.split()) for k in kept)
    body = p.get("body_words")
    if not body:
        rep.warn(f"大問{no}: body_words（本文の概算語数）がありません。英語の割合を検査できない"
                 f"（代わりに絶対上限 {FALLBACK_MAX_EN_WORDS} 語で検査）")
        if total > FALLBACK_MAX_EN_WORDS:
            rep.err(f"大問{no}: 英語が {total} 語（上限 {FALLBACK_MAX_EN_WORDS}）。本文の転載になっていないか確認")
        else:
            rep.ok(f"大問{no}: 載せている英語 {total} 語（重複除く。上限 {FALLBACK_MAX_EN_WORDS}）")
        return
    ratio = total / float(body)
    msg = f"大問{no}: 載せている英語 {total} 語／本文 約{body} 語＝{ratio:.0%}（約 {EN_RATIO_WARN:.0%} 以内）"
    if ratio > EN_RATIO_WARN and p.get("en_over_reason"):
        # 3割は目安。解説に要る時は超えてよい（塾長 2026-12-23）。理由を data に書いた大問だけ通す。全文の通し掲載（7割超）は止める
        if ratio > EN_RATIO_HARD:
            rep.err(msg + f"。{EN_RATIO_HARD:.0%} 超は本文の通し掲載に近い")
        else:
            rep.ok(msg + f"。目安超え（理由：{p['en_over_reason']}）")
        return
    if ratio > EN_RATIO_MAX:
        rep.err(msg + f"。{EN_RATIO_MAX:.0%} 超は本文の通し掲載に近い。引用を減らす")
    elif ratio > EN_RATIO_WARN:
        rep.warn(msg + "。引用を見直す")
    else:
        rep.ok(msg)


def check_answers(b, rep: Report):
    """記述の答案例が字数内か、正解・照合欄が空でないか。"""
    for p in b["parts"]:
        for q in p["questions"]:
            tag = f"大問{p['no']} 設問{q['id']}"
            if not q.get("answer"):
                rep.err(f"{tag}: answer が空")
            if not q.get("checked"):
                rep.warn(f"{tag}: 照合欄（checked）が空。照合していないなら「未照合」と書く")
            ch = q.get("choices") or []
            if ch:
                oks = [str(c.get("key", "")) for c in ch if c.get("ok")]
                if not oks:
                    rep.err(f"{tag}: choices に正解（ok: True）がありません")
                elif not all(k and k in str(q.get("answer", "")) for k in oks):
                    rep.warn(f"{tag}: choices の正解 {'・'.join(oks)} と answer「{q.get('answer')}」が食い違っていないか確認")
                for c in ch:
                    if not c.get("why"):
                        rep.warn(f"{tag} 選択肢{c.get('key', '')}: why（理由）が空")
                    if not c.get("ok") and not c.get("who"):
                        rep.warn(f"{tag} 選択肢{c.get('key', '')}: 誤答の who（選ぶ人の思考）が空")
                    if c.get("en") and not c.get("ja"):
                        rep.warn(f"{tag} 選択肢{c.get('key', '')}: 訳（ja）が空")
            for ev in q.get("evidence") or []:
                if not ev.get("ja") or not ev.get("point"):
                    rep.warn(f"{tag}: 根拠の文（{ev.get('loc', '?')}）の訳 ja か決め手 point が空")
            if q.get("rubric"):
                mx = q_max_points(q)
                tot = sum(int(m.group(0)) for r in q["rubric"] if (m := re.search(r"\d+", str(r.get("points", "")))))
                if mx is not None and tot != mx:
                    rep.warn(f"{tag}: 採点の要素の点の合計 {tot} が設問の点 {mx} と違う")
                for ex in q.get("examples", []):
                    if "score" in ex:
                        try:
                            if mx is not None and float(ex["score"]) > mx:
                                rep.err(f"{tag}: 答案例の点 {ex['score']} が設問の点 {mx} を超える")
                        except ValueError:
                            rep.warn(f"{tag}: 答案例の点 score「{ex['score']}」が数でない")
                        if not ex.get("why"):
                            rep.warn(f"{tag}: 答案例（{ex.get('label') or ex.get('grade', '')}）に「なぜこの点か」（why）がない")
                if q.get("kijutsu_v3"):
                    grades = {ex.get("grade") for ex in q.get("examples", []) if "score" in ex}
                    for g in ("full", "part", "low"):
                        if g not in grades:
                            rep.warn(f"{tag}: 段階の答案例に {GRADE_NAME[g]}（grade=\"{g}\"）がない")
                    for k, name in (("asks", "何が問われているか"), ("steps", "解く人の手順"), ("checks", "見直しの項目")):
                        if not q.get(k):
                            rep.warn(f"{tag}: 記述（国公立）の {name}（{k}）がない")
            for ex in q.get("examples", []):
                n_ch = len(plain_answer(ex["text"]))
                if q.get("chars") and n_ch > q["chars"]:
                    rep.err(f"{tag}: 答案例が {n_ch} 字（指定 {q['chars']} 字。〔①…〕の印は数えない）")
                if q.get("chars") and min_chars(q) and n_ch < min_chars(q):
                    rep.err(f"{tag}: 答案例が {n_ch} 字（指定 {chars_rule(q)}。〔①…〕の印は数えない）")


def check_clipping(doc, rep: Report):
    """欠けの検査（レイアウト後の箱を調べる）。
    1) inline-block / inline-table が、負の text-indent を持つ親の中にある → ERROR（欠ける原因）
    2) 背景・枠のある箱が本文領域の左右からはみ出している → ERROR（印刷で切れる・欠ける）
    表紙（@page cover）は全面塗りなので対象外。"""
    from weasyprint.formatting_structure import boxes as B

    def visible(box):
        st = box.style
        bg = st["background_color"]
        has_bg = bg is not None and getattr(bg, "alpha", 0) > 0
        has_border = any(getattr(box, f"border_{s}_width", 0) > 0 for s in ("top", "right", "bottom", "left"))
        return has_bg or has_border

    def indent_neg(box):
        ti = box.style["text_indent"]
        v = getattr(ti, "value", ti)
        try:
            return float(v) < 0
        except (TypeError, ValueError):
            return False

    problems = []
    for pno, page in enumerate(doc.pages, 1):
        pb = page._page_box
        if pb.page_type.name == "cover":
            continue
        left = pb.margin_left + pb.padding_left + pb.border_left_width
        right = pb.margin_width() - pb.margin_right - pb.padding_right - pb.border_right_width
        right = left + pb.width

        def walk(box, neg_parent=False):
            if isinstance(box, (B.InlineBlockBox, B.InlineFlexBox if hasattr(B, "InlineFlexBox") else B.InlineBlockBox)) \
                    and neg_parent and visible(box):
                problems.append(f"p.{pno}: 負の text-indent の中に背景・枠つき inline-block（欠ける）")
            if visible(box) and not isinstance(box, (B.PageBox, B.MarginBox)):
                x0 = box.position_x + box.margin_left
                x1 = x0 + box.border_width()
                if x0 < left - 1 or x1 > right + 1:
                    cls = (box.element.get("class") if box.element is not None else "") or ""
                    problems.append(f"p.{pno}: 背景・枠つきの箱が本文領域からはみ出し"
                                    f"（<{box.element_tag} class=\"{cls}\"> {x0:.0f}–{x1:.0f}px／領域 {left:.0f}–{right:.0f}px）")
            neg = neg_parent or (isinstance(box, B.BlockContainerBox) and indent_neg(box))
            for ch in getattr(box, "children", []) or []:
                walk(ch, neg)

        for ch in pb.children:
            walk(ch)
    if problems:
        for m in sorted(set(problems))[:15]:
            rep.err(m)
    else:
        rep.ok("欠けの検査：負の text-indent 内の inline-block なし、はみ出した背景・枠なし")


SPARSE_PAGE_FILL = 0.20  # 本文領域の 2 割未満しか使っていないページ → WARN（小さな箱だけが送られた等）


def check_sparse_pages(doc, rep: Report):
    """ほぼ空のページの検査（2026-12-23 塾長）。大問の終わりの小さな箱だけが次のページに送られて、
    ほとんど空のページができるのを見つける。本文領域の上から、いちばん下の文字・画像・背景／枠つきの箱の下端までが
    本文領域の高さの SPARSE_PAGE_FILL 未満なら知らせる。表紙は対象外。直し方：前の箱を小さくする・改ページの位置を変える。
    次のページが新しい章（大問など。CSS の break-before: page）から始まる「章の終わりのページ」は、構成上ある程度しかたが
    ないので「参考」（できれば直す）。章の途中のほぼ空のページだけを WARN にする（2026-12-23 塾長）。"""
    from weasyprint.formatting_structure import boxes as B

    def bottom_of(box, acc):
        if isinstance(box, B.MarginBox):
            return acc
        is_leaf = isinstance(box, (B.TextBox, B.ReplacedBox))
        st = getattr(box, "style", None)
        vis = False
        if st is not None and not isinstance(box, B.PageBox):
            bg = st["background_color"]
            vis = (bg is not None and getattr(bg, "alpha", 0) > 0) or any(
                getattr(box, f"border_{s}_width", 0) > 0 for s in ("top", "right", "bottom", "left"))
        if (is_leaf or vis) and getattr(box, "height", None) not in (None, "auto"):
            try:
                acc = max(acc, box.position_y + box.margin_height())
            except TypeError:
                pass
        for ch in getattr(box, "children", []) or []:
            acc = bottom_of(ch, acc)
        return acc

    FORCED = {"page", "left", "right", "recto", "verso"}

    def starts_chapter(page):
        pb2 = page._page_box
        top2 = pb2.content_box_y()

        def find(box):
            if isinstance(box, B.MarginBox):
                return False
            st = getattr(box, "style", None)
            if st is not None and str(st["break_before"]) in FORCED and abs(box.position_y - top2) < 4:
                return True
            return any(find(ch) for ch in (getattr(box, "children", []) or []))
        return any(find(ch) for ch in pb2.children)

    sparse = []
    n = len(doc.pages)
    for pno, page in enumerate(doc.pages, 1):
        pb = page._page_box
        if pb.page_type.name == "cover":
            continue
        top = pb.content_box_y()
        h = pb.height
        if not h:
            continue
        low = top
        for ch in pb.children:
            low = bottom_of(ch, low)
        fill = (low - top) / h
        if fill < SPARSE_PAGE_FILL:
            sparse.append((pno, fill))
    if sparse:
        for pno, fill in sparse[:20]:
            if pno == n:
                rep.note(f"p.{pno}（最後のページ）: 本文領域の {fill:.0%} だけ使用（最後のページなので問題なし）")
            elif starts_chapter(doc.pages[pno]):
                rep.note(f"p.{pno}: 章の終わりのページが本文領域の {fill:.0%} だけ（次のページから新しい章。構成上しかたない所もあるので、うまく詰められるなら直す）")
            else:
                rep.warn(f"p.{pno}: 章の途中にほぼ空のページ（本文領域の {fill:.0%} しか使っていない。小さな箱だけが送られていないか見る）")
    else:
        rep.ok(f"ほぼ空のページの検査：本文領域の {SPARSE_PAGE_FILL:.0%} 未満のページなし")


def check_pdf(pdf: Path, b, rep: Report):
    if shutil.which("pdffonts"):
        out = subprocess.run(["pdffonts", str(pdf)], capture_output=True, text=True).stdout.splitlines()[2:]
        names = []
        for line in out:
            cols = line.split()
            if not cols:
                continue
            name = cols[0]
            # 列: name type [encoding...] emb sub uni object ID — 後ろから数える
            emb, sub, uni = cols[-5], cols[-4], cols[-3]
            names.append(name)
            if emb != "yes":
                rep.err(f"埋め込まれていないフォント: {name}")
            if uni != "yes":
                rep.warn(f"ToUnicode が無いフォント（コピペ・検索で化ける）: {name}")
            base = name.split("+", 1)[-1].replace("-", "")
            if not any(a in base for a in ALLOWED_PDF_FONTS):
                rep.err(f"想定外のフォントに落ちています（代替フォント）: {name}")
        rep.ok(f"PDF のフォント {len(names)} 本: " + ", ".join(sorted({n.split('+', 1)[-1] for n in names})))
    else:
        rep.warn("pdffonts が無いので埋め込み検査を省略（poppler-utils を入れてください）")

    if shutil.which("pdftotext"):
        txt = subprocess.run(["pdftotext", "-enc", "UTF-8", str(pdf), "-"], capture_output=True, text=True).stdout
        flat = re.sub(r"\s+", "", txt)
        if "�" in txt:
            rep.err("PDF から抜いた文字に U+FFFD（文字化け）があります")
        must = [b["univ"], SERIES_NAME] + ([] if b.get("chapter_only") else ["この年度の全体像", "自己採点表"])
        must += [re.sub(r"\s+", "", re.sub(r"[*_\[\]]", "", s["title"])) for p in b["parts"] for s in p.get("sections", [])]
        if any(not p.get("omitted") and not p.get("sections") for p in b["parts"]):  # 扱わない大問（omitted）だけの試し刷りでは探さない
            must.append("設問ごとの解説")
        if any(p.get("translation") for p in b["parts"]):  # 全訳の無い大問だけの本（和文英訳だけの試し刷りなど）では探さない
            must.append("全訳")
        must += [re.sub(r"\s+", "", re.sub(r"[*_\[\]]", "", p["identity"]))[:12] for p in b["parts"] if not p.get("omitted") and not p.get("sections")]
        lost = [m for m in must if re.sub(r"\s+", "", m) not in flat]
        if lost:
            rep.err("PDF から読み戻せない文字列: " + " / ".join(lost))
        else:
            rep.ok(f"PDF の文字を読み戻せた（{len(must)} 箇所照合、U+FFFD なし）")
        pages = txt.count("\f")
        rep.ok(f"ページ数 {pages}")
    else:
        rep.warn("pdftotext が無いので読み戻し検査を省略")


# ---------------------------------------------------------------- main
def load_book(path: Path):
    spec = importlib.util.spec_from_file_location("book_data", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.BOOK


def main():
    ap = argparse.ArgumentParser(description="THINKING 学部別徹底解説シリーズ PDF ビルド")
    ap.add_argument("data", help="<univ>_<year>（中身置き場の .py）または data ファイルのパス")
    ap.add_argument("--content-dir", help="中身置き場（既定: $TETTEI_CONTENT_DIR か DEFAULT_CONTENT_DIR）")
    ap.add_argument("--out", help="出力 PDF（既定: <中身置き場>/out/<id>.pdf）")
    ap.add_argument("--html", action="store_true", help="中間 HTML も PDF の隣に残す")
    ap.add_argument("--png", help="ページ画像（PNG, 70dpi）を出すディレクトリ")
    args = ap.parse_args()

    content_dir = Path(args.content_dir or os.environ.get("TETTEI_CONTENT_DIR") or DEFAULT_CONTENT_DIR).resolve()
    data_path = Path(args.data)
    if not data_path.exists():
        data_path = content_dir / "data" / f"{args.data.removesuffix('.py')}.py"
    data_path = data_path.resolve()
    if not data_path.exists():
        raise SystemExit(f"data が見つかりません: {data_path}")
    repo_root = HERE.parent
    b = load_book(data_path)
    if data_path.is_relative_to(repo_root) and not b.get("dummy"):
        raise SystemExit(
            "中身の data がリポジトリ内にあります（Netlify で公開されてしまう）。"
            f"\n  {data_path}\n  中身置き場（{content_dir}/data/）へ移してください。"
        )
    out = Path(args.out).resolve() if args.out else content_dir / "out" / f"{data_path.stem}.pdf"
    if out.is_relative_to(repo_root):
        print(f"WARN 出力先がリポジトリ内です（.gitignore で除外されますが、手動デプロイでは公開されうる）: {out}")
    out.parent.mkdir(parents=True, exist_ok=True)

    rep = Report()
    check_fonts_installed(rep)
    if rep.errors:
        rep.print()
        sys.exit(1)

    src = render_html(b)
    if args.html:
        out.with_suffix(".html").write_text(src, encoding="utf-8")
    check_glyphs(src, rep)
    check_banned_and_english(b, src, rep)
    check_answers(b, rep)

    import logging
    from weasyprint import HTML
    logging.getLogger("weasyprint").setLevel(logging.ERROR)
    doc = HTML(string=src, base_url=str(HERE)).render()
    check_clipping(doc, rep)
    check_sparse_pages(doc, rep)
    doc.write_pdf(str(out))
    print(f"PDF: {out}")

    check_pdf(out, b, rep)
    if args.png:
        d = Path(args.png)
        d.mkdir(parents=True, exist_ok=True)
        subprocess.run(["pdftoppm", "-r", "70", "-png", str(out), str(d / "page")], check=True)
        print(f"PNG: {d}/page-*.png")
    rep.print()
    sys.exit(1 if rep.errors else 0)


if __name__ == "__main__":
    main()
