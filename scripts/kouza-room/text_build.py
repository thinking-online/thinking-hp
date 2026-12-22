# 文字の問題 → 部屋の形（index.json・単元/unit.json）。python3 text_build.py 出す所 元ファイル…
import sys,json,os
from text_parse import load
out,U=sys.argv[1],load(sys.argv[2:]); os.makedirs(out,exist_ok=True); ix=[]
for i,u in enumerate(U):
    L=[]
    for j,q in enumerate(u['q']):
        o={'t':q['t'],'lv':('基本' if j<5 else '標準' if j<9 else '力だめし') if u.get('key') else '標準','s':q['s'],'e':q['e'],'p':q['p'],'alt':''}
        if q['k']=='4': o['cs']=q['c']; o['b']=[{'k':'答え','v':str(q['v']),'c':4}]
        elif q['k']=='n': o['b']=[dict({'k':x[0],'v':x[1],'n':1},**({'un':x[2]} if x[2] else {})) for x in q['n']]
        else: o['b']=[{'k':'答え','v':'1' if q['k']=='o' else '2','c':2}]
        for k in ('ps','fg'):
            if q.get(k): o[k]=q[k]
        L.append(o)
    os.makedirs(f'{out}/{i}',exist_ok=True); json.dump(L,open(f'{out}/{i}/unit.json','w'),ensure_ascii=False); ix.append(dict({'t':u['t'],'part':u['part'],'n':len(L)},**({'k':u['key']} if u.get('key') else {})))
json.dump({'units':ix},open(out+'/index.json','w'),ensure_ascii=False)
P=[]
for x in ix:
    if not P or P[-1][0]!=x['part']: P.append([x['part'],[]])
    P[-1][1].append([x['t'],x['n']])
print(json.dumps(P,ensure_ascii=False).replace('"',"'")); print(len(ix),sum(x['n'] for x in ix))
