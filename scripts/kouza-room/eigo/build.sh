#!/bin/bash
# build.sh 部屋の所 部屋の id '印刷の名前' ['お試し'] → rel/out/id に全部作り、全問を動かす
set -e; T=$(cd $(dirname $0); pwd); S=$(dirname $T); cd $S
python3 -I tool/pack.py $1 rel/out $2 ${4:-'[[0,1]]'}
for z in 0 1 2 3; do FROM=$z STEP=4 node ${REPO:-/workspace/thinking-hp}/scripts/kouza-room/eigo_print.js rel/out/$2 "$3" & done
OUT=$S/rel AS=${AS-wsho-tango} node tool/run.js all $2 & wait
python3 -I - $1 rel/out/$2/_src.json <<'P'
import json,os,sys
o={}
for d,_,fs in os.walk(sys.argv[1]):
    for f in fs:
        if f.endswith(('.py','.json','.md','.txt')) and not f.startswith(('lines','L.json','raw','mid','rows','spans','kousei','blind')) and os.path.getsize(d+'/'+f)<4e6: o[os.path.relpath(d+'/'+f,sys.argv[1])]=open(d+'/'+f).read()
json.dump(o,open(sys.argv[2],'w'),ensure_ascii=False);print('控え',len(o),os.path.getsize(sys.argv[2]))
P
ls rel/out/$2/*/q.pdf | wc -l
