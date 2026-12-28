# 答えの突き合わせ。使い方：ans.py src.json ans1.json ans2.json …
import sys
from core import *
S=load(sys.argv[1]);K={}
for _,_,it in items(S):
    m=it['m']
    if 'v' in m: continue
    for j,r in enumerate(m['q'],1):
        b='%s#%d'%(it['id'],j)
        if r['k']=='J': continue
        if r['k']=='G':
            for x in r['b']: K[b+(':'+x[0] if len(r['b'])>1 else '')]=[x[1]]
        elif r['k']=='F': K[b]=[' / '.join(x) for x in [r['b']]+r.get('alt',[])]
        else: K[b]=[r['v']]+(r.get('alt') or [])
A={};M={}
for f in sys.argv[2:]: x=load(f);M.update(x.pop('_memo',{}));A.update(x)
f=lambda t:wn(' '.join(t) if isinstance(t,list) else str(t)).replace('(','').replace(')','')
g=lambda k:A.get(k,A.get(k.split(':')[0]) if ':' not in k else None)
no=[k for k in K if k not in A];ng=[(k,A[k],K[k][0]) for k in K if k in A and f(A[k]) not in [f(v) for v in K[k]]]
print('正解',len(K),'答えなし',len(no),no[:8],'合わない',len(ng));[print(' ',*x) for x in ng];print('余り',[k for k in A if k not in K][:8]);print('メモ',len(M));[print(' ',k,v) for k,v in M.items()]
