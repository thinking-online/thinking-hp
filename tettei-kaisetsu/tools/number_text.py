#!/usr/bin/env python3
"""画像だけの冊子の長文を、「第n段落・(m)文」の番号つきの本文テキストにする（書く係と QA に同じ物を渡す。根拠の位置の番号がずれない）。
使い方: python3 tools/number_text.py <冊子.pdf> <出力.txt> <名前=本文のページ番号,…> [<名前=…> …]
  例: python3 tools/number_text.py y/src/problem.pdf y/work/numbered.txt 大問Ⅱ=5,7,9 大問Ⅲ=13,14,15
段落は行の頭の字下げで見つける（tesseract の tsv の位置を使う）。必ず人（係）が冊子の画像で直す所：
  ・ページのまたぎで段落が切れる／つながる  ・文末のピリオドがコンマに読まれて2文が1文になる
  ・見開きの後ろの設問ページの文が混ざる  ・下線・空所の位置は出ない（画像で見る）
本文の英文が入るので、出力はリポジトリに置かない。
"""
import csv, io, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
os.environ["OMP_THREAD_LIMIT"] = "1"
SPLIT = re.compile(r"(?<=[.?!])(?<!Mr\.)(?<!Dr\.)(?<!St\.)(?<!Ms\.)(?<!a\.m\.)(?<!p\.m\.) +(?=[“\"A-Z(—])|(?<=[.?!][”\"]) +(?=[“\"A-Z(])")


def page(pdf, n, tmp):
    subprocess.run(["pdftoppm", "-r", "250", "-gray", "-f", str(n), "-l", str(n), "-png", "-singlefile", pdf, f"{tmp}/{n}"], check=True)
    tsv = subprocess.run(["tesseract", f"{tmp}/{n}.png", "-", "-l", "eng", "--psm", "6", "tsv"], capture_output=True, text=True).stdout
    lines = {}
    for r in csv.DictReader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE):
        if r["level"] == "5" and r["text"].strip():
            lines.setdefault((r["block_num"], r["par_num"], r["line_num"]), []).append((int(r["left"]), r["text"]))
    out = []
    for w in lines.values():
        while w and re.fullmatch(r"[|\W_]{1,2}", w[0][1]) and w[0][1] not in "“\"(":
            w = w[1:]
        if w:
            out.append((w[0][0], " ".join(x[1] for x in w)))
    return out


def paragraphs(pages):
    paras = []
    for i, lines in enumerate(pages):
        if i == 0:  # 日本語の設問文を飛ばし、英文の始まりから
            j = next((n for n, l in enumerate(lines) if len(re.findall(r"\b[a-z]{3,}\b", l[1])) >= 5), 0)
            lines = lines[j:]
        q = next((n for n, l in enumerate(lines) if re.match(r"\W*\(?1\)? (What|Which)", l[1])), None)
        lines = lines[:q] if q is not None else lines
        long = sorted(l[0] for l in lines if len(l[1]) > 45)
        left = long[len(long) // 3] if long else 0
        for x, t in lines:
            if not re.search(r"[A-Za-z]{2}", t):
                continue
            if x > left + 38 or not paras:
                paras.append(t)
            else:
                paras[-1] += " " + t
    return paras


def main():
    pdf, outp, specs = sys.argv[1], sys.argv[2], sys.argv[3:]
    with tempfile.TemporaryDirectory() as tmp, open(outp, "w") as f:
        for s in specs:
            name, pp = s.split("=")
            with ThreadPoolExecutor(4) as ex:
                pages = list(ex.map(lambda n: page(pdf, int(n), tmp), pp.split(",")))
            ps = paragraphs(pages)
            words = sum(len(re.findall(r"[A-Za-z0-9’'-]+", p)) for p in ps)
            f.write(f"######## {name}（約{words}語・段落{len(ps)}）\n")
            for i, p in enumerate(ps, 1):
                f.write(f"\n第{i}段落\n" + "".join(f"  ({j}) {t}\n" for j, t in enumerate(SPLIT.split(p), 1)))


if __name__ == "__main__":
    main()
