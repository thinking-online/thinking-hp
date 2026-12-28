/*
  単語帳の印刷（覚える紙・テスト）。2026/12/28 塾長決定（案1）。eigo_print.js が、単語の単元（m.v がある物）の時に呼ぶ。
  覚える紙＝語｜意味｜例文と訳。日本語は赤シートで消える色。テスト＝点線で後ろに折ると、答えがかくれる（2回目は、もう1つ内側で折る）。
  決まり：①1行の高さは1冊の中で同じ。多義語は意味1つに1行。長くて入らない語だけ2行分 ②覚える紙とテストは、1枚の範囲が同じ ③左右16mm は空ける（パンチ穴）
  書体は fonts/（どれも SIL OFL）を埋めこむので、どの環境でも同じ見た目になる。★中身（語・例文）はこのファイルに書かない
*/
const fs=require('fs'),path=require('path');
const face=(fam,f,w,r)=>`@font-face{font-family:"${fam}";font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(__dirname+'/fonts/'+f+'.woff2').toString('base64')}) format("woff2")${r?`;unicode-range:${r}`:''}}`;
/* 欧文と和文で同じ字（’ “ ” ＝ など）がぶつかるので、Ja を先に、英語の所だけ En を先に */
const FONT=face('En','en','200 900')+face('Ja','ja-Regular',400)+face('Ja','ja-Bold',700)+face('Ipa','ipa','100 900');
const esc=t=>String(t==null?'':t).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
/* 大学・学部・巻の名前は app/ippan/daigaku.js、色は大学ごと（画面と同じ。thinking-ui.css の --brand） */
require('../../app/ippan/daigaku.js');
const COL={'早稲田大学':'#7a1029','慶應義塾大学':'#10295c','明治大学':'#3b2468','青山学院大学':'#0b4f3c','立教大学':'#46176b','中央大学':'#8e1428','法政大学':'#a8430a','関西大学':'#470d4d','関西学院大学':'#0e3a70','同志社大学':'#501a49','立命館大学':'#7c0a1f'};
const room=(id,name)=>{for(const s of globalThis.DAIGAKU.sets){const r=s.rooms.find(x=>x.id===id);if(r){const d=s.name.slice(s.name.indexOf(' ')+1);return{c:COL[s.uni]||'#1f3a5f',n:`${s.uni} ${d}`,v:`Vol.${r.vols.join('・')} ${r.name}`,r};}}return{c:'#1f3a5f',n:name,v:''};};
const en=(t,hi)=>{let h=esc(t);for(const k of [...(hi||[])].sort((a,b)=>b.length-a.length)){const e=esc(k),i=h.indexOf(e);if(i>=0){h=h.slice(0,i)+'<b>'+e+'</b>'+h.slice(i+e.length);break;}}return h;};
const mix=t=>esc(t).replace(/[A-Za-zÀ-ʯ~][A-Za-zÀ-ʯ0-9’'&;,./~ -]*[A-Za-zÀ-ʯ’.~]|[A-Za-z]/g,x=>`<span class="en">${x}</span>`);
const G0=31.2, GH=253.8;
const CSS=c=>`@page{size:210mm 297mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact}body{font-family:"Ja","Ipa";color:#1c1c20;font-size:8pt;line-height:11pt;--c:${c};--r:#ff3340;--g:#4c4d55}
.en,.w,.e,.no,.num{font-family:"En","Ipa","Ja"}
.pg{position:relative;width:210mm;height:297mm;overflow:hidden;break-after:page}.pg:last-child{break-after:auto}
header{position:absolute;left:16mm;right:16mm;top:9mm;height:17mm;border-bottom:.9pt solid var(--c)}
header .k{position:absolute;left:0;top:1mm;font-size:8pt;line-height:4mm;color:var(--g);white-space:nowrap}header .k b{color:#1c1c20;margin-left:2.5mm}
header h1{position:absolute;left:0;top:6mm;font-size:16pt;line-height:8mm;font-weight:700;white-space:nowrap}header h1 .num{font-size:12.5pt;font-weight:600;color:var(--c);margin-left:3.5mm}
.rec{position:absolute;right:0;top:1mm;display:grid;grid-auto-flow:column;gap:2mm}.rec div{width:25mm;height:13mm;border:.5pt solid #8a8b92;border-radius:1mm;padding:1mm 0;font-size:7.5pt;line-height:4mm;color:var(--g);text-align:center}
.rec p{font-size:9pt;line-height:6.4mm;color:#1c1c20}.rec.s div{width:31mm;text-align:left;padding:1mm 2mm}.rec.s p{text-align:right;line-height:6.8mm}
.cap{position:absolute;left:16mm;right:16mm;top:26.6mm;height:4.6mm;font-size:7.5pt;line-height:4.6mm;color:var(--g)}.cap span{position:absolute;white-space:nowrap}
.grid{position:absolute;left:16mm;right:16mm;top:${G0}mm;border-bottom:.8pt solid #6f7078}
.row{position:relative;height:var(--h);border-top:.35pt solid #c9cad0;display:grid;align-items:first baseline;align-content:start;padding-top:var(--p)}
.row.big{height:calc(var(--h)*2)}.row.f{border-top:.8pt solid #5f6068}.row.c{border-top-color:transparent}.row.c::before{content:'';position:absolute;left:var(--cx);right:0;top:-.35pt;border-top:.5pt dotted #8a8b92}.B{--cx:50mm}.T1{--cx:55mm}
.no{font-size:8.5pt;color:var(--c);font-weight:600;line-height:13pt}
.ck{position:absolute;left:0;top:7.1mm;display:flex;gap:.7mm}.ck i{width:2.7mm;height:2.7mm;border:.55pt solid #6f7078;border-radius:.35mm}
.w{font-size:12pt;line-height:13pt;font-weight:600}.w small{font-family:"Ja";font-weight:400;font-size:7.5pt;color:var(--g);margin-left:1.6mm;white-space:nowrap}
.w.l{font-size:11pt;letter-spacing:-.005em}
.m,.j,.x,.y,.w{overflow-wrap:anywhere}.e{font-size:9pt;line-height:10.8pt;text-wrap:pretty}.e b{font-weight:700}
.m{font-size:10pt;line-height:13pt;font-weight:700;color:var(--r);word-break:auto-phrase;text-wrap:pretty}.y{font-size:8.5pt;line-height:10.6pt;color:var(--g)}
.j{font-size:8pt;line-height:10.8pt;color:var(--r);word-break:auto-phrase;text-wrap:balance}
.x{font-size:7.5pt;line-height:10pt;color:var(--r);word-break:auto-phrase;text-wrap:pretty}.x .en,.x u{color:var(--g);text-decoration:none}.x .s{margin-right:3mm}.x .en{font-size:8pt}
.t1 .e{font-size:8.7pt;line-height:10.3pt}.t1 .j{font-size:7.7pt;line-height:9.8pt}.t1 .x{line-height:9.5pt}.t1 .y{font-size:8pt;line-height:9.8pt}
.x.mv,.x.mw{display:none}.t4 .x.mw{display:block;margin-top:.4mm}.t4 .c1>.x:not(.mv){display:none}.t3 .x.mv{display:block}.t3 .x .o{display:none}.row.t3 .x{line-height:8.6pt}.t2 .e{font-size:8.5pt;line-height:9.6pt;letter-spacing:-.012em}.t2 .j,.t2 .x{font-size:7.5pt;line-height:8.8pt;letter-spacing:-.02em}.t2 .x .en{font-size:7.5pt}.t2 .y{font-size:7.6pt;line-height:9.2pt}.t2 .m{letter-spacing:-.02em}
footer{position:absolute;left:16mm;right:16mm;top:286mm;height:5mm;line-height:5mm;font-size:7.5pt;color:var(--g);display:grid;grid-template-columns:1fr auto 1fr}footer .num{font-size:9.5pt;color:#1c1c20}footer span:last-child{text-align:right}
.again i{position:absolute;left:11mm;right:0;bottom:3mm;border-bottom:.35pt dashed #a5a6ad}.again p{position:absolute;left:11mm;top:1mm;font-size:7.5pt;line-height:10pt;color:var(--g)}
.band{height:5mm;font-size:7.5pt;line-height:5mm;color:var(--r);border-top:.8pt solid #6f7078;white-space:nowrap;padding-left:11mm}.band .en{color:#1c1c20;font-size:7.8pt}.band.b2{height:var(--bh);white-space:normal;line-height:3.7mm;padding-top:.5mm}.band.s{letter-spacing:-.035em}.band.s .en{font-size:7.5pt}.band+.row{border-top:0}
.B .row{grid-template-columns:9mm 2mm 37mm 2mm 38mm 3mm 1fr}.B .no{grid-column:1}.B .c1{grid-column:3}.B .c2{grid-column:5}.B .c3{grid-column:7}
.T1 .row{grid-template-columns:9mm 2mm 44mm 1fr;align-items:center;align-content:center;padding-top:0}.T1 .no{grid-column:1}.T1 .w{grid-column:3}
.T1 .fold{position:absolute;top:-4.4mm;bottom:-3mm;border-left:.6pt dashed #55565e}.T1 .ans{position:absolute;left:138mm;right:0;top:0;height:100%;display:flex;flex-direction:column;justify-content:center;font-size:9.5pt;line-height:12pt;font-weight:700;word-break:auto-phrase;text-wrap:balance;overflow-wrap:anywhere}.T1 .t1 .ans,.T1 .t2 .ans{font-size:8.7pt;line-height:10.6pt}
`;
const MARU='①②③④⑤';
/* 1つの行＝1つの意味。多義語は意味の数だけ行を使う */
const rowsOf=L=>{const V=L.map(x=>x.m.v),R=[];V.forEach((v,a)=>{const g=v.x&&v.x.length>24&&((V[a-1]||{}).x===v.x||(V[a+1]||{}).x===v.x)?v.x:'';v.s.forEach((s,i)=>R.push({v,s,i,k:v.s.length,g}));});return R;};
const wcell=(r,t)=>`<div class="w${r.v.w.length>20?' l':''}">${r.i?'':esc(r.v.w)}<small${r.v.pos.length>13?' style="white-space:normal"':''}>${r.i?'':esc(r.v.pos)+(t&&r.k>1?`　意味${r.k}つ`:'')}</small></div>`;
const no=r=>`<div class="no">${r.i?'':r.v.n}</div>`, ck='<div class="ck"><i></i><i></i><i></i></div>', mn=r=>(r.k>1?MARU[r.i]+' ':'')+mix(r.s.m);
const X0=r=>r.v.x&&!r.i&&!r.g?mix(r.v.x).replace(/⇔/g,'<u>⇔</u>').replace(/　+/g,'<span style="margin-left:2.5mm"></span> '):'';
const X=r=>X0(r)?`<span class="o">${X0(r)}</span>`:'', mv=r=>X0(r)?`<div class="x mv">${X0(r)}</div>`:'';
const cell={
 B:r=>`${no(r)}${ck}<div class="c1">${wcell(r)}${X(r)?`<div class="x">${X(r)}</div>`:''}</div><div class="c2"><div class="m">${mn(r)}</div>${r.s.y?`<div class="y en">${esc(r.s.y)}</div>`:''}${mv(r)}</div><div class="c3"><div class="e">${en(r.s.e,r.v.hi)}</div><div class="j">${mix(r.s.j)}</div>${mv(r).replace('mv','mw')}</div>`,
 T1:r=>`${no(r)}${wcell(r,1)}<div class="ans"><div>${mn(r)}</div></div>`
};
function pages(rows,N){const P=[];let p=[],n=0;const S=r=>r.big?2:1;for(let i=0;i<rows.length;i++){const r=rows[i],g=r.i?S(r):rows.slice(i,i+r.k).reduce((a,x)=>a+S(x),0);if(!r.i&&n+g>N){P.push(p);p=[];n=0;}p.push(r);n+=S(r);}if(p.length)P.push(p);return P;}
const bands=p=>{let n=0;p.forEach((r,i)=>{if(r.g&&(!i||p[i-1].g!==r.g))n++;});return n;};
const kn={B:'覚える紙',T1:'テスト'};
const head=(R,U,i,n,p,kk)=>{const a=p[0].v.n,z=p[p.length-1].v.n,g=a==z?a:a+'–'+z,rec=kk[0]=='T'?`<div class="rec s">${[1,2].map(x=>`<div>${x}回目　　　／<p>　　　／ ${p.length}</p></div>`).join('')}</div>`:`<div class="rec">${[1,2,3].map(x=>`<div>${x}回目<p>／</p></div>`).join('')}</div>`;
return `<header><div class="k">${esc(R.n)}　${esc(R.v)}<b>${kn[kk]}</b></div><h1>${esc(U.t)}<span class="num">${g}</span></h1>${rec}</header><footer><span>${esc(U.t)}　${g}</span><span class="num">${i+1} / ${n}</span><span>${esc(R.n)}　${kn[kk]}</span></footer>`;};
const S=(x,t,r)=>`<span style="${r?'right':'left'}:${x}mm">${t}</span>`;
const caps={B:S(11,'語')+S(50,'意味')+S(91,'例文と訳'),T1:S(11,'語')+S(57,'2回目（まちがえた語だけ）')+S(97,'1回目')+S(138,'答え（点線で後ろに折る）')};
const sect=(R,U,k,pl)=>{const mb=k==='B'?Math.max(...pl.P.map(bands)):0,bh=mb&&pl.P.some(p=>p.some(r=>mix(r.g).replace(/<[^>]+>/g,'').length>112))?8.4:5,h=(GH-bh*mb)/pl.N;return pl.P.map((p,i)=>{const e=pl.N-p.reduce((a,x)=>a+(x.big?2:1),0);return `<section class="pg ${k.slice(0,k[0]=='T'?2:1)}" style="--h:${h.toFixed(3)}mm;--bh:${bh}mm;--p:${Math.max(.7,Math.min(1.8,(h-13.6)/2)).toFixed(2)}mm">${head(R,U,i,pl.P.length,p,k)}<div class="cap">${caps[k]}</div><div class="grid">${k=='T1'?'<div class="fold" style="left:95mm"></div><div class="fold" style="left:136mm"></div>':''}${p.map((r,j)=>(mb&&r.g&&(!j||p[j-1].g!==r.g)?`<div class="band${bh>5?' b2':''}">${mix(r.g)}</div>`:'')+`<div class="row${r.i?' c':j%5||mb?'':' f'}${r.big?' big':''}">${cell[k](r)}</div>`).join('')}${Array.from({length:e},(_,j)=>`<div class="row again${j?'':' f'}">${j?'':'<p>もう一度やる語</p>'}<i></i></div>`).join('')}</div></section>`;}).join('');};
/* 字の大きさを2段まで下げて合わせ、それでも入らない行を返す */
const fit=()=>{const bad=[];document.querySelectorAll('.pg').forEach(P=>{const h=P.querySelector('h1'),k=P.querySelector('.rec');if(!k)return;for(let z=15.5;z>=11&&h.getBoundingClientRect().right>k.getBoundingClientRect().left-14;z-=.5)h.style.fontSize=z+'pt';});const g=document.createRange();const wid=e=>{g.selectNodeContents(e);const ls=[];[...g.getClientRects()].filter(a=>a.width>.5).forEach(a=>{const l=ls.find(z=>Math.abs(z.b-a.bottom)<6);if(l){l.l=Math.min(l.l,a.left);l.r=Math.max(l.r,a.right);}else ls.push({b:a.bottom,l:a.left,r:a.right});});if(ls.length<2)return 0;const L=ls.sort((a,b)=>a.b-b.b).pop();return L.r-L.l<parseFloat(getComputedStyle(e).fontSize)*1.9;};
document.querySelectorAll('.m,.ans>div,.j,.e').forEach(e=>{for(let k=2;k<=9&&wid(e);k++)e.style.letterSpacing='-.0'+k+'em';if(wid(e)){e.style.letterSpacing='';e.style.textWrap='balance';}});document.querySelectorAll('.band').forEach(e=>{if(e.scrollWidth>e.clientWidth){e.classList.add('s');for(let k=35;k<62&&e.scrollWidth>e.clientWidth;k+=3)e.style.letterSpacing='-.0'+k+'em';}});document.querySelectorAll('.row:not(.again)').forEach(r=>{const b=()=>{const R=r.getBoundingClientRect();if(r.closest('.T1'))return Math.max(...[...r.querySelectorAll('.w,.ans>div')].map(e=>e.getBoundingClientRect().height))-R.height+3;let m=0;r.querySelectorAll('.w,.e,.m,.j,.x,.y').forEach(e=>m=Math.max(m,e.getBoundingClientRect().bottom));return m-R.bottom-.6;};const o=r.querySelector('.c1>.x .o'),lg=o&&o.textContent.length>44;   // 長い注は、広い列（例文の下）に置く
for(const c of lg?['t4','t1 t4','t2 t4']:['','t1','t2','t2 t3','t2 t4']){r.classList.remove('t1','t2','t3','t4');if(c)r.classList.add(...c.split(' '));if(b()<=0)return;}bad.push([...document.querySelectorAll('.row:not(.again)')].indexOf(r));});
/* 1行目の高さを、紙の中で全部同じにする（字の大きさが違う行も） */
const base=e=>{const s=document.createElement('span');s.style.cssText='display:inline-block;width:0;height:0';e.insertBefore(s,e.firstChild);const y=s.getBoundingClientRect().bottom;s.remove();return y;};
document.querySelectorAll('.pg:not(.T1)').forEach(P=>{let off;P.querySelectorAll('.row:not(.again)').forEach(R=>{const t=R.getBoundingClientRect().top;R.querySelectorAll(P.matches('.B')?'.no,.w,.m,.c3 .e':'.no,.w,.m').forEach(x=>{if(!x.textContent.trim())return;const y=base(x)-t;if(off==null)off=y;if(Math.abs(y-off)>.05){x.style.position='relative';x.style.top=(off-y)+'px';}});});});

return {bad,t1:document.querySelectorAll('.t1').length,t2:document.querySelectorAll('.t2').length,t3:document.querySelectorAll('.t3').length,n:document.querySelectorAll('.row:not(.again)').length,w:[...document.querySelectorAll('.band,h1,.cap span')].filter(e=>{const r=e.getBoundingClientRect();return r.right>(e.closest('.pg').getBoundingClientRect().left+194*3.7796)||(e.className=='band'&&e.scrollWidth>e.clientWidth+1)}).map(e=>e.textContent.slice(0,60))};};
const draw=async(pg,R,U,k,pl)=>{if(!pg.ready){await pg.setContent(`<!doctype html><html lang=ja><meta charset=utf-8><style>${FONT}</style><style id=c></style><body><p>あ<b>あ</b><i style='font-family:En'>a</i>`);pg.ready=1;}
await pg.evaluate(([c,h])=>{document.getElementById('c').textContent=c;document.body.innerHTML=h;return document.fonts.ready.then(()=>1);},[CSS(R.c),sect(R,U,k,pl)]);return pg.evaluate(fit);};
/* 覚える紙とテストで、1枚の範囲をそろえる。行の数は 17→13 で、いちばん枚数が少なく、2行ぶん使う語が少ない組 */
const plan=async(pg,R,U,rows,kinds)=>{let best;for(let N=17;N>=13;N--){rows.forEach(r=>r.big=0);const bad=new Set();for(const k of kinds)(await draw(pg,R,U,k,{N,P:pages(rows,N)})).bad.forEach(i=>bad.add(i));let P;for(let z=0;z<4;z++){rows.forEach((r,i)=>r.big=bad.has(i)?1:0);P=pages(rows,N);if(!bad.size)break;const n=bad.size;for(const k of kinds)(await draw(pg,R,U,k,{N,P})).bad.forEach(i=>bad.add(i));if(bad.size==n)break;}if(!best||P.length<best.P.length||P.length==best.P.length&&bad.size<best.big.length)best={N,P,big:[...bad]};if(!bad.size)break;}
rows.forEach((r,i)=>r.big=best.big.includes(i)?1:0);return best;};
/* 確かめ：1行目の高さのずれ(bl)・行の高さのちがい(row)・はみ出し(cross・edge)・1文字だけの行(wid)・いちばん小さい字(min) */
const audit=()=>{const o={bl:0,row:0,wid:[],cross:0,edge:0,min:99};const rg=document.createRange();const base=e=>{const s=document.createElement('span');s.style.cssText='display:inline-block;width:0;height:0';e.insertBefore(s,e.firstChild);const y=s.getBoundingClientRect().bottom;s.remove();return y;};
document.querySelectorAll('.pg').forEach(P=>{let off=null;const pr=P.getBoundingClientRect();if(!P.matches('.T1'))P.querySelectorAll('.row:not(.again)').forEach(R=>{const t=R.getBoundingClientRect().top,c=[...R.querySelectorAll('.no,.w,.m')];const e=P.matches('.B')?[R.querySelector('.e')]:[];const v=[...c.filter(x=>x.textContent),...e].map(x=>base(x)-t);v.forEach(y=>{if(off==null)off=y;o.bl=Math.max(o.bl,Math.abs(y-off)/3.78);});});
const hs=[...P.querySelectorAll('.row')].map(x=>x.getBoundingClientRect().height);o.row=Math.max(o.row,(Math.max(...hs)-Math.min(...hs))/3.78);
P.querySelectorAll('.w,.e,.m,.j,.x,.y,.ans>div,.band').forEach(e=>{if(!e.offsetParent&&getComputedStyle(e).display=='none')return;const f=parseFloat(getComputedStyle(e).fontSize)*.75;o.min=Math.min(o.min,f);rg.selectNodeContents(e);const q=[...rg.getClientRects()].filter(a=>a.width>.5);if(!q.length)return;const rt=Math.max(...q.map(a=>a.right));const cell=e.closest('.l,.r,.c1,.c2,.c3,.ans')||e;if(rt>cell.getBoundingClientRect().right+1&&!e.matches('.T1 .w')){o.cross++;(o.ct=o.ct||[]).push(e.className+':'+e.textContent.slice(0,40));}if(e.matches('.T1 .w')&&rt>pr.left+(16+95)*3.78)o.cross++;if(rt>pr.left+194.3*3.78)o.edge++;
const ls=[];q.forEach(a=>{const l=ls.find(z=>Math.abs(z.b-a.bottom)<6);if(l){l.l=Math.min(l.l,a.left);l.r=Math.max(l.r,a.right);}else ls.push({b:a.bottom,l:a.left,r:a.right});});if(ls.length>1&&e.matches('.e,.j,.m,.ans>div')){const L=ls.sort((a,b)=>a.b-b.b).pop();if(L.r-L.l<f/.75*1.9)o.wid.push(e.className+':'+e.textContent);}});});document.querySelectorAll('.pg').forEach(P=>{const h=P.querySelector('h1'),k=P.querySelector('.rec');if(k&&h.getBoundingClientRect().right>k.getBoundingClientRect().left-8)o.cross++,(o.ct=o.ct||[]).push('h1');});return o;};
/* 単元1つ分：q.pdf＝覚える紙・a.pdf＝テスト（1枚の範囲は、どちらも同じ）。返す物＝確かめの結果（全部0なら良い） */
const tango=async(browser,o)=>{const R=room(o.id,o.name),pg=o.pg||await browser.newPage(),rows=rowsOf(o.L),pl=await plan(pg,R,o.U,rows,['B','T1']),out={u:o.U.t,N:pl.N,P:pl.P.length,big:pl.big.length,rows:rows.length,bad:0,cross:0,edge:0,wid:0,bl:0,min:99,row:0};
for(const[k,f]of[['B','q'],['T1','a']]){const r=await draw(pg,R,o.U,k,pl),a=await pg.evaluate(audit);out.bad+=r.bad.length;out.cross+=a.cross+r.w.length;out.edge+=a.edge;out.wid+=a.wid.length;out.bl=Math.max(out.bl,a.bl);out.min=Math.min(out.min,a.min);if(!pl.big.length)out.row=Math.max(out.row,a.row);if(o.dir)await pg.pdf({path:path.join(o.dir,f+'.pdf'),preferCSSPageSize:true,printBackground:true});}
return out;};
module.exports={tango,room,FONT};
