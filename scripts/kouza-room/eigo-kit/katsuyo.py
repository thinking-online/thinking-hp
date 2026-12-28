# 単語カードの「言い換え」に活用形が入っている物を、注に移す：katsuyo.py src1.json
import json,sys,re
f=sys.argv[1];d=json.load(open(f));n=0
for u in d['units']:
    for l in u['L']:
        v=l['m'].get('v')
        for s in (v or {}).get('s',[]):
            y=s.get('y') or ''
            if len(re.findall(' [−–] ',y))>=2:
                del s['y'];n+=1;v['x']='活用：'+y+('<br>'+v['x'] if v.get('x') else '')
json.dump(d,open(f,'w'),ensure_ascii=False);print('活用を注へ',n)
