from PIL import Image,ImageDraw,ImageFilter
import numpy as np,math,sys
from concurrent.futures import ProcessPoolExecutor
import ser
U={'wsho':dict(f='ser/art.png',n=10,c=880,smax=.284,col='#7a1029',clk=(829.5,257.5,30),b=[(800,940,0,661),(772,940,0,600),(940,1172,0,682),(1172,1281,0,585)]),
'mhou':dict(f='ser/meiji.art.png',n=8,c=885,smax=.272,col='#3b2468',clk=(844,168,20.5),b=[(752,1010,60,520),(785,880,525,646)]),
'kdai':dict(f='ser/kansai.art.png',n=7,c=890,smax=.284,col='#470d4d',clk=None,b=[(795,985,60,335),(795,956,335,440),(985,1190,374,418),(915,1235,500,633)])}
E={'keio':dict(c=942,smax=.214,clk=None,t=105,b=[(885,995,285,410),(700,860,350,470),(1095,1260,270,410),(890,975,510,642),(1100,1160,470,560)]),
'aoyama':dict(c=905,smax=.284,clk=None,t=70,b=[(812,908,350,522),(815,885,570,658),(880,930,160,262),(965,1190,455,585)]),
'rikkyo':dict(c=870,smax=.228,clk=(860,254,21),t=120,b=[(800,935,345,462),(530,672,410,475),(530,672,535,632),(1145,1235,340,450),(1145,1235,500,612),(700,790,280,640),(990,1030,220,640)]),
'chuo':dict(c=965,smax=.242,clk=None,t=110,b=[(845,935,130,440),(1005,1065,150,430),(555,800,360,525),(380,560,360,400)]),
'hosei':dict(c=985,smax=.214,clk=None,t=130,b=[(890,985,130,640),(640,860,520,610),(475,560,430,560)]),
'kwansei':dict(c=972,smax=.27,clk=[(944,213,25),(1026,218,22,.55)],t=80,b=[(850,972,440,545),(855,1015,550,645),(935,980,85,155)]),
'doshisha':dict(c=985,smax=.28,clk=None,t=84,b=[(890,995,240,500),(900,970,540,658),(748,870,430,545),(1085,1200,420,530),(930,1040,110,200)]),
'ritsumeikan':dict(c=900,smax=.284,clk=[(860,251,30),(954,247,28,.72)],t=66,b=[(830,975,70,135),(1085,1281,240,410),(870,1085,460,625),(845,880,300,560)])}
UC=dict(keio='#10295c',aoyama='#0b4f3c',rikkyo='#46176b',chuo='#8e1428',hosei='#a8430a',kwansei='#0e3a70',doshisha='#501a49',ritsumeikan='#7c0a1f')
for u,k in E.items():
    for n in (8,9,10): U[f'{u}{n}']=dict(k,n=n,f=f'ser/{u}.art.png',col=UC[u])
U['meiji8']=U['mhou'];U['meiji9']=dict(U['mhou'],n=9)
ID=sys.argv[1] if len(sys.argv)>1 else 'wsho';K=U[ID];N=K['n'];A=Image.open(K['f']);A.load();hx=ser.hx;W,H=210,271;D=11;SX=66   # 絵の幅・高さ（mm）、丸の位置
SKY=[hx(c) for c in ['#0f1530','#18224a','#262f68','#43407f','#74528d','#ab6690','#dc827d','#f2a878','#f7cb94','#e9dfc0','#bcdcec']]
GLO=[hx(c) for c in ['#24305f','#34427a','#544f93','#8a629a','#c17c97','#e39888','#f6b684','#fbcf98','#fde2b4','#fff2d2','#fffaea']]
MUL=[(.24,.30,.52),(.30,.36,.58),(.42,.44,.66),(.58,.54,.72),(.76,.66,.76),(.92,.78,.78),(1,.87,.80),(1,.93,.86),(1,.98,.94),(1,1,1)]
LIT=[1,1,.95,.85,.65,.4,.15,0,0,0]
def ly(T): return 198-4.6*T+4.4*np.sin(T*1.75+.6)          # 10冊を通した1本の線（mm）
def ramp(C,T):
    T=np.clip(T,0,10);i=np.minimum(T.astype(int),9);f=(T-i)[...,None];C=np.array(C);return C[i]*(1-f)+C[i+1]*f
