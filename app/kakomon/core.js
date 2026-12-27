// 判定の計算。画面や保存には触らない。変えたら test/run.mjs を実行する
DB.J??={};const G=DB.G,U=DB.U,C=DB.C,E=DB.E;let EKD={};   // EKD: 識別番号ごとの英検の記録
const CFG0={w:{k:1,r:1.5,w:2},lo:0,hi:10,coef:1.25,bd:70};
const CAT={k:'空所・語彙・文法・会話など',r:'内容一致・主旨・表題',w:'記述（整序・語形変化・語の補充）'};
const r1=x=>Math.round((x+Number.EPSILON*Math.sign(x))*10)/10;
const sq=s=>String(s).replace(/（合格済み）/,'').replace(/[\s　]+/g,'');
for(const[a,b]of DB.L)U[a]=U[b];   // 学科で英検の条件が違うものは、学科の名前で引く
const KEYS=[...DB.L.map(x=>x[0]),...Object.keys(U),...Object.keys(C)];
// 志望校の表記から、大学データの名前を探す。なければ表記のまま（簡易入力）
const ukey=n=>KEYS.find(k=>sq(n).startsWith(sq(k)))||sq(n);
const GEN=['一般選抜','全学部・共通日程','共通テスト利用','推薦・総合型','その他の形式'];
// 国公立。共通テストは「共通テスト」という1つの試験として記録し、同じ年度の2次と合わせて判定する
const CT='共通テスト',KZ=['一般選抜（前期）','一般選抜（中期）','一般選抜（後期）'];
const KOKU=/^(北海道|北海道教育|筑波|千葉|埼玉|東京|東京外国語|東京学芸|お茶の水女子|一橋|横浜国立|名古屋|京都|大阪|神戸|東北|九州|滋賀|三重|信州|名桜|周南公立|富山県立|静岡文化芸術|静岡県立|東京都立|北九州市立|福岡女子|茨城|岩手|金沢|富山|長崎県立|名古屋市立|京都市立芸術)大学/;
const isN=u=>KOKU.test(sq(u)),JK0=Object.keys(DB.J).sort((a,b)=>b.length-a.length),jk=u=>JK0.find(k=>sq(u).startsWith(k)),JF=(u,f)=>DB.J[jk(u)]?.[f]||null;
const isK=(u,f)=>isN(u)&&KZ.some(k=>f.startsWith(k)),ngO=(u,f)=>{const j=JF(u,f);return!!j&&!j.q.length};   // ngO: 2次が面接・実技だけ
// 問題数の表。志望校の名前（先頭一致）と受験形式から、試験を1つ選ぶ
const exs=u=>E.filter(e=>e.p.some(p=>sq(u).startsWith(p)));
const exm=(e,u,f)=>e.u.some(q=>{const[a,b]=q.split('@');return f.startsWith(a)&&(!b||sq(u).includes(b))});
const EX=(u,f)=>exs(u).find(e=>U[u]?.[f]?exm(e,u,f):isK(u,f)?f.startsWith(e.f):e.f===f);
const formsOf=u=>{if(u===CT)return[CT];if(isN(u)){const j=Object.keys(DB.J[jk(u)]||{});return[...KZ.flatMap(k=>{const l=j.filter(f=>f.startsWith(k));return l.length?l:[k]}),CT,'その他の形式']}const a=[...Object.keys(U[u]||{}),...Object.keys(C[u]||{})],b=exs(u).filter(e=>!Object.keys(U[u]||{}).some(f=>exm(e,u,f))).map(e=>e.f);return[...new Set([...a,...b,...(a.length||b.length?GEN.slice(1):GEN)])]};
const exY=(u,f)=>{const s=EX(u,f)?.s;return s?[...new Set(Object.values(s).flatMap(o=>Object.keys(o).map(Number)))]:[]};
// 正答数の科目の中で、1つの大問だけを自己採点の得点で入れる（小論文など）。大学が大問の配点を出していないので、p はこちらで決めた目安（2026/12/27 塾長の依頼）
const ESY=[{u:'早稲田大学スポーツ科学部',f:'一般選抜',n:'総合問題',k:3,p:50,lab:'小論文'}];
const esyOf=(u,f,n,len)=>{const x=EX(u,f);return x&&ESY.find(z=>x.p?.includes(z.u)&&x.f===z.f&&n===z.n&&len>=z.k)};
const pre=(u,f,y,n)=>{const e=EX(u,f)?.s[n]?.[y];if(!e)return null;const[N,q,a,w,chk,kn]=e,rows=(q||[N]).map((v,i)=>({n:v,c:null,t:'k',w:kn?(a?a[i]:w?v:0):null})),z=q&&esyOf(u,f,n,rows.length);if(z)rows[z.k-1]={n:z.p,c:null,t:'e',w:null,lab:z.lab};return{chk,nw:kn?0:w,one:!q,rows}};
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
// m: q=大問ごとの正答数 / s=大問ごとの得点 / p=合計点（前の記録と、英検の換算点だけ） / e=英検
const blank=s=>s.m==='p'?s.got==null:s.rows.every(r=>r.c==null);
function subE(s,ek,b,c){const pct=s.got!=null&&s.p>0&&s.got>=0&&s.got<=s.p;
 if(s.n==='英検'){if(!ek||ek.k==='u'||ek.part&&b.n&&!b.hit&&!b.need)return{ok:pct,rate:pct?s.got/s.p:0,man:1};
  return b.hit?{ok:s.p>0,rate:b.hit.pt/ek.b,via:'英検換算',pt:b.hit.pt}:{ok:s.p>0,rate:0,skip:1}}   // 基準に届かない・未登録のときは、英検を除いて計算し、判定は出さない
 const v=subS(s,c);if(s.n!=='英語'||!ek||!b.hit||!['m','a'].includes(ek.k))return v;const h=b.hit.pt/ek.b;
 if(ek.k==='a')return v.ok?{...v,rate:Math.min(1,v.rate+h),via:'過去問の英語＋英検の加点',day:v.rate,pt:b.hit.pt}:v;
 if(!(s.p>0))return v;if(blank(s))return{ok:true,rate:h,via:'英検換算',pt:b.hit.pt};
 return!v.ok?v:h>v.rate?{ok:true,rate:h,via:'英検換算',day:v.rate,pt:b.hit.pt}:{...v,via:'過去問の英語',pt:b.hit.pt,ek:h}}
