# 形の検査。使い方：python3 valid.py src0.json（0件になるまで直す）
import re,sys,collections
from core import *
S=load(sys.argv[1]);B=[];ids=collections.Counter(it['id'] for _,_,it in items(S))
def bad(i,*a): B.append((i,)+a)
def strs(o,k=''):
    if isinstance(o,str): yield k,o
    elif isinstance(o,list):
        for x in o: yield from strs(x,k)
    elif isinstance(o,dict):
        for a,x in o.items(): yield from strs(x,k+'.'+a)
def opt(I,o,w,vs):
    if len(set(map(str,o.values())))!=len(o): bad(I,'同じ選択肢',o)
    for v in vs:
        if v not in o: bad(I,'正解が選択肢に無い',v)
    if set(w)!=set(o)-set(vs): bad(I,'誤答の理由が合わない（w の記号）',sorted(w),sorted(set(o)-set(vs)))
    for k,x in w.items():
        if len(x)!=2 or not x[0] or len(x[1])<4: bad(I,'誤答の理由が空',k,x)
def order(I,r,one=True):
    W=wn(r['v']).split()
    if r.get('at'):
        g=wn(r['gv']).split()
        if W[r['at']-1:r['at']-1+len(g)]!=g: bad(I,'与えられた語の場所',r['v'],r['gv'],r['at'])
        else: del W[r['at']-1:r['at']-1+len(g)]
    G=wn(' '.join(r['g'])).split()
    a,b=collections.Counter(W),collections.Counter(G)
    if r.get('sh'): return
    if a-b and not(r.get('lack') and sum((a-b).values())==1): bad(I,'語群に無い語',dict(a-b))
    if b-a and not r.get('more'): bad(I,'語群が余る',dict(b-a))
