# 社会の問題（SHAKAI_GUIDE.md の形）を読む・形を調べる・答えを消した紙を作る：python3 text_parse.py 答えなしの紙.txt 元.txt …
import re,sys,json
def load(fs):
    U=[];part='';n=0
    for f in fs:
        for ln,l in enumerate(open(f),1):
            l=l.rstrip('\n')
            if not l: continue
            if l[0]=='@': part=l[1:]; continue
            if l[0]=='#': U.append({'t':l[1:],'part':part,'q':[]}); continue
            a=l.split('|')
            if l[0] in 'ox':
                assert len(a)==5,(f,ln,len(a),l[:60]); q={'k':l[0],'t':a[1],'s':a[2],'e':a[3],'p':a[4]}
                m=re.findall(r'\{([^{}→]+)→([^{}→]+)\}',a[2]); assert len(m)==(l[0]=='x'),(f,ln,l[:60]); assert (a[2].count('{'))==len(m)
            elif l[0]=='4':
                assert len(a)==7,(f,ln,len(a),l[:60]); c=a[3].split(';'); assert len(c)==4 and a[4] in '1234' and len(set(c))==4,(f,ln)
                q={'k':'4','t':a[1],'s':a[2],'c':c,'v':int(a[4]),'e':a[5],'p':a[6]}
            else: raise SystemExit((f,ln,l[:40]))
            U[-1]['q'].append(q)
    return U
if __name__=='__main__':
    U=load(sys.argv[2:]); out=[];n=0
    for i,u in enumerate(U,1):
        out.append('\n## %d %s'%(i,u['t']))
        for j,q in enumerate(u['q'],1):
            n+=1; s=re.sub(r'\{([^→]+)→[^}]+\}',r'\1',q['s']).replace('<br>',' ')
            out.append('%d-%d %s'%(i,j,('【○×】' if q['k']!='4' else '【4択】')+s+(' '+' '.join('①②③④'[z]+c for z,c in enumerate(q['c'])) if q['k']=='4' else '')))
    open(sys.argv[1],'w').write('\n'.join(out)); import collections; print(len(U),n,collections.Counter(q['k'] for u in U for q in u['q']),[len(u['q']) for u in U], collections.Counter(q['v'] for u in U for q in u['q'] if q['k']=='4'))
