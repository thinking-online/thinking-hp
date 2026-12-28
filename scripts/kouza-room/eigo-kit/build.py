# src1.json → 部屋の形。使い方：python3 build.py src1.json 出す所 部屋の id
import re,sys,os
from core import *
S=load(sys.argv[1]);out=os.path.join(*sys.argv[2:4])
def qt(t):
    t=re.sub(r'(?<![A-Za-z0-9.,!?…’])"(?=\S)','“',t).replace('"','”')
    return re.sub(r"(?<![A-Za-z0-9.,”])'(?=[A-Za-z])",'‘',t).replace("'",'’') if "'" in t else t
def Q(o): return qt(o) if isinstance(o,str) else [Q(x) for x in o] if isinstance(o,list) else {k:Q(v) for k,v in o.items()} if isinstance(o,dict) else o
def paras(t,n):
    o=[]
    for m in re.finditer(r'第(\d+)((?:[〜・、]第?\d+)*)段落',t):
        o.append(int(m[1]))
        for c,b in re.findall(r'([〜・、])第?(\d+)',m[2]): o+=range(o[-1]+1,int(b)+1) if c=='〜' else [int(b)]
    return [x for i,x in enumerate(o) if x<=n and x not in o[:i]]
def quotes(t,P):
    o=[]
    for r in re.findall(r"[A-Za-z0-9“‘(][A-Za-z0-9 ,.;:’‘“”()%$?!&—–\-…⋯é]+",t):
        for x in re.split('…| ?— ?$',r):
            x=x.strip(' .,;:()—–“”‘')
            if len(x.split())<3 or len(x)<12: continue
            h=[i for i,p in enumerate(P) if x in p]
            if len(h)==1 and P[h[0]].count(x)==1 and not any(x in y or y in x for _,y in o): o.append([h[0]+1,x])
    return o
for u,U in enumerate(S['units']):
    L=[]
    for it in U['L']:
        it=Q(it);m=it['m'];m['eigo']=1;it.pop('id')
        if 'p' in m:
            P=[p for p in m['p'] if isinstance(p,str)]
            for r in m['q']:
                x=r.get('x','')+' '+' '.join(str(e[1]) for e in r.get('ex',[]) if e[0] in('根拠','構文・並びの根拠'))
                mk=[i+1 for i,p in enumerate(P) if r.get('n') and (('⟦%s|'%r['n'] in p) if r.get('kind') in('para','word','ref') else ('( %s )'%r['n'] in p or '【 %s 】'%r['n'] in p))]
                if 'hl' not in r:
                    h=[y for y in quotes(x,P) if '⟦' not in y[1] and not re.search(r'\( .{1,2} \)|【',y[1])]
                    if h: r['hl']=h
                if 'p' not in r and len(P)>1:
                    e=sorted(set(mk+paras(x,len(P))+[a for a,_ in r.get('hl',[])]))
                    if e: r['p']=e
        L.append(dict(it,b=[],alt=''))
    d=os.path.join(out,str(u));os.makedirs(d,exist_ok=True);json.dump(L,open(d+'/unit.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
json.dump({'units':[dict({'t':U['t'],'part':U['part'],'n':len(U['L'])},**({'k':U['k']} if U.get('k') else {})) for U in S['units']]},open(out+'/index.json','w',encoding='utf-8'),ensure_ascii=False)
if S.get('try'): json.dump({'q':S['try']},open(out+'/try.json','w'))
print('単元',len(S['units']),'画面の問題',sum(len(U['L']) for U in S['units']))
