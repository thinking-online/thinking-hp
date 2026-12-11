# -*- coding: utf-8 -*-
# 原本（Googleドキュメント）で直した所に付けるコメントの、場所と文を作る。
#   使い方：python3 -I scripts/gdoc_comment_plan.py <原本のJSON（直したあとに読んだもの）> <直しの一覧のJSON>
#   直しの一覧：[{"n": 21, "new": "直したあとの言葉", "old": "直す前の言葉", "mark": "同じ段落にある目印の言葉", "why": "理由"}, ...]
#   ・「直したあとの言葉」が、目印のある段落の中に1か所だけあることを確かめて、その場所（UTF-16の位置）を出す
#   ・出るのは、update_doc にそのまま渡せる requests と、その時の revisionId
#   ・コメントの形：「【12/10 修正 番号】前：「直す前の言葉」。理由：…」（docs/58 の決まり）
#   ・ドキュメントそのものには、何もしない（計算するだけ）
import json
import sys


def u16(s):
    return len(s.encode("utf-16-le")) // 2


def plan(doc_path, spec_path, label="12/10 修正"):
    with open(doc_path, encoding="utf-8") as f:
        d = json.load(f)
    d = d.get("content", d)
    assert len(d["tabs"]) == 1
    body = d["tabs"][0]["documentTab"]["body"]["content"]
    with open(spec_path, encoding="utf-8") as f:
        spec = json.load(f)
    reqs = []
    for it in spec:
        hit = []
        for e in body:
            p = e.get("paragraph")
            if not p:
                continue
            txt = "".join(x.get("textRun", {}).get("content", "") for x in p["elements"])
            if it["mark"] in txt and it["new"] in txt:
                assert all("textRun" in x for x in p["elements"]), ("段落に文字でないものがある", it["n"])
                assert txt.count(it["new"]) == 1, ("同じ段落に2か所ある", it["n"])
                a = e["startIndex"] + u16(txt[:txt.index(it["new"])])
                hit.append((a, a + u16(it["new"])))
        assert len(hit) == 1, ("場所が1つに決まらない", it["n"], hit)
        a, b = hit[0]
        text = "【%s %d】前：「%s」。理由：%s" % (label, it["n"], it["old"], it["why"])
        reqs.append({"insertComment": {"range": {"startIndex": a, "endIndex": b}, "content": text}})
    return {"requests": reqs, "writeControl": {"requiredRevisionId": d["revisionId"]}}


if __name__ == "__main__":
    r = plan(sys.argv[1], sys.argv[2])
    print(json.dumps(r["requests"], ensure_ascii=False, separators=(",", ":")))
    print(json.dumps(r["writeControl"], ensure_ascii=False))
