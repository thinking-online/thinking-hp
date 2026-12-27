#!/usr/bin/env python3
"""スタッフの年度サムネ（2025年度）を元に、年度の数字だけを差しかえる。元のデザインは変えない。
使い方: nendo.py jobs.json 出力フォルダ   jobs: [{"base":"k_文","year":"2021","out":"…png"}]"""
import json,sys,os
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage as nd
H=os.path.dirname(os.path.abspath(__file__)); W,Ht=1280,670; F=os.path.join(H,'node_modules/@fontsource')
def ttf(name,w):
    from fontTools.ttLib import TTFont
    p=f'/dev/shm/{name}-{w}.ttf'
    if not os.path.exists(p): f=TTFont(f'{F}/{name}/files/{name}-latin-{w}-normal.woff2'); f.flavor=None; f.save(p)
    return p
def load(b): return np.asarray(Image.open(f'{H}/nb/{b}.png').convert('RGB')).astype(float)
def white(a,bg): return np.clip(((a-bg)/(255-bg)).min(2),0,1)
def fill(a,y0,y1,x0,x1):
    """四角の中を、左右と上下の端の色からなめらかに埋める"""
    a=a.copy(); med=lambda s,ax:np.median(s,axis=ax)
    L,R=med(a[y0:y1,x0-4:x0],1),med(a[y0:y1,x1:x1+4],1); t=np.linspace(0,1,x1-x0)[None,:,None]
    L=nd.gaussian_filter1d(L,3,axis=0);R=nd.gaussian_filter1d(R,3,axis=0)
    a[y0:y1,x0:x1]=L[:,None]*(1-t)+R[:,None]*t; return a
def paint(a,al): return a*(1-al[...,None])+255*al[...,None]
def digits(a):
    """年度の4つの数字の場所（白いかたまり）をさがす"""
    k=a.shape[1]/1733; y0,y1,x0,x1=[round(v*k) for v in(628,722,165,455)]
    m=a[y0:y1,x0:x1].min(2)>140; lab,n=nd.label(m); B=[(s[1].start+x0,s[1].stop+x0,s[0].start+y0,s[0].stop+y0) for s in nd.find_objects(lab) if s[0].stop-s[0].start>40*k]
    B.sort(); assert len(B)==4,B; return k,B
def year(a,y,font):
    k,B=digits(a); top=min(b[2] for b in B); bot=max(b[3] for b in B); p=round(7*k)
    a=fill(a,top-p,bot+p,B[0][0]-p,B[3][1]+p)
    S=4; f=ImageFont.truetype(ttf(*font),400); bb=f.getbbox('2',anchor='ls'); h2=(B[0][3]-B[0][2]); size=400*h2*S/(bb[3]-bb[1]); f=ImageFont.truetype(ttf(*font),round(size)); base=(B[0][3])*S-f.getbbox('2',anchor='ls')[3]
    im=Image.new('L',(a.shape[1]*S,a.shape[0]*S)); d=ImageDraw.Draw(im)
    for c,b in zip(y,B):
        bb=f.getbbox(c,anchor='ls'); cx=(b[0]+b[1])/2*S; d.text((cx-(bb[0]+bb[2])/2,base),c,font=f,fill=255,anchor='ls')
    al=np.asarray(im.resize((a.shape[1],a.shape[0]),Image.LANCZOS)).astype(float)/255
    return paint(a,al)
def eigo(a,donor):
    """「総合問題」の札を「英語」に（同じ大学の別の学部の札を写す）"""
    k=a.shape[1]/1733; d=load(donor)[:a.shape[0]]; y0,y1,x0,x1=[round(v*k) for v in(600,748,74,1096)]
    r=lambda z:np.median(z[round(560*k):round(600*k),round(700*k):round(1000*k)].reshape(-1,3),0)
    s=r(a)-r(d); w=1-white(d,r(d)) ; b=np.clip(d+s*w[...,None],0,255); m=np.zeros(a.shape[:2]); m[y0:y1,x0:x1]=1; m=nd.gaussian_filter(m,2*k)
    return a*(1-m[...,None])+b*m[...,None]
def base(b):
    a=load(b)
    if b=='w_政経': a=eigo(a,'w_法')
    if b=='w_スポ': a=eigo(a,'w_人科')
    if b=='m_法':  # 小さい見出しの字くずれ（THINKlNG）を、同じ形の正しい見出しに
        d=load('m_国日'); y0,y1,x0,x1=70,130,100,884; bg=np.median(d[y0:y1,x0:x1].reshape(-1,3),0); al=np.zeros(a.shape[:2]); al[y0:y1,x0:x1]=white(d,bg+6)[y0:y1,x0:x1]
        a=paint(fill(a,y0,y1,x0,x1),al)
    if b=='w_国教':  # （Reading）を消して、学部名を1行の時の大きさに
        y0,y1,x0,x1=285,386,98,656; bg=np.median(a[300:430,300:640].reshape(-1,3),0)
        n=white(a,bg+8)[y0:y1,x0:x1]; n=np.asarray(Image.fromarray((n*255).astype(np.uint8)).resize((round((x1-x0)*1.2),round((y1-y0)*1.2)),Image.LANCZOS))/255.
        g=load('w_人科'); a=fill(a,284,438,96,700); al=np.zeros(a.shape[:2]); ys=np.where(n.max(1)>.5)[0]; top=300-ys[0]; xs=np.where(n.max(0)>.5)[0]; lx=104-xs[0]; al[top:top+n.shape[0],lx:lx+n.shape[1]]=n; a=paint(a,al)
    return a
if __name__=='__main__':
    od=sys.argv[2]; os.makedirs(od,exist_ok=True); C={}
    for j in json.load(open(sys.argv[1])):
        b=j['base']; a=C.setdefault(b,None)
        if a is None: a=C[b]=base(b)
        f=('noto-serif-jp',600) if a.shape[1]==1280 else ('shippori-mincho-b1',700)
        r=Image.fromarray(np.clip(year(a,j['year'],f),0,255).astype(np.uint8))
        if r.size!=(W,Ht): r=r.resize((W,Ht),Image.LANCZOS)
        r.save(os.path.join(od,j['out']),optimize=True)
