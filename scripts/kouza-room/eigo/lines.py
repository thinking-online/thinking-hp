import pymupdf as fitz,json,sys
v=sys.argv[1];d=fitz.open(f'{v}');out=[]
for pn,pg in enumerate(d,1):
    L=[]
    for b in pg.get_text('dict')['blocks']:
        for l in b.get('lines',[]):
            sp=[s for s in l['spans'] if s['text'].strip()]
            if not sp: continue
            m=max(sp,key=lambda s:len(s['text']))
            t=''.join(('\x01'+s['text'].strip()+'\x02') if s['size']<7 and 'Bold' in s['font'] and 'Lib' not in s['font'] else s['text'] for s in l['spans']).replace('\u3000',' ')
            L.append(dict(p=pn,x=round(l['bbox'][0],1),x1=round(l['bbox'][2],1),y=round(m['origin'][1],1),z=round(m['size'],1),b=int('Bold' in sp[0]['font']),f='L' if 'Liberation' in sp[0]['font'] else 'N',t=t))
    L=[l for l in L if l['y']<795];L.sort(key=lambda l:l['y']);r=[]
    for l in L:
        if r and abs(r[-1][0]['y']-l['y'])<3.2: r[-1].append(l)
        else: r.append([l])
    out+=[sorted(x,key=lambda l:l['x']) for x in r]
json.dump(out,open(f'{sys.argv[2]}','w'),ensure_ascii=False);print(len(out))
