# 単語帳（関学・同志社…の同じ組み方の表）→ words.json。使い方：twords.py spans.json 出力
import json,re,sys
A=[s for s in json.load(open(sys.argv[1])) if s['y']<795]
def glue(ts):
    o=''
    for t in ts:
        t=t.strip()
        if not t: continue
        if o and ord(o[-1])<0x2500 and ord(t[0])<0x2500: o+=t if re.search(r'[a-z]-$',o) else ' '+t
        elif o and (re.search(r'[A-Za-z.]$',o) and re.match(r'[ぁ-んァ-ヶ一-龥〜]',t) or re.search(r'[ぁ-んァ-ヶ一-龥〜]$',o) and re.match(r'[A-Za-z]',t)): o+=' '+t
        else: o+=t
    return re.sub(r'\s+',' ',o).strip()
def rows(ss,d=3):
    r=[]
    for s in sorted(ss,key=lambda s:(s['y'],s['x'])):
        if r and abs(r[-1][0]['y']-s['y'])<d: r[-1].append(s)
        else: r.append([s])
    return [''.join(x['t'] for x in sorted(q,key=lambda s:s['x'])) for q in r]

P={};[P.setdefault(s['p'],[]).append(s) for s in A];W=[];odd=[];ch=sc='';KK={};left=set()
CUT=int(sys.argv[3]) if len(sys.argv)>3 else 999
for p in sorted(P):
    if p>CUT: break
    S=P[p];hd=[s for s in S if s['z']==7.6 and s['b'] and s['c']=='ffffff']
    no=[s['y'] for s in hd if s['t'].strip()=='No.']
    nos=sorted([s for s in S if s['z']==7.4 and s['b'] and s['x']<56 and re.match(r'\d{4}$',s['t'].strip())],key=lambda s:s['y'])
    HD=[s for s in S if s['b'] and s['z'] in(15.5,11.6)];hy=[s['y'] for s in HD]
    ev=sorted([(s['y'],'H',s) for s in HD]+[(s['y'],'N',s) for s in nos],key=lambda e:(e[0],e[2]['x']));dn=set()
    for y,k,s in ev:
        if k=='H':
            t=glue([''.join(q['t'] for q in sorted([q for q in HD if abs(q['y']-y)<2],key=lambda q:q['x']))])
            if t in dn: continue
            dn.add(t)
            if s['z']==15.5: ch,sc=t,''
            else:
                sc=t;ny=min([q for q in no+hy if q>y+3]+[795]);KK[t]=glue(rows([q for q in S if y+8<q['y']<ny-8 and q['z']==8.2]))
            continue
        h=[q for q in no if q<y]
        if not h: odd.append((p,s['t'],'表の見出しなし'));continue
        hx=sorted(q['x'] for q in hd if abs(q['y']-max(h))<2);xm,xe,xc=hx[2]-3,hx[3]-3,hx[4]-4
        y0=y-4;y1=min([q['y']-4 for q in nos if q['y']>y+3]+[q-10 for q in hy+no if q>y+3]+[793])
        c=[q for q in S if y0<=q['y']<y1 and q is not s and q['x']<xc and q['c']!='ffffff' and q['x']>70]
        a=[q for q in c if q['x']<xm];m=[q for q in c if xm<=q['x']<xe];e=[q for q in c if q['x']>=xe]
        w=[q for q in a if q['b'] and q['z']>=8.3];r=[q for q in a if q not in w]
        pos=[q for q in m if q['z']==7.0]
        o={'n':int(s['t']),'ch':ch,'sec':sc,'p':p,'w':glue(rows(w)),'syn':glue(rows(r)),'pos':''.join(q['t'] for q in sorted(pos,key=lambda q:q['x'])).strip(' []'),
           'm':glue(rows([q for q in m if q['z']==8.0])),'note':glue(rows([q for q in m if q['z']==7.1])),'ex':[]}
        for q in m:
            if q['z'] not in(8.0,7.1) and q not in pos: left.add((o['n'],q['z'],q['t']))
        E={}
        for q in sorted(e,key=lambda q:(q['y'],q['x'])):
            k=next((k for k in E if abs(k-q['y'])<3),None)
            if k is None: E[q['y']]=[q]
            else: E[k].append(q)
        last=''
        for k in sorted(E):
            L=sorted(E[k],key=lambda q:q['x']);t=''.join(q['t'] for q in L).strip();j=max(L,key=lambda q:len(q['t']))['z']==7.4 and L[-1]['z']==7.4
            mk=re.match(r'^[①-⑤]',t);tk=re.match(r'^([A-D])[:：] ?',t)
            if not j:
                if last!='e' or mk: o['ex'].append(['',''])
                if tk: t=tk[1]+': '+t[tk.end():]
                o['ex'][-1][0]=glue([o['ex'][-1][0],re.sub('^[①-⑤] ?','',t)]);last='e'
            else:
                if not o['ex']: o['ex'].append(['',''])
                o['ex'][-1][1]=glue([o['ex'][-1][1],t]);last='j'
        if not(o['w'] and o['m'] and o['ex'] and all(a and b for a,b in o['ex'])): odd.append((p,o['n'],o))
        W.append(o)
n=[o['n'] for o in W];print(len(W),'抜け',[i for i in range(1,max(n)+1) if i not in n][:20],'重なり',len(n)-len(set(n)));print(len(odd),odd[:5]);print('残り',len(left),sorted(left)[:12])
json.dump(W,open(sys.argv[2],'w'),ensure_ascii=False,indent=1);json.dump(KK,open(sys.argv[2].replace('words','sec'),'w'),ensure_ascii=False,indent=1)
g=[]
for o in W:
    k=(o['ch'][:20],o['sec'])
    if not g or g[-1][0]!=k: g.append([k,o['n'],o['n']])
    g[-1][2]=o['n']
for k,a,b in g: print(a,b,b-a+1,k)
