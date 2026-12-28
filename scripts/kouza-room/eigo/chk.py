# 原稿の形の検査。使い方：python3 -I chk.py src.json [-v]
import json,re,sys
U=json.load(open(sys.argv[1]));bad=[];noW=[];ids={};nq=0;ni=0;paper=[]
TN=set('逆 記述なし すり替え 流用 一部 言い過ぎ 論理 意味 反意 連想 語法 文法 本文どおり 記述あり 同頭 強弱 コロケーション'.split())
nm=lambda t:re.sub(r'\s+',' ',t.replace('’',"'").replace('‘',"'")).strip(' .').lower()
def B(i,*a): bad.append((i,)+a)
def zu(i,z):   # 図（kouza-zu.js）：数の個数・目盛り・割合の合計
    k=z.get('k')
    if k in('line','bar','stack','barh'):
        n=len(z.get('x',[]))
        for a,v in z['s']:
            if len(v)!=n or not all(isinstance(x,(int,float)) for x in v): B(i,'図の数の個数',a)
        if k!='barh':
            if not z.get('st') or 'hi' not in z: B(i,'図の目盛り',z.get('t'));return
            T=[sum(s[1][j] for s in z['s']) for j in range(n)] if k=='stack' else [x for s in z['s'] for x in s[1]]
            if max(T)>z['hi'] or min(T)<z.get('lo',0): B(i,'図の目盛りの外',z.get('t'),max(T))
            if z.get('tot'):
                for t,g in zip(z['tot'],T):
                    if abs(float(re.sub(r'[^0-9.]','',t))-g)>.051: B(i,'図の合計',t,g)
    elif k=='pie':
        for a,v in z['s']:
            if abs(sum(x[1] for x in v)-100)>.3: B(i,'円の合計が100でない',a,sum(x[1] for x in v))
    elif k=='dots':
        for d in z['d']:
            if not(z['xlo']<=d[0]<=z['xhi'] and z['lo']<=d[1]<=z['hi']): B(i,'点が枠の外',d)
    elif k=='table':
        if any(len(r)!=len(z['h']) for r in z['r']): B(i,'表の列の数',z.get('t'))
    elif k=='mail':
        if any(len(r)!=2 for r in z['h']): B(i,'頭書き')
    else: B(i,'図の種類',k)
def opt(i,q,once=False):
    o=q.get('o') or {};v=q.get('v')
    if len(o)<2: B(i,'選択肢が足りない')
    if v not in o: B(i,'正解が選択肢に無い',v)
    if len({nm(x) for x in o.values()})!=len(o): B(i,'同じ選択肢')
    if any(not str(x).strip() for x in o.values()): B(i,'空の選択肢')
    for k,w in (q.get('w') or {}).items():
        if k not in o or (k==v and not once): B(i,'w の記号',k)
        if not(isinstance(w,list) and len(w)==2): B(i,'w の形',k);continue
        if w[0] not in TN: B(i,'札',w[0])
        if len(w[1])<4: B(i,'理由が短い',k,w[1])
    if not once and not q.get('w') is None or q.get('kind')!='next':
        if not once:
            miss=[k for k in o if k!=v and k not in (q.get('w') or {})]
            if miss: noW.append((i,''.join(miss)))
def walk(i,o):
    if isinstance(o,str):
        for x in re.findall('.{0,14}(?:本書|PART|次のページ|前のページ|解答欄|Original passage|関西大学 英語 ｜|Vol\\.|[\x00-\x08]|\ufffd).{0,14}',o): paper.append((i,x))
        if re.search('[A-Za-z]　[A-Za-z]|  ',o): B(i,'空白',o[:50])
    elif isinstance(o,list): [walk(i,x) for x in o]
    elif isinstance(o,dict): [walk(i,x) for x in o.values()]
