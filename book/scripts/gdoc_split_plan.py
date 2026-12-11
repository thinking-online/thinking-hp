# -*- coding: utf-8 -*-
# 全体原稿（Googleドキュメント）を、章ごとの12個に切り出す時の「消す範囲」を出す。
#   使い方：python3 -I scripts/gdoc_split_plan.py <全体原稿のJSON（documents.get の形）>
#   ・全体原稿の写しを12個作り、それぞれから「その部分より後ろ」と「その部分より前」を消す。その範囲を計算する
#   ・出るのは、部分ごとの update_doc の requests（後ろを消す → 残った空の段落を本文の形に戻す → 前を消す）
#   ・ドキュメントそのものには、何もしない（計算するだけ）
#   2026-12-10：12/10版を杉浦さんの共有リンクに反映する時のために作った。11/30の時は手で計算していた
import json
import re
import sys

# 切り出す12個（名前、始まりの見出しに入っている言葉）。並びは、ドライブのフォルダの 01〜12 と同じ
PARTS = [
    ("01【表紙・巻頭ページ・目次】", None),          # 先頭から
    ("02【はじめに・この本の使い方】", r"はじめに"),
    ("03【第1章】", r"第1章"),
    ("04【第2章】", r"第2章"),
    ("05【第3章】", r"第3章"),
    ("06【第4章】", r"第4章"),
    ("07【第5章】", r"第5章"),
    ("08【第6章】", r"第6章"),
    ("09【第7章】", r"第7章"),
    ("10【おわりに】", r"終わりに|おわりに"),
    ("11【コラム候補】", r"コラム\s*$"),
    ("12【巻末付録】", r"巻末付録"),
    ("13【参考文献】", r"参考文献"),            # 2026-12-11：全体原稿の最後に、参考文献が入った
]


def plan(path):
    with open(path, encoding="utf-8") as f:
        d = json.load(f)
    d = d.get("content", d)
    assert len(d["tabs"]) == 1, "タブが1つではない"
    body = d["tabs"][0]["documentTab"]["body"]["content"]
    end = body[-1]["endIndex"]
    heads = []
    for e in body:
        p = e.get("paragraph")
        if not p or p.get("paragraphStyle", {}).get("namedStyleType") != "HEADING_1":
            continue
        t = "".join(x.get("textRun", {}).get("content", "") for x in p["elements"]).strip()
        if t:
            heads.append((e["startIndex"], t))
    starts = []
    for name, pat in PARTS:
        if pat is None:
            starts.append(1)
            continue
        c = [i for i, t in heads if re.search(pat, t)]
        assert len(c) == 1, (name, c)
        starts.append(c[0])
    assert starts == sorted(starts), starts
    out = []
    for n, (name, _) in enumerate(PARTS):
        a = starts[n]
        b = starts[n + 1] if n + 1 < len(PARTS) else end
        reqs = []
        if b < end:
            # 後ろを消す（本文の最後の改行は消せないので、end - 1 まで）。残る空の段落は、次の部分の見出しの形になるので、本文の形に戻す
            reqs.append({"deleteContentRange": {"range": {"startIndex": b, "endIndex": end - 1}}})
            reqs.append({"updateParagraphStyle": {"range": {"startIndex": b, "endIndex": b + 1},
                                                   "paragraphStyle": {"namedStyleType": "NORMAL_TEXT"},
                                                   "fields": "namedStyleType"}})
        if a > 1:
            reqs.append({"deleteContentRange": {"range": {"startIndex": 1, "endIndex": a}}})
        out.append({"name": name, "keep": [a, b], "requests": reqs})
    return {"revisionId": d["revisionId"], "title": d["title"], "bodyEnd": end, "parts": out}


if __name__ == "__main__":
    r = plan(sys.argv[1])
    print("全体原稿：", r["title"])
    print("本文の終わり：", r["bodyEnd"])
    total = 0
    for p in r["parts"]:
        a, b = p["keep"]
        total += b - a
        print("%s　残す範囲 [%d, %d)　%d 文字分" % (p["name"], a, b, b - a))
    assert total == r["bodyEnd"] - 1, (total, r["bodyEnd"])
    print("12個を合わせると、全体と同じ長さ：OK")
    if len(sys.argv) > 2:
        with open(sys.argv[2], "w", encoding="utf-8") as f:
            json.dump(r, f, ensure_ascii=False, indent=1)
        print("→", sys.argv[2])
