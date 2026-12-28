# 戦略編(Vol.0)のPDF → src0.json。使い方: python3 -I tool/yomi_parse.py 本.pdf 出す所/src0.json 出す所/conf.py
# 組み方(色・大きさ・位置)は共通(STYLE)。大学ごとに違う所は conf.py (CONF={...}) に分ける:
#  chapters={PART番号:章の名前}  example_parts=['7'](1問ずつの形にする章)  rooms={Vol番号:[部屋の名前,本の巻名…]}
#  skip_sections=[入れない節の見出し]  drop_columns=[入れない表の列]  chart_heads=[[名前の列,値の列],…]
#  replace=[(正規表現,置きかえ),…](ほかの巻の中の「PART n」などの言い方)
#  examples=dict(units=[dict(key='I'|'II'|…|'W',t=単元名,title,min,tags={一度だけ使う選択肢:札})]) / False
#  style={STYLE の上書き}(色・大きさが違う本)
# 出したら: tool/chk_yomi.py と tool/chk.py。「要確認」が出たら正解一覧と解説が合っていない。
import sys,re,json,runpy,os
import pymupdf as fitz
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from ulseg import segs
STYLE=dict(accent='4d1323',accent2='4e1424',emph='111111',gold='ad8530',gray='5b5f66',
  grid=('d8d4c8','4d1323'),box=('f6edef','f8ebeb'),quote=('fbf9f6','faf9f5'),mark_bar=('b52f2a',),
  chart_bg='ebe6e2',footer_y=795,
  band=('692133','b52f2a'),        # 帯グラフの色(accent のほか)
  box_title_cols=(),               # 囲みの題の色(accent2・b5302a のほか)
  st_min_z=0,                      # これより小さい字の箱は「大きい数字」でなく囲みにする
  chap_y=80,                       # 章の帯の上端がこれより上(途中の帯がある本は大きくする)
  frame=(),                        # 細い枠だけの囲み(枠を塗りで描く本)。枠の色
  hmerge_once=False,               # 横に結合したセルは左の1つにだけ入れる
  tight_gold=False)                # 章の下の字間をあけた行の「9 0 分」を「90分」に
hexc=lambda c:None if c is None else ''.join('%02x'%int(v*255+1e-6) for v in c)
near=lambda a,bs:a is not None and any(all(abs(int(a[i:i+2],16)-int(b[i:i+2],16))<=1 for i in(0,2,4)) for b in bs)
shex=lambda i:'%06x'%i

# ---------- 文字 ----------
def sp_join(a,b):
    if not a or not b: return ''
    x,y=a[-1],b[0];CJ=r'[\u3040-\u30ff\u3400-\u9fff]'
    if x=='-' and re.match('[a-z]',y): return ''
    if x=='/': return ''
    if ord(x)<0x2500 and ord(y)<0x2500: return ' '
    if (re.match('[A-Za-z]',x) and re.match(CJ,y)) or (re.match(CJ,x) and re.match('[A-Za-z]',y)): return ' '
    return ''
def cat(parts):
    """[(text,bold)…] の行の並び → つないだ segs"""
    out=[]
    for ln in parts:
        ln=[list(s) for s in ln]
        if not ln: continue
        ln[0][0]=ln[0][0].lstrip();ln[-1][0]=ln[-1][0].rstrip()
        ln=[s for s in ln if s[0]]
        if not ln: continue
        if out:
            g=sp_join(out[-1][0],ln[0][0])
            if g: out.append([g,out[-1][1] and ln[0][1]])
        out+=ln
    return out
def md(segs_,bold=True):
    m=[]
    for t,b in segs_:
        b=b and bold
        if m and (m[-1][1]==b or not t.strip()): m[-1][0]+=t
        else: m.append([t,b])
    o=''
    for t,b in m:
        if b and t.strip():
            l=len(t)-len(t.lstrip());r=len(t)-len(t.rstrip())
            o+=t[:l]+'**'+t.strip()+'**'+(t[len(t)-r:] if r else '')
        else: o+=t
    return re.sub(r'[ \t\u3000]+',' ',o).strip()

