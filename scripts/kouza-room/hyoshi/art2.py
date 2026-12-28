from PIL import Image,ImageFilter
import numpy as np,vtracer,cairosvg
from collections import deque
a=np.asarray(Image.open('/workspace/thinking-hp/kakomon-portal/img/uni/waseda-1280.webp').convert('RGB')).astype(float)
box=np.zeros(a.shape[:2],bool);box[70:262,60:748]=1
m=(np.abs(a-np.array((122,16,41))).sum(2)<130)&box
m=(np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MaxFilter(13)))>0)&box
a[m]=(247,240,232)
Image.fromarray(a.astype('uint8')).resize((1920,1080),Image.LANCZOS).save('ser/in.png')
c=vtracer.Config(filter_speckle=5,color_precision=7,layer_difference=10,corner_threshold=55,length_threshold=3.5,optimize=0);c.convert_file('ser/in.png','ser/w.svg')
cairosvg.svg2png(url='ser/w.svg',write_to='ser/w.png',output_width=5120,output_height=2880)
im=Image.open('ser/w.png').convert('RGBA');bg=Image.new('RGBA',im.size,(247,240,232,255));bg.alpha_composite(im);bg=bg.convert('RGB');bg.save('ser/w.png')
# 空：上のふちからつながる明るい所
s=np.asarray(bg.resize((1280,720),Image.LANCZOS)).astype(int);lt=(s.min(2)>212)&(s.max(2)-s.min(2)<34)
sky=np.zeros(lt.shape,bool);q=deque((0,x) for x in range(1280) if lt[0,x]);
for y,x in q:sky[y,x]=1
while q:
    y,x=q.popleft()
    for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
        Y,X=y+dy,x+dx
        if 0<=Y<720 and 0<=X<1280 and lt[Y,X] and not sky[Y,X]:sky[Y,X]=1;q.append((Y,X))
sky[120:166,770:990]|=lt[120:166,770:990]&(s[120:166,770:990].min(2)>225)   # 鐘楼のすきま
big=np.asarray(bg).astype(int)
near=np.asarray(Image.fromarray((sky*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)).resize((5120,2880),Image.BILINEAR))
w=np.clip((big.min(2)-196)/26,0,1)*((big.max(2)-big.min(2))<44)*np.clip(near/128,0,1)
al=Image.fromarray(((1-w)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2));bg.putalpha(al);bg.save('ser/art.png')
t=Image.new('RGBA',bg.size,(40,50,110,255));t.alpha_composite(bg);t.resize((1600,900)).convert('RGB').save('ser/t.png')
