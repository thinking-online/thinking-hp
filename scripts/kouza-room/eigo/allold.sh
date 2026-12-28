#!/bin/bash
# REPO の画面で、main にある部屋の全問を動かす。出力 old/log/部屋
cd $(dirname $(dirname $0)); rm -rf old/log; mkdir -p old/log old/shot; export REPO
(cd $REPO; timeout 100 node scripts/check-moshi.mjs > ../old/log/_moshi 2>&1)&
for g in "$@"; do (for k in $g; do case $k in *-moshi) s=run_moshi;; *) s=run;; esac; D=old; [ -d rel/out/$k ] && D=rel; OUT=$PWD/$D timeout 200 node tool/$s.js all $k > old/log/$k 2>&1; done)& done
wait
