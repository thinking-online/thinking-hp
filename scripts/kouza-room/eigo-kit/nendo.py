# 単語カードの「出題：◯年度」を、その年度の徹底解説に語が出てくる物だけ残す。使い方：nendo.py 部屋 学部
import json,re,sys
r,d=sys.argv[1:3];f=f'w/{r}/src0.json';S=json.load(open(f))
T={y:re.sub(r'\s+',' ',re.sub(r'-\n\s*','',open(f'kais/{d}/{y}.txt').read())).lower().replace('’',"'") for y in range(2022,2027)}
k=g=0
for U in S['units']:
    for it in U['L']:
        v=it['m'].get('v')
        if not v or not v.get('x'): continue
        m=re.match(r'出題：([\d・]+)年度(?:。|／|\s)*',v['x'])
        if not m: continue
        w=re.sub(r'[（(].*?[)）]','',v['w']).lower().replace('’',"'")
        ws=[x for x in re.findall(r"[a-z']+",w) if x not in('a','b','one',"one's",'to','do','the','of','someone','doing','sb','be')]
        ys=[y for y in m[1].split('・') if all(re.search(r'\b'+re.escape(x[:max(3,len(x)-2)] if len(x)>4 else x),T[int(y)]) for x in ws)]
        k+=len(ys);g+=len(m[1].split('・'))-len(ys);rest=v['x'][m.end():]
        x=('出題：'+'・'.join(ys)+'年度'+('。' if rest else '') if ys else '')+rest
        if x: v['x']=x
        else: del v['x']
json.dump(S,open(f,'w'),ensure_ascii=False,indent=1);print('残した',k,'外した',g)
