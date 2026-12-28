# 例題の章(問題)と解答の章 → 1問ずつ解く形。yomi_parse.py から呼ぶ
import re
import yomi_parse as Y
from ulseg import segs
TAG={'反意':'反意','意味のずれ':'意味','字義の連想':'連想','本文と逆':'逆','記述なし':'記述なし','すり替え':'すり替え','流用・字面':'流用',
  '一部だけ':'一部','言い過ぎ':'言い過ぎ','同じ頭文字・綴り似':'同頭','語法で不可':'語法','論理で不可':'論理','本文に合う':'本文どおり','文法で不可':'文法'}
P=lambda s,C:Y.paper(s,C)
M=lambda s:Y.md(s,False)
KANA='あいうえ'

def question_pages(d,start,end,C):
    """大問ごとに {key: {paras, sets, under}} と、記述の型別 W"""
    S={};cur=None;mode=None;skip=False
    for n in range(start,end):
        U=list(segs(d,n))
        for l in Y.merge_rows(Y.read_lines(d[n-1])):
            t=M(l['segs']);z=l['z'];font=l['font'];col=l['col']
            if l['y']<120 and z==15.5 or (z<=7.2): continue
            m=re.match(r'^([IVX]+)\s+次の英文を読み',t)
            if m: cur=S[m.group(1)]=dict(paras=[],sets=[],under=[]);mode='text';continue
            m=re.match(r'^(W\d)\s',t)
            if m and col==Y.STYLE['gold']: cur=S[m.group(1)]=dict(paras=[],sets=[],under=[],head=t.split(' ',1)[1]);mode='text';continue
            if re.search(r'解答用紙$',t) and z>=11: cur=None
            if cur is None: continue
            cur['under']+=[u for u in U if (n,u) not in cur.setdefault('seen',set()) and not cur['seen'].add((n,u))]
            if t.startswith('(Original text'): mode='after';continue
            if re.match(r'^設問\s*(\d*)．',t):
                q=dict(head=re.match(r'^設問\s*(\d*)．',t).group(0),inst=re.sub(r'^設問\s*\d*．\s*','',t),body=[],bank=None,note='')
                cur['sets'].append(q);mode='set';continue
            if mode=='set':
                q=cur['sets'][-1]
                if t.startswith('〔') and '/' in t: q['bank']=[w.strip() for w in t.strip('〔〕 ').split('/')]
                elif t.startswith('（与えられた'): q['note']=t
                elif abs(z-9.6)<.05: q['inst']=Y.cat([[[q['inst'],0]],[[t,0]]]);q['inst']=''.join(a for a,b in q['inst'])
                elif z>=10: q['body'].append(t)
                continue
            if mode=='text' and 'Liberation' in font or mode=='text' and l['mfont'].startswith('Liberation'):
                sp=None;sg=l['segs']
                mm=re.match(r'^([A-Z][a-z]+):\s*(.*)$',t)
                if mm and 'Bold' in font: cur['paras'].append(dict(w=mm.group(1),t=mm.group(2)))
                elif 'Italic' in font:
                    if cur['paras'] and cur['paras'][-1].get('w')=='' : cur['paras'][-1]['t']+=' '+t
                    else: cur['paras'].append(dict(w='',t=t))
                elif 'Bold' in font: cur['paras'].append(dict(h=t))
                else:
                    last=cur['paras'][-1] if cur['paras'] else None
                    if not last or 'h' in last or 78<l['x']<100 and 'w' not in last: cur['paras'].append(dict(t=t))
                    else: last['t']=(last['t']+' '+t) if not last['t'].endswith('-') else last['t']+t
    return S

def answer_blocks(B):
    """解答の章: 見出しごとに分ける"""
    out={};key=None;sub=None
    for b in B:
        if b['t']=='h':
            t=M(b['segs'])
            if t.startswith('正解一覧'): key='list'
            elif re.match(r'^[IVX]+\s',t): key=t.split()[0]
            elif '型別' in t: key='W'
            elif re.match(r'^([IVX]+)\s*設問',t): key=t.split()[0]
            out.setdefault(key,[])
        if b['t'] in('h','s'):
            m=re.match(r'^(W\d)\s',M(b['segs']))
            if m and '【' not in M(b['segs']): key=m.group(1);out.setdefault(key,[])
        if key: out[key].append(b)
    return out

