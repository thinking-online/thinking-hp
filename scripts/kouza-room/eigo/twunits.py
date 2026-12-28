# words.json + units.json（[[単元名, 区分, 始め, 終わり, 要点]…]）→ 単元の並び（単語カード）。twunits.py 部屋の所
import json,sys,re
D=sys.argv[1];W={o['n']:o for o in json.load(open(D+'/words.json'))};C=json.load(open(D+'/units.json'));out=[];seen=set()
TAG=json.load(open(D+'/tag.json')) if len(sys.argv)>2 else {}
for t,p,a,b,k in C['units']:
    it=[]
    for n in range(a,b+1):
        o=W[n];seen.add(n);v={'n':n,'w':o['w'],'pos':o['pos'],'s':[{'m':o['m'],'y':'','e':o['e'],'j':o['j']}],'hi':o['hi']}
        m=re.match(r'^([^①②]*?)[（(]?＝ ?([A-Za-z][A-Za-z ,’\'~\-/]+)[）)]?$',o['m'])
        if m and m[1].strip(): v['s'][0]['m'],v['s'][0]['y']=m[1].strip(),m[2].strip()
        x=[o['note']] if o['note'] else []
        if o['tag']: x.append('過去問で出た所：'+'、'.join(o['tag']))
        if x: v['x']='　'.join(x)
        it.append({'id':'W%04d'%n,'t':o['w'],'lv':'覚える','m':{'eigo':1,'v':v}})
    u={'t':t,'part':p,'items':it}
    if k: u['k']=k
    out.append(u)
print('単元',len(out),'語',len(seen),'入っていない',sorted(set(W)-seen)[:20],'長い名前',[u['t'] for u in out if len(u['t'])>17]);json.dump(out,open(D+'/cards.json','w'),ensure_ascii=False,indent=1)