def geo(v):
    s=.1645+(K['smax']-.1645)*(v/9)**1.05;tw=145+4*v/9;x0=K['c']-tw/s;return s,min(max(x0,0),1280-W/s)
def make(v0,mode='s'):
    v=v0*9/(N-1);iv=min(int(round(v)),9);s,x0=geo(v);ow,oh=W*D,H*D;w=W/s;h=H/s
    P=Image.new('RGBA',(math.ceil(w*4),math.ceil(h*4)),(0,0,0,0));P.paste(A.crop((int(x0*4),0,int(x0*4)+P.width,A.height)),(0,P.height-A.height));P=P.resize((ow,oh),Image.LANCZOS)
    a=np.asarray(P).astype(float);rgb,al=a[...,:3],a[...,3:]/255;k=s*D;y0=720-h
    xs=(np.arange(ow)+.5)/D;ys=(np.arange(oh)+.5)/D;xx,yy=np.meshgrid(xs,ys);T=(v0+xx/W)*10/N
    X=xx/s+x0;Y=yy/s+y0;lum=rgb@np.array([.3,.59,.11])
    bld=np.zeros(X.shape,bool)
    for p,q,m,n in K['b']: bld|=(X>=p)&(X<q)&(Y>=m)&(Y<n)
    win=np.clip(((66 if ID=='wsho' else K.get('t',100))-lum)/18,0,1)*bld*(rgb[...,2]>=rgb[...,0]*(.9 if ID=='wsho' else .78))*(rgb[...,1]<rgb[...,2]*1.22+4)
    sky=ramp(SKY,T)*(1-np.clip((yy-60)/230,0,1)[...,None]*.22)+ramp(GLO,T)*np.clip((yy-60)/230,0,1)[...,None]*.22
    g=ramp(GLO,T);lev=np.zeros(xx.shape)                    # 光の輪：となりの本の太陽の分も重ねるので、ふちで切れない
    for q in range(-1,12):
        r=np.hypot(xx-(SX+(q-v0)*W),yy-ly((q+SX/W)*10/N));e=sum(np.clip((R-r)*D/2+.5,0,1)*c for R,c in((132,.13),(98,.13),(69,.14),(44,.16)));lev=np.maximum(lev,e)
    sky=sky*(1-lev[...,None])+g*lev[...,None]
    cy=float(ly((v0+SX/W)*10/N));dy=(ly((v0+(xs+.05)/W)*10/N)-ly((v0+(xs-.05)/W)*10/N))/.1;c=1/np.sqrt(1+dy**2);dist=(ys[:,None]-ly((v0+xs/W)*10/N)[None,:])*c[None,:]
    aa=lambda d:np.clip(d*D+.5,0,1)[...,None]
    r=np.hypot(xx-SX,yy-cy)
    if mode=='s':
        sky=sky+np.random.RandomState(v0).uniform(-.9,.9,sky.shape[:2]+(1,));im=Image.fromarray(np.clip(sky,0,255).astype('uint8'))
        if v<=3.4:
            S=im.resize((ow,oh));d=ImageDraw.Draw(S);rng=np.random.RandomState(11+v0)
            for _ in range(int(np.interp(v,[0,1,2,3.4],[80,54,26,0]))):
                x,y,q=rng.rand()*W,rng.rand()*170,rng.choice([.2,.28,.42])
                if (x<116 and y<128) or abs(y-ly((v0+x/W)*10/N))<7 or math.hypot(x-SX,y-cy)<18: continue
                d.ellipse(((x-q)*D,(y-q)*D,(x+q)*D,(y+q)*D),fill=(240,236,216))
            im=S
        sky=np.asarray(im).astype(float);t=(v0+xs/W)/N
        lc=(np.array((214,219,240.))[None]*(1-np.clip(t*2.2,0,1))[:,None]+np.array((255,253,247.))[None]*np.clip(t*2.2,0,1)[:,None])[None]
        sh=np.exp(-np.clip(np.abs(dist)-3.5,0,None)/3.2)[...,None]*(.10+.16*min(v/5,1)); sky=sky*(1-sh)+255*sh*np.array((1,.95,.85))          # 線の光
        m=aa(3.4-np.abs(dist));sky=sky*(1-m)+lc*m
        ring=np.array((222,226,243.)) if v<1.8 else np.array((255,253,247.)); core=[SKY[0]*.9,SKY[1]*.95,hx('#6f5f9c'),hx('#ff9a6e'),hx('#ffa466'),hx('#ffb35f'),hx('#ffbf5c'),hx('#ffcc66'),hx('#ffd773'),hx('#ffe07f')][iv]
        gl=np.exp(-np.clip(r-13,0,None)/9)[...,None]*[.12,.16,.25,.5,.55,.55,.55,.55,.5,.5][iv];sky=sky*(1-gl)+(np.array((255,226,170.)) if v>2.4 else np.array((190,198,236.)))*gl
        m=aa(13-r);sky=sky*(1-m)+ring*m;m=aa((6.2 if v<2.5 else 8.6)-r);sky=sky*(1-m)+core*m
        mu=np.array([np.interp(v,range(10),[z[c] for z in MUL]) for c in range(3)]);lit=rgb*mu;L=(win*np.interp(v,range(10),LIT))[...,None];lit=lit*(1-L)+np.array((255,206,120.))*L
        o=Image.fromarray(np.clip(sky*(1-al)+lit*al,0,255).astype('uint8'));f=np.array((255,250,238.))*(mu*.35+.65)
        clock(o,x0,y0,k,v,tuple(int(z) for z in (f if v>3 else (255,240,200)))+(255,))
    else:
        C=hx(K['col']);sky=np.full(rgb.shape,255.);m=aa(3.4-np.abs(dist));sky=sky*(1-m)+C*m;m=aa(13-r);sky=sky*(1-m)+C*m;m=aa(8.6-r);sky=sky*(1-m)+255*m
        q=rgb*.86+36
        if mode=='a': l=(q@np.array([.3,.59,.11]))[...,None]/255;q=C+(255-C)*np.clip(l*.62+.38,0,1)
        o=Image.fromarray(np.clip(sky*(1-al)+q*al,0,255).astype('uint8'));clock(o,x0,y0,k,v,(255,255,255,255))
    o.save(f'best/{ID}-{mode}{v0}.jpg',quality=88,subsampling=0)
