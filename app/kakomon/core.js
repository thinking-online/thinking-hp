// 判定の計算。画面や保存には触らない。変えたら test/run.mjs を実行する
const G=DB.G,U=DB.U,C=DB.C,E=DB.E;let EKD={};   // EKD: 識別番号ごとの英検の記録
const CFG0={w:{k:1,r:1.5,w:2},lo:0,hi:10,coef:1.25,bd:70};
const CAT={k:'空所・語彙・文法・会話など',r:'内容一致・主旨・表題',w:'記述（整序・語形変化・語の補充）'};
const r1=x=>Math.round((x+Number.EPSILON*Math.sign(x))*10)/10;
const sq=s=>String(s).replace(/（合格済み）/,'').replace(/[\s　]+/g,'');
for(const[a,b]of DB.L)U[a]=U[b];   // 学科で英検の条件が違うものは、学科の名前で引く
const KEYS=[...DB.L.map(x=>x[0]),...Object.keys(U),...Object.keys(C)];
// 志望校の表記から、大学データの名前を探す。なければ表記のまま（簡易入力）
const ukey=n=>KEYS.find(k=>sq(n).startsWith(sq(k)))||sq(n);
const GEN=['一般選抜','全学部・共通日程','共通テスト利用','推薦・総合型','その他の形式'];
// 問題数の表。志望校の名前（先頭一致）と受験形式から、試験を1つ選ぶ
const exs=u=>E.filter(e=>e.p.some(p=>sq(u).startsWith(p)));
const exm=(e,u,f)=>e.u.some(q=>{const[a,b]=q.split('@');return f.startsWith(a)&&(!b||sq(u).includes(b))});
const EX=(u,f)=>exs(u).find(e=>U[u]?.[f]?exm(e,u,f):e.f===f);
const formsOf=u=>{const a=[...Object.keys(U[u]||{}),...Object.keys(C[u]||{})],b=exs(u).filter(e=>!Object.keys(U[u]||{}).some(f=>exm(e,u,f))).map(e=>e.f);return[...new Set([...a,...b,...(a.length||b.length?GEN.slice(1):GEN)])]};
const exY=(u,f)=>{const s=EX(u,f)?.s;return s?[...new Set(Object.values(s).flatMap(o=>Object.keys(o).map(Number)))]:[]};
const pre=(u,f,y,n)=>{const e=EX(u,f)?.s[n]?.[y];if(!e)return null;const[N,q,a,w,chk,kn]=e;return{chk,nw:kn?0:w,one:!q,rows:(q||[N]).map((v,i)=>({n:v,c:null,t:'k',w:kn?(a?a[i]:w?v:0):null}))}};
const spec=(u,f,y)=>U[u]?.[f]?.y[y]||null;
const GS=(u,f,y)=>G[(U[u][f].g||u)+'|'+y];   // 同じ問題を使う学部は、設問データを共有する
const isD=(u,f,y)=>!!(y?U[u]?.[f]?.y[y]:U[u]?.[f]);
// 英語の設問グループ: [大問,番号,範囲,設問名,問題数,種類,eの満点]
const gm=g=>g[5]==='e'?g[6]:g[4],gf=(g,c)=>g[8]!=null?g[8]:g[5]==='e'?g[6]:g[4]*c.w[g[5]],gp=(g,v,c)=>v/gm(g)*gf(g,c);
const qv=(r,g)=>g[7]?g[4]:r.q?.[g[1]];   // g[7]: 大学発表で全員正解の設問、g[8]: 大問の公式配点から割り振った点
function enS(r,c){const gs=GS(r.u,r.f,r.y),p=spec(r.u,r.f,r.y).s.find(s=>s.d).p;let f=0,t=0,n=0;for(const g of gs){f+=gf(g,c);const v=qv(r,g);if(v!=null){t+=gp(g,v,c);n++}}return{pt:f?t*p/f:0,k:f?p/f:0,n,N:gs.length,done:n===gs.length,p}}
const adj=(x,m,p,c)=>Math.max(0,Math.min(p,c.coef*(x-m)+p/2));
const judge=(d,c)=>d<c.lo?0:d<c.hi?1:2;
const JN=['挑戦校','実力相応校','安全校'],JC=['C','B','A'];
// 簡易入力の1科目: 合計点、または大問ごとの正答数（種類の重みつき）
// 英検。ek: k=m 当日と比べ高い方 / a 加点 / c 英検方式の換算点 / x 英語免除 / q 出願基準だけ / u 換算表は未確認。t: [点, 条件]
const LV={'1級':5,'準1級':4,'2級':3,'準2級プラス':2,'準2級':1,'3級':0},LN=['3級','準2級','準2級プラス','2級','準1級','1級'];
const ekOf=(u,f)=>EX(u,f)?.ek?.find(k=>!k.p||sq(u).includes(k.p))||null;
const ekFit=(x,q)=>{const lv=LV[x.lv];if(q.l!=null&&lv<q.l)return 0;const a=q.c==null?1:+(x.c>=q.c),b=q.g==null?1:+(!!x.ok&&lv>=q.g),ok=q.o?a||b:a&&b;if(!ok||!q.e)return ok;const k=['r','l','w','s'].map(n=>x[n]);return k.some(v=>v==null)?-1:+k.every(v=>v>=q.e)};
const ekBest=(who,ek)=>{const L=EKD[who]||[];let need=0;for(const[pt,q]of ek.t)for(const x of L){const v=ekFit(x,q);if(v===1)return{n:L.length,hit:{pt,q,x},need};if(v<0)need=1}return{n:L.length,hit:null,need}};
const cT=(q,nl)=>[q.g===0?'いずれかの級の合格':q.g!=null?LN[q.g]+'合格':'',q.c>1?`CSE${q.c}以上`:q.c?'CSEスコアがあること':''].filter(Boolean).join(q.o?'か':'、かつ')+(q.e?`、かつ各技能${q.e}以上`:'')+(q.l!=null&&!nl?`（${LN[q.l]}以上を受験）`:'');
const xT=x=>`${x.lv}${x.ok?'合格':'受験'}・CSE${x.c}`;
const blank=s=>s.m==='p'?s.got==null:s.rows.every(r=>r.c==null);
function subE(s,ek,b,c){const pct=s.got!=null&&s.p>0&&s.got>=0&&s.got<=s.p;
 if(s.n==='英検'){if(!ek||ek.k==='u'||ek.part&&b.n&&!b.hit&&!b.need)return{ok:pct,rate:pct?s.got/s.p:0,man:1};
  return b.hit?{ok:s.p>0,rate:b.hit.pt/ek.b,via:'英検換算',pt:b.hit.pt}:{ok:s.p>0,rate:0,skip:1}}   // 基準に届かない・未登録のときは、英検を除いて計算し、判定は出さない
 const v=subS(s,c);if(s.n!=='英語'||!ek||!b.hit||!['m','a'].includes(ek.k))return v;const h=b.hit.pt/ek.b;
 if(ek.k==='a')return v.ok?{...v,rate:Math.min(1,v.rate+h),via:'過去問の英語＋英検の加点',day:v.rate,pt:b.hit.pt}:v;
 if(!(s.p>0))return v;if(blank(s))return{ok:true,rate:h,via:'英検換算',pt:b.hit.pt};
 return!v.ok?v:h>v.rate?{ok:true,rate:h,via:'英検換算',day:v.rate,pt:b.hit.pt}:{...v,via:'過去問の英語',pt:b.hit.pt,ek:h}}
