import sys,glob
# 使い方: python3 tools/contact_sheet.py <page-*.png のフォルダ> <出力の頭>  → 24ページずつ縮小して並べた一覧画像（全ページを目で見る用）
from PIL import Image
d,out=sys.argv[1],sys.argv[2]; fs=sorted(glob.glob(d+'/page-*.png')); per=24; cols=6; w=250
for k in range(0,len(fs),per):
    ims=[Image.open(f).convert('RGB') for f in fs[k:k+per]]
    h=int(w*ims[0].size[1]/ims[0].size[0]); rows=(len(ims)+cols-1)//cols
    sh=Image.new('RGB',(cols*w,rows*h),'white')
    for i,im in enumerate(ims): sh.paste(im.resize((w,h)),((i%cols)*w,(i//cols)*h))
    sh.save(f'{out}_{k//per+1}.png'); print(f'{out}_{k//per+1}.png', k+1, k+len(ims))