const mixR=r=>r.w>0&&r.w<r.n;   // マークと記述が混ざる大問
const sumR=s=>s.rows.reduce((a,r)=>a+(r.c||0),0),optR=s=>s.rows.filter(r=>r.o),fulR=s=>{const o=optR(s);return s.rows.every(r=>r.n>0)?s.rows.reduce((a,r)=>a+(r.o?0:r.n),0)+(o.length?o[0].n*o[0].o:0):s.p};   // r.o=選択問題（その中から解く題数）。   // 配点が全部入っていればその合計、なければ科目の配点が満点
function subS(s,c){if(s.m==='s'){const t=sumR(s),f=fulR(s),o=optR(s),ok=s.p>0&&s.rows.length>0&&s.rows.every(r=>r.o&&r.c==null||r.c!=null&&r.c>=0&&!(r.n>0&&r.c>r.n))&&(!o.length||o.filter(r=>r.c!=null).length===o[0].o)&&t<=f+1e-9;return{ok,rate:ok?t/f:0}}
 if(s.m==='p'){const ok=s.got!=null&&s.p>0&&s.got<=s.p&&s.got>=0;return{ok,rate:ok?s.got/s.p:0}}
 let f=0,t=0,eN=0,eC=0,ok=s.rows.length>0&&s.p>0;for(const r of s.rows){if(r.t==='e'){if(!(r.n>0)||r.c==null||r.c<0||r.c>r.n)ok=false;else{eN+=r.n;eC+=r.c}continue}if(!(r.n>0)||r.c==null||r.c<0||r.c>r.n||!Number.isInteger(r.c)||!Number.isInteger(r.n)){ok=false;continue}const w=r.w!=null?(r.n-r.w)*c.w.k+r.w*c.w.w:r.n*c.w[r.t];f+=w;if(mixR(r)&&r.cw!=null){if(!(r.cw>=0&&r.cw<=r.w&&r.cw<=r.c&&r.c-r.cw<=r.n-r.w)||!Number.isInteger(r.cw)){ok=false;continue}t+=(r.c-r.cw)*c.w.k+r.cw*c.w.w}else t+=w*r.c/r.n}if(eN){ok=ok&&f>0&&eN<s.p;return{ok,rate:ok?(t/f*(s.p-eN)+eC)/s.p:0}}return{ok:ok&&f>0,rate:f?t/f:0}}   // 得点の大問があれば、残りの配点を正答率で分ける