# ---------- 1ページを読む ----------
def read_lines(pg):
    L=[]
    for b in pg.get_text('dict')['blocks']:
        for l in b.get('lines',[]):
            sp=[s for s in l['spans'] if s['text']]
            if not ''.join(s['text'] for s in sp).strip(): continue
            vis=[s for s in sp if s['text'].strip()]
            main=max(vis,key=lambda s:len(s['text']))
            y=main['origin'][1]
            if y>STYLE['footer_y']: continue
            L.append(dict(x=vis[0]['bbox'][0],x1=vis[-1]['bbox'][2],y=y,z=round(main['size'],1),
              font=vis[0]['font'],col=shex(vis[0]['color']),mcol=shex(main['color']),mfont=main['font'],
              segs=[(s['text'],'Bold' in s['font'] and shex(s['color'])==STYLE['emph']) for s in sp],
              spans=sp))
    return L
def merge_rows(L):
    """同じ高さで続く行(両端そろえで分かれた物)を1つに"""
    L.sort(key=lambda l:(round(l['y']),l['x']));o=[]
    for l in L:
        p=o[-1] if o else None
        if p and abs(p['y']-l['y'])<3 and -2<l['x']-p['x1']<30 and abs(p['z']-l['z'])<1.5:
            p['segs']=p['segs']+[(' ',False)]+l['segs'];p['x1']=l['x1'];p['spans']+=l['spans']
        else: o.append(l)
    return o
def draws(pg):
    R=[];S=[]
    for g in pg.get_drawings():
        r=g['rect'];f=hexc(g.get('fill'));c=hexc(g.get('color'))
        if g['type']=='s':
            if near(c,STYLE['grid']) and len(g['items'])==1 and g['items'][0][0]=='l': S.append(r)
        elif f:
            R.append((f,r))
            if near(f,STYLE['frame']) and [i[0] for i in g['items']]==['re','re'] and r.width>60 and 25<r.height<300 and all(0.3<v<3 for v in (g['items'][0][1].x0-r.x0,g['items'][0][1].y0-r.y0,r.x1-g['items'][0][1].x1,r.y1-g['items'][0][1].y1)):
                if not any(near(c,STYLE['box']) and abs(q.x0-r.x0)<2 and abs(q.y0-r.y0)<2 and abs(q.width-r.width)<2 for c,q in R): R.append(('ffffff',r))
    return R,S
def clusters(S):
    par=list(range(len(S)))
    def f(i):
        while par[i]!=i: par[i]=par[par[i]];i=par[i]
        return i
    for i,a in enumerate(S):
        for j in range(i+1,len(S)):
            b=S[j]
            if a.x0<=b.x1+1 and b.x0<=a.x1+1 and a.y0<=b.y1+1 and b.y0<=a.y1+1: par[f(i)]=f(j)
    G={}
    for i,a in enumerate(S): G.setdefault(f(i),[]).append(a)
    return list(G.values())
def uniq(v):
    o=[]
    for x in sorted(v):
        if not o or x-o[-1]>2: o.append(x)
    return o
