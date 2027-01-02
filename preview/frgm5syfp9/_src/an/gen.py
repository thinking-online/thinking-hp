# 来年のHPを複数ページにする見本（案）：hp-an2＝短いトップ、hp-an3＝THINKINGについて、hp-an4＝毎日の進め方。
# もとは preview/frgm5syfp9/hp/（先に node scripts/build-hp.js）。使い方：python3 preview/frgm5syfp9/_src/an/gen.py
import os,re,shutil,sys
D=P=os.path.dirname(os.path.abspath(__file__))+'/';R='preview/frgm5syfp9/'
exec(compile(re.sub(r"os\.makedirs\(R\+'hp-an2'.*","",open(P+'menu.py').read()),'x','exec'))
TOP=t
# --- 共通：メニューの行き先
TOP=TOP.replace("if(g==='about'){location.href='../hp-an3/';return}","var SUB=H.hasAttribute('data-sub'),go={about:'../hp-an3/','#tp':'../hp-an4/'}[g]||(SUB&&g?'../hp-an2/?m='+encodeURIComponent(g):'');if(go){location.href=go;return}").replace("n.classList.toggle('um',scrollY>innerHeight*.9)","n.classList.toggle('um',H.hasAttribute('data-sub')||scrollY>innerHeight*.9)")
CSS='''<style>.mre{display:inline-flex;align-items:center;min-height:44px;margin-top:16px;font-size:16px;font-weight:700;line-height:1.5;text-decoration:underline;text-underline-offset:8px;text-decoration-thickness:1px}
#dh .dhg{display:grid;grid-template-columns:5fr 6fr;gap:80px;align-items:center}#dh img{width:100%;aspect-ratio:1;object-fit:cover;object-position:50% 12%;border-radius:4px}#dh p{margin-top:24px}#dh .mre{margin-top:24px}
.ftm{width:100%;margin-top:40px;display:grid;grid-template-columns:repeat(3,1fr);gap:32px;text-align:left}.ftm b{display:block;font-size:14px;margin-bottom:8px}.ftm a{display:flex;align-items:center;min-height:44px;font-size:14px;line-height:1.5;text-decoration:none}.ftm a:hover{text-decoration:underline}.ftm p{font-size:14px;line-height:1.75}
@media(max-width:900px){#dh .dhg{grid-template-columns:1fr;gap:32px}.ftm{grid-template-columns:1fr 1fr;gap:32px 20px}.ftm div:last-child{grid-column:1/-1}}</style>'''
L=lambda g,x:f'<a href="#" data-g="{g}">{x}</a>'
FT='<div class="ftm"><div><b>THINKINGを知る</b>'+L('#tp','毎日の進め方')+L('#gk','志望校から選ぶ')+L('#sp','先輩の話')+L('section.p3','保護者の方へ')+'</div><div><b>入る前に</b>'+L('','料金と入り方')+L('faq','よくある質問')+L('about','THINKINGについて')+'<a href="/pamphlet/">パンフレット</a></div><div><b>専門塾</b><a href="../hp-waseda-shou/">早稲田商学部専門塾</a><a href="../hp-meiji-hou/">明治法学部専門塾</a><a href="../hp-keio-hou/">慶應法学部専門塾</a><p style="margin-top:16px">運営：合同会社ARC</p></div></div>'
assert TOP.count('<div class="flk">')==1
TOP=re.sub(r'<div class="flk">.*?</div>',lambda m:FT,TOP,1).replace('</head>',CSS+'</head>',1)
HIDE=lambda s:'<style>'+s+'{display:none!important}</style>'
# --- トップ（短い）
DH='<section id="dh" class="p2"><div class="in"><div class="dhg"><img src="../hp-an3/daihyo.webp" width="1000" height="1138" alt="THINKING 代表" loading="lazy" decoding="async"><div><h2><span class="nw">私も、</span><wbr><span class="nw">遠回りをした。</span></h2><p class="ld">1日14時間、勉強して、全部落ちました。足りなかったのは、努力の量ではなく、向きでした。だから、THINKINGを作りました。</p><a class="mre" href="../hp-an3/">代表のこと、THINKINGのこと</a></div></div></div></section>'
k='<section class="d w2" id="pf">';assert TOP.count(k)==1
A=TOP.replace(k,DH+k).replace('<span class="nw">塾生が毎日使う、実際の画面です。</span></p>','<span class="nw">塾生が毎日使う、実際の画面です。</span></p><a class="mre" href="../hp-an4/">毎日の進め方を、くわしく</a>',1).replace('</head>',HIDE('#today,#oi,#year,#rm')+'</head>',1)
def out(n,x):
    os.makedirs(R+n,exist_ok=True);open(R+n+'/index.html','w').write(x)
