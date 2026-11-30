# -*- coding: utf-8 -*-
# Googleドキュメントの中身（documents.get の形のJSON）から、文字だけを取り出して、著者の原稿の置き場所に保存する。
#   使い方：python3 -I scripts/gdoc_json_to_txt.py <JSONのファイル> <保存するファイル>
#   ・段落1つを、1行にする（段落の中の改行は、そのまま改行にする）。絵と、ページの区切りは、出さない
#   ・文字は、足さないし、直さない
#   2026-11-30：全体原稿（11/30時点の写し）から、ご確認ページ用の文を作るのに使った
import json, sys


def text_of(path):
    with open(path, encoding="utf-8") as f:
        d = json.load(f)
    d = d.get("content", d)
    out = []
    for tab in d["tabs"]:
        for e in tab["documentTab"]["body"]["content"]:
            p = e.get("paragraph")
            if p is None:
                continue
            t = "".join(x.get("textRun", {}).get("content", "") for x in p.get("elements", []))
            out.append(t.rstrip("\n").replace("\u000b", "\n"))
    return "\n".join(out).strip("\n") + "\n"


if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    t = text_of(src)
    with open(dst, "w", encoding="utf-8") as f:
        f.write(t)
    print(len(t), "字", t.count("\n"), "行 →", dst)
