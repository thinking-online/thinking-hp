import re,sys,html,os,json
s=open('free_doc.html').read()
body=s.split('<hr>',1)[1]
# tokens
toks=re.findall(r'<(h2|h3|p|li|pre|blockquote)[^>]*>(.*?)</\1>',body,re.S)
runs=[];cur=0;curstart=None;maxrun=(0,'')
total=0
imgs=[]
def plain(x): return html.unescape(re.sub(r'<[^>]+>','',x)).strip()
i=0
# Walk sequentially with breakers: image marker p, pre, blockquote, URL-only p (card)
pos=0
items=[]
for m in re.finditer(r'<blockquote>.*?</blockquote>|<pre>.*?</pre>|<(h2|h3|p|li)[^>]*>(.*?)</\1>',body,re.S):
    t=m.group(0)
    if t.startswith('<blockquote'): items.append(('Q',plain(t)));continue
    if t.startswith('<pre'): items.append(('C',plain(t)));continue
    txt=plain(m.group(2))
    if '【画像:' in txt:
        f=re.search(r'【画像: (\S+?\.png)】',txt).group(1); imgs.append(f)
        items.append(('I',f) if not f.startswith('M01') else ('T0',txt));continue
    if txt.startswith('［目次'): items.append(('T0',txt));continue
    if re.fullmatch(r'https?://\S+',txt): items.append(('L',txt));continue
    items.append(('T',txt))
for k,t in items:
    if k in('T','Q','C'): total+=len(re.sub(r'\s','',t))
    if k=='T':
        cur+=len(re.sub(r'\s','',t))
        if curstart is None: curstart=t[:30]
        if cur>maxrun[0]: maxrun=(cur,curstart)
    elif k in('I','Q','C','L'):
        if cur: runs.append((cur,curstart))
        cur=0;curstart=None
if cur: runs.append((cur,curstart))
runs.sort(reverse=True)
urls={'2026':'n98503d135585','2025':'nad62c2d18c33','2024':'n22ae07e50d02','2023':'nad4680ceb0c8','2022':'ne6561a2b1704'}
links={}
for y,u in urls.items():
    pos=[]
    for m in re.finditer(u,body):
        # section
        h=[x for x in re.finditer(r'<h2>(.*?)</h2>',body[:m.start()])]
        pos.append(plain(h[-1].group(1))[:22] if h else '冒頭')
    links[y]=pos
forb=['円','定価','最高','日本一','No.1','No１','業界初','唯一無二','解いた','AI が作','AIで','ChatGPT','Claude','生成した','自動で作','Z会','駿台','東進','代ゼミ','旺文社','教学社','劣','ひどい','偽']
fb={w:[plain(body)[max(0,m.start()-15):m.end()+15] for m in re.finditer(re.escape(w),plain(body))] for w in forb}
fb={k:v for k,v in fb.items() if v}
fen=re.findall(r'[0-9０-９〜]+ふん',plain(body))
print(json.dumps(dict(total=total,maxrun=maxrun,top5=runs[:6],imgs=len(imgs),imgs_list=imgs,links={k:(len(v),v) for k,v in links.items()},forbidden=fb,fen=fen),ensure_ascii=False,indent=1))

# ---- 追加の確認（1回目の採点のあと）
import unicodedata
def w(sline): return sum(2 if unicodedata.east_asian_width(ch) in 'WFA' else 1 for ch in sline)
pre=[plain(m) for m in re.findall(r'<pre>(.*?)</pre>',body,re.S)]
wide=[(l,w(l)) for p in pre for l in p.split('\n') if w(l)>32]
print('CODE_LINES_OVER_32', wide)
print('CODE_MAXW', max(w(l) for p in pre for l in p.split('\n')))
P=plain(re.sub(r'<p style="background:#fff3c4">.*?</p>','',body))
for ph in ['5年で最長','整序5問','71問','5年で最多','約4,200語']:
    print('COUNT',ph,P.count(ph))
secs=re.split(r'<h2>',body)
for sct in secs[1:]:
    t=plain(sct); n=t.count('THINKING の推定')
    if n>1: print('SUISOKU>1', t[:20], n)
print('RAW_URL_IN_TEXT', [u for u in re.findall(r'(?<![="])https?://[^\s<"]+',re.sub(r'<p>https?://[^<]+</p>','',body))])