def table(cl,R,L):
    V=[s for s in cl if s.width<1];H=[s for s in cl if s.height<1]
    xs=uniq(s.x0 for s in V);ys=uniq(s.y0 for s in H)
    if len(xs)<3 or len(ys)<2: return None
    nr,nc=len(ys)-1,len(xs)-1;par={(i,j):(i,j) for i in range(nr) for j in range(nc)}
    def f(a):
        while par[a]!=a: a=par[a]
        return a
    for i in range(nr):
        for j in range(nc):
            my=(ys[i]+ys[i+1])/2;mx=(xs[j]+xs[j+1])/2
            if j+1<nc and not any(abs(s.x0-xs[j+1])<2 and s.y0-1<=my<=s.y1+1 for s in V): par[f((i,j+1))]=f((i,j))
            if i+1<nr and not any(abs(s.y0-ys[i+1])<2 and s.x0-1<=mx<=s.x1+1 for s in H): par[f((i+1,j))]=f((i,j))
    box=fitz.Rect(xs[0],ys[0],xs[-1],ys[-1])
    cells={}
    spans=[]
    for b in L:
        for s in b['spans']:
            cx=(s['bbox'][0]+s['bbox'][2])/2;cy=s['origin'][1]-s['size']*.35
            if box.x0<cx<box.x1 and box.y0<cy<box.y1: spans.append((cx,cy,s))
    for cx,cy,s in spans:
        j=max(k for k in range(nc) if xs[k]<=cx);i=max(k for k in range(nr) if ys[k]<=cy)
        cells.setdefault(f((i,j)),[]).append(s)
    def text(ss):
        rows=[]
        for s in sorted(ss,key=lambda s:s['origin'][1]):
            if rows and s['origin'][1]-rows[-1][0]<4: rows[-1][1].append(s)
            else: rows.append((s['origin'][1],[s]))
        return cat([[(s['text'],'Bold' in s['font'] and shex(s['color'])==STYLE['emph']) for s in sorted(r,key=lambda s:s['bbox'][0])] for _,r in rows])
    M=[[[] if STYLE['hmerge_once'] and j and f((i,j))==f((i,j-1)) else text(cells.get(f((i,j)),[])) for j in range(nc)] for i in range(nr)]
    head=0
    for i in range(nr):
        my=(ys[i]+ys[i+1])/2;mx=(xs[0]+xs[1])/2
        if any(near(c,[STYLE['accent']]) and r.y0<my<r.y1 and r.x0<mx<r.x1 and 8<r.height<45 for c,r in R): head=i+1
        else: break
    return dict(t='tb',y=box.y0,rect=box,head=M[:head],rows=M[head:])

def blocks_of_lines(L,R,inbox=False):
    """表・囲み以外の行 → 見出し・段落・箇条書き・注"""
    L=merge_rows(L)
    marks=[l for l in L if l['z']<8 and l['col']=='ffffff' and re.fullmatch(r'\d{1,2}',md(l['segs'],False))]
    L=[l for l in L if l not in marks]
    for m in marks:
        c=[l for l in L if l['x']>m['x'] and -6<l['y']-m['y']<6]
        if c: min(c,key=lambda l:l['x'])['ol']=1
    out=[];cur=None
    L.sort(key=lambda l:(l['y'],l['x']))
    for l in L:
        t=md(l['segs'],False);z=l['z'];col=l['col'];kind=None;segs_=l['segs']
        if re.match(r'\s*(?:—\s|□)',t+' ') and (col==STYLE['gold'] or t.startswith('□') or col=='1f1f1f'):
            kind='ul';tx=None
            sp=[s for s in l['spans']];k=next(i for i,s in enumerate(sp) if s['text'].strip())
            first=sp[k]['text'].lstrip()[1:]
            segs_=[(first,False)]+[(s['text'],'Bold' in s['font'] and shex(s['color'])==STYLE['emph']) for s in sp[k+1:]]
            rest=[s for s in sp[k:] if s['text'].strip(' —□')]
            tx=rest[0]['bbox'][0] if rest else l['x']+14
        elif l.get('ol'): kind='ol';tx=l['x']
        elif 'Bold' in l['font'] and col in(STYLE['accent2'],STYLE['gold'],'b5302a') and (z>=9) and all('Bold' in v['font'] for v in l['spans'] if v['text'].strip()): kind='h' if z>=11 else 's'
        elif col==STYLE['gray']: kind='n'
        else: kind='p'
        if kind in('ul','ol'):
            cur=dict(t=kind,y=l['y'],ly=l['y'],z=z,tx=tx,parts=[segs_]);out.append(cur);continue
        if cur and l['y']-cur['ly']<max(z,cur['z'])*2.05 and abs(z-cur['z'])<.7:
            if cur['t'] in('ul','ol') and l['x']>cur['tx']-6 and kind=='p': cur['parts'].append(segs_);cur['ly']=l['y'];continue
            if cur['t']=='n' and kind=='p' and abs(z-cur['z'])<.2 and abs(l['x']-cur['x'])<14: cur['parts'].append(segs_);cur['ly']=l['y'];continue
            if cur['t']==kind and kind in('p','n') and abs(l['x']-cur['x'])<14: cur['parts'].append(segs_);cur['ly']=l['y'];continue
            if cur['t']==kind and kind in('h','s') and l['y']-cur['ly']<z*1.7: cur['parts'].append(segs_);cur['ly']=l['y'];continue
        cur=dict(t=kind,y=l['y'],ly=l['y'],z=z,x=l['x'],tx=l['x'],col=col,parts=[segs_]);out.append(cur)
    for b in out: b['segs']=cat(b.pop('parts'))
    return out

