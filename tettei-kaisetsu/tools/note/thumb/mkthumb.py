#!/usr/bin/env python3
"""サムネを作る：背景のキャンパス画像（文字なし）＋正確な文字。1280x670。
jobs.json: [{"out","kind":"nendo|matome","univ","sub":["前期日程"],"year":"2026","subj":"英語","years":"2022〜2026","n":"5","bg":"kobe.png","bgmode":"gray|dark","color":"#7a1f2b"}]"""
import json,sys,os,colorsys,base64,subprocess
import numpy as np
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); W,Ht=1280,670
hx=lambda c:np.array([int(c[i:i+2],16) for i in(1,3,5)],float)
def lum(p,mode):
    im=Image.open(p).convert('RGB'); r=max(W/im.width,Ht/im.height); im=im.resize((round(im.width*r),round(im.height*r)),Image.LANCZOS)
    x=im.width-W; y=(im.height-Ht)//2; im=im.crop((x,y,x+W,y+Ht)); a=np.asarray(im).astype(float)/255
    return a@[.299,.587,.114]
def smooth(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def base(col,kind):
    """斜めの光の帯のある地。年度＝大学の色、まとめ＝青みの濃い灰色"""
    yy,xx=np.mgrid[0:Ht,0:W].astype(float); d=xx+yy  # 左下→右上の斜め
    c=hx('#24343f') if kind=='matome' else hx(col); img=np.ones((Ht,W,3))*c
    hi=np.clip(c*1.0+(70 if kind=='matome' else 46),0,255)
    def band(m,s): 
        nonlocal img; img=img*(1-(m*s)[...,None])+hi*(m*s)[...,None]
    band((d<555)*smooth(-d,-555,120),.95 if kind=='matome' else .85)
    band(((d>=555)&(d<1)).astype(float),0)
    band(((yy+xx*1.0>440+0)&(d<440+0)).astype(float),0)
    band((d>1115)*smooth(-yy,-420,0)*.8,.55)
    if kind=='matome': band(((d>760)&(d<900))*smooth(-yy,-670,0),.25)
    return img
def compose(j):
    img=base(j['color'],j['kind']); L=lum(os.path.join(H,j['bg']),j.get('bgmode'))
    if j.get('old'):  # 前のサムネを背景に使う時：上の細い線とロゴの跡を消す
        from PIL import ImageFilter
        L[66:84,660:1075]=L[88:106,660:1075]
        for y0,y1,x0,x1 in j.get('cut',[]): L[y0:y1,x0:x1]=0
        for x0,y0,x1,y1 in j.get('sky',[]):  # 屋根の線（x0,y0→x1,y1）より上を空にする
            xs=np.arange(x0,x1); ys=(y0+(y1-y0)*(xs-x0)/(x1-x0)).astype(int)
            for x,y in zip(xs,ys): L[:y,x]=0
        g=Image.fromarray((L*255).astype(np.uint8)); f=np.asarray(g.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(7))).astype(float)/255; L[548:640,945:1250]=f[548:640,945:1250]
    if j.get('bot'):  # 右下の角の跡を消す（下へなめらかに暗く）
        yy,xx=np.mgrid[0:Ht,0:W].astype(float); L=L*(1-smooth(yy,470,575)*smooth(xx,600,720))
    lo,hi=j.get('lv',[.06,.92]); t=np.clip((L-lo)/(hi-lo),0,1)
    c=hx(j['color']); h,s,v=colorsys.rgb_to_hsv(*(c/255)); 
    if j['kind']=='matome':
        mid=np.array(colorsys.hsv_to_rgb(h,min(1,s*.95),.72))*255; light=np.array(colorsys.hsv_to_rgb(h,max(.12,s*.32),j.get('v',1)))*255
    else:
        mid=np.array(colorsys.hsv_to_rgb(h,s*.72,min(1,v*1.25+.18)))*255; light=np.array(colorsys.hsv_to_rgb(h,s*.14,1))*255
    dark=hx(j['color'])*.62 if j['kind']=='nendo' else hx('#24343f')*.55+hx(j['color'])*.25
    k=t[...,None]; pic=np.where(k<.5,dark+(mid-dark)*k*2,mid+(light-mid)*(k-.5)*2)
    yy,xx=np.mgrid[0:Ht,0:W].astype(float)
    a0,a1=j.get('fade',[560,860]); m=smooth(xx-(yy-450)*.0,a0,a1)
    # 空（いちばん暗い所）は地の色を残す
    sky=smooth(t,.03,.16) if j.get('keepsky',1) else 1
    m=m*sky*(1-.0*smooth(yy,560,670)); img=img*(1-m[...,None])+pic*m[...,None]
    sh=smooth(yy,520,670)*smooth(xx,760,1000)*.55; img=img*(1-sh[...,None])+ (hx(j['color'])*.55 if j['kind']=='nendo' else hx('#1a2730'))*sh[...,None]
    return Image.fromarray(np.clip(img,0,255).astype(np.uint8))
