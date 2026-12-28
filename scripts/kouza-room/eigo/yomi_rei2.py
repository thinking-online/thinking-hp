# 例題の章 → 1問ずつ解く形の部品(関西大・立命館の Vol.0 用。本ごとの形は 部屋/v0/rei.py)
import re,sys
import yomi_parse as Y, pymupdf as fitz
from ulseg import segs
def load(C,pdf,no):
    d=fitz.open(pdf);return d,next(c for c in Y.read_book(d) if c['no']==no)
def flat(B):
    for b in B:
        if b['t']=='box':
            yield dict(t='boxhead',title=Y.md(b['title'],False) if isinstance(b['title'],list) else b['title'],page=b.get('page'))
            yield from flat(b['b'])
        else: yield b
def T(b): return Y.md(b['segs'],False) if 'segs' in b else b.get('title','')
def sections(B,pat):
    out=[];cur=None
    for b in flat(B):
        if b['t']=='h' and re.match(pat,T(b)): cur=[];out.append(cur);continue
        if cur is not None: cur.append(b)
    return out
def join(parts):
    o=''
    for p in parts:
        p=p.strip()
        if not p: continue
        o+=(Y.sp_join(o,p) if o else '')+p
    return re.sub(r'\s+',' ',o.replace('\xa0',' ')).strip()
def paras(s): return [x.strip() for x in re.split(r'(?=\[\d\])',s) if x.strip()]
def under(d,page,text,n,first,last):
    """PDF の下線から語句を取り、⟦n|…⟧ にする(first…last が下線の語句であることを線で確かめる)"""
    U=' '.join(u[2] for u in sorted(segs(d,page),key=lambda u:(u[0],u[1])))
    assert first in U and last in U,(first,last,U)
    i=text.index(first);j=text.index(last,i)+len(last)
    return text[:i]+'⟦%s|%s⟧'%(n,text[i:j])+text[j:]
def step(b):
    """番号つきの手順 → [見出し, 文]"""
    s=Y.md(b['segs']);m=re.match(r'\*\*(.*?)\*\*(.*)$',s)
    if m and m.group(2).strip(): return [m.group(1).strip().rstrip('。'),m.group(2).replace('**','').strip()]
    return ['解き方',s.replace('**','')]
