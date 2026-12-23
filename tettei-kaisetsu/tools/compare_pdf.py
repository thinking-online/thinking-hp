"""前の版と新しい版の解説PDFの文を比べる（柱・ページ番号・目次のページ番号は除く）。
使い方: python3 tools/compare_pdf.py <前の版.pdf> <新しい版.pdf> [出す違いの数（既定60）]
  できた本を組み直した時、直した所のほかが変わっていないかを見る。[前]→[後] の形で出る。
"""
import subprocess,sys,re,difflib
def pages(f):
    t=subprocess.run(['pdftotext','-raw',f,'-'],capture_output=True,text=True).stdout.split('\f')[:-1]
    out=[]
    for i,p in enumerate(t,1):
        L=[l for l in p.split('\n') if l.strip()]
        L=[l for l in L if l.strip()!=str(i) and '学部別徹底解説シリーズ' not in l]
        L=[l for l in L if not re.fullmatch(r'\s*(\d+\.\s*)+',l)]
        L=[re.sub(r'(\.{5,}|…{2,})\s*\d+\s*$','…P',l).replace('Ï','fi') for l in L]
        out.append(re.sub(r'\s+','','\n'.join(L)))
    return out
a,b=pages(sys.argv[1]),pages(sys.argv[2])
print('pages',len(a),len(b))
print('文字の同じページ（同じ番号）',sum(x==y for x,y in zip(a,b)))
A,B=''.join(a),''.join(b)
# 句点・改行で切って差分
sp=lambda s:re.findall(r'[^。]*。|[^。]+$',s)
X,Y=sp(A),sp(B)
n=0
for tag,i,j,k,l in difflib.SequenceMatcher(None,X,Y,autojunk=False).get_opcodes():
    if tag=='equal': continue
    p,q=''.join(X[i:j]),''.join(Y[k:l]); 
    for t2,i2,j2,k2,l2 in difflib.SequenceMatcher(None,p,q,autojunk=False).get_opcodes():
        if t2!='equal':
            n+=1
            if n<=int(sys.argv[3]) if len(sys.argv)>3 else 60: print(f'- …{p[max(0,i2-12):i2]}[{p[i2:j2]}]→[{q[k2:l2]}]{p[j2:j2+8]}'[:260])
print('違い',n)