def columns(L,R):
    RM=[l for l in L if l['x']>250 and l['segs'][0][0].strip().startswith('—')]
    if not RM: return blocks_of_lines(L,R)
    rx=min(l['x'] for l in RM);top=min(l['y'] for l in RM)-3
    # 2段組みの下の端: 右の最後の印から、行間があくまで
    end=max(l['y'] for l in RM)
    for y in sorted(l['y'] for l in L):
        if end<y<=end+19: end=y
    end+=1
    zone=[l for l in L if top<=l['y']<end]
    left=blocks_of_lines([l for l in zone if l['x']<rx-2],R);right=blocks_of_lines([l for l in zone if l['x']>=rx-2],R)
    for i,b in enumerate(right): b['y']=max([x['y'] for x in left],default=top)+.001*(i+1)
    return blocks_of_lines([l for l in L if l['y']<top],R)+left+right+blocks_of_lines([l for l in L if l['y']>=end],R)

def read_page(d,n):
    pg=d[n-1];R,S=draws(pg);L=read_lines(pg);out=[];used=[]
    def inside(l,r): cx=(l['x']+l['x1'])/2;cy=l['y']-l['z']*.35;return r.x0<cx<r.x1 and r.y0<cy<r.y1
    # 章の帯
    for c,r in R:
        if near(c,[STYLE['accent']]) and r.width>400 and 35<r.height<100 and r.y0<STYLE['chap_y']:
            I=[l for l in L if inside(l,r)]
            lab=re.sub(r'\s','',''.join(md(l['segs'],False) for l in I if l['z']<9))
            if r.y0>=80 and not lab.startswith('PART'): continue
            title=md(cat([l['segs'] for l in I if l['z']>=12]),False)
            out.append(dict(t='chapter',y=r.y0,label=lab,title=title));used+=I
    # 表
    for cl in clusters(S):
        tb=table(cl,R,L)
        if tb:
            out.append(tb);used+=[l for l in L if inside(l,tb['rect']) or (tb['rect'].x0<l['x']<tb['rect'].x1 and tb['rect'].y0<l['y']-3<tb['rect'].y1)]
    L=[l for l in L if l not in used];used=[]
    # 大きい数字の箱
    st=sorted([r for c,r in R if near(c,STYLE['box']) and 60<r.width<300 and 30<r.height<100],key=lambda r:(round(r.y0),r.x0))
    rows={}
    for r in st:
        I=sorted([l for l in L if inside(l,r)],key=lambda l:(l['y'],l['x']))
        if not I: continue
        used+=I
        if max(s['size'] for s in I[0]['spans'])<STYLE['st_min_z']:
            out.append(dict(t='box',y=r.y0+r.x0*.001,title=md(I[0]['segs'],False),b=blocks_of_lines(I[1:],R,True),quote=False,lines=I));continue
        rows.setdefault(round(r.y0),[]).append([md(I[0]['segs'],False),md(cat([l['segs'] for l in I[1:]]),False)])
    out+=[dict(t='st',y=y,v=v) for y,v in rows.items()]
    # 横棒グラフ → 行(名前, 値)
    bars=sorted([r for c,r in R if near(c,[STYLE['chart_bg']]) and r.width>100 and r.height<20],key=lambda r:r.y0)
    if bars:
        v=[]
        for r in bars:
            I=[l for l in L if r.y0-3<l['y']-l['z']*.35<r.y1+3]
            a=md(cat([l['segs'] for l in I if l['x']<r.x0]),False);b=md(cat([l['segs'] for l in I if l['x']>r.x1-2]),False)
            v.append([a,b]);used+=I
        out.append(dict(t='chart',y=bars[0].y0,v=v))
    L=[l for l in L if l not in used];used=[]
    # 色を並べた帯グラフ(同じ数字が表にある)は、下の目盛りごと読まない
    band={}
    for c,r in R:
        if 30<r.height<60 and 20<r.width<250 and (near(c,[STYLE['accent']]) or near(c,STYLE['band'])): band.setdefault((round(r.y0),round(r.y1)),[]).append(r)
    for (y0,y1),v in band.items():
        if len(v)>=4: L=[l for l in L if not (y0<l['y']<y1+22)]
    # 囲み
    for c,r in R:
        q=near(c,STYLE['quote'])
        if (near(c,STYLE['box']) or q) and r.width>400 and r.height>25:
            I=[l for l in L if inside(l,r)]
            if not I: continue
            used+=I;B=blocks_of_lines(I,R,True);title=''
            if B and B[0]['t'] in('h','s') or (B and not q and B[0]['t']=='p' and B[0].get('col') in(STYLE['accent2'],'b5302a',*STYLE['box_title_cols'])): title=md(B.pop(0)['segs'],False)
            out.append(dict(t='box',y=r.y0,title=title,b=B,quote=q,lines=I))
    L=[l for l in L if l not in used]
    out+=columns(L,R)
    out.sort(key=lambda b:b['y']-(8 if b['t']=='tb' else 0))
    for b in out: b['page']=n
    return out

