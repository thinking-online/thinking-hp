# 採点のポイントの文に「◯点」と書いてある途中の点を、△の点にそろえる。使い方：sankaku.py src1.json
import re,sys,json
from core import *
S=load(sys.argv[1]);n=0
for u,i,it in items(S):
    for j,r in enumerate(it['m'].get('q',[]),1):
        for p in r.get('pt',[]) if r['k']=='J' else []:
            v={int(x) for x in re.findall(r'(?<![\d〜])(\d+)点',p[1])}-{0,p[2]}
            now=p[3] if len(p)>3 else round(p[2]/2+1e-9)
            if len(v)==1 and list(v)[0]<p[2] and list(v)[0]!=now: print(it['id'],j,p[0],now,'→',v);p[3:]=[list(v)[0]];n+=1
            elif len(v)>1: print('  途中の点が2つ',it['id'],j,p[0],v,'今',now)
json.dump(S,open(sys.argv[1],'w'),ensure_ascii=False,indent=1);print('△をそろえた',n)