def underline(text,marks,under,key):
    """(記号)の直後の下線の語句 → ⟦n|語句⟧"""
    U=sorted(under,key=lambda u:(u[0],u[1]))
    for m,n in marks.items():
        mk='(%s)'%m;i=text.find(mk)
        if i<0: continue
        rest=text[i+len(mk):];got=''
        for k,u in enumerate(U):
            if rest.startswith(u[2]):
                got=u[2]
                for v in U[k+1:]:
                    if rest.startswith(got+' '+v[2]): got+=' '+v[2]
                    else: break
                break
        if got: text=text[:i]+'⟦%s|%s⟧'%(n,got)+rest[len(got):]
    return text

def rows(tb): return [[M(c) for c in r] for r in tb['head']+tb['rows']]
def mdrows(tb): return [[M(c) for c in r] for r in tb['head']+tb['rows']]

def reason_tables(blocks):
    """「設問n (x) 正解 (y)」＋表 → {(設問番号,小問): dict}"""
    R={};cur=None
    for b in blocks:
        if b['t']=='s':
            t=M(b['segs'])
            m=re.match(r'^(?:設問(\d+)\s*)?(?:\(([^)]+)\)|(\d+)\.|(タイトル))?\s*(.*?)\s*正解\s*\((\w)\)',t)
            m2=re.match(r'^設問(\d+)',t)
            if m2: cur_q=m2.group(1)
            if m:
                q=m.group(1) or cur_q;item=m.group(2) or m.group(3) or ''
                cur=R[(q,item)]=dict(v=m.group(6),rows={},hd=[],stem=[])
            elif m2: cur=None
        elif cur is not None:
            if b['t']=='p':
                t=M(b['segs'])
                if t.startswith('決め手'): cur['hd'].append(t)
                elif not cur['rows']: cur['stem'].append(t)
            elif b['t']=='tb':
                for r in mdrows(b):
                    if re.match(r'^\([a-j]\)$',r[0]): cur['rows'][r[0][1]]=r
    return R

def records(blocks):
    """記述の表(正解・根拠…) → 設問名ごと"""
    R={};key=None
    for b in blocks:
        if b['t'] in('h','s'): key=M(b['segs'])
        elif b['t']=='tb':
            r=mdrows(b)
            if r and r[0][0]=='正解': R[key]=r
    return R

def quote(blocks):
    """訳の囲みの段落"""
    out=[]
    for b in blocks:
        if b['t']=='box' and b['quote']: out+=[M(x['segs']) for x in b['b']]
    return out

def answers_list(blocks):
    for b in blocks:
        if b['t']=='tb': return {r[0]:r[1] for r in rows(b)[1:]}
    return {}