const mixR=r=>r.w>0&&r.w<r.n;   // マークと記述が混ざる大問
function subS(s,c){if(s.m==='p'){const ok=s.got!=null&&s.p>0&&s.got<=s.p&&s.got>=0;return{ok,rate:ok?s.got/s.p:0}}
 let f=0,t=0,ok=s.rows.length>0&&s.p>0;for(const r of s.rows){if(!(r.n>0)||r.c==null||r.c<0||r.c>r.n||!Number.isInteger(r.c)||!Number.isInteger(r.n)){ok=false;continue}const w=r.w!=null?(r.n-r.w)*c.w.k+r.w*c.w.w:r.n*c.w[r.t];f+=w;if(mixR(r)&&r.cw!=null){if(!(r.cw>=0&&r.cw<=r.w&&r.cw<=r.c&&r.c-r.cw<=r.n-r.w)||!Number.isInteger(r.cw)){ok=false;continue}t+=(r.c-r.cw)*c.w.k+r.cw*c.w.w}else t+=w*r.c/r.n}return{ok:ok&&f>0,rate:f?t/f:0}}
function calc(r,c){
 if(!isD(r.u,r.f,r.y)){const ek=ekOf(r.u,r.f),eb=ek&&ekBest(r.s,ek),l=(r.sub||[]).map(s=>({s,...subE(s,ek,eb,c)})),elig=ek&&ek.t.length&&['c','x','q','u'].includes(ek.k)&&!(ek.part&&eb.n&&!eb.need)?(eb.hit?'ok':!eb.n?'none':eb.need?'unk':'ng'):'ok',done=l.length>0&&l.every(x=>x.ok)&&l.some(x=>!x.skip);if(!done)return{done,l,ek,eb,elig};
  const w=x=>x.skip?0:x.s.p,P=l.reduce((a,x)=>a+w(x),0),M0=DB.M[r.u]?.[r.f]?.[r.y],M=M0&&P===M0[1]&&l.length===2&&l.every(x=>M0[2][x.s.n]!=null)?M0:null;if(M)for(const x of l)x.a=adj(x.rate*x.s.p,M[2][x.s.n],x.s.p,c);
  const rate=(M?l.reduce((a,x)=>a+x.a,0):l.reduce((a,x)=>a+x.rate*w(x),0))/P*100,cut=M?M[0]/M[1]:C[r.u]?.[r.f]?.[r.y],bd=cut?cut*100:c.bd,diff=r1(rate-bd);
  return{done,l,ek,eb,elig,rate,bd,hasCut:!!cut,std:M,diff,j:judge(diff,c)}}
 const o=U[r.u][r.f],y=o.y[r.y],e=enS(r,c),L=y.s.map(s=>{const vr=r.vr?.[s.k],vs=vr?.m==='q'?subS(vr,c):null,raw=s.d?(e.done?e.pt:null):vs?(vs.ok?r1(vs.rate*s.p):null):r.v?.[s.k]??null,m=s.o?s.o[r.ch]:s.m;return{s,raw,m}}),done=L.every(x=>x.raw!=null);
 if(!done)return{done,L,e};
 let t=0;for(const x of L){x.a=o.adj===1&&x.m!=null?adj(x.raw,x.m,x.s.p,c):x.raw;t+=x.a*(x.s.x||1)}
 const rate=t/y.full*100,bd=y.cut?y.cut/y.full*100:c.bd,diff=r1(rate-bd);
 return{done,L,e,t,full:y.full,cut:y.cut,rate,bd,hasCut:!!y.cut,adj:o.adj,diff,j:judge(diff,c)}}
