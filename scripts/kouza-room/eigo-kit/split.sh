# split.sh 部屋 "0,1,2" "3,4" … 単元の番号で分けて blind/kousei を作る
r=$1; shift; i=1; mkdir -p w/$r/ko; for u in "$@"; do python3 kit/md.py w/$r/src0.json blind w/$r/ko/b$i.md $u; python3 kit/md.py w/$r/src0.json kousei w/$r/ko/k$i.md $u; i=$((i+1)); done
