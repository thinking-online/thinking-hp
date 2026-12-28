# PDF → 行（位置・大きさ・太字・色）。使い方：python3 lines.py 元.pdf 出す所/lines.json
import pymupdf as fitz,json,sys
d=fitz.open(sys.argv[1]);out=[]
for pn,pg in enumerate(d,1):
    L=[]
    for b in pg.get_text('dict')['blocks']:
        for l in b.get('lines',[]):
            sp=[s for s in l['spans'] if s['text'].strip()]
            if not sp: continue
            m=max(sp,key=lambda s:len(s['text']))
            L.append(dict(p=pn,x=round(l['bbox'][0],1),x1=round(l['bbox'][2],1),y=round(m['origin'][1],1),z=round(m['size'],1),b=int('Bold' in sp[0]['font']),c='%06x'%sp[0]['color'],s='S' if 'Serif' in m['font'] else 'G',it=any(s['flags']&2 for s in sp),t=''.join(s['text'] for s in l['spans']).replace('\u3000',' '),bold=[s['text'] for s in sp if 'Bold' in s['font']]))
    L.sort(key=lambda l:l['y']);r=[]
    for l in L:
        if r and abs(r[-1][0]['y']-l['y'])<3.2: r[-1].append(l)
        else: r.append([l])
    for row in r: out+=sorted(row,key=lambda l:l['x'])
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False);print(len(d),'ページ',len(out),'行')
