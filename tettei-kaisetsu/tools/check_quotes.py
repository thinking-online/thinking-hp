"""引用の照合：parts の英語の引用（根拠・下線部・骨組み）が、冊子の文字読み取りにあるかを機械で確かめる。
使い方: python3 tools/check_quotes.py <年度フォルダ> <冊子の文字 ocr.txt> [...]
  冊子が画像だけの時は、300dpi にして tesseract（-l eng --psm 6）で文字にしてから渡す。
  「不一致候補」は、読み取りの誤り・ページのつなぎ目のことも多い。候補だけを冊子の画像で確かめる。
"""
import sys,re,runpy,difflib,glob
D,ocrs=sys.argv[1],sys.argv[2:]
n=lambda s:re.findall(r"[a-z0-9]+",re.sub(r'-\n','',s).lower().replace('’',"").replace("'",""))
ocr=n(' '.join(open(f).read() for f in ocrs)); S=' '.join(ocr)
sys.path.insert(0, D + '/content/parts')
def walk(o,p=''):
    if isinstance(o,dict):
        for k,v in o.items(): yield from walk(v,p+'/'+str(k))
    elif isinstance(o,(list,tuple)):
        for i,v in enumerate(o): yield from walk(v,p+f'[{i}]')
    elif isinstance(o,str): yield p,o
for f in sorted(glob.glob(D+'/content/parts/part*.py')):
    P=runpy.run_path(f).get('PART'); c=0;bad=0
    if P is None: print(f[-8:],'PART がまだ無い（書きかけ）ので飛ばした'); continue
    for p,s in walk(P):
        if re.search(r'/(evidence\[\d+\]/en|underline\[\d+\]/text|parse\[\d+\]/en)$',p) and '/examples' not in p:
            for seg in re.split(r'…|\.\.\.|／|\( ?[A-Za-z] ?\)|[ぁ-んァ-ヶ一-龥。、（）「」]+',re.sub(r'\*\*|__|\[\[|\]\]','',s)):
                w=n(seg)
                if len(w)<3: continue
                c+=1; q=' '.join(w)
                if q in S: continue
                # 近い所
                best=0
                L=len(w); W=set(w)
                for i in range(0,len(ocr)-L+1):
                    if ocr[i] in W or i%3==0:
                        k=sum(a==b for a,b in zip(w,ocr[i:i+L]))
                        if k>best: best,bi=k,i
                bad+=1; print(f[-8:],p,'\n   本:',q[:150],'\n  冊子:',' '.join(ocr[bi:bi+L])[:150] if best else '?')
    print(f[-8:],'照合',c,'不一致候補',bad)