// その形式の標準の科目数。配点表か、国語のある試験だけ分かる（ほかは0＝判定しない）
const needN=(u,f)=>{const e=EX(u,f);if(!e)return 0;const p=e.pt?.find(x=>sq(u).includes(x[0]));if(p)return p[1].split(' ').length;const al=Object.keys(e.s);return al.includes('国語')?al.filter(n=>n==='英語'||n==='国語').length+(al.some(n=>n!=='英語'&&n!=='国語')&&!/2科目|2教科|併用/.test(f)?1:0):0};
const short=r=>{if(!r.sub||isD(r.u,r.f,r.y))return null;const n=needN(r.u,r.f),k=r.sub.length;return k<n?[k,n]:null};
const byDate=(a,b)=>b.d.localeCompare(a.d)||b.id-a.id;
const retry=(r,all)=>all.some(o=>o!==r&&!short(o)&&o.s===r.s&&o.u===r.u&&o.f===r.f&&o.y===r.y&&(o.d<r.d||o.d===r.d&&o.id<r.id));
// 総合判定は直近3回（解き直しを除く）の真ん中。2回以下は低い方
function overall(recs,c){const l=recs.filter(r=>!short(r)&&!retry(r,recs)).sort(byDate).map(r=>({r,c:calc(r,c)})).filter(x=>x.c.done).slice(0,3);
 if(!l.length)return null;const n=l.length,s=l.map(x=>x.c.j),d=l.map(x=>x.c.diff).sort((a,b)=>a-b),mid=d[n===3?1:0],sp=Math.max(...s)-Math.min(...s);
 return{el:l[0].c.elig||'ok',j:judge(mid,c),warn:sp===2,n,mid,low:n===2&&sp>0,l}}