// 共通テストの科目。[名前, 満点, 種類, 大問の数（配点表がないときの目安。2025年度から, それより前）, 1=2科目で1科目分, 1=前の版の名前]
const CTS=[['国語',200,'K',5,4],['英語（リーディング）',100,'R',8,6],['英語（リスニング）',100,'L',6,6],['数学ⅠA',100,'A',4,4],['数学ⅡBC',100,'B',6,4],['情報Ⅰ',100,'I',4,4],...['日本史','世界史','地理','公共・政治経済','公共・倫理','政治・経済','倫理','倫理，政治・経済','現代社会'].map(n=>[n,100,'H',6,6]),...['歴史総合','地理総合','公共'].map(n=>[n,50,'H',4,4,1]),...['化学基礎','生物基礎','物理基礎','地学基礎'].map(n=>[n,50,'S',3,3,1]),...['物理','化学','生物','地学'].map(n=>[n,100,'S',5,4]),['地歴公共（総合）',100,'H',6,6,0,1],['理科基礎（2科目）',100,'S',2,2,0,1]],CTI=Object.fromEntries(CTS.map(x=>[x[0],x]));
// 大問ごとの配点。"30 30 (20 20 20)2" は、第1・2問と、続く3題から2題
const ctP=(n,y)=>{const t=DB.Q?.[n]?.[y];if(!t)return null;const m=t.match(/^([^(]*)(?:\((.+)\)(\d))?$/),a=m[1].trim().split(' ').map(Number);return[...a.map(n=>({n,c:null,t:'k'})),...(m[2]?m[2].split(' ').map(n=>({n:+n,c:null,t:'k',o:+m[3]})):[])]};
const ctN=y=>CTS.filter(x=>!x[6]&&ctP(x[0],+y)).map(x=>x[0]);
// 種類ごとの得点率。基礎や総合の科目は、得点の高い方から2科目ずつで1科目分
function ctPool(r,c){const T={R:[],L:[],K:[],A:[],B:[],S:[],H:[],I:[]},h={S:[],H:[]};let kp=null;for(const x of r.sub){const z=CTI[x.n],k=z?.[2],v=subS(x,c);if(!k||!v.ok)continue;if(z[5])h[k].push(v.rate);else T[k].push(v.rate);if(k==='K')kp=x}
 for(const k in h){const l=h[k].sort((a,b)=>b-a);for(let i=0;i+1<l.length;i+=2)T[k].push((l[i]+l[i+1])/2)}
 // 国語の分け方: N=現代文 O=現代文と古文 C=古文と漢文 P=現代文と、古文か漢文の高い方 W=現代文だけか、古文も入れるかの高い方
 const q=kp?.m==='s'&&kp.rows.map(x=>x.c),n=q&&(q.length===5?[q[0]+q[1]+q[2],110,q[3],q[4],45]:q.length===4?[q[0]+q[1],100,q[2],q[3],50]:null);T.k=!T.K.length?null:!n?Object.fromEntries([...'KNOCPW'].map(k=>[k,T.K[0]])):{K:T.K[0],N:n[0]/n[1],O:(n[0]+n[2])/(n[1]+n[4]),C:(n[2]+n[3])/(2*n[4]),P:(n[0]+Math.max(n[2],n[3]))/(n[1]+n[4]),W:Math.max(n[0]/n[1],(n[0]+n[2])/(n[1]+n[4]))};return T}
let ctOf=()=>null;   // (生徒, 年度) → 共通テストの記録。画面側で入れる
const KN={R:'英語（リーディング）',L:'英語（リスニング）',E:'英語',K:'国語',A:'数学ⅠA',B:'数学ⅡBC',M:'数学',S:'理科',H:'地歴公民',I:'情報Ⅰ',J:'情報Ⅰ'};
// 大学の配点で共通テストの得点率を出す。選べる科目は、得点が高くなる組み合わせを使う。2024年度までは情報がないので除く
function ctRate(r,j,c){const T=ctPool(r,c);
 if(!j){const l=r.sub.map(x=>[x,subS(x,c)]).filter(x=>x[1].ok),P=l.reduce((a,x)=>a+x[0].p,0);return P?{ok:true,rate:l.reduce((a,x)=>a+x[1].rate*x[0].p,0)/P*100}:{ok:false,lack:['科目の点']}}
 const old=r.y<2025,par=t=>t.split(' ').map(x=>{const m=x.match(/^([A-Z]?)([\d.]+)(?::([A-Z]+))?$/);return{p:+m[2],k:m[3]||m[1],w:m[3]}}).filter(x=>!(old&&/^[IJ]$/.test(x.k)));
 let best=null,lack=null;const parts=j.c.split(/\(|\)/).map(x=>x.trim()).filter(Boolean),alts=parts.reduce((a,x)=>a.flatMap(b=>x.split('|').map(y=>[...b,...par(y.trim())])),[[]]);
 for(const sl of alts){const used=new Set(),mis=[];let t=0,P=0;
  const get=k=>k==='E'?(T.R.length&&T.L.length?[['E0',T.R[0]*.8+T.L[0]*.2]]:[]):k==='M'?[...get('A'),...get('B')]:k==='J'?T.I.map((v,i)=>['I'+i,.25+.75*v]):T[k].map((v,i)=>[k+i,v]);
  // 種類が決まっている科目を先に取り、選べる科目は残りから
  for(const x of [...sl].sort((a,b)=>a.k.length-b.k.length||(a.w?1:0)-(b.w?1:0)||b.p-a.p)){P+=x.p;const z=[...x.k].flatMap(get).filter(v=>!used.has(v[0])).sort((a,b)=>b[1]-a[1])[0];if(z){used.add(z[0]);t+=z[1]*x.p}else mis.push(x.k)}
  if(!mis.length){if(!best||t/P>best)best=t/P}else if(!lack||mis.length<lack.length)lack=mis}
 return best!=null?{ok:true,rate:best*100}:{ok:false,lack:[...new Set(lack.map(k=>[...k].map(x=>KN[x]).join('か')+(k.length>1?'（もう1科目）':'')))]}}
// 私立の共通テスト利用。得点が最も高くなる科目の組み合わせで計算する。配点の書き方は priv.py を見る
DB.T??={};DB.Q??={};const TK=Object.keys(DB.T).sort((a,b)=>b.length-a.length),tKey=n=>{const q=sq(n);return TK.find(k=>q.startsWith(k))||(/学部$/.test(q)?TK.find(k=>k.startsWith(q)):undefined)};
function tRate(r,dsl,c){const T=ctPool(r,c),old=r.y<2025,m=dsl.match(/^e([\d.]+):([\d.]+) /),ew=m?[+m[1],+m[2]]:[1,1],body=m?dsl.slice(m[0].length):dsl;
 const cand=k=>k==='E'?(T.R.length&&(T.L.length||!ew[1])?[['E',(T.R[0]*ew[0]+(ew[1]?T.L[0]*ew[1]:0))/(ew[0]+ew[1])]]:[]):k==='M'?[...cand('A'),...cand('B')].sort((a,b)=>b[1]-a[1]):'KNOCPW'.includes(k)?(T.k?[[k==='C'?'C':'K',T.k[k]]]:[]):T[k].map((v,i)=>[k+i,v]).sort((a,b)=>b[1]-a[1]);
 let best=null,lack=null;
 for(const alt of(body[0]==='('?body.slice(1,-1).split('|'):[body])){const it=[],pk=[];let X=0;
  for(const t of alt.split(' ')){let z=t.match(/^([A-Z])([\d.]+)$/);if(z){if(z[1]==='X')X=+z[2];else if(!(old&&z[1]==='I'))it.push([z[1],+z[2]]);continue}
   z=t.match(/^(\d)\*([\d.]+):(.+)$/);const cs=[...z[3].matchAll(/([A-Z])(\d)/g)].map(q=>[q[1],+q[2]]).filter(q=>!(old&&q[0]==='I'));const k=Math.min(+z[1],cs.reduce((a,q)=>a+q[1],0));if(k)pk.push([k,+z[2],cs])}
  it.sort((a,b)=>(a[0]==='M')-(b[0]==='M'));const full=it.reduce((a,x)=>a+x[1],0)+pk.reduce((a,x)=>a+x[0]*x[1],0)+X;let hit=null;if(!full){lack=['情報Ⅰ（2025年度から）'];continue}
  const go=(i,us,t,mx)=>{if(i<it.length){for(const v of cand(it[i][0]))if(!us.includes(v[0]))go(i+1,[...us,v[0]],t+v[1]*it[i][1],Math.max(mx,v[1]));return}
   const g=pk[i-it.length];if(!g){const z=(t+X*mx)/full;if(hit==null||z>hit)hit=z;return}
   const ch=(j,k,us,t,mx)=>{if(!k)return go(i+1,us,t,mx);if(j>=g[2].length)return;const[kd,cp]=g[2][j],l=cand(kd).filter(v=>!us.includes(v[0])),st=kd==='M'?[[],...l.map(v=>[v]),...(cp>1&&l.length>1?[l]:[])]:Array.from({length:Math.min(cp,l.length)+1},(_,q)=>l.slice(0,q));for(const z of st)if(z.length<=k)ch(j+1,k-z.length,[...us,...z.map(v=>v[0])],t+z.reduce((a,v)=>a+v[1]*g[1],0),Math.max(mx,...z.map(v=>v[1])))};ch(0,g[0],us,t,mx)};
  go(0,[],0,0);if(hit!=null){if(best==null||hit>best)best=hit;continue}
  const nm=k=>'KNOCPW'.includes(k)?'国語':KN[k],l=[...new Set(it.filter(x=>!cand(x[0]).length).map(x=>nm(x[0])))];
  if(!l.length)for(const g of pk){const h=g[2].reduce((a,q)=>a+Math.min(q[1],cand(q[0]).filter(v=>!it.some(x=>x[0]!=='M'&&!'SH'.includes(x[0])&&cand(x[0])[0]?.[0]===v[0])).length),0);if(h<g[0])l.push([...new Set(g[2].map(q=>nm(q[0])))].join('か')+`から、あと${g[0]-h}科目`)}
  if(!l.length)l.push('選択科目があと1科目');if(!lack||l.length<lack.length)lack=l}
 return best!=null?{ok:true,rate:best*100}:{ok:false,lack}}
const tB=b=>+String(b).split('-').pop();   // ボーダーに幅があるときは、高い方と比べる
const tRows=(r,n,c)=>(DB.T[tKey(n)]||[]).map(([f,b,d,h])=>{const k=tRate(r,d,c),z=k.ok?r1(k.rate-tB(b)):null;return{f,b,h,k,diff:z,j:z==null||h?null:judge(z,c)}});
// 国公立の2次＋共通テスト
function calcN(r,c){const j=JF(r.u,r.f),l=(r.sub||[]).map(s=>({s,...subE(s,null,null,c)})),no=ngO(r.u,r.f),done=no||l.length>0&&l.every(x=>x.ok);if(!done)return{nat:1,done,l,elig:'ok'};
 const Pg=l.reduce((a,x)=>a+x.s.p,0),r2=no?null:l.reduce((a,x)=>a+x.rate*x.s.p,0)/Pg*100,pq=j?j.q.reduce((a,x)=>a+x[1],0):1,pn=j?j.g.reduce((a,x)=>a+x[1],0):0,g=no?0:pq/(pq+pn),k=j?.k?.[r.y],F=k?k[1]:j?j.F:1,P=k?k[2]:j?pq+pn||1:1,b1=j?j.b:c.bd,cut=k?k[0]:null;
 const g2=cut!=null?(cut*(F+P)-b1*F)/P:c.bd,b2=Math.max(40,Math.min(85,g2)),ct=ctOf(r.s,+r.y),k1=ct&&ctRate(ct,j,c),d2=r2==null?null:r1(r2-b2);
 const o={nat:1,done:true,l,elig:'ok',hasCut:cut!=null,j0:j,r2,b2,d2,g,F,P,ap:!!k?.[3],b1,no,ctr:ct,near:Math.abs(g2-b2)>.01&&cut!=null};
 if(!k1?.ok)return{...o,wait:ct?k1.lack:['共通テスト'],diff:d2??0,rate:r2??0,bd:b2};
 const bd=cut??(b1*F+g2*P)/(F+P),rate=(k1.rate*F+(r2??0)*P*g+g2*P*(1-g))/(F+P),diff=r1(rate-bd);
 return{...o,r1:k1.rate,d1:r1(k1.rate-b1),rate,bd,diff,j:judge(diff,c)}}
function calc(r,c){
 if(r.u===CT){const l=(r.sub||[]).map(s=>({s,...subS(s,c)})),done=l.length>0&&l.every(x=>x.ok),P=l.reduce((a,x)=>a+x.s.p,0);return{ct:1,done,l,elig:'ok',wait:['2次試験'],got:l.reduce((a,x)=>a+x.rate*x.s.p,0),full:P,rate:P?l.reduce((a,x)=>a+x.rate*x.s.p,0)/P*100:0,diff:0,bd:c.bd}}
 if(isK(r.u,r.f))return calcN(r,c);
 if(!isD(r.u,r.f,r.y)){const ek=ekOf(r.u,r.f),eb=ek&&ekBest(r.s,ek),l=(r.sub||[]).map(s=>({s,...subE(s,ek,eb,c)})),elig=ek&&ek.t.length&&['c','x','q','u'].includes(ek.k)&&!(ek.part&&eb.n&&!eb.need)?(eb.hit?'ok':!eb.n?'none':eb.need?'unk':'ng'):'ok',done=l.length>0&&l.every(x=>x.ok)&&l.some(x=>!x.skip);if(!done)return{done,l,ek,eb,elig};
  const w=x=>x.skip?0:x.s.p,P=l.reduce((a,x)=>a+w(x),0),M0=DB.M[r.u]?.[r.f]?.[r.y],M=M0&&P===M0[1]&&l.length===2&&l.every(x=>M0[2][x.s.n]!=null)?M0:null;if(M)for(const x of l)x.a=adj(x.rate*x.s.p,M[2][x.s.n],x.s.p,c);
  const rate=(M?l.reduce((a,x)=>a+x.a,0):l.reduce((a,x)=>a+x.rate*w(x),0))/P*100,ec=EX(r.u,r.f)?.k?.find(x=>sq(r.u).includes(x[0]))?.[1][r.y],cut=M?M[0]/M[1]:C[r.u]?.[r.f]?.[r.y]??(ec?ec/100:null),bd=cut?cut*100:c.bd,diff=r1(rate-bd);
  return{done,l,ek,eb,elig,rate,bd,hasCut:!!cut,std:M,diff,j:judge(diff,c)}}
 const o=U[r.u][r.f],y=o.y[r.y],e=enS(r,c),L=y.s.map(s=>{const vr=r.vr?.[s.k],vs=vr?.m==='q'?subS(vr,c):null,raw=s.d?(e.done?e.pt:null):vs?(vs.ok?r1(vs.rate*s.p):null):r.v?.[s.k]??null,m=s.o?s.o[r.ch]:s.m;return{s,raw,m}}),done=L.every(x=>x.raw!=null);
 if(!done)return{done,L,e};
 let t=0;for(const x of L){x.a=o.adj===1&&x.m!=null?adj(x.raw,x.m,x.s.p,c):x.raw;t+=x.a*(x.s.x||1)}
 const rate=t/y.full*100,bd=y.cut?y.cut/y.full*100:c.bd,diff=r1(rate-bd);
 return{done,L,e,t,full:y.full,cut:y.cut,rate,bd,hasCut:!!y.cut,adj:o.adj,diff,j:judge(diff,c)}}
// その形式の標準の科目数。配点表か、国語のある試験だけ分かる（ほかは0＝判定しない）
const needN=(u,f)=>{if(isK(u,f))return JF(u,f)?.q.length||0;const e=EX(u,f);if(!e||e.pn)return 0;const p=e.pt?.find(x=>sq(u).includes(x[0]));if(p)return p[1].split(' ').length;const al=Object.keys(e.s);return al.includes('国語')?al.filter(n=>n==='英語'||n==='国語').length+(al.some(n=>n!=='英語'&&n!=='国語')&&!/2科目|2教科|併用/.test(f)?1:0):0};
const short=r=>{if(!r.sub||ngO(r.u,r.f)&&isN(r.u)||isD(r.u,r.f,r.y))return null;const n=needN(r.u,r.f),k=r.sub.length;return k<n?[k,n]:null};
const byDate=(a,b)=>b.d.localeCompare(a.d)||(b.id-a.id||0);
const retry=(r,all)=>all.some(o=>o!==r&&!short(o)&&o.s===r.s&&o.u===r.u&&o.f===r.f&&o.y===r.y&&(o.d<r.d||o.d===r.d&&o.id<r.id));
// 共通テストだけの判定。o={j:国公立の形式} か {t:[方式, ボーダー, 配点, 併用]}
const ctPart=o=>(r,c)=>{const a=calc(r,c),k=o.t?tRate(r,o.t[2],c):ctRate(r,o.j,c),bd=o.t?tB(o.t[1]):o.j?o.j.b:c.bd,z={pt:'ct',lb:o.t?'共通テスト利用の判定':'共通テストの判定',l:a.l,elig:'ok',done:a.done,bd,hasCut:true};
 if(!k.ok)return{...z,wait:k.lack};const diff=r1(k.rate-bd);return{...z,rate:k.rate,diff,j:judge(diff,c)}};
// 2次だけの判定。共通テストの記録がなくても出す
const secPart=(r,c)=>{const a=calc(r,c);return{pt:'2',lb:'2次試験の判定',l:a.l,elig:'ok',done:a.done&&a.d2!=null,hasCut:!!a.hasCut,rate:a.r2,bd:a.b2,diff:a.d2,j:a.d2==null?null:judge(a.d2,c)}};
// 共通テストの結果で選べる形式・方式
const ctOpts=(u,n)=>{if(!isN(u))return(DB.T[tKey(n)]||[]).map(t=>({t,h:!!t[3],f:t[0],bt:String(t[1]).replace('-','〜')}));
 const m=new Map();for(const f of formsOf(u)){const j=JF(u,f);if(!j)continue;const k=j.c+'|'+j.b;m.has(k)?m.get(k).fs.push(f):m.set(k,{j,fs:[f],bt:j.b})}const l=[...m.values()].map(o=>({...o,f:o.fs.join('、')}));return l.length?l:[{j:null,fs:[],f:'',bt:null}]};
// 総合判定は直近3回（解き直しを除く）の真ん中。2回以下は低い方
// fn: 記録1件の計算。共通テストだけ・2次だけの判定にも、同じ決まりを使う
function overall(recs,c,fn=calc){const l=recs.filter(r=>!short(r)&&!retry(r,recs)).sort(byDate).map(r=>({r,c:fn(r,c)})).filter(x=>x.c.done&&!x.c.wait).slice(0,3);
 if(!l.length)return null;const n=l.length,s=l.map(x=>x.c.j),d=l.map(x=>x.c.diff).sort((a,b)=>a-b),mid=d[n===3?1:0],sp=Math.max(...s)-Math.min(...s);
 return{el:l[0].c.elig||'ok',j:judge(mid,c),warn:sp===2,n,mid,low:n===2&&sp>0,l}}
