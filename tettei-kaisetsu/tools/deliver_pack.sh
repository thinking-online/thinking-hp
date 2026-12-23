#!/bin/bash
# 使い方: bash tools/deliver_pack.sh <年度フォルダ> <id> <名前の本体 例 中央大学_商学部A_2023_英語>  → up/ に gs で軽くした納品PDF（見た目の差を3ページで照合）、pack/ に生成元（data・parts・answer_key_final.md）の drive_pack
set -e
TOOLS="$(cd "$(dirname "$0")" && pwd)"
D=$1; ID=$2; NAME=$3; F=$D/content/out/$ID.pdf; mkdir -p $D/up; O="$D/up/【完成版】${NAME}_徹底解説.pdf"; rm -f $D/up/*.pdf
timeout 280 gs -q -dNOPAUSE -dBATCH -sDEVICE=pdfwrite -dCompatibilityLevel=1.6 -dDetectDuplicateImages=true -dSubsetFonts=true -dCompressFonts=true -sOutputFile="$O" "$F"
NP=$(qpdf --show-npages "$F"); NO=$(qpdf --show-npages "$O"); cd $D/up
for p in 2 $((NP/2)) $NP; do pdftoppm -r 50 -f $p -l $p -png "$F" cmpa$p; pdftoppm -r 50 -f $p -l $p -png "$O" cmpb$p; done
python3 -c "
from PIL import Image, ImageChops; import glob
bad=0
for f in sorted(glob.glob('cmpa*.png')):
    a=Image.open(f).convert('L'); b=Image.open(f.replace('cmpa','cmpb')).convert('L')
    h=ImageChops.difference(a,b).histogram(); bad+= sum(h[60:])/(a.size[0]*a.size[1])>0.01
print('visual_diff_pages_over_1pct', bad)"
rm -f cmp*.png
echo "pages $NP -> $NO ; size $(stat -c%s "$F") -> $(stat -c%s "$O")"; sha256sum "$O"
B="$D/bundle/$NAME"; rm -rf $D/bundle $D/pack; mkdir -p "$B"; cp -r $D/content/data $D/content/parts "$B"/; cp $D/work/answer_key_final.md "$B"/; find "$B" -name __pycache__ -prune -exec rm -rf {} +
python3 "$TOOLS/drive_pack.py" pack "$NAME" $D/pack "$B" >/dev/null; sha256sum $D/pack/*
