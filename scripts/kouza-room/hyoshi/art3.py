from PIL import Image,ImageFilter
import numpy as np,vtracer,cairosvg,sys
from collections import deque
CF={'meiji':((46,16,110),(60,70,700,270)),'kansai':((64,8,70),(60,60,700,270))}
def go(u):
    c0,(l,t,r,b)=CF[u];a=np.asarray(Image.open(f'/workspace/thinking-hp/kakomon-portal/img/uni/{u}-1280.webp').convert('RGB')).astype(float)
    box=np.zeros(a.shape[:2],bool);box[t:b,l:r]=1;m=(np.abs(a-np.array(c0)).sum(2)<150)&box&(a[...,0]>a[...,1]-4)
    m=(np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MaxFilter(13)))>0)&box;a[m]=(247,240,232)
    if u=='kansai': a[426:482,1020:1084]=a[424:425,1020:1084]   # 紋章を消す
    Image.fromarray(a.astype('uint8')).resize((1920,1080),Image.LANCZOS).save(f'ser/{u}.in.png')
    vtracer.Config(filter_speckle=5,color_precision=7,layer_difference=10,corner_threshold=55,length_threshold=3.5,optimize=0).convert_file(f'ser/{u}.in.png',f'ser/{u}.svg')
    cairosvg.svg2png(url=f'ser/{u}.svg',write_to=f'ser/{u}.t.png',output_width=5120,output_height=2880)
    im=Image.open(f'ser/{u}.t.png').convert('RGBA');bg=Image.new('RGBA',im.size,(247,240,232,255));bg.alpha_composite(im);bg=bg.convert('RGB')
    s=np.asarray(bg.resize((1280,720),Image.LANCZOS)).astype(int);lt=(s.min(2)>214)&(s.max(2)-s.min(2)<30);sky=np.zeros(lt.shape,bool);q=deque((0,x) for x in range(1280) if lt[0,x])
    for y,x in q:sky[y,x]=1
    while q:
        y,x=q.popleft()
        for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
            Y,X=y+dy,x+dx
            if 0<=Y<720 and 0<=X<1280 and lt[Y,X] and not sky[Y,X]:sky[Y,X]=1;q.append((Y,X))
    big=np.asarray(bg).astype(int);near=np.asarray(Image.fromarray((sky*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)).resize((5120,2880),Image.BILINEAR))
    w=np.clip((big.min(2)-200)/22,0,1)*((big.max(2)-big.min(2))<40)*np.clip(near/128,0,1);bg.putalpha(Image.fromarray(((1-w)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2)));bg.save(f'ser/{u}.art.png')
    t=Image.new('RGBA',bg.size,(40,50,110,255));t.alpha_composite(bg);t.resize((1280,720)).convert('RGB').save(f'ser/{u}.chk.png')
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(2) as e:list(e.map(go,CF))