b64=lambda p:base64.b64encode(open(p,'rb').read()).decode()
F=os.path.join(H,'node_modules/@fontsource')
def html(j,bgf):
    f=j.get('font','shippori'); nd=j['kind']=='nendo'; two=len(j['sub'])>1
    dark=j['color'] if nd else '#24343f'
    fs={'shippori':'shippori-mincho-b1/files/shippori-mincho-b1-japanese-800-normal.woff2','noto':'noto-serif-jp/files/noto-serif-jp-japanese-900-normal.woff2'}[f]
    fl=fs.replace('japanese','latin')
    css=f"""@font-face{{font-family:M;src:url(data:font/woff2;base64,{b64(F+'/'+fs)})}}@font-face{{font-family:ML;src:url(data:font/woff2;base64,{b64(F+'/'+fl)})}}
@font-face{{font-family:G;src:url(data:font/woff2;base64,{b64(F+'/montserrat/files/montserrat-latin-700-normal.woff2')})}}
*{{margin:0;box-sizing:border-box}}body{{width:1280px;height:670px;position:relative;overflow:hidden;color:#fff;font-family:ML,M,'Noto Serif CJK JP';background:url(data:image/png;base64,{b64(bgf)})}}
.a{{position:absolute;white-space:nowrap;line-height:1;transform-origin:0 50%;text-shadow:0 2px 14px rgba(0,0,0,.28)}}.s{{font-size:29px;letter-spacing:.07em}}.s b{{font-family:G;font-size:27px;letter-spacing:.1em;margin-right:.4em}}
svg{{position:absolute;left:0;top:0}}img{{position:absolute}}"""
    if nd:
        P=dict(s=59,u=132,uf=150,f=(312,100),ftwo=(300,66)); plates=f"""<svg width=1280 height=670><path d='M101 454H776L739 543H67Z' fill='{dark}' fill-opacity='.82' stroke='#fff' stroke-width='4.5'/><path d='M520 452H778L740 545H486Z' fill='#fff'/><rect x=676 y=73 width=390 height=2.6 fill='url(#g)'/><defs><linearGradient id=g><stop offset=.6 stop-color='#fff'/><stop offset=1 stop-color='#fff' stop-opacity=0 /></linearGradient></defs></svg>
<div class=a data-c=292 data-w=340 style='top:469px;font-size:60px;letter-spacing:.14em;text-shadow:none'>{j['year']}年度</div><div class=a data-c=632 data-w=190 style='top:467px;font-size:64px;letter-spacing:.06em;color:{dark};text-shadow:none;transform:skewX(-9deg)'>{j['subj']}</div>"""
    else:
        P=dict(s=48,u=112,uf=134,f=(256,114),ftwo=(248,68))
        if two and j.get('air'): P.update(u=108,uf=122,ftwo=(252,62))  # 2行の学部名：大学名との間を空ける
        plates=f"""<svg width=1280 height=670><path d='M110 405H821L776 489H66Z' fill='#24343f' fill-opacity='.8' stroke='#fff' stroke-width='6'/><path d='M151 507H731L672 622H96Z' fill='#fff'/><rect x=676 y=62 width=390 height=3 fill='url(#g)'/><defs><linearGradient id=g><stop offset=.6 stop-color='#fff'/><stop offset=1 stop-color='#fff' stop-opacity=0 /></linearGradient></defs></svg>
<div class=a data-c=444 data-w=640 style='top:420px;font-size:54px;letter-spacing:.03em;text-shadow:none;transform:skewX(-9deg)'>傾向と対策 <span style='margin-left:.15em'>{j['years']}</span></div><div class=a data-c=416 data-w=490 style='top:520px;font-size:88px;letter-spacing:.02em;color:{dark};text-shadow:none;transform:skewX(-9deg)'>{j['n']}年分まとめ</div>"""
    top,sz=P['ftwo'] if two else P['f']
    subs=''.join(f"<div class='a fit' data-w={j.get('subw',760)} style='left:98px;top:{top+i*(sz*1.09)}px;font-size:{sz}px;letter-spacing:.04em'>{t}</div>" for i,t in enumerate(j['sub']))
    if two: subs=f"<div id=grp>{subs}</div>"
    return f"""<meta charset=utf-8><style>{css}</style><div class='a s' style='left:82px;top:{P['s']}px'><b>THINKING</b>学部別徹底解説シリーズ</div>
<div class='a fit' data-w={j.get('uw',800)} style='left:92px;top:{P['u']}px;font-size:{P['uf']}px;letter-spacing:.0em'>{j['univ']}</div>{subs}{plates}<img src='data:image/png;base64,{b64(H+'/logo.png')}' style='left:949px;top:554px;width:299px'>
<script>document.fonts.ready.then(()=>{{const w=e=>{{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect().width}};
document.querySelectorAll('.fit').forEach(e=>{{let f=parseFloat(getComputedStyle(e).fontSize),f0=f,m=+e.dataset.w;while(w(e)>m&&f>30){{f-=1;e.style.fontSize=f+'px'}}e.style.top=(parseFloat(e.style.top)+(f0-f)/2)+'px'}});
const g=[...document.querySelectorAll('#grp .fit')];if(g.length){{const s=Math.min(...g.map(e=>parseFloat(e.style.fontSize)));g.forEach(e=>e.style.fontSize=s+'px')}}
document.querySelectorAll('[data-c]').forEach(e=>{{let f=parseFloat(e.style.fontSize);const f0=f;while(w(e)>+e.dataset.w){{f-=1;e.style.fontSize=f+'px'}}e.style.top=(parseFloat(e.style.top)+(f0-f)/2)+'px';const ls=parseFloat(getComputedStyle(e).letterSpacing)||0;e.style.left=(+e.dataset.c-(e.offsetWidth-ls)/2)+'px'}});document.title='ok'}})</script>"""
if __name__=='__main__':
    J=json.load(open(sys.argv[1])); od=sys.argv[2]; os.makedirs(od,exist_ok=True); L=[]
    for i,j in enumerate(J):
        b=f'/dev/shm/th_{i}.png'; compose(j).save(b); h=f'/dev/shm/th_{i}.html'; open(h,'w').write(html(j,b)); L.append([h,os.path.join(od,j['out'])])
    js="const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const L="+json.dumps(L)+";const c=await b.newContext({viewport:{width:1280,height:670},deviceScaleFactor:2});const work=async()=>{const p=await c.newPage();while(L.length){const [h,o]=L.shift();await p.goto('file://'+h);await p.waitForFunction(()=>document.title=='ok');await p.screenshot({path:o})}};await Promise.all([1,2,3,4].map(work));await b.close()})()"
    subprocess.run(['node','-e',js],check=True)
    for i,j in enumerate(J):
        p=os.path.join(od,j['out']); Image.open(p).convert('RGB').resize((W,Ht),Image.LANCZOS).save(p,optimize=True); os.remove(f'/dev/shm/th_{i}.png'); os.remove(f'/dev/shm/th_{i}.html')