def examples(d,ch,C):
    E=C['examples']
    qs=next(c for c in ch if c['no'] in C['example_parts'] and c['kind']=='ch')
    an=next(c for c in ch if c['no'] in C['example_parts'] and c['kind']=='ans')
    end=next((c['page'] for c in ch if c['page']>an['page']),len(d)+1)
    Q=question_pages(d,qs['page'],an['page'],C);A=answer_blocks(an['b']);key=answers_list(A.get('list',[]))
    units=[];nid=[0];check=[]
    def item(t,lv,m):
        nid[0]+=1;return dict(id='E%02d'%nid[0],t=t,lv=lv,m=m)
    for u in E['units']:
        if u['key']=='W': units.append({'t':u['t'],'part':'例題','items':written(d,Q,A,C,u,item)});continue
        k=u['key'];S=Q[k];AB=A[k];R=reason_tables(AB);RC=records(an['b'])
        text=[p for p in S['paras']];qlist=[];repl={};marks={};num=[0]
        ROM=dict(zip('ⅰⅱⅲⅳⅴⅵ','ABCDEF'))
        for si,st in enumerate(S['sets'],1):
            inst=st['inst'];body=' '.join(st['body'])
            parts=re.split(r'(?:^|\s)(?:\(([イロハニⅰⅱⅲⅳⅤⅥA-J]|\d)\)|(\d)\.)(?=\s)',body)
            if '一度しか使え' in inst:
                opts={a:b.strip() for a,b in re.findall(r'\(([a-j])\)\s*(.*?)(?=\s*\([a-j]\)|$)',body)}
                labs=re.findall(r'\(([ⅰⅱⅲⅳⅴⅵ]|\d)\)',inst.split('を埋める')[0])
                if '〜' in inst.split('を埋める')[0]:
                    a,b=labs[0],labs[-1];seq='ⅰⅱⅲⅳⅴⅵ' if a in ROM else '123456789'
                    labs=list(seq[seq.index(a):seq.index(b)+1])
                # 正解と理由: 箇条書き(空所ごと)と、選択肢×空所の表
                head=[i for i,b in enumerate(AB) if b['t']=='s' and M(b['segs']).startswith('設問%d '%si)][0]
                seg=AB[head+1:]
                stop=next((i for i,b in enumerate(seg) if b['t']=='s'),len(seg));seg=seg[:stop]
                why={}
                for b in seg:
                    if b['t']=='ul':
                        s=M(b['segs']);mm=re.match(r'^\(([^)]+)\)\s*(.*)$',s)
                        if mm: why[mm.group(1)]=mm.group(2)
                tb=next(b for b in seg if b['t']=='tb');T=rows(tb)
                cols=[c.strip('()') for c in T[0][1:-1]]
                optkey={v:k for k,v in opts.items()};v={};w={}
                for r in T[1:]:
                    o=optkey[r[0]]
                    hit=[cols[i] for i,c in enumerate(r[1:-1]) if c=='○']
                    if hit: v[hit[0]]=o
                    else: w[o]=[u['tags'][r[0]],P(r[-1],C)]
                lk=key['%s 設問%d'%(k,si)]
                for lab,a in re.findall(r'\(([^)]+)\)\s*([a-j])',lk):
                    if v.get(lab)!=a: check.append((k,si,lab,'正解一覧と違う'))
                for lab in labs:
                    n=ROM.get(lab,lab);repl['( %s )'%lab]='( %s )'%n
                    qlist.append(dict(k='M',kind='hole',n=n,once='g%d'%si,i='空所 (%s) に入る物は？'%n,o=opts,v=v[lab],x=P(why[lab],C),w=w))
                continue
            if st['bank'] is not None:
                lab=re.search(r'空所【(.)】',inst).group(1);n=lab if lab in KANA else 'あ'
                repl['【 %s 】'%lab]='【 %s 】'%n
                name=next(x for x in RC if x and '【%s】'%lab in x and x.startswith(k+' '))
                qlist.append(arrange(n,st,RC[name],C,name))
                continue
            # 小問ごとの4択 / タイトル
            items=[]
            if len(parts)==1: items=[('',body)]
            else:
                for i in range(1,len(parts),3): items.append((parts[i] or parts[i+1],parts[i+2]))
            kind='word' if '下線部' in inst else 'title' if 'タイトル' in inst else 'text' if '内容に合う' in inst else 'hole'
            for lab,txt in items:
                stem=txt.split('(a)')[0].strip()
                opts={a:b.strip() for a,b in re.findall(r'\(([a-j])\)\s*(.*?)(?=\s*\([a-j]\)|$)',txt[txt.index('(a)'):])}
                assert (str(si),lab) in R,(k,si,lab,inst,list(R));r=R[(str(si),lab)]
                q=dict(k='M',kind=kind,n=lab)
                if kind=='hole':
                    n=ROM.get(lab,lab);repl['( %s )'%lab]='( %s )'%n;q.update(n=n,i='空所 (%s) に入る物は？'%n)
                elif kind=='word':
                    if lab.isdigit(): n=lab
                    else:
                        num[0]=num[0] or max([0]+[int(x['n']) for x in qlist if x['n'].isdigit()]);num[0]+=1;n=str(num[0])
                    marks[lab]=n;q.update(n=n,i='下線部 (%s) に、意味がいちばん近い物は？'%n)
                elif kind=='title': q.update(kind='text',n='T',i='本文のタイトルとしてもっとも適当な物は？')
                else: q.update(n=lab,s=stem)
                v=r['v']
                for a,o in opts.items():
                    if Y.re.sub(r'\s','',r['rows'][a][1])!=re.sub(r'\s','',o): check.append((k,si,lab,a,'選択肢が解答の表と違う',o,r['rows'][a][1]))
                q.update(o=opts,v=v,x=P(r['rows'][v][4],C))
                if r['hd'] and r['hd'][0].startswith('決め手'): q['hd']=r['hd'][0]
                q['w']={a:[TAG[x[3]],P(x[4],C)] for a,x in r['rows'].items() if a!=v}
                qlist.append(q)
                lk=key.get('%s 設問%d'%(k,si),'');got=None
                if lk: got=dict(re.findall(r'\(([^)]+)\)\s*([a-j])',lk)).get(lab)
                else:
                    for no,x,y,ans in re.findall(r'設(\d)\s*(?:\(([^)]+)\)|(\d)\.)?\s*([a-j])',key.get(k,'')):
                        if no==str(si) and (x or y)==lab: got=ans
                if got!=v: check.append((k,si,lab,'正解一覧と違う',got,v))
        # 本文
        out=[];ja=quote(AB)
        for p in text:
            f='h' if 'h' in p else 't';s=p[f]
            for a,b in repl.items(): s=s.replace(a,b)
            s=underline(s,marks,S['under'],k);s=re.sub(r'\s+',' ',s)
            if 'h' in p: out.append({'h':s})
            elif 'w' in p: out.append(dict(w=p['w'],t=s))
            else: out.append(s)
        J=[]
        for p,j in zip(out,ja):
            j=re.sub(r'^【小見出し】','',j)
            for a,b in repl.items():   # 記号を付けかえたら訳の中も同じに
                x,y=a[2:-2],b[2:-2]
                if x!=y: j=j.replace('（%s '%x,'（%s '%y).replace('【%s '%x,'【%s '%y)
            if isinstance(p,dict) and p.get('w'): j=re.sub(r'^[^：]{1,12}：','',j)
            J.append(j)
        if len(ja)!=len(out): check.append((k,'訳の段落の数',len(ja),len(out)))
        m=dict(eigo=1,p=out,q=qlist,ja=J,min=u['min'])
        units.append({'t':u['t'],'part':'例題','items':[item(u['title'],'本番形式',m)]})
    for c in check: print('要確認',c)
    print('正解一覧・解答の表との突き合わせ: ずれ',len(check))
    return units

