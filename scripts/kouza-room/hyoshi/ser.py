from PIL import Image,ImageDraw,ImageFilter
import numpy as np,math,sys
from concurrent.futures import ProcessPoolExecutor
A=Image.open('ser/art.png');A.load(); W,H=184,242; D=12   # mm・1mm の点の数
SKY=['#141b3c','#1e2a57','#35397a','#5b4a88','#8b5a90','#c26f86','#e8927b','#f5b680','#f6d5a4','#c3dfec']
GLOW=['#2a3767','#3c4a80','#6a5a96','#a06f98','#d18a93','#f0a584','#f9bf8c','#fbd3a0','#fdeaca','#fff6dc']
MUL=[(.24,.30,.52),(.30,.36,.58),(.42,.44,.66),(.58,.54,.72),(.76,.66,.76),(.92,.78,.78),(1,.87,.80),(1,.93,.86),(1,.98,.94),(1,1,1)]
LIT=[1,1,.95,.85,.65,.4,.15,0,0,0]
hx=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)],float)
def geo(v):
    t=v/9; s=.150+(.258-.150)*t**1.05          # mm / もとの絵の1点
    tw=126+(130-126)*t                          # 塔の中心（紙の左から mm）
    x0=880-tw/s; x0=min(max(x0,0),1280-W/s); return s,x0
def base(v,hour=True):
    s,x0=geo(v); w=W/s; h=H/s; y0=720-h; out=(W*D,H*D)
    P=Image.new('RGBA',(math.ceil(w*4),math.ceil(h*4)),(0,0,0,0)); P.paste(A.crop((int(x0*4),0,int(x0*4)+P.width,2880)),(0,P.height-2880)); P=P.resize(out,Image.LANCZOS)
    a=np.asarray(P).astype(float); rgb,al=a[...,:3],a[...,3:]/255
    k=s*D; X=(np.arange(out[0])/k+x0)[None,:]; Y=(np.arange(out[1])/k+y0)[:,None]
    lum=rgb@np.array([.3,.59,.11]); bld=((X>800)&(X<940)&(Y<661))|((X>772)&(X<940)&(Y<600))|((X>=940)&(X<1172)&(Y<682))|((X>=1172)&(Y<585))
    win=np.clip((66-lum)/18,0,1)*bld*(rgb[...,2]>=rgb[...,0]*.9)
    return rgb,al,win,s,x0,y0,k,out
def clock(im,s,x0,y0,k,v,face):
    c=((829.5-x0)*k,(257.5-y0)*k); S=4; r=30*k; q=Image.new('RGBA',(int(r*2*S/2),)*2,(0,0,0,0)); n=q.width; d=ImageDraw.Draw(q); f=S/2; m=n/2; R=25.5*k*f
    d.ellipse((m-R,m-R,m+R,m+R),fill=(58,40,28,255)); R*=.9; d.ellipse((m-R,m-R,m+R,m+R),fill=face)
    ink=(35,32,38,255)
    for i in range(12):
        g=i*math.pi/6; l=.72 if i%3 else .64; d.line([m+R*l*math.sin(g),m-R*l*math.cos(g),m+R*.88*math.sin(g),m-R*.88*math.cos(g)],fill=ink,width=max(1,int(R*(.05 if i%3 else .09))))
    mins=300+30*v; hh=mins/60; g=hh*math.pi/6; b=(mins%60)*math.pi/30
    for ang,l,wd in((g,.5,.11),(b,.76,.075)): d.line([m-R*.12*math.sin(ang),m+R*.12*math.cos(ang),m+R*l*math.sin(ang),m-R*l*math.cos(ang)],fill=ink,width=max(1,int(R*wd)))
    d.ellipse((m-R*.08,)*2+(m+R*.08,)*2,fill=ink)
    w=int(n/f*.86); q=q.resize((w,int(n/f)),Image.LANCZOS); q=q.transform(q.size,Image.AFFINE,(1,.10,-.05*q.width,0,1,0),Image.BICUBIC); im.paste(q,(int(c[0]-q.width/2),int(c[1]-q.height/2)),q)
def make(v):
    rgb,al,win,s,x0,y0,k,out=base(v); yy,xx=np.mgrid[0:out[1],0:out[0]]
    sky=np.zeros(rgb.shape)+hx(SKY[v]); g=hx(GLOW[v]); sx,sy=58*D,(214-12.5*min(v,3)-5.4*max(v-3,0))*D; r=np.hypot(xx-sx,yy-sy)/D
    for i,R in enumerate((150,112,80,54)): 
        e=np.clip((R-r)*D/2+.5,0,1)[...,None]*(.16+.05*i); sky=sky*(1-e)+g*e
    if v>=3:
        e=np.clip((15-r)*D/2+.5,0,1)[...,None]; sun=hx(['','','','#ffb38a','#ffc08d','#ffd097','#ffe0a8','#ffeec4','#fff8e2','#ffffff'][v]); sky=sky*(1-e)+sun*e
    im=Image.fromarray(sky.astype('uint8'))
    if v<=3:
        d=ImageDraw.Draw(im); rng=np.random.RandomState(7)
        for _ in range([70,46,22,8][v]):
            x,y,q=rng.rand()*out[0],rng.rand()*out[1]*.62,rng.choice([.22,.3,.42])*D; (x<108*D and y<112*D) or d.ellipse((x-q,y-q,x+q,y+q),fill=(236,232,214))
    b=np.asarray(im).astype(float); lit=rgb*np.array(MUL[v]); wa=np.array((255,206,120.)); L=(win*LIT[v])[...,None]; lit=lit*(1-L)+wa*L
    o=Image.fromarray(np.clip(b*(1-al)+lit*al,0,255).astype('uint8')); 
    f=np.array((255,250,238.))*(np.array(MUL[v])*.35+.65); clock(o,s,x0,y0,k,v,tuple(int(z) for z in (f if v>3 else (255,240,200)))+(255,)); o.save(f'ser/s{v}.jpg',quality=88,subsampling=0)
    # 刷る用（空は白）
    p=Image.fromarray(np.clip(255*(1-al)+(rgb*.86+36)*al,0,255).astype('uint8')); clock(p,s,x0,y0,k,v,(255,255,255,255)); p.save(f'ser/p{v}.jpg',quality=86)
    # 解答：1色
    l=np.asarray(p.convert('L')).astype(float)[...,None]/255; c=hx('#7a1029'); t=c+(255-c)*np.clip(l*.62+.38,0,1); t=t*al+np.array((255,255,255.))*(1-al); Image.fromarray(t.astype('uint8')).save(f'ser/a{v}.jpg',quality=86)
if __name__=='__main__':
    with ProcessPoolExecutor(3) as e: list(e.map(make,range(10)))
