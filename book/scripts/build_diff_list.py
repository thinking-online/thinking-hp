# -*- coding: utf-8 -*-
# 「直した所の一覧」を作る（第三者チェックに渡す用。理由は書かない）。
#   使い方：python3 -I scripts/build_diff_list.py
#   ・11/30の原稿と、いまの原稿（作業用の写し）を、機械で比べて、変わった所を全部出す
#   ・行が増えた・減った所（文を削った、足した）も出す
#   ・第三者チェックを走らせる直前に、作り直す（docs/59）
import datetime
import difflib
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OLD = os.path.join(ROOT, "manuscript", "著者の最新原稿", "2026-11-30.txt")
NEW = os.path.join(ROOT, "manuscript", "著者の最新原稿", "作業中", "2026-12-10.txt")
OUT = os.path.join(ROOT, "manuscript", "本文", "v4", "第三者チェック", "直した所の一覧.md")


def heads(lines):
    """行ごとに、どの項目の中かを出す"""
    out, head = [], "巻頭・目次・はじめに"
    for i, y in enumerate(lines, 1):
        if i > 400:
            m = re.match(r"^\s*(\d{2})\s*(×|【)", y)
            if m:
                head = m.group(1) + "番"
            if re.match(r"^⚫︎(終わりに|コラム|巻末付録)", y):
                head = re.sub(r"^⚫︎", "", y).split("　")[0]
        out.append(head)
    return out


def main():
    a = open(OLD, encoding="utf-8").read().split("\n")
    b = open(NEW, encoding="utf-8").read().split("\n")
    hb = heads(b)
    ha = heads(a)
    rows = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == "equal":
            continue
        old = [x for x in a[i1:i2] if x.strip()]
        new = [x for x in b[j1:j2] if x.strip()]
        if not old and not new:
            continue
        where = hb[j1] if j1 < len(hb) else ha[min(i1, len(ha) - 1)]
        rows.append((where, j1 + 1, old, new))
    out = ["# 直した所の一覧（11/30の原稿 → いまの原稿）", "",
           "11/30時点の原稿と、いまの原稿を、機械で比べて出した一覧です（作った日：%s）。" % datetime.date.today().isoformat(),
           "変わった所を、全部のせています。理由は、わざと書いていません（第三者が、先入観なしで見るため）。", "",
           "- 前：`manuscript/著者の最新原稿/2026-11-30.txt`",
           "- 後：`manuscript/著者の最新原稿/作業中/2026-12-10.txt`", "",
           "変わった所：%d か所" % len(rows), ""]
    for n, (where, line, old, new) in enumerate(rows, 1):
        out += ["## %d　%s（いまの原稿の %d 行目あたり）" % (n, where, line), "", "前", ""]
        out += (["> " + x for x in old] if old else ["（なし。新しく足した文）"])
        out += ["", "後", ""]
        out += (["> " + x for x in new] if new else ["（なし。削った）"])
        out += [""]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(out).rstrip("\n") + "\n")
    print("変わった所:", len(rows), "→", OUT)


if __name__ == "__main__":
    main()
