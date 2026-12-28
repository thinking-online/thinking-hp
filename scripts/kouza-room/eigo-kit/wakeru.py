# 単語カードの大きい単元（100枚をこえる物）を、同じくらいの大きさに分ける。直しを当てた後に流す。使い方：wakeru.py src1.json
import json,sys,re,math
f=sys.argv[1];S=json.load(open(f));O=[];mp={}
base=lambda t:re.sub(r' \d+$','',t)
G=[]
for i,u in enumerate(S['units']):
    if all('v' in it['m'] for it in u['L']) and G and G[-1][0]==(u['part'],base(u['t']),u.get('k')) : G[-1][1].append((i,u))
    else: G.append(((u['part'],base(u['t']),u.get('k')),[(i,u)]))
for key,L in G:
    if max(len(u['L']) for _,u in L)<=100:
        for i,u in L: mp[i]=len(O);O.append(u)
        continue
    A=[it for _,u in L for it in u['L']];n=math.ceil(len(A)/80);z=len(A)/n
    for i,_ in L: mp[i]=len(O)
    for k in range(n): O.append(dict(L[0][1],t='%s %d'%(key[1],k+1),L=A[round(k*z):round((k+1)*z)]))
S['units']=O
if S.get('try'): S['try']=[[mp[a],b] for a,b in S['try']]
json.dump(S,open(f,'w'),ensure_ascii=False,indent=1);print('単元',len(O))