def read_book(d):
    """章ごとのまとまり。ページをまたぐ表・段落はつなぐ"""
    ch=[];cur=None
    for n in range(1,len(d)+1):
        first=True
        for b in read_page(d,n):
            if b['t']=='chapter':
                m=re.match(r'PART(\d+)(—.*)?',b['label']);kind='ans' if m and 'ANSWERS' in b['label'] else 'ch'
                cur=dict(no=m.group(1) if m else '?',kind=kind,title=b['title'],b=[],page=n);ch.append(cur);first=False;continue
            if not cur: continue
            B=cur['b'];p=B[-1] if B else None
            if first and p and p['page']==n-1:
                if b['t']=='tb' and p['t']=='tb' and b['head']==p['head'] and b['head']: p['rows']+=b['rows'];p['page']=n;first=False;continue
                if b['t']=='tb' and p['t']=='tb' and not b['head'] and b['rows'] and len(b['rows'][0])==len((p['rows'] or p['head'])[0]): p['rows']+=b['rows'];p['page']=n;first=False;continue
                if b['t']=='p' and p['t'] in('p','ul','ol') and p['segs'] and not re.search(r'[。）)」.？?!！”"]\s*$',p['segs'][-1][0]):
                    p['segs']=cat([p['segs'],b['segs']]);p['page']=n;first=False;continue
                if b['t']=='box' and p['t']=='box' and not b['title'] and b['quote']==p['quote']:
                    a,c=p['b'][-1],b['b'][0]
                    if a['t']=='p' and c['t']=='p' and not re.search(r'[。」）？！]$',a['segs'][-1][0].strip()): a['segs']=cat([a['segs'],c['segs']]);b['b']=b['b'][1:]
                    p['b']+=b['b'];p['lines']+=b['lines'];p['page']=n;first=False;continue
            first=False;B.append(b)
    return ch

# ---------- 紙の本の言い方 ----------
def paper(t,C):
    for a,b in C.get('replace',[]): t=re.sub(a,b,t)          # 大学ごと(先に)
    R=dict({'0':['出題分析','出題分析・戦略編']},**C['rooms'])
    t=re.sub(r'（\s*p\.\s*\d+\s*〜?\s*）','',t)
    def room(m):
        return '「%s」の部屋'%R[m.group(1)][0]
    names='|'.join(sorted({re.escape(x) for v in R.values() for x in v[1:]},key=len,reverse=True))
    def rng(m):
        a,b=R[m.group(1)][0],R[m.group(2)][0]
        return '「%s」の部屋'%a if a==b else '「%s」〜「%s」の部屋'%(a,b)
    t=re.sub(r'Vol\.(\d)〜(?:Vol\.)?(\d)',rng,t)
    t=re.sub(r'Vol\.(\d)((?:・\d)+)',lambda m:''.join('「%s」'%R[x][0] for x in re.findall(r'\d',m.group(0)))+'の部屋',t)
    t=re.sub(r'Vol\.(\d)(?:\s*(?:%s))?'%names,room,t)
    t=re.sub(r'(の部屋) ?「PART \d(?:-[A-Z])? ',r'\1「',t)
    def part(m): return '「%s」の章'%C['chapters'][m.group(1)]
    t=re.sub(r'PART ?(\d+)(?![\d-])',part,t)
    t=t.replace('本シリーズ','このシリーズ').replace('本書','この講座')
    t=re.sub(r'の部屋 (?=[「ぁ-んァ-ヶ一-龠])','の部屋',t);t=re.sub(r'の章 (?=[ぁ-んァ-ヶ一-龠])','の章',t)
    return re.sub(r'(?<=[ぁ-んァ-ヶ一-龠。、：（）]) (?=「[^」]*」の(部屋|章))','',t)

