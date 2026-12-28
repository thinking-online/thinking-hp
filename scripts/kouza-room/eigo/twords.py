# 単語帳（関大・立命館…の同じ組み方の表）→ words.json。使い方：twords.py spans.json 出力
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
P={};[P.setdefault(s['p'],[]).append(s) for s in A];H=[];W=[];odd=[];ch=sc='';stop=False
for p in sorted(P):
    S=P[p];hd=[s for s in S if s['z']==7.6 and s['b'] and s['c']=='ffffff']
    X={s['t'].strip():s['x'] for s in hd}
    xm=X.get('品詞・意味');xe=next((v for k,v in X.items() if '例文' in k),None);xc=X.get('✓') or X.get('CHECK') or 512
    ev=[(s['y'],'H',s) for s in S if s['b'] and s['z'] in(15.5,11.6)]
    nos=[s for s in S if s['z']==7.4 and s['b'] and s['x']<56 and re.match(r'\d{4}$',s['t'].strip())]
    ev+=[(s['y'],'N',s) for s in nos]
    hy=[s['y'] for s in S if s['b'] and s['z'] in(15.5,11.6)]+[s['y'] for s in hd if s['t'].strip()=='No.']+[s['y']-4 for s in S if s['z']==7.6 and s['c']=='ffffff' and s['x']<70]+[s['y']-4 for s in S if s['z']==9.4 and s['b'] and s['c']=='17233d']
    done=set()
    for y,k,s in sorted(ev,key=lambda e:e[0]):
        if k=='H':
            t=glue([''.join(q['t'] for q in sorted([q for q in S if abs(q['y']-y)<2 and q['z']==s['z'] and q['b']],key=lambda q:q['x']))])
            if t in done: continue
            done.add(t)
            if s['z']==15.5: ch,sc=t,''
            else: sc=t
            H.append((p,ch,sc));continue
        if xm is None or xe is None: odd.append((p,s['t'],'表の見出しなし'));continue
        y0=y-6;nx=[q['y']-6 for q in nos if q['y']>y+3]+[h-9 for h in hy if h>y+3];y1=min(nx+[792])
        c=[q for q in S if y0<=q['y']<y1 and q is not s and q['x']<xc-3 and q['c']!='ffffff']
        a=[q for q in c if q['x']<xm-3];m=[q for q in c if xm-3<=q['x']<xe-3];e=[q for q in c if q['x']>=xe-3]
        tag=[q['t'].strip() for q in sorted([q for q in S if y0<=q['y']<y1 and q['c']=='ffffff' and q['z']<7 and q['x']<xm],key=lambda q:(round(q['y']/4),q['x']))]
        pos=''.join(q['t'] for q in m if q['z']==6.8).strip()
        o={'n':int(s['t']),'ch':ch,'sec':sc,'p':p,'w':glue(rows([q for q in a if q['z']>=9])),'pos':pos,'m':glue(rows([q for q in m if q['z']>=8 ])),'note':glue(rows([q for q in m if q['z']<8 and q['z']!=6.8]+[q for q in a if q['z']<9])),
           'e':glue(rows([q for q in e if q['z']>=8.6])),'j':glue(rows([q for q in e if q['z']<8.6])),'tag':tag,'hi':[]}
        b=sorted([q for q in e if q['z']>=8.6 and q['b']],key=lambda q:(q['y'],q['x']))
        for q in b:
            t=q['t'].strip(' ,.?!“”"')
            if t: o['hi'].append(t)
        o['hi']=list(dict.fromkeys(o['hi']))
        if not(o['w'] and o['m'] and o['e'] and o['j']): odd.append((p,o['n'],o))
        if not o['hi']: odd.append((p,o['n'],'太字なし'))
        W.append(o)
n=[o['n'] for o in W];print(len(W),'抜け',[i for i in range(1,max(n)+1) if i not in n][:20],'重なり',len(n)-len(set(n)));print(len(odd),odd[:6])
json.dump(W,open(sys.argv[2],'w'),ensure_ascii=False,indent=1)
g=[]
for o in W:
    k=(o['ch'],o['sec'])
    if not g or g[-1][0]!=k: g.append([k,o['n'],o['n'],0])
    g[-1][2]=o['n'];g[-1][3]+=1
for k,a,b,c in g: print(a,b,c,k)
