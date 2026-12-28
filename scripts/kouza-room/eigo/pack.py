# src1.json → 講座の部屋の形。使い方：python3 -I pack.py 部屋の所 出す所 講座の名前 [お試し '[[単元,問],…]']
import json,re,os,sys,shutil
D,dst,kid=sys.argv[1:4];TRY=json.loads(sys.argv[4]) if len(sys.argv)>4 else [[0,1]]
U=json.load(open(D+'/src1.json'));bad=[];NOHI=[]
T=os.path.dirname(os.path.abspath(__file__));ns={};exec(open(T+'/hi.py').read(),ns);hi=ns['hi']
def qt(t):
    t=re.sub(r'(?<![A-Za-z0-9.,!?…])"(?=\S)','“',t).replace('"','”');return re.sub(r"(?<![A-Za-z0-9.,”])'(?=[A-Za-z])",'‘',t).replace("'",'’') if "'" in t else t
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
        for x in re.split('…|⋯|\\.\\.\\.| ?— ?$',r):
            x=x.strip(' .,;:()—–“”‘')
            if len(x.split())<3 or len(x)<12: continue
            h=[i for i,p in enumerate(P) if x in p]
            if len(h)==1 and P[h[0]].count(x)==1 and not any(x in y or y in x for _,y in o): o.append([h[0]+1,x])
    return o
for un in U:
    for it in un['items']:
        it['m']=m=Q({k:v for k,v in it['m'].items() if v not in([],'') or k in('p','q','ja','d')});it['t']=qt(it['t'])
        if 'v' in m:
            v=m['v'];h=[]
            for s in v['s']:
                k=hi(v['w'],s['e']);h+=k
                if not k: NOHI.append((it['id'],v['w'],s['e']))
            v['hi']=v.get('hi') or sorted(set(h),key=len,reverse=True);continue
        if 'd' in m or 'y' in m: continue
        TP=[p for p in m['p'] if isinstance(p,str)];n=len(TP);w={q['n']:q for q in m['q'] if q.get('kind')=='next'}
        for q in m['q']:
            if q.get('kind')=='next':   # 段落整序：選ばない物の理由は、その断片の本当の場所の根拠
                q['w']={}
                for k in q['o']:
                    if k==q['v']: continue
                    p=[r for r in w.values() if r['v']==k][0]
                    q['w'][k]=['論理',('Z（最後）になるのは %s です。'%p['n'] if k=='Z' else '%s の前に来るのは %s です。'%(k,p['n']))+p['x']] if not(k==q['n']) else ['論理','自分の次に自分は来ません。']
                continue
            if not n: continue
            x=q.get('x','')+' '+' '.join(b if isinstance(b,str) else ' '.join(b) for a,b in q.get('ex',[]))
            mk=[i+1 for i,p in enumerate(TP) if (q.get('kind') in('para','word','ref') and '⟦%s|'%q['n'] in p) or (q.get('kind')=='hole' and '( %s )'%q['n'] in p) or (q['k']=='S' and '【 %s 】'%q['n'] in p)]
            hl=[h for h in quotes(x,TP) if '⟦' not in h[1] and not re.search(r'\( .{1,2} \)|【',h[1])]
            ps=sorted(set(mk+paras(x,n)+[a for a,_ in hl]))
            if ps and n>1: q['p']=ps
            if hl: q['hl']=hl
out=os.path.join(dst,kid);shutil.rmtree(out,ignore_errors=True)
for u,un in enumerate(U):
    d=os.path.join(out,str(u));os.makedirs(d);json.dump([{'t':i['t'],'lv':i['lv'],'m':i['m'],'b':[],'alt':''} for i in un['items']],open(d+'/unit.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump({'units':[dict({'t':un['t'],'part':un['part'],'n':len(un['items'])},**({'k':un['k']} if un.get('k') else {})) for un in U]},open(out+'/index.json','w'),ensure_ascii=False)
json.dump({'q':TRY},open(out+'/try.json','w'))
print('単元',len(U),'画面の問題',sum(len(x['items']) for x in U),'答える所',sum(len(i['m'].get('q',[1])) for x in U for i in x['items']),'例文に太字なし',len(NOHI),NOHI[:30])