n=q=0
for u,i,it in items(S):
    I=it['id'];m=it['m'];n+=1
    if ids[I]>1: bad(I,'id が重なる')
    for k,t in strs(it):
        if re.search('本書|PART|次のページ|前のページ|解答用紙|明治大学 .*?学部 英語|[\x00-\x08\x0b-\x1f\ufffd]|p\\.\\d',t): bad(I,'紙の本の言い方・ごみ',k,re.search('.{0,15}(?:本書|PART|次のページ|前のページ|解答用紙|明治大学|[\x00-\x08\x0b-\x1f\ufffd]|p\\.\\d).{0,15}',t)[0])
        if '  ' in t or t!=t.strip(): bad(I,'空白',k,t[:40])
        if re.search('[ぁ-んァ-ヶ一-龥] [ぁ-んァ-ヶ一-龥]',t) and k not in('.t',): bad(I,'日本語の途中の空白',k,re.search('.{0,8}[ぁ-んァ-ヶ一-龥] [ぁ-んァ-ヶ一-龥].{0,8}',t)[0])
        if re.search(r'[a-z]- [a-z]|[a-z]{2}\.[A-Z][a-z]| [,.;](?! ?[.…])',t) and not JP.search(t): bad(I,'英文の割れ',k,re.search(r'.{0,12}(?:[a-z]- [a-z]|[a-z]\.[A-Z]| [,.;]).{0,12}',t)[0])
    if 'v' in m:
        for s in m['v']['s']:
            if not s['m'] or not s['e'] or not s['j']: bad(I,'単語の欄が空',s)
        q+=1;continue
    if 'd' in m:
        T=' '.join(x[1] for x in m['d'])
        if not m.get('ja'): bad(I,'訳が無い')
        for r in m['q']:
            if r['k']=='U':
                q+=1;opt(I,r['o'],r['w'],[r['v']])
                k=('(%s)'%r['n'] if r['n'] else '')+r['u']
                if r.get('er'):
                    if sorted(re.findall(r'⟦(\d)\|',T))!=sorted(r['o']): bad(I,'誤り指摘の下線の数')
                elif T.count(k)!=1: bad(I,'下線の語句が文の中にちょうど1つない',r['u'],T.count(k))
            elif r['k']=='G':
                q+=len(r['b']);opt(I,r['o'],r['w'],[b[1] for b in r['b']])
                for b in r['b']:
                    if T.count('( %s )'%b[0])!=1: bad(I,'空所の印',b[0])
            elif r['k']=='S':
                q+=1;order(I,r)
                if T.count('【 X 】')!=1: bad(I,'整序の空所')
            else: bad(I,'d の形に使えない設問',r['k'])
        continue
    if 'p' not in m: bad(I,'本文も会話も無い');continue
    P=[(p if isinstance(p,str) else p.get('t') or p.get('h') or p.get('j')) for p in m['p']];T='\n'.join(P);np=sum(isinstance(p,str) for p in m['p'])
    if len(m['ja'])!=len(P): bad(I,'訳の数',len(P),len(m['ja']))
    if not any(m['ja']) and any(not JP.search(p) for p in P): bad(I,'訳が全部空')
    on=collections.defaultdict(list)
    for r in m['q']:
        if r.get('once'): on[r['once']].append(r)
    for j,r in enumerate(m['q'],1):
        q+=1;J='%s#%d'%(I,j);k=r['k'];kd=r.get('kind')
        if k in 'MT' and not r.get('x'): bad(J,'理由が空')
        if k=='M':
            if r.get('once'): opt(J,r['o'],r['w'],[x['v'] for x in on[r['once']]])
            else: opt(J,r['o'],r['w'],[r['v']])
            if kd in('para','word','ref') and T.count('⟦%s|'%r['n'])!=1: bad(J,'下線の印',r['n'])
            if kd=='hole' and T.count('( %s )'%r['n'])!=1: bad(J,'空所の印',r['n'],T.count('( %s )'%r['n']))
            if kd=='hole' and not re.match('([A-Ja-jⅰ-ⅹイロハニあ-え]|[1-9]\\d?)$',r['n']): bad(J,'空所の記号が画面で使えない（A〜J・1〜9・ⅰ〜ⅹ）',r['n'])
            if kd=='text' and not(r.get('s') or r.get('i')): bad(J,'設問文が無い')
        elif k=='T':
            if r['v'] not in('T','F'): bad(J,'T/F')
        elif k=='S': order(J,r)
        elif k=='W':
            if not r.get('i') or not r.get('v'): bad(J,'W の指示・正解')
            if r.get('wc') and isinstance(r['wc'],int) and len(wn(r['v']).split())!=r['wc']: bad(J,'語数',r['v'],r['wc'])
        elif k=='F':
            for z in range(len(r['b'])):
                if T.count('( %d )'%(z+1))!=1: bad(J,'打つ空所の印',z+1)
            for a in r.get('alt',[]):
                if len(a)!=len(r['b']): bad(J,'別解の数')
        elif k=='J':
            if r.get('ten') and sum(p[2] for p in r['pt'])!=r['ten']: bad(J,'採点の合計',sum(p[2] for p in r['pt']),r['ten'])
            if len(r['pt'])<1 or any(len(p)<3 or not isinstance(p[2],int) or not p[0] for p in r['pt']): bad(J,'採点のポイント',r['pt'])
            for v in [r['v']]+r.get('alt',[]):
                en=r.get('lang')=='en';l=r.get('wc') if en else r.get('lim');c=len(re.sub(r"\s+",'',v)) if not en else len(wn(v).split())
                if l and not((l[0] if isinstance(l,list) else 0)<=c<=(l[1] if isinstance(l,list) else l)): bad(J,'模範解答の長さ',c,l,v[:30])
        elif k!='C': bad(J,'知らない形',k)
        for p in r.get('p',[]):
            if not 1<=p<=np: bad(J,'段落の番号',p)
        for a,b in r.get('hl',[]):
            TP=[p for p in m['p'] if isinstance(p,str)]
            if not 1<=a<=np or b not in TP[a-1]: bad(J,'根拠の語句が無い',a,b)
    for x in re.findall(r'⟦(.+?)\|',T):
        if not any(r.get('n')==x and r.get('kind') in('para','word','ref') for r in m['q']): bad(I,'設問の無い下線',x)
    for t in [r.get('x','') for r in m['q']]+[w[1] for r in m['q'] for w in (r.get('w') or {}).values()]:
        for x in re.findall(r'第(\d+)段落',t):
            if int(x)>np: bad(I,'無い段落の番号',x,t[:30])
for a,b in S.get('try') or []:
    if not(0<=a<len(S['units']) and 1<=b<=len(S['units'][a]['L'])): bad('try','お試しの番号（単元は0から・問は1から）',a,b)
print('単元',len(S['units']),'画面の問題',n,'答える所',q,'／ 気になる所',len(B))
c=collections.Counter(b[1] for b in B);print(dict(c))
sh=collections.Counter()
for b in B:
    sh[b[1]]+=1
    if sh[b[1]]<=int(sys.argv[2]) if len(sys.argv)>2 else sh[b[1]]<=6: print(' ',*[str(x)[:110] for x in b])
