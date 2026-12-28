from PIL import Image
import os,glob,re
from concurrent.futures import ThreadPoolExecutor
O='/workspace/thinking-hp/app/img/hyoshi/'
ids=[x.strip() for x in open('ids.txt')];J=[]
for i in ids:
    os.makedirs(O+i,exist_ok=True)
    for p in glob.glob(f'best/{i}-cs*.png'): J.append((i,int(re.search(r'cs(\d+)',p)[1]),p))
def f(j):
    i,v,p=j;im=Image.open(p).convert('RGB').crop((0,2,1270,1797-2 if False else Image.open(p).height-1))
    im.resize((792,1119),Image.LANCZOS).save(f'{O}{i}/{v}.webp',quality=84,method=5);im.resize((320,452),Image.LANCZOS).save(f'{O}{i}/s{v}.webp',quality=82,method=5)
    if i in('wsho','ksho','mseikei','azen'): im.resize((1270,1796),Image.LANCZOS).save(f'{O}{i}/L{v}.webp',quality=86,method=5)
with ThreadPoolExecutor(4) as e:list(e.map(f,J))
S=Image.new('RGB',(6352,898))
for v in range(10): x=round(v*635.2);S.paste(Image.open(f'best/wsho-cs{v}.png').convert('RGB').resize((round((v+1)*635.2)-x,898),Image.LANCZOS),(x,0))
S.save(O+'wsho/obi.webp',quality=82,method=5);print(len(J))
