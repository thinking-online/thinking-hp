# メニューと「書籍・テレビ出演・メディア掲載」の場面を hp に足す（gen.py から読む）
import os,re
R='preview/frgm5syfp9/'
t=open(R+'hp/index.html').read()
t=re.sub(r'(?<![\w/])img/(\d\d\.)',r'../hp/img/\1',t)
M=[('毎日の進め方','予定・復習・自習室・質問','#tp'),('志望校から選ぶ','大学と学部ごとの対策','#gk'),('先輩の話','どこから、どう進んだか','#sp'),('保護者の方へ','届くレポートと、家でのこと','section.p3'),('料金と入り方','月の費用と、始めるまで',''),('THINKINGについて','代表・出演と掲載・会社','about'),('よくある質問','入る前に、聞いておきたいこと','faq')]
css='''<style>
.ub{width:44px;height:44px;margin-left:-8px;position:relative;flex:none;color:#fff;transition:width .3s,margin .3s,opacity .3s}.ub i{position:absolute;left:10px;right:10px;height:2px;background:currentColor;border-radius:2px;transition:transform .3s,top .3s}.ub i:first-child{top:17px}.ub i:last-child{top:25px}.uo .ub i{top:21px}.uo .ub i:first-child{transform:rotate(45deg)}.uo .ub i:last-child{transform:rotate(-45deg)}
nav .ul{display:none}nav:not(.um) .ub{width:0;margin-left:-20px;opacity:0;visibility:hidden;overflow:hidden}
@media(max-width:359px){nav.um{gap:12px}nav.um a.c{padding:0 16px}}
@media(min-width:1100px){nav .ul{display:flex;gap:32px;margin-left:auto;transition:opacity .3s}nav .ul a{display:flex;align-items:center;min-height:44px;font-size:14px;font-weight:700;line-height:1;text-decoration:none;white-space:nowrap}nav .ul a:hover{text-decoration:underline;text-underline-offset:8px}nav:not(.um) .ul{opacity:0;visibility:hidden}nav .ul+a.c{margin-left:12px}}
.uo nav#nav{background:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}.uo nav .ul,.uo nav#nav a.c{opacity:0;visibility:hidden}nav.um .ub{margin-right:-10px}.uo{overflow:hidden}
.us{position:fixed;inset:0;z-index:18;background:#0b0506b3;opacity:0;visibility:hidden;transition:opacity .3s,visibility .3s}.uo .us{opacity:1;visibility:visible}
.up{position:fixed;z-index:19;top:0;right:0;bottom:0;width:100%;padding:88px var(--pd) calc(24px + env(safe-area-inset-bottom));background:linear-gradient(180deg,#3d0213 0,#1a070d 100%);color:#fff;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;visibility:hidden;opacity:0;transition:opacity .25s,visibility .25s,transform .35s cubic-bezier(.2,.8,.2,1)}.uo .up{visibility:visible;opacity:1}
.up ul{list-style:none}.up li a{display:flex;flex-direction:column;justify-content:center;gap:4px;min-height:68px;border-bottom:1px solid #ffffff26;text-decoration:none}.up li b{font:700 20px/1.4 var(--sf);letter-spacing:.03em}.up li span{font-size:12px;line-height:1.5;color:#f0d5d0}.up li a:hover b{text-decoration:underline;text-underline-offset:8px}
.up .uz{display:grid;grid-template-columns:1fr 1fr;gap:0 20px;margin-top:16px}.up .uz a{display:flex;align-items:center;min-height:44px;font-size:14px;line-height:1.4;text-decoration:none;color:#f7e6e0}
.up .ug{display:flex;align-items:center;justify-content:center;min-height:56px;margin-top:20px;border-radius:28px;background:#fff;color:var(--m);font-size:16px;font-weight:700;line-height:1;text-decoration:none;white-space:nowrap;flex:none}.up .ut{margin-top:12px;font-size:12px;line-height:1.5;text-align:center;color:#f0d5d0;min-height:18px}
@media(min-width:900px){.up{width:480px;padding:96px var(--pd) 32px 48px;transform:translateX(48px)}.uo .up{transform:none}.up li b{font-size:24px}.up li a{min-height:72px}}
@media(prefers-reduced-motion:reduce){.up,.us,.ub,.ub i{transition:none}}
</style></head>'''
t=t.replace('</head>',css,1)
a=lambda m,inner:f'<a href="#" data-g="{m[2]}">{inner}</a>'
bar='<div class="ul">'+''.join(a(m,m[0]) for m in M[:5])+'</div>'
btn='<button class="ub" id="ub" aria-label="メニューを開く" aria-expanded="false" aria-controls="up"><i></i><i></i></button>'
c='<a class="c" href="#end">相談する</a></nav>'; assert t.count(c)==1
panel='<div class="us" id="us"></div><div class="up" id="up" role="dialog" aria-modal="true" aria-label="メニュー"><ul>'+''.join('<li>'+a(m,f'<b>{m[0]}</b><span>{m[1]}</span>')+'</li>' for m in M)+'</ul><div class="uz"><a href="/pamphlet/">パンフレット</a><a href="/products">過去問の解説</a><a href="/blog">読みもの</a></div><a class="ug" href="#end" data-g="end">志望校をLINEで伝える</a><p class="ut" id="ut" role="status"></p></div>'
t=t.replace(c,bar+c.replace('</nav>',btn+'</nav>')+panel)
js='''<script>(function(){var D=document,H=D.documentElement,n=D.getElementById('nav'),b=D.getElementById('ub'),p=D.getElementById('up'),s=D.getElementById('us'),u=D.getElementById('ut');
function f(){n.classList.toggle('um',scrollY>innerHeight*.9)}addEventListener('scroll',f,{passive:true});f();
function o(v){H.classList.toggle('uo',v);b.setAttribute('aria-expanded',v);b.setAttribute('aria-label',v?'メニューを閉じる':'メニューを開く');u.textContent='';if(v)p.querySelector('a').focus({preventScroll:true});else b.focus({preventScroll:true})}
b.onclick=function(){o(!H.classList.contains('uo'))};s.onclick=function(){o(false)};
D.addEventListener('keydown',function(e){if(!H.classList.contains('uo'))return;if(e.key==='Escape')o(false);if(e.key==='Tab'){var L=[b].concat([].slice.call(p.querySelectorAll('a'))),i=L.indexOf(D.activeElement);e.preventDefault();L[(i+(e.shiftKey?-1:1)+L.length)%L.length].focus()}});
D.querySelectorAll('[data-g]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();var g=a.dataset.g;if(g==='about'){location.href='../hp-an3/';return}var x=g==='faq'?D.querySelector('details').closest('section'):g==='end'?D.querySelector('section.sg .xco')||D.querySelector('section.sg'):g?D.querySelector(g):null;if(!x){if(!H.classList.contains('uo'))o(true);u.textContent='「料金と入り方」のページは、これから作ります。';return}o(false);scrollTo({top:g==='end'?H.scrollHeight:x.getBoundingClientRect().top+scrollY,behavior:'instant'})})})})()</script></body>'''
t=t.replace('</body>',js)
K=open(D+'mv.css').read();t=t.replace('</head>','<style>'+K+'</style></head>',1)
k='<section id="tp" class="d t2">';assert t.count(k)==1;t=t.replace(k,open(D+'mv.html').read()+k)
for k in ("scrub($('tp'),function(p){$('fq')","scrub($('tp'),mx0","scrub($('tp'),steps([[1,function(v){$('nav')"):
    assert t.count(k)==1,k;t=t.replace(k,k.replace("$('tp')","$('mv')"))
t=t.replace('</body>','<script>addEventListener("load",function(){var m=new URLSearchParams(location.search).get("m"),a=m!==null&&document.querySelector(\'#up [data-g="\'+m+\'"]\');if(a)setTimeout(function(){a.click()},300)})</script></body>')
t=t.replace('<title>THINKING HP見本','<title>THINKING HP見本（メニューの案）')
os.makedirs(R+'hp-an2',exist_ok=True);open(R+'hp-an2/index.html','w').write(t)
