"""
表紙・もくじ・中身をまとめた「1冊まるごと」の PDF。2026/12/28
使い方：python3 matome_hon.py 学部の id 部屋のフォルダがある所 表紙の PDF がある所 出す所
 表紙の PDF＝hyoshi/bestcov.js が作る「学部の id-p.pdf」（問題の本）「学部の id-a.pdf」（解答の本）。1ページ＝1巻（Vol. の番号の順）
 中身＝eigo_print.js が作った 部屋/単元/q.pdf・a.pdf。ページの番号は表紙を1と数える（印刷の画面の番号と同じ）
 出す物＝部屋/hon巻-q.pdf・hon巻-a.pdf。戦略編は読む物なので q だけ
"""
import sys,os,json,subprocess,pymupdf as M
HERE=os.path.dirname(os.path.abspath(__file__));ID,SRC,COV,OUT=sys.argv[1:5];mm=72/25.4
S=json.loads(subprocess.run(['node','-e',"require(process.argv[1]);const s=DAIGAKU.sets.find(x=>x.id===process.argv[2]);console.log(JSON.stringify({uni:s.uni,name:s.name,vols:s.vols,rooms:s.rooms}))",os.path.join(HERE,'../../app/ippan/daigaku.js'),ID],capture_output=True,text=True,check=True).stdout)
COL={'早稲田大学':'7a1029','慶應義塾大学':'10295c','明治大学':'3b2468','青山学院大学':'0b4f3c','立教大学':'46176b','中央大学':'8e1428','法政大学':'a8430a','関西大学':'470d4d','関西学院大学':'0e3a70','同志社大学':'501a49','立命館大学':'7c0a1f'}[S['uni']]
C=tuple(int(COL[i:i+2],16)/255 for i in(0,2,4));INK=(.11,.11,.125);G=(.3,.3,.33);LN=(.79,.79,.82)
import tempfile
from fontTools.ttLib import TTFont
FD=tempfile.mkdtemp();FF={}
for k in('Regular','Bold'):
    f=TTFont(f'{HERE}/fonts/ja-{k}.woff2');f.flavor=None;f.save(f'{FD}/{k}.ttf');FF[k]=M.Font(fontfile=f'{FD}/{k}.ttf')
def tx(p,x,y,t,s,b=0,c=INK,al='l',mx=None):
    f=FF['Bold' if b else 'Regular']
    while mx and f.text_length(t,s)>mx*mm: s-=.2
    w=M.TextWriter(p.rect);X=x*mm-(f.text_length(t,s) if al=='r' else f.text_length(t,s)/2 if al=='c' else 0);w.append((X,y*mm),t,font=f,fontsize=s);w.write_text(p,color=c)
def ln(p,x0,x1,y,w=.35,c=LN): p.draw_line((x0*mm,y*mm),(x1*mm,y*mm),color=c,width=w)
DEP=S['uni']+' '+('全学日程' if ID=='kdai' else S['name'].split(' ',1)[1])
ROW=5.6;PER=40
def toc(U,starts,head,kind,total):
    L=[];last=None
    for i,u in enumerate(U):
        if u.get('part') and u['part']!=last: L.append(('p',u['part']));last=u['part']
        L.append(('u',u['t'],starts[i]))
    P=[];cur=[]
    for x in L:
        if len(cur)>=PER or (x[0]=='p' and len(cur)>=PER-2): P.append(cur);cur=[]
        cur.append(x)
    P.append(cur);D=M.open()
    for n,rows in enumerate(P):
        p=D.new_page(width=210*mm,height=297*mm);tx(p,16,13.2,head,8,c=G);tx(p,16+FF['Regular'].text_length(head,8)/mm+2.5,13.2,kind,8,1);tx(p,16,21.6,'もくじ'+(f'（{n+1}/{len(P)}）' if len(P)>1 else ''),16,1);ln(p,16,194,26.4,.9,C)
        tx(p,133,31.2,'ページ',7.5,c=G,al='r')
        for k,x in enumerate((142,160,178)): tx(p,x+8,31.2,f'{k+1}回目',7.5,c=G,al='c')
        ln(p,16,194,33,.8,(.37,.37,.41));y=33
        for r in rows:
            if r[0]=='p': tx(p,16,y+4.1,r[1],9,1,C)
            else:
                tx(p,22,y+4,r[1],9.4,mx=92);tx(p,133,y+4,str(r[2]),9.4,1,al='r')
                for x in(142,160,178): tx(p,x+8,y+4,'／',8,c=(.55,.55,.58),al='c')
            y+=ROW;ln(p,16,194,y)
        for x in(139.5,157.5,175.5): p.draw_line((x*mm,33*mm),(x*mm,y*mm),color=LN,width=.35)
        tx(p,16,290.3,'もくじ',7.5,c=G);tx(p,194,290.3,'やった日を書く',7.5,c=G,al='r')
    return D
res=[]
for r in S['rooms']:
    U=json.load(open(f"{SRC}/{r['id']}/index.json"))['units'];read=r['id'].endswith('-senryaku');tan=r['id'].endswith('-tango')
    for j,v in enumerate(r['vols']):
        V=len(r['vols']);w=len(U)//V;assert len(U)==w*V,f"{r['id']}：単元{len(U)}を{V}冊に同じ数で分けられない";us=list(range(j*w,(j+1)*w));one=w==1 and V>1;UU=[U[i] for i in us]
        for k in('q',) if read else 'qa':
            kind='読む本' if read else ('覚える紙' if k=='q' else 'テスト') if tan else ('問題' if k=='q' else '解答・解説')
            parts=[M.open(f"{SRC}/{r['id']}/{i}/{k}.pdf") for i in us];head=f"{DEP}　Vol.{v} {r['name']}"
            if tan: kind='覚える紙と確認テスト' if k=='q' else 'テストと、確認テストの解答'
            tn=0 if one else len(toc(UU,[0]*len(UU),head,kind,0));st=[];n=1+tn+1
            for d in parts: st.append(n);n+=len(d)
            B=M.open();cv=M.open(f"{COV}/{ID}-{'a' if k=='a' else 'p'}.pdf");B.insert_pdf(cv,from_page=v,to_page=v)
            if tan and k=='a':   # 単語帳の2冊目は「解答・解説」でなく「テスト」
                p=B[0];p.draw_rect(M.Rect(129*mm,17*mm,191*mm,35*mm),color=(1,1,1),fill=(1,1,1));p.draw_rect(M.Rect(130*mm,18*mm,190*mm,34*mm),color=C,fill=C);tx(p,160,29,'テスト',23,1,(1,1,1),'c')
            if tn: B.insert_pdf(toc(UU,st,head,kind,n-1))
            for d in parts: B.insert_pdf(d)
            for i in range(1,len(B)): B[i].wrap_contents();tx(B[i],194,7,f'P.{i+1}',8.5,1,C,'r')
            B.set_toc([[1,'表紙',1]]+([[1,'もくじ',2]] if tn else [])+[[1,u['t'],s] for u,s in zip(UU,st)]);B.set_metadata({'title':f"{head} {kind}",'author':'THINKING'})
            o=f"{OUT}/{r['id']}/hon{v}-{k}.pdf";os.makedirs(os.path.dirname(o),exist_ok=True)
            B.save(o,garbage=4,deflate=True,use_objstms=1);res.append((r['id'],v,k,len(B),round(os.path.getsize(o)/1e6,1)))
for x in res: print(*x)
