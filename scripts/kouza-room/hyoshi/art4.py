from PIL import Image,ImageFilter,ImageDraw
import numpy as np,vtracer,cairosvg,sys
from collections import deque
SK=(247,240,232)
# 大学：文字の色の近さで消す範囲・そのまま塗る四角（建物の文字や紋章）・上の枝を消す範囲・木の頭を足す範囲
CF={'keio':dict(box=(60,70,815,290),fill=[],branch=None,crown=(1165,1280)),'aoyama':dict(box=(60,60,810,262),fill=[],branch=(968,1280,226),crown=None),
'rikkyo':dict(box=(60,60,650,262),fill=[],branch=None,crown=(1070,1280)),'chuo':dict(box=(70,60,720,262),fill=[(1044,508,1126,572)],branch=None,crown=None),
'hosei':dict(box=(60,60,690,275),fill=[],sign=(988,100,1076,172),branch=None,crown=None),'kwansei':dict(box=(60,60,790,262),fill=[(878,358,952,434)],branch=(1110,1280,160),crown=None),
'doshisha':dict(box=(60,60,740,262),fill=[],branch=None,crown=None),'ritsumeikan':dict(box=(120,50,750,275),fill=[],branch=None,crown=None)}
def go(u):
    K=CF[u];a=np.asarray(Image.open(f'/workspace/thinking-hp/kakomon-portal/img/uni/{u}-1280.webp').convert('RGB')).astype(float)
    l,t,r,b=K['box'];s=a[t:b,l:r];# 文字＝空の中にある濃い所。左の木につながる緑は残す
    ink=(s.min(2)<205);R,G,B=s[...,0],s[...,1],s[...,2];leaf=(G>R+6)&(G>B+(26 if u=='aoyama' else 6)) if u!='aoyama' else (G>B+44)
    m=ink&~leaf;m=np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MaxFilter(11)))>0
    if u=='keio': m=np.asarray(Image.fromarray((((ink&(B>G+14)&(R<120))|(ink&(R>G+70)&(np.arange(t,b)[:,None]>262)&(np.arange(l,r)[None]<500)))*255).astype('uint8')).filter(ImageFilter.MaxFilter(11)))>0;m[:,560:]&=(np.arange(t,b)[:,None]<250)
    if u=='aoyama': m&=~(np.asarray(Image.fromarray((leaf*255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(7)))>0)
    s[m]=SK
    for x0,y0,x1,y1 in K['fill']:   # まわりの壁の色で、左右から塗る
        L=a[y0:y1,x0-6:x0-2].mean(1,keepdims=True);Rr=a[y0:y1,x1+2:x1+6].mean(1,keepdims=True);w=np.linspace(0,1,x1-x0)[None,:,None];a[y0:y1,x0:x1]=L*(1-w)+Rr*w
    if K.get('sign'): x0,y0,x1,y1=K['sign'];z=a[y0:y1,x0:x1];w=a[y1+3:y1+6,x0:x1].mean(0,keepdims=True);q=(z.min(2)<175);q=np.asarray(Image.fromarray((q*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)))>0;z[q]=np.broadcast_to(w,z.shape)[q]
    if K['branch']:
        x0,x1,yb=K['branch'];s=a[:yb,x0:x1];s[(s[...,1]>s[...,2]+12)|(s.min(2)<200)]=SK
    top=150;c=np.zeros((720+top,1280,3));c[:]=SK;c[top:]=a
    if K['crown']:
        x0,x1=K['crown'];rng=np.random.RandomState(3);M=Image.new('L',(1280,870));d=ImageDraw.Draw(M);cx,rx=x1+10,x1+10-x0
        for y in range(18,top+8,5):
            f=(y-18)/(top-10);e=cx-rx*np.sqrt(max(0,1-(1-f)**2))
            for x in np.arange(e,1290,9): q=rng.randint(7,13);d.ellipse((x-q+rng.randint(-4,5),y-q,x+q,y+q),fill=255)
        mk=(np.asarray(M)>0)[:top];mir=a[:top][::-1];leafy=(mir[...,1]>mir[...,2]+8)|(mir.max(2)<120)
        src=mir.copy();ok=leafy
        for sh in (17,41,73,-23): # 空や屋根が写った所は、となりの葉で埋める
            z=np.roll(mir,sh,1);zl=np.roll(leafy,sh,1);p=~ok&zl;src[p]=z[p];ok=ok|zl
        p=mk&ok;c[:top][p]=src[p]
    Image.fromarray(np.clip(c,0,255).astype('uint8')).resize((1920,1305),Image.LANCZOS).save(f'ser/{u}.in.png')
    vtracer.Config(filter_speckle=5,color_precision=7,layer_difference=10,corner_threshold=55,length_threshold=3.5,optimize=0).convert_file(f'ser/{u}.in.png',f'ser/{u}.svg')
    cairosvg.svg2png(url=f'ser/{u}.svg',write_to=f'ser/{u}.t.png',output_width=5120,output_height=3480)
    im=Image.open(f'ser/{u}.t.png').convert('RGBA');bg=Image.new('RGBA',im.size,SK+(255,));bg.alpha_composite(im);bg=bg.convert('RGB')
    s=np.asarray(bg.resize((1280,870),Image.LANCZOS)).astype(int);lt=(s.min(2)>214)&(s.max(2)-s.min(2)<30);sky=np.zeros(lt.shape,bool);q=deque((0,x) for x in range(1280) if lt[0,x])
    for y,x in q:sky[y,x]=1
    while q:
        y,x=q.popleft()
        for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
            Y,X=y+dy,x+dx
            if 0<=Y<870 and 0<=X<1280 and lt[Y,X] and not sky[Y,X]:sky[Y,X]=1;q.append((Y,X))
    PG={'chuo':[(806,146),(934,35),(1119,89),(1119,436),(806,436)],'hosei':[(781,143),(886,101),(890,136),(983,110),(983,68),(1136,12),(1195,143),(1195,648),(781,648)]}.get(u)
    if PG: M=Image.new('L',(1280,870));ImageDraw.Draw(M).polygon([(x,y+150) for x,y in PG],fill=255);sky&=~(np.asarray(M)>0)
    big=np.asarray(bg).astype(int);near=np.asarray(Image.fromarray((sky*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)).resize((5120,3480),Image.BILINEAR))
    pr=np.ones((3480,5120)) if not PG else 1-np.asarray(M.resize((5120,3480),Image.BILINEAR))/255.
    w=pr*np.clip((big.min(2)-200)/22,0,1)*((big.max(2)-big.min(2))<40)*np.clip(near/128,0,1);bg.putalpha(Image.fromarray(((1-w)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2)));bg.save(f'ser/{u}.art.png',compress_level=1)
    t=Image.new('RGBA',bg.size,(40,50,110,255));t.alpha_composite(bg);t.resize((900,612)).convert('RGB').save(f'ser/{u}.chk.png')
if __name__=='__main__':
    for u in sys.argv[1:]: go(u)
