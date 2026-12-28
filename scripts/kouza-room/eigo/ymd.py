# 読む章を文字に：ymd.py src.json 出す所
import json,sys
o=[]
def w(L,d=''):
    for b in L:
        for k in('h','s','p','n'):
            if k in b: o.append(d+{'h':'## ','s':'### ','p':'','n':'注：'}[k]+b[k])
        for k in('ul','ol'):
            if k in b: o.extend(d+'- '+x for x in b[k])
        if 'st' in b: o.append(d+' ｜ '.join(x[0]+' '+x[1] for x in b['st']))
        if 'tb' in b: o.append(d+'表 '+' | '.join(b['tb']['h']));o.extend(d+'  '+' | '.join(r) for r in b['tb']['r'])
        if 'b' in b: o.append(d+'〔囲み〕'+b.get('box',''));w(b['b'],d+'  ')
for u in json.load(open(sys.argv[1])):
    for i in u['items']:
        if 'y' in i['m']: o.append('\n# %s %s'%(i['id'],u['t']));w(i['m']['y'])
open(sys.argv[2],'w').write('\n'.join(o));print(sys.argv[2],sum(map(len,o)))
