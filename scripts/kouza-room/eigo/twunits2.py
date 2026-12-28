# 関学・同志社の words.json・sec.json → cards.json。1節をおよそ50語ずつの単元に。twunits2.py 部屋の所
import json,sys,re
D=sys.argv[1];W=json.load(open(D+'/words.json'));K=json.load(open(D+'/sec.json'));N=json.load(open(D+'/names.json'));G=[];bad=[]
for o in W:
    if not G or G[-1][0]!=o['sec']: G.append([o['sec'],[]])
    G[-1][1].append(o)
def parts(t): return [x.strip(' ；;／') for x in re.split('[①②③④⑤]',t)[1:]] if '①' in t else [t]
def card(o):
    M=parts(o['m']);syn=o['syn'];anti=''
    m=re.match(r'^(.*?) ?⇔ ?(.*)$',syn)
    if m and '①' not in syn: syn,anti=m[1],m[2]
    Y=[y.lstrip('＝ ').strip() for y in parts(syn)] if syn else ['']*len(M);X=o['ex']
    if len(M)==len(X)==len(Y): s=[{'m':a,'y':b,'e':e,'j':j} for a,b,(e,j) in zip(M,Y,X)]
    elif len(X)==1: s=[{'m':o['m'],'y':syn.lstrip('＝ ').strip(),'e':X[0][0],'j':X[0][1]}]
    else: bad.append((o['n'],len(M),len(Y),len(X),o['m'],o['syn']));s=[{'m':o['m'],'y':syn,'e':X[0][0],'j':X[0][1]}]
    v={'n':o['n'],'w':o['w'],'pos':o['pos'] or N['pos'].get(o['sec'][0],''),'s':s};x=[('反対の語 '+anti) if anti else '',o['note']];x='。'.join(t for t in x if t);x=re.sub(r'（([A-F])-\d+）','',x);x=re.sub(r'（PART ([A-F])）',lambda m:'（「%s」の単元）'%N['part'][m[1]],x);x=re.sub(r'PART ([A-F])',lambda m:'「%s」の単元'%N['part'][m[1]],x)
    if x: v['x']=x
    return {'id':'W%04d'%o['n'],'t':o['w'],'lv':'覚える','m':{'eigo':1,'v':v}}
out=[]
for sec,L in G:
    id=sec.split(' ')[0];nm=N['t'][id];n=max(1,round(len(L)/50));i=0
    for z in range(n):
        j=len(L)*(z+1)//n;u={'t':nm+(' %d'%(z+1) if n>1 else ''),'part':N['part'][id[0]],'items':[card(o) for o in L[i:j]]};i=j
        if K.get(sec): u['k']=K[sec]
        out.append(u)
json.dump(out,open(D+'/cards.json','w'),ensure_ascii=False,indent=1);print('単元',len(out),'語',sum(len(u['items']) for u in out),'番号が合わない',len(bad),bad[:5],'品詞なし',sum(not i['m']['v']['pos'] for u in out for i in u['items']))
