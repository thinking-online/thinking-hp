"""全問マーク式の本（中央大学で作り、ほかの私立にも使う）の年度の data ファイルを、parts と設定ファイルから作る。
大学名は CFG の univ（無ければ「中央大学」）、要項の呼び名は youkou（無ければ「一般選抜要項」）。
使い方: python3 mkbook_chuo.py <年度フォルダ> <cfg.py>
  <年度フォルダ>/content/parts/part1.py〜 を読み、設問数・語数・点を数えて冒頭の表を作り、
  <年度フォルダ>/content/data/<id>.py に書く。年度フォルダ・cfg.py は scratchpad に置く（中身はリポジトリに入れない）。
cfg.py に CFG = {...}：id, faculty, year, date, minutes, eng_points, answer_src, howto_ans, lead,
  rows（大問ごとの material・min・〔points_official の時〕pt）, time_plan, diff_points, answer_notes, sources,
  任意で exam_head（冒頭の試験情報の1行目を置き換える。学部で配点が違う時など）、time_note（冒頭の注の1行目を置き換える）、
  univ, youkou, closing, cover_color, points_official, points_note, points_note2, notes_extra, structure_cls,
  cover_sub（表紙の大学名・学部の下の小さな行。学部名が長くて表紙で途中改行する時に、日程などをこちらへ）、
  miss_types（総まとめの失点の型 A〜E を、その本の設問に合わせて書き直す時。key・name・lack・action の辞書のリスト）、
  howto（「この本の使い方」を丸ごと書き直す時。文のリスト。引用の注3点もここに入れる）、
  tables（大問構成の下に出す表。overview.tables にそのまま入る。学部・型で英語の配点が違う日程など）、
  self_groups・self_groups_title・self_groups_head（学部・学科でやる大問が違う本。[{"name": 学部名, "parts": ["大問I", ...]}]）、
  daimon（冊子の大問数が parts の数と違う時。例：第4問が長文3つで parts を3つに分けた時）。
冒頭の試験情報は3行に分け、ラベル【…】と数字が行で割れないようにしている（CLAUDE.md：短い言葉を途中で改行しない）。
"""
import sys, runpy, pprint, importlib.util, os, re

D, CFGP = sys.argv[1], sys.argv[2]
CFG = runpy.run_path(CFGP)["CFG"]
parts = []
for n in range(1, 10):
    p = f"{D}/content/parts/part{n}.py"
    if not os.path.exists(p):
        continue
    spec = importlib.util.spec_from_file_location(f"part{n}", p)
    m = importlib.util.module_from_spec(spec)
    sys.path.insert(0, f"{D}/content/parts")
    spec.loader.exec_module(m)
    parts.append((n, m.PART))

def pts(q):
    s = str(q.get("points", "1"))
    m = re.match(r"\d+", s)
    return int(m.group()) if m else 1

struct = []
total = 0
nq = 0
for (n, P), row in zip(parts, CFG["rows"]):
    qs = P["questions"]
    k = sum(int(q.get("marks", 1)) for q in qs)  # 1つの設問でマークが2つ以上（整序など）の時は設問に "marks"
    nq += k
    pt = sum(pts(q) for q in qs) if not CFG.get("points_official") else row["pt"]
    total += pt
    struct.append([P["no"], row["material"], f"約{P['body_words']:,}語" if P.get("body_words") else "—",
                   (f"マーク{k}" if k == len(qs) else f"設問{len(qs)}・マーク{k}"), f"{pt}" + ("" if CFG.get("points_official") else "【推定】"), row["min"]])

src_name = CFG["answer_src"]  # 例: "大学公表の解答"
# 3行に分けて出す（list → 段落ごと）。ラベル【…】の途中や、ラベルと数字の間で改行しないように
# （CLAUDE.md：短い言葉を途中で改行しない）。】の後ろは改行しない空白（U+00A0）。
exam_line = [CFG["exam_head"] if CFG.get("exam_head") else f"【試験時間】{CFG['minutes']}分\u3000【英語の配点】{CFG['eng_points']}点"
             f"（{CFG['year']}年度 {CFG.get('youkou', '一般選抜要項')}による。{CFG['date']}実施）",
             f"【大問数】{CFG.get('daimon', len(parts))}\u3000【解答数】{nq}（すべてマーク）",
             (f"【配点】{CFG['points_note']}" if CFG.get("points_official") else
              f"【自己採点用の点】合計{total}点（設問ごとの配点は確かめられていないため【推定】）")]
exam_line = [l.replace("】", "】\u00a0") for l in exam_line]
pt_note = (CFG.get("points_note2") or
           f"※ 設問ごとの配点は確かめられていません。自己採点表の点（マーク各1点）はTHINKINGの【推定】で、合計は大学の配点（{CFG['eng_points']}点）と一致しません。目安時間もTHINKINGの推定です。")
