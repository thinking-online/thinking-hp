#!/usr/bin/env bash
# 画面の確かめを同時に流す（check-ui を 390・320 × 昼・夜の4つに分ける ＋ 余白しらべ・セミナーのお知らせ）。1つでも直す所があれば 1 で終わる
cd "$(dirname "$0")/.." || exit 1
D=$(mktemp -d); P=()
for p in 390-light 390-dark 320-light 320-dark; do ONLY=$p node scripts/check-ui.js > "$D/$p" 2>&1 & P+=($!); done
R=0; for i in "${P[@]}"; do wait "$i" || R=1; done
node scripts/check-yohaku.js > "$D/yohaku" 2>&1 || R=1
node scripts/check-seminar.mjs > "$D/seminar" 2>&1 || R=1
cat "$D"/*; rm -r "$D"; exit $R
