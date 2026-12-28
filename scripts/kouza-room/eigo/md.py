# 使い方：python3 -I md.py src.json blind|kousei 出す所 [単元の番号,… | ID,…]
import json,re,sys
U=json.load(open(sys.argv[1]));mode,out=sys.argv[2:4];sel=sys.argv[4].split(',') if len(sys.argv)>4 else None
mk=lambda t:re.sub(r'⟦(.+?)\|(.+?)⟧',r'(\1)<u>\2</u>',t)
def op(o): return '   '+'　'.join('(%s) %s'%x for x in o.items()) if max(map(len,o.values()))<18 else '\n'.join('   (%s) %s'%x for x in o.items())
def body(m,ja=False):
    if 'd' in m:
        q=m['q'][0];t=m['d'][0][1];t=t.replace(q['u'],'<u>'+q['u']+'</u>') if q['k']=='U' else t
        return t+('\n訳：'+m['ja'] if ja and m['ja'] else '')
    o=[];n=0
    for i,p in enumerate(m['p']):
        if isinstance(p,str): n+=1;o.append('[%d] '%n+mk(p))
        elif 'h' in p: o.append('**%s**'%p['h'])
        elif 'j' in p: o.append('（和文）'+p['j'])
        elif 'z' in p: o.append('（図のデータ）'+json.dumps(p['z'],ensure_ascii=False))
        else: o.append((p['w']+': ' if p['w'] else '（場面）')+mk(p['t']))
        if ja and m['ja'][i]: o.append('　訳 '+m['ja'][i])
    if m.get('nw'): o.append('(注) '+'／'.join('%s %s'%tuple(x) for x in m['nw']))
    return '\n'.join(o)
def ask(q): return ' '.join(x for x in(q.get('s'),q.get('i')) if x) or ('空所に入る物は？' if q['k']=='G' else '下線部に、意味がいちばん近い物は？')
def ch(q): return op(q['o']) if q.get('o') else '   〔 '+' / '.join(q['g'])+' 〕 '+q.get('nt','')+(' %d番目は %s'%(q['at'],q['gv']) if q.get('at') else '') if q['k']=='S' else ''
def ans(q):
    r=[];v=q['b'][0][1] if q['k']=='G' else q.get('v')
    r.append('正解 (%s) %s'%(v,q['o'][v]) if q.get('o') else '正解 %s'%(v or q.get('b')))
    if q.get('alt'): r.append('別解：'+json.dumps(q['alt'],ensure_ascii=False))
    x,h=(q['b'][0][2],q['b'][0][3]) if q['k']=='G' else (q.get('x',''),q.get('hd',''))
    if h: r.append('説明：'+h)
    if x: r.append('理由：'+x)
    for a,b in q.get('ex',[]): r.append('%s：%s'%(a,b if isinstance(b,str) else ' / '.join(b)))
    if q.get('kind')!='next': r+=['(%s) %s ⇒【%s】%s'%(k,q['o'][k],w[0],w[1]) for k,w in (q.get('w') or {}).items()]
    if q.get('mo'): r.append('模範：'+json.dumps(q['mo'],ensure_ascii=False))
    if q.get('pt'): r.append('採点：'+json.dumps(q['pt'],ensure_ascii=False))
    if q.get('ge'): r.append('減点の例：'+json.dumps(q['ge'],ensure_ascii=False))
    return '\n'.join(r)
R=[]
if sel:   # 単元の番号は0から。無い番号を渡したら止める
    X={i['id'] for un in U for i in un['items']}|{str(n) for n in range(len(U))};no=[x for x in sel if x not in X]
    if no: sys.exit('無い番号・ID：%s（単元は 0〜%d）'%(no,len(U)-1))
for u,un in enumerate(U):
    L=[i for i in un['items'] if not sel or str(u) in sel or i['id'] in sel]
    if not L: continue
    R.append('# 単元%d %s'%(u,un['t'])+('\n要点：'+un['k'] if mode=='kousei' and un.get('k') else ''))
    for it in L:
        m=it['m']
        if 'y' in m: continue
        if 'v' in m:
            v=m['v']
            if mode=='kousei': R.append('%s %s〔%s〕'%(it['id'],v['w'],v['pos'])+' '.join('%s%s｜%s %s'%(s['m'],' ＝'+s['y'] if s['y'] else '',s['e'],s['j']) for s in v['s'])+(' ◇'+v['x'] if v.get('x') else ''))
            continue
        one='d' in m or (len(m['q'])==1 and len(m['p'])<3);b=mode=='blind'
        s='## %s%s\n'%(it['id'],'' if b else ' '+it['t'])+body(m,not b)
        qs=m['q'];nx=[q for q in qs if q.get('kind')=='next']
        if b and nx: s+='\n→ '+'・'.join(q['n'] for q in nx)+' それぞれの次に来る記号は？（最後は Z。答えは %s#1〜#%d）'%(it['id'],len(nx));qs=[q for q in qs if q not in nx]
        seen=set()
        for z,q in enumerate(m['q']):
            if b and q in nx: continue
            h='' if one else '- %s#%d '%(it['id'],z+1);c=ch(q)
            if q.get('once') and q['once'] in seen: c='   （同じ選択肢）'
            seen.add(q.get('once'))
            s+='\n'+h+ask(q)+'\n'+(c+'\n' if c else '')+('' if b else ans(q))
        if not b:
            for k,n in(('fl','流れ'),('sr','整理'),('kb','構文'),('hy','表現'),('jk','解き方'),('wd','語句')):
                if m.get(k): s+='\n%s：'%n+'／'.join('%s＝%s'%tuple(x) for x in m[k])
            for k in('sa','mt','bg'):
                if m.get(k): s+='\n%s：'%k+m[k]
        R.append(s.strip())
t='\n\n'.join(R);open(out,'w').write(t);print(out,len(t))
