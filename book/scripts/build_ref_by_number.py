#!/usr/bin/env python3
"""参考文献を、本文の番号ごとに並べた版を作る。

元にするもの：
  ・どの番号のどの話が、どの文献か → scripts/build_ref_checklist.py の一覧（チェック表と同じ）
  ・文献の文 → 巻末用の文（同じ文になる）
  ・番号の題 → 原稿の写し

使い方:
  python3 -I scripts/build_ref_by_number.py
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_ref_checklist as C  # noqa: E402

OUT = C.V4 / "参考文献_番号ごと_2026-12-11.txt"


def main():
    genko = C.GENKO.read_text(encoding="utf-8").split("\n")
    kan = C.KANMATSU.read_text(encoding="utf-8").split("\n")
    en = [l for l in kan if re.match(r"^[A-Z]", l)]
    jp = [l for l in kan if l[:1] in ("『", "「")]

    title = {}
    for l in genko:
        t = l.strip()
        m = re.match(r"^(\d\d)\s*×\s*(頭のいい人は.+)$", t)
        if m:
            title.setdefault(m.group(1), "×" + m.group(2))
        m = re.match(r"^(0[1-6])【絶対法則】(.+)$", t)
        if m:
            title.setdefault(m.group(1), "絶対法則「" + m.group(2) + "」")

    def find(ref):
        if ref[0] == "外":
            return None
        if ref[0] == "本":
            c = [l for l in jp if ref[1] in l]
        else:
            fam, yr, extra = ref
            c = [l for l in en if l.startswith(fam + ",") and f"({yr})" in l and extra in l]
        assert len(c) == 1, (ref, c)
        return c[0]

    groups = {}   # 番号 → [(話の題, [文献])]
    order = []
    used = set()
    for e in C.E:
        refs = [r for r in (find(x) for x in e["refs"]) if r]
        if not refs:
            continue
        used.update(refs)
        for no in e["no"].split("・"):
            if no not in groups:
                groups[no] = []
                order.append(no)
            groups[no].append((e["title"], refs))
    rest = [l for l in en + jp if l not in used]
    assert not rest, rest

    def key(no):
        m = re.match(r"(\d\d)番", no)
        return (0, int(m.group(1))) if m else (1, 0)
    order.sort(key=key)

    o = []
    o.append("【杉浦さんへのメモ（ここは紙面に載せません）】")
    o.append("・本文の番号ごとに、そこで使っている参考文献を並べた版です。")
    o.append("・文献の文は、巻末用（アルファベット順）の版と同じです。2つの番号で使っている文献は、両方に出てきます。")
    o.append("・「・」の行は、本文のどの話で使っているかのメモです。")
    o.append("")
    o.append("")
    o.append("参考文献（本文の番号ごと）")
    o.append("")
    n_ref = 0
    for no in order:
        o.append("")
        o.append("━━━━━━━━━━━━━━━━━━━━")
        m = re.match(r"(\d\d)番", no)
        if m:
            t = title.get(m.group(1), "")
            assert t, no
            o.append(f"■ {no}　{t}")
        else:
            o.append(f"■ {no}")
        o.append("━━━━━━━━━━━━━━━━━━━━")
        for ttl, refs in groups[no]:
            o.append("")
            o.append(f"・{ttl}")
            for r in refs:
                o.append(r)
                n_ref += 1
    o.append("")
    OUT.write_text("\n".join(o), encoding="utf-8")
    print("番号:", len(order), "文献の行:", n_ref, "（重なりをのぞくと", len(used), "）→", OUT)


if __name__ == "__main__":
    main()
