import re
CJ='\u3040-\u30ff\u3400-\u9fff'
def jn(ts):
    o=''
    for t in ts:
        t=t.strip()
        if not o: o=t;continue
        a,b=o[-1],t[0]
        if a=='-' and re.match('[a-z]',b): o+=t
        elif ord(a)<0x2500 and ord(b)<0x2500: o+=' '+t   # 英語どうし
        elif (re.match('[A-Za-z]',a) and re.match('['+CJ+']',b)) or (re.match('['+CJ+']',a) and re.match('[A-Za-z]',b)): o+=' '+t
        else: o+=t
    return re.sub(r'\s+',' ',o).strip()
