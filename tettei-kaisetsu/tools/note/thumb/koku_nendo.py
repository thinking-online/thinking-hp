"""国公立の年度別サムネ：Canva の型から書き出した絵に、年度の文字だけを入れかえる（使い方は README.md）"""
import json,numpy as np
from PIL import Image,ImageFilter
rd=lambda p:np.asarray(Image.open(p).convert('RGB')).astype(float)
pages=json.load(open('pages.json')); 
hx=lambda c:np.array([int(c[i:i+2],16) for i in(1,3,5)],float)
col={p['i']:hx(p['color']) for p in pages}; name={p['text'][1][1]:p['i'] for p in pages}
B={i:rd(f'p2026/{i:04d}.png') for i in col}; C={i:rd(f'clean/{i:04d}.png') for i in col}
B['gai']=rd('ed/0003.png'); B['riko']=rd('ed/0009.png'); B['ishi']=rd('bg/0009.png')
# 年度の文字の濃さ（下地1色から計算）
Y=(slice(462,534),slice(130,470))
ya={}
for y,(im,pg) in {'2025':('ed/0001.png',1),'2024':('ed/0002.png',2),'2023':('ed/0003.png',3),'2022':('ed/0009.png',9)}.items():
    c=col[pg]; ya[y]=np.clip(((rd(im)[Y]-c)/(255-c)).mean(-1),0,1)
ya['2026']=np.clip(((B[4][Y]-col[4])/(255-col[4])).mean(-1),0,1)
# ロゴの濃さ：文字なしの写真との差。暗い大学の中央値
G=(slice(545,640),slice(925,1250)); al=[]
for i in col:
    d=255-C[i][G]; a=(B[i][G]-C[i][G])/np.maximum(d,1); a=a.mean(-1); a[d.mean(-1)<90]=np.nan; al.append(a)
la=np.clip(np.nan_to_num(np.nanmedian(al,0)),0,1); la[la<.03]=0
_y,_x=np.mgrid[545:640,925:1250]; la[(_x-1190)/90+(_y-595)/75>.94]=0
Image.fromarray((la*255).astype('uint8')).save('logo_a.png')
L=lambda x:(lambda s:np.where(s<=.03928,s/12.92,((s+.055)/1.055)**2.4))(x/255)@np.array([.2126,.7152,.0722])
yy,xx=np.mgrid[0:670,0:1280].astype(float)
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
S=sm(yy,470,580)*sm(xx,800,960); S[(xx-1190)/90+(yy-595)/75>1]=0
info={}
def base(key,pg):
    im=B[key].copy(); c=col[pg]
    full=np.zeros((670,1280)); full[G]=la
    # ロゴの下の明るい所の明るさ
    near=np.asarray(Image.fromarray((np.clip(la*3,0,1)*255).astype('uint8')).filter(ImageFilter.MaxFilter(7)))>100
    bgp=C[pg][G][near]; q=np.percentile(L(bgp),85); cr=1.05/(q+.05)
    k=0
    while cr<4.2 and k<.86:
        k+=.04; q2=np.percentile(L(bgp*(1-k)+c*.8*k),85); cr=1.05/(q2+.05)
    if k:
        # ロゴを外した絵に影をかけ、ロゴを同じ所へ戻す
        f=full[...,None]; clean=im.copy(); m=full>0
        m2=np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)))>0
        clean[m2]=C[pg][m2]; s=(S*k)[...,None]
        im=(clean*(1-s)+c*.8*s)*(1-f)+255*f
    info[key]=(round(float(1.05/(q+.05)),1),round(k,2),round(float(cr),1)); return im
bs={i:base(i,i) for i in col}; bs['gai']=base('gai',3); bs['riko']=base('riko',9); bs['ishi']=base('ishi',9)
print(info)
def nendo(key,pg,y):
    im=bs[key].copy(); c=col[pg]; a=ya[y][...,None]; o=54 if pg==12 else 0; z=(slice(462+o,534+o),slice(130,470)); im[z]=c*(1-a)+255*a; return Image.fromarray(np.clip(im+.5,0,255).astype('uint8'))
if __name__=='__main__':
    rows=json.load(open('rows.json'))  # [[大学,学部,年度,行,画像フォルダ,サムネのファイル名],…]（徹底解説タブの A・B・C・行・U・Z 列）
    M=[]
    for uni,sub,y,row,folder,file in rows:
        if not folder: continue
        pg=name.get(uni) or name.get(uni[:4]); 
        key={'前期（外国語学部）':'gai','前期（理工学系）':'riko','前期（医歯学系）':'ishi'}.get(sub,pg)
        nendo(key,pg,y).save('out/n/'+file); M.append(dict(row=row,file=file,folder=folder.split('/')[-1],key=str(key),uni=uni,y=y))
    json.dump(M,open('n.json','w'),ensure_ascii=False); print(len(M))