out('hp-an2',A)
def sub(x): return x.replace('<html lang="ja"','<html data-sub lang="ja"',1).replace('<nav id="nav" class="cl mn"><a href="#"','<nav id="nav" class="mn on um"><a href="../hp-an2/"').replace('<a class="c" href="#end">','<a class="c" href="../hp-an2/?m=end">')
HC='''<style>.phd{padding:160px var(--pd) 80px;background:radial-gradient(60% 90% at 84% 20%,#a8192e,#a8192e00 76%),linear-gradient(180deg,#7a0e1e,#4a0a17);color:#fff}.phd h1{font-size:clamp(32px,5.6vw,80px);white-space:nowrap}.phd p{font-size:16px;margin-top:16px;max-width:36em}@media(max-width:900px){.phd{padding:128px var(--pd) 64px}}</style>'''
hd=lambda h,p:f'<section class="phd"><div class="in"><h1>{h}</h1><p>{p}</p></div></section>'
ED='<section class="d w2" style="padding-top:80px;padding-bottom:80px"><div class="in" style="text-align:center"><h2 style="font-size:28px">志望校へ、直行。</h2><a class="ug2" href="../hp-an2/?m=end">志望校をLINEで伝える</a></div></section>'
HC+='<style>.ug2{display:inline-flex;align-items:center;justify-content:center;min-height:56px;padding:0 32px;margin-top:32px;border-radius:28px;background:#fff;color:var(--m);font-size:16px;font-weight:700;line-height:1;text-decoration:none;white-space:nowrap}</style>'
# --- 毎日の進め方：作ってある場面をそのまま使う
B=sub(TOP).replace('<title>THINKING HP見本（メニューの案）','<title>毎日の進め方｜THINKING HP見本').replace('</head>',HC+'<style>.fx{display:none}#hf,#mv,#tp,#kw,#kouza,section.p3,#gk,#sp,#pf,section.sg{position:absolute!important;top:0;left:-200vw;width:100vw;visibility:hidden!important}</style></head>',1).replace('<section id="hf">',hd('毎日の進め方','何を、いつ、どこまでやるか。できなかった所を、いつやり直すか。THINKINGの1日・1週間・1年を、実際の画面で見てください。')+'<section id="hf">',1).replace('<section class="sg">',ED+'<section class="sg">',1)
B=re.sub(r'<section class="p1">(?=(?:(?!</section>).)*<details)','<section class="p1" style="display:none">',B,flags=re.S)
out('hp-an4',B)
# --- THINKINGについて
os.makedirs(R+'hp-an3',exist_ok=True)
for f in('daihyo.webp','r25-1.webp','r25-2.webp'): shutil.copy(P+f,R+'hp-an3/'+f)
x=sub(TOP);head=x[:x.index('</head>')];nav=x[x.index('<nav id="nav"'):x.index('<section id="hf">')];foot=x[x.index('<footer'):x.index('</footer>')+9];menu=x[x.index("<script>(function(){var D=document,H=D.documentElement,n="):];menu=menu[:menu.index('</script>')+9]
head=head.replace('<title>THINKING HP見本（メニューの案）','<title>THINKINGについて｜THINKING HP見本')
AC='''<style>.ab{display:grid;grid-template-columns:5fr 7fr;gap:80px;align-items:start}.ab img{width:100%;height:auto;border-radius:4px}.ab h2{font-size:clamp(28px,3.4vw,48px)}.ab p{font-size:16px;margin-top:24px;max-width:36em}.ab .rr{font:700 24px/1.7 var(--sf);color:var(--m);margin-top:40px}.ab small{display:block;font-size:14px;font-weight:700;margin-top:12px}
.md{display:grid;grid-template-columns:1fr 1fr;gap:64px 40px;margin-top:48px}.md a{text-decoration:none;display:block}.md img{width:100%;height:auto;border-radius:4px}.md b{display:block;font-size:14px;margin-top:16px}.md h3{margin-top:4px}.md a:hover h3{text-decoration:underline;text-underline-offset:8px}.mtv{grid-column:1/-1;border-top:1px solid #ffffff4d;padding-top:32px}.mtv b{margin-top:0}.md p{font-size:14px;line-height:1.75;margin-top:8px}
.co{display:grid;grid-template-columns:9em 1fr;margin-top:40px;font-size:16px;line-height:1.75}.co dt,.co dd{padding:20px 0;border-top:1px solid #1b0a1033}.co dt{font-weight:700}
@media(max-width:900px){.ab{grid-template-columns:minmax(0,1fr);gap:40px}.ab .rr{font-size:20px}.md{grid-template-columns:1fr;gap:40px}.co{grid-template-columns:7em 1fr}.co dt,.co dd{font-size:14px;padding:16px 0}}</style>'''
body=hd('THINKINGについて','だれが、なぜ作った塾か。どこで紹介されたか。どこの会社か。')+'''<section class="p1"><div class="in ab"><div><img src="daihyo.webp" width="1000" height="1138" alt="THINKING 代表"><small>オンライン塾THINKING 代表</small></div><div><h2><span class="nw">私も、遠回りをした。</span><br><span class="nw">1日14時間、</span><wbr><span class="nw">勉強して。</span></h2><p>幼稚園からサッカー一筋で、勉強とは無縁でした。大学受験で初めて本気になり、がむしゃらに勉強して、全部落ちました。努力は報われるのではなく、正しい努力が報われる。そう知りました。</p><p>予備校にも、間違った努力で失敗していく仲間がたくさんいました。知識を教える先生はいても、計画の立て方や、受験の戦い方を教えてくれる人はいませんでした。</p><p class="rr"><span class="nw">だから、THINKINGを作りました。</span><br><span class="nw">あなたには、直行してほしいから。</span></p></div></div></section>
<section class="d w2" id="media"><div class="in"><h2><span class="nw">テレビ出演・</span><wbr><span class="nw">メディア掲載</span></h2><div class="md"><a href="https://r25.jp/companies/all-day-thinking/interview/1026804627472908290" target="_blank" rel="noopener"><img src="r25-1.webp" width="960" height="540" alt="新R25の記事の画像" loading="lazy"><b>新R25　2025年3月</b><h3>THINKINGのインタビュー</h3><p>どんな塾か、どう続けさせるか。（タイアップ記事）</p></a><a href="https://r25.jp/companies/all-day-thinking/interview/970960432984489985" target="_blank" rel="noopener"><img src="r25-2.webp" width="960" height="540" alt="新R25の記事の画像" loading="lazy"><b>新R25　2024年10月</b><h3>英語の勉強法のインタビュー</h3><p>偏差値42から70へ。自分で確かめた英語の覚え方。（タイアップ記事）</p></a><a class="mtv" href="https://powered-by-tv.com/2023/08/12/powernews11/" target="_blank" rel="noopener"><b>TOKYO MXの番組　2023年8月</b><h3>「Powered by TV 元気ジャパン」で、<wbr>指導の現場が紹介されました。</h3><p>番組のページを見る（放送の確認待ち）</p></a></div></div></section>
<section class="p2"><div class="in" style="max-width:900px"><h2>会社のこと</h2><dl class="co"><dt>運営</dt><dd>合同会社ARC</dd><dt>設立</dt><dd>2023年</dd><dt>塾の開講</dt><dd>2023年11月</dd><dt>所在地</dt><dd>東京都武蔵野市境2-2-23 武蔵境ペペ・ロッソ3階</dd><dt>教える形</dt><dd>オンライン。全国どこからでも。</dd></dl></div></section>'''+ED
out('hp-an3',re.sub(r'<script>if\(!matchMedia.*?</script>','',head,count=1)+HC+AC+'</head><body>'+nav+body+foot+menu+'</body></html>')
