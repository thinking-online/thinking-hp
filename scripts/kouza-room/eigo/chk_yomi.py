# 使い方：chk_yomi.py src.json 本の文字.txt … 形・本に無い文や数字・紙の本の言い方
import json,re,sys
U=json.load(open(sys.argv[1]));B=open(sys.argv[2]).read();sq=lambda t:re.sub(r'[\s\u3000—＿_]+','',t.replace('**',''));BT=sq(B);bad=[];n=0;ch=0
OKW='この講座|このシリーズ|の部屋|の章'
def text(i,t,k):
    global ch;ch+=len(t)
    if not str(t).strip(): return
    if t.count('**')%2: bad.append((i,k,'太字の印',t[:40]))
    for x in re.findall('.{0,12}(?:本書|本シリーズ|PART ?\\d|Vol\\.|p\\.\\d|ページ|[\x00-\x08]|\ufffd).{0,12}',t): bad.append((i,k,'紙の本の言い方',x))
    for part in re.split(r'「[^「」]*」(?:の部屋|の章)|この講座|このシリーズ|\*\*|\n',t):
        for s in re.split('(?<=[。！？])',part):
            s=sq(s)
            if len(s)>3 and s not in BT:
                # 折り返しで分かれた表の中など：10字ずつで見る
                g=[s[a:a+8] for a in range(0,max(1,len(s)-7),4)];m=[x for x in g if x not in BT]
                if len(m)>max(1,len(g)*.34): bad.append((i,k,'本に無い',s[:60]))
    for d in re.findall(r'\d[\d,.]*\d|\d',t):
        if d not in B: bad.append((i,k,'本に無い数字',d,t[:40]))
def walk(i,L):
    global n
    for b in L:
        n+=1;k=next((x for x in('h','s','p','n','ul','ol','st','tb','b') if x in b),None)
        if not k: bad.append((i,'形',str(b)[:60]));continue
        if k in 'hspn': text(i,b[k],k)
        elif k in('ul','ol'): [text(i,t,k) for t in b[k]]
        elif k=='st': [text(i,t,k) for x in b[k] for t in x]
        elif k=='tb':
            h=b['tb']['h']
            for r in b['tb']['r']:
                if len(r)!=len(h): bad.append((i,'表の列',len(h),r[:2]))
                if not r[0]: bad.append((i,'表の1列目が空',r[:3]))
                [text(i,t,k) for t in r]
            [text(i,t,'th') for t in h]
        else: text(i,b.get('box',''),'box');walk(i,b['b'])
y=0
for u in U:
    if len(u['t'])>20: bad.append((u['t'],'名前が長い'))
    for it in u['items']:
        if 'y' in it['m']:
            y+=1;walk(it['id'],it['m']['y'])
            if len(u['items'])!=1: bad.append((it['id'],'1章に1つだけ'))
print('章',len(U),'読む章',y,'まとまり',n,'文字',ch);print('気になる所',len(bad));[print(' ',*b) for b in bad[:60]]