def clock(im,x0,y0,k,v,face):
    if not K['clk']: return
    for z in (K['clk'] if isinstance(K['clk'],list) else [K['clk']]): clock1(im,x0,y0,k,v,face,*z)
def clock1(im,x0,y0,k,v,face,cx,cy,R0,wf=.86):
    q=Image.new('RGBA',(400,400),(0,0,0,0));d=ImageDraw.Draw(q);m=200;R=170;ink=(35,32,38,255)
    d.ellipse((m-R,m-R,m+R,m+R),fill=(58,40,28,255));R*=.9;d.ellipse((m-R,m-R,m+R,m+R),fill=face)
    for i in range(12):
        g=i*math.pi/6;l=.72 if i%3 else .64;d.line([m+R*l*math.sin(g),m-R*l*math.cos(g),m+R*.88*math.sin(g),m-R*.88*math.cos(g)],fill=ink,width=int(R*(.05 if i%3 else .09)))
    mins=300+30*v;g=mins/60*math.pi/6;b=(mins%60)*math.pi/30
    for an,l,wd in((g,.5,.11),(b,.76,.075)):d.line([m-R*.12*math.sin(an),m+R*.12*math.cos(an),m+R*l*math.sin(an),m-R*l*math.cos(an)],fill=ink,width=int(R*wd))
    h=int(R0*k*2);w=int(h*wf);q=q.resize((w,h),Image.LANCZOS).transform((w,h),Image.AFFINE,(1,.10,-.05*w,0,1,0),Image.BICUBIC);im.paste(q,(int((cx-x0)*k-w/2),int((cy-y0)*k-h/2)),q)
def job(x): make(*x)
if __name__=='__main__':
    import os;os.makedirs('best',exist_ok=True)
    with ProcessPoolExecutor(2) as e: list(e.map(job,[(v,m) for m in (sys.argv[2] if len(sys.argv)>2 else 'spa') for v in range(N)]))
