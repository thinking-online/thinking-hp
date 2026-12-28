# 読むための文にする。使い方：md.py src.json blind|kousei 出す所.md [単元の番号,…|ID,…]
import sys,re
from core import *
S=load(sys.argv[1]);mode,out=sys.argv[2:4];on=sys.argv[4].split(',') if len(sys.argv)>4 else None;K=mode=='kousei'
op=lambda o:('\n'.join if max(len(str(v)) for v in o.values())>24 else '　'.join)('  (%s) %s'%(k,v if isinstance(v,str) else ' '.join(map(str,v))) for k,v in o.items())
def wr(r): return ['  (%s) %s ⇒【%s】%s'%(k,r['o'][k] if isinstance(r['o'][k],str) else '',w[0],w[1]) for k,w in (r.get('w') or {}).items()]
def kv(h,a): return [h+'：'+(a if isinstance(a,str) else ''.join('\n  '+(x if isinstance(x,str) else '＝'.join(map(str,x))) for x in a))] if a else []
def tail(m):
    o=[]
    for k,h in (('sr','整理'),('fl','流れ'),('sa','身につけること'),('mt','まとめ'),('ld','形と決め手'),('jk','解き方'),('kb','構文'),('hy','会話の表現'),('wd','語句'),('bg','背景')): o+=kv(h,m.get(k))
    return o
def q(I,j,r,once):
    h='- **%s#%d** %s%s '%(I,j,r.get('l','')+' ' if r.get('l') else '','(%s)'%r['n'] if r.get('n') else '');k=r['k'];o=[]
    a=' '.join(x for x in (r.get('s'),r.get('i')) if x)
    if k=='G':
        o=[h+'空所 '+'・'.join(b[0] for b in r['b'])+(' に1つずつ（各1回）' if len(r['b'])>1 else ' に入る物')+'\n'+op(r['o'])]
        if K: o+=['  空所%s 正解 (%s) %s／%s／%s'%(b[0],b[1],r['o'][b[1]],b[2],b[3] if len(b)>3 else '') for b in r['b']]+wr(r)
    elif k=='S':
        o=[h+a+' 並べる〔 '+' / '.join(r['g'])+' 〕'+(r.get('nt') or '')+(' %d番目は %s'%(r['at'],r['gv']) if r.get('at') else '')+(' 1語補う' if r.get('lack') else '')]
        if K: o+=['  正解 '+r['v']]+['  別解 '+x for x in r.get('alt',[])]+['  %s：%s'%(e[0],e[1] if isinstance(e[1],str) else ' ／ '.join(map(str,e[1]))) for e in r.get('ex',[])]
    elif k in 'WFJ':
        o=[h+{'W':'（打つ）','F':'（空所に1語ずつ打つ）','J':'（記述）'}[k]+a+(' 前：'+r['pre'] if r.get('pre') else '')+(' 後：'+r['post'] if r.get('post') else '')+(' %s字'%r['lim'] if r.get('lim') else '')+(' %s語'%r['wc'] if r.get('wc') else '')+(' はじめの語 '+r['gv'] if r.get('gv') else '')]
        if K:
            o+=['  正解 '+(' / '.join(r['b']) if k=='F' else r['v'])]+['  別解 '+(x if isinstance(x,str) else ' / '.join(x)) for x in r.get('alt',[])]
            if k=='J': o+=['  採点 %s｜%s｜%s点%s'%(p[0],p[1],p[2],' △%s点'%p[3] if len(p)>3 else '') for p in r['pt']]+['  減点例 %s ⇒%s⇒ %s'%tuple(e) for e in r.get('ge',[])]
            o+=['  %s：%s'%(e[0],e[1] if isinstance(e[1],str) else ' ／ '.join(map(str,e[1]))) for e in r.get('ex',[])]
    else:
        opts='' if k=='T' or (once and once is r.get('once')) else '\n'+op(r['o'])
        if k=='C' and r.get('hs'): opts='\n  見出し '+' / '.join('%s=%s'%x for x in r['hs'].items())+opts
        if not a and k=='U': a='下線部 '+r['u']+' の意味にいちばん近い物'
        o=[h+a+('（本文に合えばT、合わなければF）' if k=='T' else '')+('（同じ選択肢を分け合う。各1回）' if r.get('once') else '')+opts]
        if K:
            o+=['  正解 (%s) %s'%(r['v'],r['o'][r['v']] if k!='T' else '')]+wr(r)
    if K:
        if r.get('hd'): o.append('  意味：'+r['hd'])
        if r.get('x'): o.append('  理由：'+r['x'])
        o+=['  言い換え：%s → %s'%tuple(x) for x in r.get('pa',[])]+(['  迷いやすい組：'+r['ng']] if r.get('ng') else [])
    return o
def one(it):
    I,m=it['id'],it['m'];o=['### '+I+(' '+it['t'] if K else '')]
    if 'v' in m:
        v=m['v'];return '### %s %s〔%s〕'%(I,v['w'],v['pos'])+''.join('\n  %s ｜言い換え %s\n  %s\n  %s'%(s['m'],s.get('y',''),s['e'],s['j']) for s in v['s'])+('\n  注 '+v['x'] if v.get('x') else '')
    if 'd' in m:
        if m.get('sc'): o.append(m['sc'])
        for a,b in m['d']:
            for r in m['q']:
                if r['k']=='U': x=('(%s)'%r['n'] if r['n'] else '')+r['u'];b=b.replace(x,'<u>'+x+'</u>')
            o.append((a+': ' if a else '')+b)
    else:
        n=0;J=m['ja']
        for p,j in zip(m['p'],J+['']*len(m['p'])):
            t=p if isinstance(p,str) else (p.get('w','')+': ' if p.get('w') else '')+(p.get('t') or p.get('h') or p.get('j'))
            if isinstance(p,str): n+=1;t='[%d] '%n+t
            o.append(re.sub(r'⟦(.+?)\|(.+?)⟧',r'(\1)<u>\2</u>',t))
            if K and j: o.append('　訳 '+j)
    pv=None
    for j,r in enumerate(m['q'],1): o+=q(I,j,r,pv);pv=r.get('once')
    if K and 'd' in m: o+=kv('訳',m['ja'])
    if K: o+=tail(m)
    return '\n'.join(o)
o=[];lu=-1
for u,i,it in items(S):
    if on and str(u) not in on and it['id'] not in on: continue
    if u!=lu: o.append('## 単元%d %s'%(u,S['units'][u]['t'])+('\nはじめに：'+S['units'][u]['k'] if K and S['units'][u].get('k') else ''));lu=u
    o.append(one(it))
t='\n\n'.join(o);open(out,'w').write(t);print(out,len(t),'字',sum(x.startswith('###') for x in o),'題')
