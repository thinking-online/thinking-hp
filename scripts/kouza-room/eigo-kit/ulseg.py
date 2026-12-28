import pymupdf as fitz
def segs(d,pn,pages={}):
    if (id(d),pn) in pages:return pages[(id(d),pn)]
    pg=d[pn-1];S=[];ch=[]
    for g in pg.get_drawings():
        for it in g['items']:
            if it[0]=='l' and abs(it[1].y-it[2].y)<.5: S.append((min(it[1].x,it[2].x),max(it[1].x,it[2].x),it[1].y))
            elif it[0]=='re' and it[1].height<1.6 and it[1].width>4: S.append((it[1].x0,it[1].x1,it[1].y0))
    for b in pg.get_text('rawdict')['blocks']:
        for l in b.get('lines',[]):
            for s in l['spans']:
                for c in s['chars']: ch.append((c['origin'][1],c['bbox'][0],c['bbox'][2],c['c']))
    out=[]
    for a,b,y in S:
        if b-a>480: continue
        t=sorted([c for c in ch if -1<y-c[0]<4.5 and (c[1]+c[2])/2>a-.3 and (c[1]+c[2])/2<b+.3],key=lambda c:c[1])
        s=''.join(c[3] for c in t).strip()
        if s: out.append((round(y,1),a,s))
    out.sort();pages[(id(d),pn)]=out;return out