for u,un in enumerate(U):
    if not un.get('t') or not un.get('part') or not un.get('items'): B('単元%d'%u,'t・part・items')
    for it in un['items']:
        i=it.get('id');ni+=1
        if not i or i in ids: B(i,'id が無い・重なる')
        ids[i]=1;m=it['m'];walk(i,m)
        if m.get('eigo')!=1 or not it.get('t') or not it.get('lv'): B(i,'eigo・t・lv')
        if 'y' in m: continue
        if 'v' in m:
            v=m['v'];nq+=1
            if not v.get('w') or not v.get('s') or any(not s.get('m') or not v.get('ne') and (not s.get('e') or not s.get('j')) for s in v['s']): B(i,'単語の欄が空',v.get('w'))
            continue
        if 'd' in m:
            t=m['d'][0][1];q=m['q'][0];nq+=1
            if len(m['q'])!=1 or q['k'] not in 'GU': B(i,'A の形');continue
            if q['k']=='G':
                if t.count('( 1 )')!=1: B(i,'空所の印',t[:40])
                opt(i,dict(q,v=q['b'][0][1]));x=q['b'][0][2]
            else:
                if t.count(q['u'])!=1: B(i,'下線の語句が1回でない',q['u'])
                opt(i,q);x=q.get('x','')
            if len(x)<6: B(i,'理由が短い',x)
            continue
        P=m['p'];TX='\n'.join(p if isinstance(p,str) else p.get('t','') for p in P)
        if len(m.get('ja',[]))!=len(P): B(i,'訳の数',len(m.get('ja',[])),len(P))
        if any(not x for x in m.get('ja',[])): noW.append((i,'訳なし'))
        for p in P:
            if not (p if isinstance(p,str) else p.get('t') or p.get('h') or p.get('j') or p.get('z')): B(i,'空の段落')
            if isinstance(p,dict) and p.get('z'): zu(i,p['z'])
        used=set()
        for z,q in enumerate(m['q']):
            j='%s#%d'%(i,z+1);nq+=1;k=q['k'];n=q.get('n','')
            if not(q.get('i') or q.get('s')): B(j,'問いの文が無い')
            if k=='M':
                opt(j,q,bool(q.get('once')));kd=q.get('kind')
                if q.get('any') and (not q.get('once') or sorted(q['any'])!=sorted(x['v'] for x in m['q'] if x.get('once')==q['once'])): B(j,'any と v が合わない')
                if kd not in('hole','word','para','ref','text','next','title'): B(j,'kind',kd)
                if kd=='hole' and TX.count('( %s )'%n)!=1: B(j,'空所の印',n,TX.count('( %s )'%n))
                if kd in('word','para','ref') and TX.count('⟦%s|'%n)!=1: B(j,'下線の印',n,TX.count('⟦%s|'%n))
                if len(q.get('x',''))<6: B(j,'理由が短い',q.get('x'))
            elif k=='S':
                if TX.count('【 %s 】'%n)!=1: B(j,'整序の印',n)
                w=nm(q['v']).split()
                if q.get('at') and (len(w)<q['at'] or nm(w.pop(q['at']-1))!=nm(q['gv'])): B(j,'決まった語の位置')
                g=nm(' '.join(q['g'])).split();r=g[:]
                miss=[x for x in w if not(x in r and not r.remove(x))]
                if len(miss)!=(1 if q.get('lack') else 0) or len(' '.join(r).split())!=(0 if not q.get('more') else len(' '.join(r).split())): B(j,'語群',miss,r)
            elif k=='T':
                if q['v'] not in 'TF' or len(q.get('x',''))<6: B(j,'T の形')
            elif k=='F':
                if sum(TX.count('( %d )'%(a+1)) for a in range(len(q['b'])))!=len(q['b']): B(j,'F の空所')
            elif k=='J':
                if not q.get('v') or not q.get('pt') or any(len(x)<3 or not isinstance(x[2],(int,float)) for x in q.get('pt',[])): B(j,'J の採点')
            elif k not in('W','C'): B(j,'k',k)
            used.add(str(n))
        for n in re.findall(r'⟦(.+?)\|',TX)+re.findall(r'(?<=\( )(?:[A-Jあ-こ]|\d{1,2})(?= \))',TX)+re.findall(r'【 (\S+) 】',TX):
            if n not in used and not any(q['k'] in 'FC' for q in m['q']): B(i,'設問の無い印',n)
        N=[q for q in m['q'] if q.get('kind')=='next']
        if N and sorted(q['v'] for q in N)!=sorted(N[0]['o']): B(i,'整序：各記号がちょうど1回でない')
        if m.get('go') and m['go']>len(m['q']): B(i,'目標が多すぎる')
print('単元',len(U),'画面の問題',ni,'答える所',nq);V='-v' in sys.argv
print('気になる所',len(bad));[print(' ',*b) for b in bad[:None if V else 40]]
print('理由・訳の無い所',len(noW),noW[:None if V else 12]);print('紙の本の言い方',len(paper),paper[:None if V else 15])
