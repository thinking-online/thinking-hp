# 置き場から部屋の中身（index・unit）を取る：getroom.py 出す所 部屋…
import urllib.request,json,os,sys
from concurrent.futures import ThreadPoolExecutor
B='https://kfjewvmwflpusoofigsj.supabase.co/storage/v1/object/kouza/'
def g(f): return urllib.request.urlopen(urllib.request.Request(B+f,headers={'apikey':'d','Authorization':'Bearer d'}),timeout=60).read()
for k in sys.argv[2:]:
    try: ix=json.loads(g(k+'/index.json'))
    except Exception as e: print(k,'まだ無い',e);continue
    d=sys.argv[1]+'/'+k;os.makedirs(d,exist_ok=True);json.dump(ix,open(d+'/index.json','w'))
    def u(i): os.makedirs(f'{d}/{i}',exist_ok=True);open(f'{d}/{i}/unit.json','wb').write(g(f'{k}/{i}/unit.json'))
    with ThreadPoolExecutor(8) as x: list(x.map(u,range(len(ix['units']))))
    print(k,len(ix['units']))
