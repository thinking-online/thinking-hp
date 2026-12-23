#!/bin/bash
# 使い方: bash tools/ocr_pages.sh <年度フォルダ（絶対パス）>  → <年度フォルダ>/src/*.pdf（文字層が壊れた・画像だけの冊子）を <年度フォルダ>/work/ocr.txt に文字にする（英語だけ。引用は画像で確かめる）
# tesseract を同時に動かす時は OMP_THREAD_LIMIT=1 にする（無いと CPU を取り合い、10ページで何分もかかる。付けると約12秒）
export OMP_THREAD_LIMIT=1
mkdir -p "$1/work"; cd "$1/src" || exit 1; pdftoppm -r 250 -gray -png "$(ls *.pdf | head -1)" o
ls o-*.png | xargs -P "$(nproc)" -I{} sh -c 'tesseract {} $(basename {} .png) -l eng --psm 6 >/dev/null 2>&1'
for f in o-*.txt; do echo "=== $f"; cat "$f"; done > ../work/ocr.txt; rm -f o-*; wc -w ../work/ocr.txt
