# 社会の問題（SHAKAI_GUIDE.md の形）を読む・形を調べる・答えを消した紙を作る：python3 text_parse.py 答えなしの紙.txt 元.txt …
import re,sys,json
def load(fs):
    U=[];part='';n=0;ps=fg=''
    for f in fs:
        for ln,l in enumerate(open(f),1):
            l=l.rstrip('\n')
            if not l: continue
            if l[:2]=='P|': ps=re.sub(r'^(<br>)+','',l[2:]); continue   # 本文（つぎの P| まで、続く問題みんなに付く。空の P| で終わり）
            if l[:2]=='F|': fg=l[2:]; import xml.dom.minidom as X; X.parseString(fg); assert 'viewBox' in fg and '<script' not in fg and 'href' not in fg,(f,ln); continue   # 図（つぎの1問だけ）
            if l[:2]=='K|': U[-1]['key']=l[2:]; continue   # はじめに読むポイント（単元に1つ）
            if l[0]=='@': part=l[1:]; continue
            if l[0]=='#': U.append({'t':l[1:],'part':part,'q':[]}); ps=''; continue
            a=l.split('|')
            if l[0] in 'ox':
                assert len(a)==5,(f,ln,len(a),l[:60]); q={'k':l[0],'t':a[1],'s':a[2],'e':a[3],'p':a[4]}
                m=re.findall(r'\{([^{}→]+)→([^{}→]+)\}',a[2]); assert len(m)==(l[0]=='x'),(f,ln,l[:60]); assert (a[2].count('{'))==len(m)
            elif l[0]=='4':
                assert len(a)==7,(f,ln,len(a),l[:60]); c=a[3].split(';'); assert len(c)==4 and a[4] in '1234' and len(set(c))==4,(f,ln)
                q={'k':'4','t':a[1],'s':a[2],'c':c,'v':int(a[4]),'e':a[5],'p':a[6]}
            elif l[0]=='n':   # 数字を打つ：ラベル=値=単位;…（単位は無くてもよい）
                assert len(a)==6,(f,ln,len(a),l[:60]); v=[(x+'=').split('=')[:3] for x in a[3].split(';')]
                assert v and all(re.fullmatch(r'-?\d+(\.\d+)?',x[1]) and x[0] for x in v),(f,ln,a[3]); q={'k':'n','t':a[1],'s':a[2],'n':v,'e':a[4],'p':a[5]}
            else: raise SystemExit((f,ln,l[:40]))
            assert all(x.count('[[')==len(re.findall(r'\[\[[^\[\]/]+/[^\[\]/]+\]\]',x)) and x.count('__')%2==0 for x in a),(f,ln,'分数か傍線の印')
            if ps: q['ps']=ps
            if fg: q['fg']=fg; fg=''
            U[-1]['q'].append(q)
    return U
if __name__=='__main__':
    U=load(sys.argv[2:]); out=[];n=0
    for i,u in enumerate(U,1):
        out.append('\n## %d %s'%(i,u['t']))
        for j,q in enumerate(u['q'],1):
            n+=1; out+=(['（本文）'+q['ps'].replace('<br>',' ')] if q.get('ps') and (j==1 or u['q'][j-2].get('ps')!=q['ps']) else [])+(['（図）'+q['fg']] if q.get('fg') else []); s=re.sub(r'\{([^→]+)→[^}]+\}',r'\1',q['s']).replace('<br>',' ')
            out.append('%d-%d %s'%(i,j,({'4':'【4択】','n':'【数字：'+'・'.join(x[0]+(x[2] and '（'+x[2]+'）') for x in q.get('n',[]))+'】'}.get(q['k'],'【○×】'))+s+(' '+' '.join('①②③④'[z]+c for z,c in enumerate(q['c'])) if q['k']=='4' else '')))
    open(sys.argv[1],'w').write('\n'.join(out)); import collections; print(len(U),n,collections.Counter(q['k'] for u in U for q in u['q']),[len(u['q']) for u in U], collections.Counter(q['v'] for u in U for q in u['q'] if q['k']=='4'))
