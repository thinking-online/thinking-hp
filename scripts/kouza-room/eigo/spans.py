import warnings;warnings.simplefilter('ignore')
import pymupdf as fitz,json,sys
d=fitz.open(sys.argv[1]);out=[]
for pn,pg in enumerate(d,1):
    for b in pg.get_text('dict')['blocks']:
        for l in b.get('lines',[]):
            for s in l['spans']:
                if s['text'].strip(): out.append(dict(p=pn,x=round(s['bbox'][0],1),x1=round(s['bbox'][2],1),y=round(s['origin'][1],1),z=round(s['size'],1),b=int('Bold' in s['font']),c='%06x'%s['color'],t=s['text']))
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False);print(len(out))
