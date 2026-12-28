# 「流れ」の左の見出しが数字だけの時、右の文の段落の番号を左へ移す。使い方：nagare.py src1.json
import json,sys,re
f=sys.argv[1];S=json.load(open(f));n=0;ng=[]
for u in S['units']:
    for it in u['L']:
        for r in it['m'].get('fl') or []:
            if isinstance(r,list) and re.match(r'\d+$',r[0]):
                m=re.search(r'第[\d〜・]+段落',r[1])
                if m: r[1]=re.sub(r'[（(]?'+re.escape(m[0])+r'[）)]?[：:]?\s*','',r[1],count=1).strip();r[0]=m[0];n+=1
                else: ng.append((it['id'],r[0]))
json.dump(S,open(f,'w'),ensure_ascii=False,indent=1);print('流れ',n,'数字のまま',len(ng),ng[:5])