# ---------- 読む章 ----------
def to_yomi(B,C):
    T=lambda s,b=True:paper(md(s,b),C)
    y=[];skip=False
    for b in B:
        if b['t']=='chart': head=C['chart_heads'][C.setdefault('_c',[0])[0]];C['_c'][0]+=1
        k=b['t']
        if k in('h','s'):
            title=md(b['segs'],False)
            if k=='h' or any(x in title for x in C.get('skip_sections',[])): skip=any(x in title for x in C.get('skip_sections',[]))
            if not skip: y.append({k:paper(title,C)})
            continue
        if skip: continue
        if k in('p','n'):
            t=T(b['segs'],k=='p')
            if STYLE['tight_gold'] and b.get('col')==STYLE['gold'] and re.search(r'\d [\d年月問分択マ]|I I',t):
                t=re.sub(r'(?<=\d) (?=[\d,])|(?<=,) (?=\d)','',t);t=re.sub(r'(?<=\d) / (?=\d)','/',t)
                t=re.sub(r'\b(I+) - (?=[AB])',r'\1-',t);t=re.sub(r'(?<=I) I (?=I?-)','I',t);t=re.sub(r'(?<=\d) (?=％)','',t)
                t=re.sub(r'\bI (?=I{1,2}-)','I',t)
                t=re.sub(r'(?<=\d) (?=[年月日問分択回巻語段]|マーク)','',t).replace(' ・','・')
            y.append({k:t})
        elif k in('ul','ol'):
            if y and k in y[-1]: y[-1][k].append(T(b['segs']))
            else: y.append({k:[T(b['segs'])]})
        elif k=='st': y.append({'st':[[paper(a,C),paper(c,C)] for a,c in b['v']]})
        elif k=='chart': y.append({'tb':{'h':head,'r':[[paper(a,C),paper(c,C)] for a,c in b['v']]}})
        elif k=='box': y.append({'box':paper(b['title'],C),'b':to_yomi(b['b'],C)})
        elif k=='tb':
            if not b['head'] and not b['rows']: continue
            h=[md(c,False) for c in (b['head'][-1] if b['head'] else b['rows'][0])]
            keep=[i for i,c in enumerate(h) if c not in C.get('drop_columns',[]) and not all(re.fullmatch(r'Vol\.[\d〜]+',md(r[i],False)) for r in (b['rows'] or [[[('x',False)]]*len(h)]))]
            rows=[[T(r[i]) for i in keep] for r in (b['rows'] if b['head'] else b['rows'][1:])]
            y.append({'tb':{'h':[paper(h[i],C) for i in keep],'r':rows}})
        if y and 'p' in y[-1] and not y[-1]['p']: y.pop()
    return y

def main():
    pdf,out,conf=sys.argv[1:4]
    C=runpy.run_path(conf)['CONF']
    STYLE.update(C.get('style',{}))
    d=fitz.open(pdf);ch=read_book(d);U=[];n=0
    for c in ch:
        if c['no'] in C['example_parts'] or c['no'] not in C['chapters']: continue
        n+=1;name=C['chapters'][c['no']]
        U.append({'t':name,'part':'戦略編','items':[{'id':'Y%02d'%n,'t':name,'lv':'読む','m':{'eigo':1,'y':to_yomi(c['b'],C)}}]})
    if C.get('examples'):
        from yomi_rei import examples
        U+=examples(d,ch,C)
    if C.get('post'): U=C['post'](U)      # 本ごとの手直し
    json.dump(U,open(out,'w'),ensure_ascii=False,indent=1)
    print('章',n,'例題の単元',len(U)-n)
if __name__=='__main__':
    sys.modules['yomi_parse']=sys.modules['__main__']; main()