def arrange(n,st,rec,C,name):
    R={r[0]:r[1] for r in rec}
    v=re.sub(r'（[^（）]*）\s*$','',R['正解'].replace('**','')).strip()
    q=dict(k='S',n=n,g=st['bank'],v=v,i='空所 %s に入るように、語を並べる'%n)
    inst=st['inst']
    if '不要な語' in inst: q.update(nt='〔 〕の中には不要な語が一つ含まれている。',more=1)
    elif '足りない語' in inst: q.update(nt='〔 〕の中には足りない語が一語あるので，それを補って書くこと。',lack=1)
    elif 'すべての語' in inst: q['nt']='すべての語を使う'
    m=re.search(r'([一二三四五])番目の語は与えられている',inst)
    if m:
        at='一二三四五'.index(m.group(1))+1;q.update(at=at,gv=v.split()[at-1],nt=m.group(0)+'。')
    q['ex']=[[P(r[0],C),P(r[1],C)] for r in rec if r[0]!='正解']
    return q

def written(d,Q,A,C,u,item):
    out=[];RC=records([b for k,v in A.items() if k and k.startswith('W') for b in v])
    for w in sorted(k for k in Q if k.startswith('W')):
        S=Q[w];st=S['sets'][-1] if S['sets'] else None
        AB=A[w];rec=next(v for k,v in records(AB).items()) if records(AB) else None
        ja=quote(AB);inst=st['inst'];en=[re.sub(r'\s+',' ',p['t']) for p in S['paras']]
        R={r[0]:r[1] for r in rec};label=lambda keys:'<br>'.join('%s：%s'%(P(k,C),P(R[k],C)) for k in keys)
        head=S['head'];m=dict(eigo=1)
        if st['bank'] is not None:
            n=re.search(r'空所【(.)】',inst).group(1)
            m.update(p=en,q=[arrange(n,st,rec,C,w)],ja=ja[:len(en)])
        elif '抜き出' in inst:
            lab=re.search(r'下線部\((\w)\)',inst).group(1)
            en=[underline(x,{lab:lab},S['under'],w) for x in en]
            m.update(p=en,q=[dict(k='W',n=lab,i=inst,v=re.sub(r'（[^（）]*）\s*$','',R['正解'].replace('**','')),
              wc=int(re.search(r'連続した(\d+)語',inst).group(1)),x=label([k for k in R if k!='正解']))],ja=ja[:len(en)])
        else:
            j=st['body'][0];e=' '.join(st['body'][1:])
            b=re.findall(r'\(\d\)\s*([A-Za-z\']+)',R['正解'])
            m.update(p=[{'j':j},e],q=[dict(k='F',n='',i=inst,b=b,v=R['正解'].replace('**',''),x=label([k for k in R if k!='正解']))],ja=['',''])
        out.append(item('%s %s'%(w,re.sub(r'（.*','',head)),'型別ドリル',m))
    return out
