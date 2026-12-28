# dasu.sh 部屋 '講座の名前' … 印刷用 PDF → 置き場へ（原稿の控えも）
r=$1; O=$PWD/w/$r/out/$r; for z in 0 1 2 3; do (FROM=$z STEP=4 node /workspace/thinking-hp/scripts/kouza-room/eigo_print.js $O "$2") & done; wait
n=$(python3 -c "import json;print(len(json.load(open('$O/index.json'))['units']))"); echo "単元 $n PDF $(ls $O/*/q.pdf $O/*/a.pdf | wc -l)"
python3 - $r <<'P'
import json,sys,glob,os
r=sys.argv[1];W='w/'+r;D={}
for f in glob.glob(W+'/*.py')+glob.glob(W+'/ko/naoshi*.json')+glob.glob(W+'/mae.json')+[W+'/src1.json',W+'/seigo.json']+glob.glob(W+'/ko/ans*.json'):
    if os.path.exists(f):
        s=open(f,encoding='utf-8').read();D[os.path.relpath(f,W)]=json.loads(s) if f.endswith('.json') else s
json.dump(D,open(f'{W}/out/{r}/_src.json','w'),ensure_ascii=False)
P
SUPABASE_URL=https://kfjewvmwflpusoofigsj.supabase.co SUPABASE_SECRET_KEY=sb_secret_dummy python3 /workspace/thinking-hp/scripts/kouza-room/upload.py $PWD/w/$r/out $r