BOOK = {
    "id": CFG["id"], "univ": CFG.get("univ", "中央大学"), "faculty": CFG["faculty"], "year": CFG["year"], "subject": "英語",
    "cover_color": CFG.get("cover_color", "#1d3b5e"), "cover_sub": CFG.get("cover_sub", ""), "footer_note": "",
    "howto": CFG.get("howto") or ["問題冊子を印刷して手元に置いてください。この解説には問題文・英文本文を載せていません。設問の下線部と短い引用だけを示します。",
              "まず時間を計って通して解き、総まとめの解答一覧で採点してから、各大問の解説を読んでください。各大問は「この文章の正体 → 設問タイプと攻め方 → 英文マップ → 設問ごとの解説 → 全訳」の順です。",
              "落とした設問は、総まとめの「失点の型別の復習動線」で型（A〜E）に分け、型ごとに復習します。",
              CFG["howto_ans"]],
    "overview": {"lead": CFG["lead"], "exam_line": exam_line,
                 "structure_head": ["大問", "素材（出典）", "語数", "設問数", "配点" if CFG.get("points_official") else "自己採点の点", "目安時間"],
                 "structure_cls": CFG.get("structure_cls", ["c key nowrap", "", "c nowrap", "", "c nowrap", "c nowrap"]),
                 "structure": struct, "time_plan": CFG["time_plan"], "diff_points": CFG["diff_points"],
                 "notes": [CFG.get("time_note") or f"※ 試験時間{CFG['minutes']}分・英語の配点{CFG['eng_points']}点は、大学の{CFG['year']}年度 {CFG.get('youkou', '一般選抜要項')}によります。",
                           pt_note, "※ 語数は概算（±10％程度）です。"] + CFG.get("notes_extra", [])},
    "parts": "__PARTS__",
    "summary": {"lead": "まず自己採点。落とした設問を「型」（A〜E）で分けて、型ごとに復習する。知識の不足ではなく、どの手がかりを見落としたかで分けるのがこの本の方針です。",
                "total_points": f"{total}" + ("" if CFG.get("points_official") else "【推定】"),
                "answer_notes": CFG["answer_notes"],
                "review_lead": "該当設問は、各設問の解説で付けた失点の型を集めたものです（1つの設問に複数の型が付くことがあります）。自分が落とした設問がどの型に多いかを数え、多い型の「次にやること」から始めてください。",
                "miss_types": CFG.get("miss_types") or [{"key": "A", "name": "前後一文の手がかりを見落とした", "lack": "答えは下線部・空所の外にある、という前提。直前・直後の一文、特に言い換えと呼応の語", "action": "間違えた設問の前後一文に印をつけ、根拠になる語を書き出してから選び直す"},
                               {"key": "B", "name": "別の箇所・別の人物から答えを持ってきた", "lack": "「本文に書いてある」と「この設問の根拠である」を分けること。設問文の人物・主体・時点の確認", "action": "選んだ誤答の出どころの段落番号と人物を書き、設問が指す段落・人物と比べる"},
                               {"key": "C", "name": "向き・程度・数字を取り違えた", "lack": "大小・肯否・因果・程度・割合の照合", "action": "選択肢の述語と数字に＋／−や割合を書き込み、本文と向き・程度だけを照合し直す"},
                               {"key": "D", "name": "字面・連想で選んだ", "lack": "同じ語が入っているだけの選択肢を先に疑う習慣。文脈の中での意味の確認", "action": "誤答の語と正解の語を並べ、文脈で置き換えて意味が通るかを確かめる"},
                               {"key": "E", "name": "文の骨格・語形を確かめなかった", "lack": "品詞・語法・構文、綴りや発音の規則", "action": "間違えた文を S・V・O／C・M に区切り直す。語彙・綴り・発音は、誤答と正解を並べて違いを書き出す"}],
                "closing": CFG.get("closing", [])},
    "sources": CFG["sources"],
    "copyright": ["本書は学習用の解説です。設問・英文の著作権は出題者・原著者に帰属します。和訳・解説はTHINKINGによるオリジナルです。"],
}
if "points_official" in CFG:
    BOOK["summary"]["points_official"] = bool(CFG["points_official"])
# 任意の設定（build.py が data から読む）：設問の見出しを「この設問のねらい（THINKING の読み）」にする／表紙の学部名の行分け
for _k in ("nerai_heading", "cover_faculty"):
    if _k in CFG:
        BOOK[_k] = CFG[_k]

# 任意：学部・学科でやる大問が違う本の、自己採点表の下の合計の表（build.py の self_groups。見出しの言葉は self_groups_title・self_groups_head）
for _k in ("self_groups", "self_groups_title", "self_groups_head"):
    if CFG.get(_k):
        BOOK["summary"][_k] = CFG[_k]

if CFG.get("tables"):
    BOOK["overview"]["tables"] = CFG["tables"]

names = [f"PART{n}" for n, _ in parts]
head = f'"""{CFG.get("univ", "中央大学")} {CFG["faculty"]} {CFG["year"]}年度 英語｜THINKINGの徹底解説シリーズ（mkbook_chuo.py で生成）"""\n'
head += "import sys\nfrom pathlib import Path\n_PARTS_DIR = Path(__file__).resolve().parent.parent / \"parts\"\nif str(_PARTS_DIR) not in sys.path:\n    sys.path.insert(0, str(_PARTS_DIR))\n"
for n, _ in parts:
    head += f"from part{n} import PART as PART{n}  # noqa: E402\n"
head += f"\nfor _p in [{', '.join(names)}]:\n    for _q in _p[\"questions\"]:\n        _q[\"id\"] = _q[\"id\"].replace(\"-\", \"\\u2011\")\n\n"
body = "BOOK = " + pprint.pformat(BOOK, width=160, sort_dicts=False)
body = body.replace("'__PARTS__'", "[" + ", ".join(names) + "]")
os.makedirs(f"{D}/content/data", exist_ok=True)
open(f"{D}/content/data/{CFG['id']}.py", "w", encoding="utf-8").write(head + body + "\n")
print("wrote", CFG["id"], "questions", nq, "total", total, [s[2] for s in struct])
