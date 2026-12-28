# kumu.sh 部屋 '見る問い(JSON)' … 直しを当てる → 検査 → 組む → 全問を解く → 見た目
r=$1; W=w/$r; P=$2
python3 kit/fix.py $W/src0.json $W/src1.json $(ls $W/ko/naoshi*.json $W/mae.json 2>/dev/null | sort -V) || exit 1
[ -f $W/sankaku ] && python3 kit/sankaku.py $W/src1.json
[ -f $W/wakeru ] && python3 kit/wakeru.py $W/src1.json
[ -f $W/ato.py ] && python3 $W/ato.py $W/src1.json
python3 kit/nagare.py $W/src1.json
python3 kit/ans.py $W/src1.json $(ls $W/ko/ans*.json) | cut -c1-300 | head -25
python3 kit/valid.py $W/src1.json 4
rm -rf $W/out/$r; python3 kit/build.py $W/src1.json $W/out $r
timeout 115 node kit/run.js all $W/out $r
