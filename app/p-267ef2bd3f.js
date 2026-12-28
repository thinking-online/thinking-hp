window.__TP_RUN=function(){
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
/* ===== 日本語の折り返し =====
   iPhone（LINE）は言葉の切れ目が分からないので、文節の切れ目に <wbr> を入れる。
   切れ目：句読点のあと／ひらがな2文字以上のあとに、漢字・カタカナ・数字・かっこが来る所
   （「取り返す」のような送りがな1文字では切らない。は・が・を・で・も・へ の1文字のあとは切る）。画面に入った文に自動で付く */
const JW_SEL='p,small,li,dd,.qz-note,.gnote,.sbub-tx,#toastTx,[data-jw]',JW_SKIP='input,textarea,svg,script,style,[contenteditable]';
function jwCuts(t){const cuts=[];let run=0;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(i>0&&/[、。！？!?」』）)]/.test(t[i-1])&&!/[、。！？!?」』）)ー]/.test(c))cuts.push(i);
    else if((run>=2||run===1&&/[はがをでもへ]/.test(t[i-1]))&&/[一-龯々〆ァ-ヴヵヶ0-9０-９A-Za-zＡ-Ｚ「『（(]/.test(c))cuts.push(i);
    run=/[ぁ-ゖ]/.test(c)?run+1:0}
  return cuts}
function jwText(n){let t=n.nodeValue;if(!t)return;const p=n.parentElement;
  if(!p||!p.closest(JW_SEL)||p.closest(JW_SKIP))return;
  // 数字・%・英字と、すぐ後のひらがなは離さない（「80%／の計算」のような折り返しを防ぐ）
  const tj=t.replace(/([0-9０-９%％A-Za-z])(?=[ぁ-ゖ])/g,'$1\u2060');if(tj!==t){n.nodeValue=tj;t=tj}
  if(t.length<8)return;
  const cuts=jwCuts(t);if(!cuts.length)return;
  const f=document.createDocumentFragment();let a=0;
  cuts.forEach(i=>{f.appendChild(document.createTextNode(t.slice(a,i)));f.appendChild(document.createElement('wbr'));a=i});
  f.appendChild(document.createTextNode(t.slice(a)));p.replaceChild(f,n)}
function jwIn(root){if(root.nodeType===3)return jwText(root);if(root.nodeType!==1)return;
  const els=root.matches(JW_SEL)?[root,...root.querySelectorAll(JW_SEL)]:root.closest(JW_SEL)?[root]:root.querySelectorAll(JW_SEL);
  els.forEach(e=>{const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),ns=[];while(w.nextNode())ns.push(w.currentNode);ns.forEach(jwText)})}
new MutationObserver(ms=>ms.forEach(m=>m.type==='characterData'?jwText(m.target):m.addedNodes.forEach(jwIn))).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
jwIn(document.body);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const DRILL_ON=false; /* 問題集は一旦なし。true で戻る */
/* 相棒の名前（生徒が付けられる。本人のポータルの中だけ。LINE・保護者・先生の画面では「シンク」のまま） */
const BN_DEF='シンク';function bn(){return String(store.get('buddy','')||'').replace(/[<>&"'`]/g,'')||BN_DEF}
function applyBuddy(){const n=bn();document.querySelectorAll('.bn').forEach(e=>e.textContent=n);
  document.querySelectorAll('[aria-label*="シンク"],[placeholder*="シンク"],[data-bna],[data-bnp]').forEach(e=>{
    if(e.hasAttribute('aria-label')&&!e.dataset.bna&&e.getAttribute('aria-label').includes('シンク'))e.dataset.bna=e.getAttribute('aria-label');
    if(e.hasAttribute('placeholder')&&!e.dataset.bnp&&e.getAttribute('placeholder').includes('シンク'))e.dataset.bnp=e.getAttribute('placeholder');
    if(e.dataset.bna)e.setAttribute('aria-label',e.dataset.bna.replace(/シンク/g,n));if(e.dataset.bnp)e.setAttribute('placeholder',e.dataset.bnp.replace(/シンク/g,n))})}
const store={get(k,d){try{const v=localStorage.getItem('tpa.'+TP.view+'.'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem('tpa.'+TP.view+'.'+k,JSON.stringify(v))}catch(e){}}};

/* ===== week data: セット3 from 日割り入力(高3&既卒/文系) — the real portal ships this as one small JSON per course per week ===== */
const DATES=TP.dates, DOW=['月','火','水','木','金','土','日'], TODAY=TP.today;
const SUBJ=TP.subj;
const ABBR=TP.abbr;
/* ジャンル：日割りシートの言葉から決める（暗記・講義・演習） */
function genreOf(k,raw){const g0=TP.genreOf(k,raw);if(g0)return g0;
  if(/テスト/.test(raw))return 'テスト';
  if(/暗記|一問一答|キーワード/.test(raw)||['eitan','eijuku','kotan','gkw'].includes(k))return '暗記';
  if(/講義/.test(raw))return '講義';
  return '演習';
}
const GROUP={rv:['復習','var(--warn)'],en:['英語','var(--s-en)'],ja:['国語','var(--s-ja)'],so:['社会','var(--s-so)'],ma:['数学','var(--s-ma)'],sc:['理科','var(--s-sc)'],my:['自分で追加','var(--accent)']};
const DEFAULT_SEL=['eitan','eijuku','eibun','gkw','kotan','kobun','nihon'];
const DEFAULT_DONE=['0-eitan','0-eijuku','0-eibun','0-gkw','0-kotan','0-kobun','1-eitan','1-eijuku','1-eibun','1-gkw','1-kotan','2-eitan','2-kotan'];
let sel=new Set(TP.subj.map(s=>s.k));
let done=new Set(TP.done);
const save=()=>TP.save(done);
const subs=()=>SUBJ.filter(s=>sel.has(s.k));
const tasksOn=d=>d>5?[]:subs().filter(s=>s.d[d]).map(s=>({key:d+'-'+s.k,s,raw:s.d[d]}));
function split(raw){const i=raw.indexOf('｜');return i<0?[raw,'']:[raw.slice(0,i),raw.slice(i+1)]}
function stats(){
  let total=0,dn=0,due=0,dueDone=0;
  for(let d=0;d<6;d++){const t=tasksOn(d).filter(x=>!x.s.mine);total+=t.length;const c=t.filter(x=>done.has(x.key)).length;dn+=c;if(d<=TODAY){due+=t.length;dueDone+=c}}
  const pct=total?Math.round(dn/total*100):0, goal=Math.ceil(total*.8), need=Math.max(0,goal-dn);
  const daysLeft=Math.max(1,6-TODAY); // 水〜土
  const proj=due?Math.min(100,Math.round(dueDone/due*100)):0;
  return{total,dn,pct,goal,need,daysLeft,perDay:Math.ceil(need/daysLeft),proj};
}

/* ===== character ===== */
function face(m){
  const E={normal:'<g class="eyes"><circle cx="40" cy="47" r="4.2" fill="var(--eye)"/><circle cx="60" cy="47" r="4.2" fill="var(--eye)"/><circle cx="41.5" cy="45.5" r="1.3" fill="#fff"/><circle cx="61.5" cy="45.5" r="1.3" fill="#fff"/></g>',
    happy:'<path d="M35 49 Q40 42 45 49 M55 49 Q60 42 65 49" stroke="var(--eye)" stroke-width="3" fill="none" stroke-linecap="round"/>',
    think:'<g class="eyes"><circle cx="43" cy="44" r="3.6" fill="var(--eye)"/><circle cx="63" cy="44" r="3.6" fill="var(--eye)"/></g><path d="M37 38 L46 36 M57 36 L66 38" stroke="var(--eye)" stroke-width="2" stroke-linecap="round"/>',
    down:'<g class="eyes"><circle cx="40" cy="50" r="3.6" fill="var(--eye)"/><circle cx="60" cy="50" r="3.6" fill="var(--eye)"/></g>',
    fire:'<circle cx="40" cy="48" r="4.6" fill="var(--eye)"/><circle cx="60" cy="48" r="4.6" fill="var(--eye)"/><circle cx="41.5" cy="46.5" r="1.6" fill="#fff"/><circle cx="61.5" cy="46.5" r="1.6" fill="#fff"/><path d="M34 40 L45 43 M66 40 L55 43" stroke="var(--eye)" stroke-width="2.4" stroke-linecap="round"/>',
    sleepy:'<path d="M35 48 H45 M55 48 H65" stroke="var(--eye)" stroke-width="3" stroke-linecap="round"/>'};
  const M={normal:'<path d="M45 57 Q50 61 55 57" stroke="var(--eye)" stroke-width="2.4" fill="none" stroke-linecap="round"/>',happy:'<path d="M43 55 Q50 65 57 55 Z" fill="var(--eye)"/>',think:'<path d="M47 59 H54" stroke="var(--eye)" stroke-width="2.4" stroke-linecap="round"/>',down:'<path d="M46 59 Q50 61 54 59" stroke="var(--eye)" stroke-width="2.2" fill="none" stroke-linecap="round"/>',fire:'<path d="M43 55 Q50 64 57 55" stroke="var(--eye)" stroke-width="2.6" fill="none" stroke-linecap="round"/>',sleepy:'<circle cx="50" cy="59" r="2.2" fill="var(--eye)"/>'};
  const ch=(m==='happy'||m==='fire')?'<circle cx="32" cy="56" r="3.5" fill="var(--cheek)" opacity=".8"/><circle cx="68" cy="56" r="3.5" fill="var(--cheek)" opacity=".8"/>':'';
  return (E[m]||E.normal)+(M[m]||M.normal)+ch;
}
const body=m=>'<line x1="50" y1="18" x2="50" y2="9" stroke="var(--char)" stroke-width="3" stroke-linecap="round"/><circle class="bulb" cx="50" cy="7" r="4.5" fill="'+(m==='think'||m==='fire'?'var(--bulb)':'var(--laptop)')+'"/><rect x="16" y="18" width="68" height="64" rx="30" fill="var(--char)"/><rect x="25" y="31" width="50" height="36" rx="17" fill="var(--face)"/>'+face(m)+'<rect x="30" y="78" width="14" height="8" rx="4" fill="var(--char)"/><rect x="56" y="78" width="14" height="8" rx="4" fill="var(--char)"/>';
const CH={full:'img/9ce0c8160a.webp',head:'img/bfe5302c08.webp'};
/* 表情ごとの絵（そろったらここに足す）。無い表情は「ふつう」を使う */
const CH_EXPR={"think":{"head":"img/3c2cd0a592.webp"},"happy":{"full":"img/3f42b75550.webp","head":"img/847a77fff6.webp"},"worry":{"full":"img/386701c401.webp","head":"img/6b693f691a.webp"},"sleepy":{"full":"img/b84918af91.webp","head":"img/665b9d9472.webp"},"cheer":{"full":"img/ecf627ba2a.webp","head":"img/847a77fff6.webp"},"fire":{"head":"img/847a77fff6.webp","full":"img/f36b178f2a.webp"},"wow":{"full":"img/5a657d42fe.webp","head":"img/a0ec83335d.webp"}};
const charSVG=(m='normal')=>'<img class="chimg" src="'+((CH_EXPR[m]||{}).head||CH.head)+'" alt="" draggable="false">';
const charFull=(m='normal')=>'<img class="chfull" src="'+((CH_EXPR[m]||{}).full||CH.full)+'" alt="" draggable="false">';
const TYP={"full":"img/b116e7744d.webp","L":"img/5ce4bdfd5d.webp","R":"img/9fab7cf0f5.webp","pL":[16.89,62.22,27.41],"pR":[59.85,62.22,27.41]};
const typing=()=>'<div class="scn typ"><img class="chfull" src="'+TYP.full+'" alt="" draggable="false"><img class="hand l" src="'+TYP.L+'" alt="" style="left:'+TYP.pL[0]+'%;top:'+TYP.pL[1]+'%;width:'+TYP.pL[2]+'%"><img class="hand r" src="'+TYP.R+'" alt="" style="left:'+TYP.pR[0]+'%;top:'+TYP.pR[1]+'%;width:'+TYP.pR[2]+'%"><span class="scn-d" aria-hidden="true"><i></i><i></i><i></i></span></div>';
const RD={"head":"img/404a0609d0.webp","body":"img/f0b18fb511.webp","piv":[50.0,52.97]};
const PAPER=["img/069484e4d5.webp","img/e26dda18a1.webp","img/f0ffe13cc2.webp"];
const paperRead=()=>'<div class="scn pr">'+PAPER.map((u,i)=>'<img class="chfull f'+i+'" src="'+u+'" alt="" draggable="false">').join('')+'<span class="scn-d" aria-hidden="true"><i></i><i></i><i></i></span></div>';
const reading=()=>'<div class="scn rd"><img class="chfull" src="'+RD.body+'" alt="" draggable="false"><img class="rdh" src="'+RD.head+'" alt="" draggable="false" style="transform-origin:'+RD.piv[0]+'% '+RD.piv[1]+'%"><span class="scn-d" aria-hidden="true"><i></i><i></i><i></i></span></div>';
const scn=(dots)=>'<div class="scn sway">'+charFull('think')+(dots?'<span class="scn-d" aria-hidden="true"><i></i><i></i><i></i></span>':'')+'</div>';
const SCENES={type:['カタカタ…',typing()],think:['うーん…',scn(true)],book:['読んでる…',reading()],read:['問題を読んでる…',paperRead()]};
function paintChars(m='normal'){$$('.avbtn.cav').forEach(e=>e.innerHTML=charSVG(m));$('#sheetAv').innerHTML=charSVG(m)}

/* ===== shared ui ===== */
const check='<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';
function ring(c,t,today){const r=11,C=2*Math.PI*r,p=t?c/t:0,full=t&&c>=t;
  return '<svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="'+r+'" fill="none" stroke="var(--sunken)" stroke-width="4"/>'+(p>0?'<circle cx="15" cy="15" r="'+r+'" fill="none" stroke="'+(full?'var(--good)':'var(--accent)')+'" stroke-width="4" stroke-linecap="round" stroke-dasharray="'+(C*p)+' '+C+'" transform="rotate(-90 15 15)"/>':'')+(full?'<path d="M10.5 15.5l3 2.8 5.2-6" fill="none" stroke="var(--good)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>':'')+'</svg>'}
function daysStrip(el,selDay,onPick){
  el.innerHTML=DATES.map((dt,d)=>{const t=tasksOn(d);const c=t.filter(x=>done.has(x.key)).length;
    const inner=d===6?'<svg viewBox="0 0 30 30" aria-hidden="true"><rect x="5" y="5" width="20" height="20" rx="6" fill="var(--warn-soft)"/><text x="15" y="19.5" text-anchor="middle" font-size="10" font-weight="700" fill="var(--warn)">テ</text></svg>':ring(c,t.length);
    return '<button type="button" class="day'+(d===TODAY?' today':'')+(d===selDay?' sel':'')+'" data-d="'+d+'" aria-label="'+dt+'（'+DOW[d]+'）"><span class="w">'+DOW[d]+'</span>'+inner+'<span class="d">'+dt.split('/')[1]+'</span></button>'}).join('');
  el.querySelectorAll('.day').forEach(b=>b.onclick=()=>onPick(+b.dataset.d));
}
function renderBoard(){
  const ss=subs();
  let h='<thead><tr><th scope="col"><span class="sr">科目</span></th>'+DATES.map((d,i)=>'<th scope="col"><button type="button" class="bd'+(i===todoDay?' sel':'')+(i===TODAY?' today':'')+'" data-bd="'+i+'"><span>'+DOW[i]+'</span><b class="num">'+d.split('/')[1]+'</b></button></th>').join('')+'</tr></thead><tbody>';
  let last='';
  ss.forEach(s=>{
    if(s.g!==last){last=s.g;h+='<tr class="gr" style="--gc:'+GROUP[s.g][1]+'"><th colspan="8"><span class="gico">'+GROUP[s.g][0][0]+'</span>'+GROUP[s.g][0]+'</th></tr>'}
    h+='<tr style="--gc:'+GROUP[s.g][1]+'"><th scope="row"><span class="sblk sm">'+ABBR[s.k]+'</span></th>';
    for(let d=0;d<7;d++){
      if(s.mine&&!s.d[d]){h+='<td></td>';continue}
      if(d===6){h+='<td><button type="button" class="bk test" data-bd="6" aria-label="'+esc(s.n)+' 小テスト">テ</button></td>';continue}
      const key=d+'-'+s.k,on=done.has(key),st=on?'done':d<TODAY?'late':d===TODAY?'now':'next';
      h+='<td><button type="button" class="bk '+st+(d===todoDay?' col':'')+'" data-bd="'+d+'" aria-label="'+esc(s.n)+' '+DATES[d]+' '+({done:'できた',late:'まだ',now:'今日',next:'これから'})[st]+'">'+(on?'<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg>':'')+'</button></td>';
    }
    h+='</tr>';
  });
  h+='</tbody><tfoot><tr><th scope="row"><span class="sr">達成</span></th>'+DATES.map((d,i)=>{if(i===6)return '<td></td>';const t=tasksOn(i),c=t.filter(x=>done.has(x.key)).length;return '<td class="num">'+c+'/'+t.length+'</td>'}).join('')+'</tr></tfoot>';
  $('#board').innerHTML=h;
  $$('#board [data-bd]').forEach(b=>b.onclick=()=>{todoDay=+b.dataset.bd;renderTodo()});
}
function taskRow(x){const[mt,rg]=split(x.raw);const on=done.has(x.key);
  if(x.s.mine&&x.s.n==='自分で追加')return '<label class="task'+(on?' done':'')+'" style="--gc:'+GROUP.my[1]+'"><span class="sblk">自分</span><span class="tx"><span class="sn">'+esc(x.raw)+'</span></span><input type="checkbox" data-key="'+x.key+'"'+(on?' checked':'')+' aria-label="'+esc(x.raw)+'"><span class="box">'+check+'</span></label>';
  const zen=t=>esc(t).replace(/\(/g,'（').replace(/\)/g,'）');
  const chunks=t=>(x.s.g==='rv'?t.split('・'):[t]).map(c=>'<span class="ch">'+zen(c)+'</span>').join('');
  const detail=!rg?chunks(mt):(mt===x.s.n?chunks(rg):'<b class="ch">'+zen(mt)+'</b>'+chunks(rg));
  const gk=x.s.og||x.s.g, gen=x.s.mine?'':x.s.g==='rv'?'復習':genreOf(x.s.k,x.raw);
  return '<label class="task'+(on?' done':'')+'" style="--gc:'+GROUP[gk][1]+'"><span class="sblk">'+(ABBR[x.s.k]||esc(x.s.n.slice(0,2)))+'</span><span class="tx"><span class="sn">'+esc(x.s.n)+(gen?'<span class="gtag'+(gen==='復習'?' rv':'')+'">'+gen+'</span>':'')+'</span><span class="rg">'+detail+'</span></span><input type="checkbox" data-key="'+x.key+'"'+(on?' checked':'')+' aria-label="'+esc(x.s.n)+'"><span class="box">'+check+'</span></label>'}
/* tasks grouped by 教科 (英語・国語・社会・数学), 科目 as the row title */
function grouped(list,emptyMsg){
  if(!list.length)return '<div class="group"><div class="empty">'+emptyMsg+'</div></div>';
  return ['rv','en','ja','so','ma','sc','my'].map(g=>{const t=list.filter(x=>x.s.g===g);if(!t.length)return '';
    const c=t.filter(x=>done.has(x.key)).length,G=GROUP[g];
    return '<section class="group tg'+(c===t.length?' all':'')+'" style="--gc:'+G[1]+'" aria-label="'+G[0]+'"><div class="ghead"><span class="gico">'+G[0][0]+'</span><span class="gt"><b>'+G[0]+'</b>'+(g==='rv'?'<small class="gnote">'+bn()+'が追加。達成率の外</small>':g==='my'?'<small class="gnote">週の80%には数えません</small>':'')+'</span><span class="gc num">'+(c===t.length?'完了 ':'')+c+' / '+t.length+'</span><span class="gbar"><i style="width:'+(c/t.length*100)+'%"></i></span></div>'+t.map(x=>g==='my'?'<div class="myrow">'+taskRow(x)+'<button type="button" class="mydel" data-mydel="'+esc(x.key)+'" aria-label="'+esc(x.raw)+'を消す"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>':taskRow(x)).join('')+'</section>'}).join('');
}
let gotXp=0;
function taskXp(on){if(!TP.on('lv')||typeof ME==='undefined')return 0;const w=ME.week[1],per=Math.max(1,Math.round(w[3]/Math.max(1,stats().total)));const d=on?Math.min(per,w[3]-w[2]):-Math.min(per,w[2]);
  const l0=lvOf(ME.total);w[2]+=d;ME.total+=d;ME.month+=d;renderLv();return on&&d>0?(lvOf(ME.total)>l0?-d:d):0}
function bindChecks(root){root.querySelectorAll('input[data-key]').forEach(c=>c.onchange=()=>{c.checked?done.add(c.dataset.key):done.delete(c.dataset.key);save();gotXp=taskXp(c.checked);renderAll();if(c.checked){if(gotXp<0&&!skPlaying){const l=lvOf(ME.total)-1;gotXp=0;playLv(l)}else celebrate()}})}
let toastT;
function toast(t,m='happy'){$('#toastAv').innerHTML=charSVG(m);const x=gotXp;gotXp=0;
  if(x<0){t='レベルアップ！ Lv'+lvOf(ME.total)+'になった';m='cheer'}
  $('#toastTx').innerHTML=(x?'<b class="txp num">+'+Math.abs(x)+' XP</b>':'')+esc(t);$('#toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>$('#toast').classList.remove('on'),2600)}
let celeT;function showCele(t,sub){const c=$('#cele');if(!c)return;c.innerHTML='<div class="cele-in"><span class="cf" aria-hidden="true">'+Array.from({length:14},(_,i)=>'<i style="--x:'+(((i*37)%100)-50)+'px;--r:'+((i*53)%360)+'deg;--d:'+(i%5)*.05+'s;--c:'+['#2d5bd2','#f2b84b','#1f8a5b','#e86f8f'][i%4]+'"></i>').join('')+'</span>'+charFull('cheer')+'<b>'+esc(t)+'</b><span>'+esc(sub)+'</span></div>';c.hidden=false;c.classList.remove('on');void c.offsetWidth;c.classList.add('on');clearTimeout(celeT);celeT=setTimeout(()=>{c.hidden=true},2600)}
window.thinkingDemo={cele:()=>playStk(true)};
function celebrate(){const s=stats();const today=tasksOn(TODAY),left=today.filter(x=>!done.has(x.key)).length;
  if(s.total&&s.need===0&&s.dn===s.goal){playStk()}
  else if(left===0)toast('今日の分全部終わり。おつかれ！','happy');
  else toast('あと'+s.need+'個で今週の80%。今日は残り'+left+'個','happy')}

/* ===== home ===== */
const H=new Date().getHours();
/* 今日の順番：短い物から（復習 → 暗記 → 演習 → 講義） */
const MIN={'復習':10,'暗記':15,'演習':25,'講義':30};
const genreKey=x=>x.s.g==='rv'?'復習':genreOf(x.s.k,x.raw);
const ORDER=['復習','暗記','演習','講義'];
let focusKey=null;
const TIP={'復習':'1回目に×だった問題だけ。全部やり直さなくていいよ','暗記':'10分で1周して、×だった所だけもう1周','演習':'解く前に、何の単元か1秒だけ思い出してから','講義':'見終わったら、要点を3行だけメモ'};
let pref=store.get('orderPref',{eitan:3}),later=TP.later.slice();
const prefOf=x=>Math.min(5,pref[x.s.k]||0);
function todayList(){
  const L=[...reviewsToday(),...tasksOn(TODAY)];
  return L.sort((a,b)=>{const la=later.indexOf(a.key),lb=later.indexOf(b.key);
    if((la>=0)!==(lb>=0))return la>=0?1:-1;if(la>=0)return la-lb;
    return (ORDER.indexOf(genreKey(a))-ORDER.indexOf(genreKey(b)))||(prefOf(b)-prefOf(a))});
}
function learnPick(x){if(!x||x.s.g==='rv')return;pref[x.s.k]=(pref[x.s.k]||0)+1;store.set('orderPref',pref)}
function rowMini(x,isDone){const[mt,rg]=split(x.raw);const g=x.s.og||x.s.g,gen=genreKey(x);
  return '<div class="nrow'+(isDone?' done':'')+'" style="--gc:'+GROUP[g][1]+'"><button type="button" class="nmain" data-focus="'+x.key+'"'+(isDone?' disabled':'')+'><span class="sblk sm2">'+(ABBR[x.s.k]||'')+'</span><span class="tx"><b>'+esc(x.s.n)+'</b><small>'+esc(mt===x.s.n?rg:(mt+(rg?' '+rg:'')))+'</small></span></button><label class="nchk"><input type="checkbox" data-key="'+x.key+'"'+(isDone?' checked':'')+' aria-label="'+esc(x.s.n)+'を終わりにする"><span class="box">'+check+'</span></label></div>'}
/* 保護者への連絡（保護者アラート）：これまでの回数と、今週の見込み */
const PARENT_ALERTS=[['1/24','やることリストが72%'],['2/1','Boostを連絡なしで欠席']];
function alertState(){
  const st=stats(),remDays=Math.max(1,6-TODAY),openToday=tasksOn(TODAY).filter(x=>!done.has(x.key)).length;
  if(st.need===0)return{lv:'clear',st};
  const perDay=Math.ceil(st.need/remDays),hard=perDay>subs().length*0.9;
  if(st.proj>=80&&!hard)return{lv:'ok',st,perDay};
  return{lv:(remDays<=2||hard)?'red':'amber',st,remDays,perDay,todayNeed:Math.min(openToday,perDay),openToday};
}
function renderAlert(){if(!TP.on('alert')){const b=$('#alertBox'),r=$('#alertRec');if(b)b.hidden=true;if(r){r.hidden=true;if(r.previousElementSibling)r.previousElementSibling.hidden=true}return}
  const a=alertState(),n=PARENT_ALERTS.length,box=$('#alertBox');
  if(a.lv==='clear'||a.lv==='ok'){box.hidden=a.lv==='clear';box.className='alert ok';box.innerHTML=a.lv==='ok'?'<p class="al-ok">このペースなら、日曜の判定はクリア。</p>':'';}
  else{
    box.hidden=false;box.className='alert '+a.lv;
    const head=a.lv==='red'?'あと'+a.remDays+'日。<wbr>80%に届かないと、<wbr>日曜の夜に<wbr>保護者へ<wbr>連絡がいきます<wbr>（'+(n+1)+'回目）':'このままだと、<wbr>日曜の夜に<wbr>保護者へ<wbr>連絡がいきます';
    box.innerHTML='<div class="al-head"><span class="cav al-av">'+charSVG('worry')+'</span><b>'+head+'</b></div>'+
      '<div class="al-nums"><div><span>今週</span><b class="num">'+a.st.pct+'%</b><small>このペースだと'+a.st.proj+'%</small></div><div><span>判定まで</span><b class="num">'+a.remDays+'日</b><small>日曜 23:59</small></div><div><span>1日あたり</span><b class="num">'+a.perDay+'個</b><small>やれば届く</small></div></div>'+
      '<p class="al-do">'+(a.todayNeed>0?'今日あと<b class="num">'+a.todayNeed+'</b>個やれば、ペースに戻せる。':'今日の分は終わってる。明日'+a.perDay+'個やれば届く。')+'</p>'+
      (a.todayNeed>0?'<button class="btn al-go" type="button" id="alGo">今日の分を始める</button>':'');
    const g=$('#alGo');if(g)g.onclick=()=>$('#focus').scrollIntoView({block:'start',behavior:'smooth'});
  }
  // 記録のカード
  const rec=$('#alertRec');if(!rec)return;
  const lv=n>=9?'red':n>=7?'amber':'';
  rec.innerHTML='<div class="ar-top"><div><div class="k">これまでの連絡</div><div class="v num">'+n+'<small> 回</small></div></div><div class="ar-now '+(a.lv==='amber'||a.lv==='red'?'ng':'ok')+'">'+(a.lv==='clear'?'今週はクリア済み':a.lv==='ok'?'今週は連絡なしの見込み':'今週このままだと '+(n+1)+'回目')+'</div></div>'+
    '<div class="ladder2" aria-hidden="true">'+Array.from({length:10},(_,i)=>'<i class="'+(i<n?'on ':'')+(i===n&&(a.lv==='amber'||a.lv==='red')?'next ':'')+(i>=8?'last':'')+'">'+(i===8?'最終警告':i===9?'退塾':i+1)+'</i>').join('')+'</div>'+
    '<p class="ar-rule">9回目で最終警告、10回目で退塾になります。連絡は「週の80%」と「Boostの出席（休む時は、テスト日の20:00までに保護者がフォームで連絡）」で防げます。</p>'+
    '<div class="ar-hist">'+PARENT_ALERTS.map(h=>'<div><time class="num">'+h[0]+'</time><span>'+h[1]+'</span></div>').join('')+'</div>';
}
let firstPaint=true,countedTest=false;
/* メーター：0〜100%。80%から先は「クリアの範囲」。針は今の達成、薄い印はこのペースの見込み */
function gauge(v,proj,sz){
  const cx=60,cy=60,R=46,W=sz==='s'?9:11,pt=(x,r)=>{const a=Math.PI*(1-x/100);return[(cx+r*Math.cos(a)).toFixed(2),(cy-r*Math.sin(a)).toFixed(2)]},arc=(a,b,r)=>{const p=pt(a,r),q=pt(b,r);return 'M'+p[0]+' '+p[1]+' A'+r+' '+r+' 0 0 1 '+q[0]+' '+q[1]};
  const ok=v>=80,col=ok?'var(--good)':'var(--accent)',z1=pt(80,R+W/2+3),z0=pt(80,R-W/2-3),pr=proj!=null?[pt(proj,R+W/2+2),pt(proj,R-W/2-2)]:null,lab=pt(80,R+W/2+12);
  return '<svg viewBox="0 0 120 70" class="gauge'+(firstPaint&&!RM()?' in':'')+'" role="img" aria-label="今週 '+v+'%。80%でクリア">'+
    '<path d="'+arc(0,100,R)+'" fill="none" stroke="var(--sunken)" stroke-width="'+W+'" stroke-linecap="round"/>'+
    '<path d="'+arc(80,100,R)+'" fill="none" stroke="var(--good-soft)" stroke-width="'+W+'" stroke-linecap="round"/>'+
    (v>0?'<path class="gv" d="'+arc(0,Math.max(1,Math.min(100,v)),R)+'" fill="none" stroke="'+col+'" stroke-width="'+W+'" stroke-linecap="round" pathLength="100" style="--v:'+v+'"/>':'')+
    '<line x1="'+z0[0]+'" y1="'+z0[1]+'" x2="'+z1[0]+'" y2="'+z1[1]+'" stroke="var(--ink)" stroke-width="2"/>'+
    (sz==='s'?'':'<text x="'+lab[0]+'" y="'+lab[1]+'" font-size="8" font-weight="700" fill="var(--ink2)" text-anchor="middle" font-family="Inter,sans-serif">80</text>')+
    (pr&&proj<100&&proj!==v?'<line x1="'+pr[1][0]+'" y1="'+pr[1][1]+'" x2="'+pr[0][0]+'" y2="'+pr[0][1]+'" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="2 2"/>':'')+
    '<g class="needle" style="--deg:'+(Math.min(100,v)*1.8)+'deg"><line x1="'+cx+'" y1="'+cy+'" x2="'+(cx-R+W/2+6)+'" y2="'+cy+'" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/></g><circle cx="'+cx+'" cy="'+cy+'" r="4.5" fill="var(--ink)"/></svg>';
}
const RM=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function countUp(el){if(!el||RM())return;const to=parseFloat(el.textContent),dec=(el.textContent.split('.')[1]||'').length;if(!(to>0))return;const t0=performance.now(),D=700;const step=t=>{const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3);el.textContent=(to*e).toFixed(dec);if(k<1)requestAnimationFrame(step);else el.textContent=to.toFixed(dec)};requestAnimationFrame(step)}
/* 「この後」と「終わった」の一覧（今やるを変えた時もここだけ作り直す） */
function renderRest(L,open,fin){const f=open.find(x=>x.key===focusKey),rest=open.filter(x=>x!==f);
  $('#nextHead').hidden=!rest.length;$('#nextList').hidden=!rest.length;
  $('#nextList').innerHTML=rest.map(x=>rowMini(x,false)).join('');
  $('#doneBox').hidden=!fin.length;$('#doneSum').textContent='終わった '+fin.length+'個';
  $('#doneList').innerHTML=fin.map(x=>rowMini(x,true)).join('');
  bindChecks($('#nextList'));bindChecks($('#doneList'));
  $$('#nextList [data-focus]').forEach(b=>b.onclick=()=>{const k=b.dataset.focus;learnPick(L.find(x=>x.key===k));$('#focus').scrollIntoView({block:'nearest',behavior:'smooth'});fGo(k,true);toast('先にやるね。今やるに入れたよ','happy')})}
/* 今やる：左右にずらして選ぶ。上の丸は今どこかの目印（押してもそこへ動く） */
let fGo=()=>{};
function bindFocusSwipe(L,open){const sw=$('#fSw');if(!sw)return;const pans=[...sw.children];
  const idxOf=k=>Math.max(0,pans.findIndex(p=>p.dataset.k===k));
  const mark=k=>{focusKey=k;pans.forEach(p=>p.classList.toggle('on',p.dataset.k===k));
    $$('#focus .sq').forEach(b=>{const on=b.dataset.pick===k;b.classList.toggle('cur',on);const x=L.find(z=>z.key===b.dataset.pick);if(x)b.setAttribute('aria-label',x.s.n+(on?'（今やる）':''))});
    const cs=$('#focus .sq.cur');if(cs){const w=cs.parentElement;w.scrollTo({left:Math.max(0,cs.offsetLeft-w.clientWidth/2+cs.offsetWidth/2),behavior:RM()?'auto':'smooth'})}
    const i=idxOf(k);$$('#focus [data-fstep]').forEach(b=>b.disabled=(+b.dataset.fstep<0?i===0:i===pans.length-1));
    renderRest(L,open,L.filter(x=>done.has(x.key)))};
  const stepW=()=>pans.length>1?pans[1].offsetLeft-pans[0].offsetLeft:sw.clientWidth;
  fGo=(k,smooth)=>{const i=idxOf(k);sw.scrollTo({left:i*stepW(),behavior:smooth&&!RM()?'smooth':'auto'});mark(pans[i].dataset.k)};
  sw.scrollLeft=idxOf(focusKey)*stepW();mark(focusKey);
  let t=0,user=false;
  sw.addEventListener('pointerdown',()=>user=true,{passive:true});sw.addEventListener('touchstart',()=>user=true,{passive:true});
  const settle=()=>{const i=Math.max(0,Math.min(pans.length-1,Math.round(sw.scrollLeft/stepW()))),k=pans[i].dataset.k;
    if(k!==focusKey){mark(k);if(user){learnPick(L.find(x=>x.key===k));if(!store.get('fSwiped',0)){store.set('fSwiped',1);const h=$('#fHintT');if(h)h.textContent='これを今やる'}}}user=false};
  sw.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(settle,90)},{passive:true});
  $$('#focus [data-pick]').forEach(b=>b.onclick=()=>{learnPick(L.find(x=>x.key===b.dataset.pick));fGo(b.dataset.pick,true)});
  $$('#focus [data-fstep]').forEach(b=>b.onclick=()=>{const i=idxOf(focusKey)+(+b.dataset.fstep);if(pans[i])fGo(pans[i].dataset.k,true)});
  if(store.get('fSwiped',0)){const h=$('#fHintT');if(h)h.textContent=''}}
/* シンクのひとこと。押すと次のひとことへ
   1. 毎晩、記録（課題のペース・曜日や科目の傾向・自習室に来る時間）を分析して作っておいたもの（netlify/lib/buddy.mjs）。今の場面に合うものを先に出す
   2. 足りない分は、画面のプログラムで作る（AI なし）
   開くたびに AI を呼ばないので、何回開いてもお金は増えない */
let bubI=0;
const DEMO_BUDDY={morning:['朝に1個終わらせた日は、達成率が高い。今日も英語の1個から','4日続けて課題を終わらせてる。今日つなげたら5日'],day:['古文の達成率がこの2週間で54%。昼は古文単語の1個だけやっておこう','今週は80%まであと少し。夜にまとめてやるより、今1個'],evening:['いつも自習室は20時台。今日もその時間に入って、残りを片付けよう','課題を終わらせるのはたいてい22時ごろ。今日は1時間早く終わらせてみよう'],night:['もう遅いから、今日はここまで。明日は英語から始めよう'],room:['自習室、入ったね。いつもより早い。この勢いで数学までいこう'],done:['今日の分、全部終わった。古文も入れて終えたのは今週はじめて']};
function bubSlot(h,inRoom,allDone){return inRoom?'room':allDone?'done':h>=4&&h<11?'morning':h>=11&&h<17?'day':h>=17&&h<23?'evening':'night'}
function bubFmt(t){return esc(t).replace(/(\d+)(個|日|%|時間|回|分)/g,'<b>$1$2</b>')}
function bubbleLines(){const s=stats(),L=todayList(),open=L.filter(x=>!done.has(x.key)),out=[];
  const h=new Date().getHours(),hi=h>=4&&h<10?'おはよう':h<17?'おつかれ':h<23?'こんばんは':'夜おそくまでおつかれ';
  const nm=(window.TP&&TP.real)?(TP.given||''):''+TP.given+'';
  const room=window.TP&&TP.room;
  const bud=(window.TP&&TP.real)?TP.buddy:DEMO_BUDDY;
  if(bud){const sl=bubSlot(h,room&&room.in,L.length&&!open.length),order=[sl].concat(sl==='room'||sl==='done'?[bubSlot(h)]:[]);
    order.forEach(k=>(bud[k]||[]).forEach(t=>{if(typeof t==='string'&&t)out.push(bubFmt(t))}))}
  if(room&&room.in)out.push('自習室、いま入ってるね。その調子');
  if(L.length&&open.length)out.push('今日の残りは<b>'+open.length+'個</b>。'+esc((open[0].s&&open[0].s.n)||'上')+'からいく？');
  else if(L.length)out.push('今日の分、もう全部終わってる。えらい');
  if(s.total){if(s.need===0)out.push('今週の80%はもうクリア。この調子で');else out.push('今週の80%まで、あと<b>'+s.need+'個</b>');}
  const g1=goals()[0],nx=(g1&&g1.exam_date&&daysTo(g1.exam_date)>=0)?g1:nextExam();if(nx){const d=daysTo(nx.exam_date);out.push(d===0?'今日は'+esc(gname(nx))+'の本番。いってらっしゃい':esc(nx.university)+'の本番まで、あと<b>'+d+'日</b>')}
  else out.push('志望校の試験日を入れると、本番まであと何日か数えるよ');
  if(!out.length)out.push('わからない問題があったら、写真で聞いてね');
  return {hi:hi+(nm?'、'+esc(nm):''),lines:out};}
function renderBubble(flip){const el=$('#sBubTx');if(!el)return;const b=bubbleLines(),i=bubI%b.lines.length;
  el.innerHTML=b.hi+'。'+b.lines[i];const box=el.parentNode;if(flip){box.classList.remove('sbnew');void box.offsetWidth;box.classList.add('sbnew')}}
function nextBubble(){bubI++;renderBubble(true)}
function renderHome(){
  const s=stats();renderBubble();
  $('#hello').textContent=(H<11&&H>=5?'おはよう':H<18&&H>=11?'こんにちは':'こんばんは')+(TP.given?'、'+TP.given:'');
  const L=todayList(),open=L.filter(x=>!done.has(x.key)),fin=L.filter(x=>done.has(x.key));
  // 今日のリング
  const r=26,C=2*Math.PI*r,pc=L.length?fin.length/L.length:0;
  $('#tRing').innerHTML='<circle cx="32" cy="32" r="'+r+'" fill="none" stroke="var(--sunken)" stroke-width="8"/>'+(pc>0?'<circle class="'+(firstPaint?'draw':'')+'" style="--c:'+(C*pc)+'" cx="32" cy="32" r="'+r+'" fill="none" stroke="var(--good)" stroke-width="8" stroke-linecap="round" stroke-dasharray="'+(C*pc)+' '+C+'" transform="rotate(-90 32 32)"/>':'')+'<text x="32" y="37" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)" font-family="Inter,sans-serif">'+Math.round(pc*100)+'%</text>';
  $('#tDone').textContent=fin.length;$('#tAll').textContent=L.length;
  $('#tLeft').textContent=open.length?'残り '+open.length+'個':'今日の分は全部終わり';
  // 今週（1行）
  $('#wkGauge').innerHTML=gauge(s.pct,s.proj);$('#wkPct').textContent=s.pct;
  $('#wkProj').textContent=!s.total?'やることはまだありません':s.need===0?'今週はクリア':'このペースだと '+s.proj+'%';$('#wkProj').className='wl-p '+(s.total&&(s.need===0||s.proj>=80)?'ok':'ng');
  $('#wkNeed').textContent=s.need?'あと'+s.need+'個で80%。クリアで連続'+(WEEK_STREAK+1)+'週':'連続'+(WEEK_STREAK+1)+'週につながった';
  $('#wlDays').innerHTML=DOW.slice(0,6).map((w,d)=>{const t=tasksOn(d),c=t.filter(x=>done.has(x.key)).length,r=t.length?c/t.length:0,cl=d>TODAY?'fut':r>=1?'full':r>0?'part':'none';return '<i class="'+cl+(d===TODAY?' td':'')+'" title="'+w+' '+c+'/'+t.length+'"><span>'+w+'</span></i>'}).join('');
  $('#wkNeed').className='wl-s '+(s.need===0||s.proj>=80?'ok':'ng');
  // 今やる1つ
  if(!open.find(x=>x.key===focusKey))focusKey=open[0]?open[0].key:null;
  const f=open.find(x=>x.key===focusKey);
  if(f){const[mt,rg]=split(f.raw),gen=genreKey(f),g=f.s.og||f.s.g,pdf=(SUBJ.find(z=>z.k===f.s.k)||{}).pdf,idx=open.indexOf(f)+1;
    $('#focus').style.setProperty('--gc',GROUP[g][1]);
    const seq=fin.concat(open);
    const pan=x=>{const[mt2,rg2]=split(x.raw),gn=genreKey(x),pd=(SUBJ.find(z=>z.k===x.s.k)||{}).pdf,gk=x.s.og||x.s.g;
      return '<div class="fpan'+(x===f?' on':'')+'" data-k="'+x.key+'" style="--gc:'+GROUP[gk][1]+'" aria-label="'+esc(x.s.n)+'">'+
      '<div class="fmain"><span class="sblk lg">'+(ABBR[x.s.k]||'')+'</span><div class="tx"><b>'+esc(x.s.n)+'</b><span class="gtag'+(gn==='復習'?' rv':'')+'">'+gn+'</span></div></div>'+
      '<p class="fwhat">'+(mt2===x.s.n?'':'<b>'+esc(mt2.replace(/\(/g,'（').replace(/\)/g,'）'))+'</b>')+'<span>'+esc((rg2||'').replace(/\(/g,'（').replace(/\)/g,'）'))+'</span></p>'+
      '<div class="ftip"><span class="cav">'+charSVG('happy')+'</span><span>'+TIP[gn]+'</span></div>'+
      (pd?'<div class="fsub"><button class="btn ghost" type="button" data-fpdf="'+x.s.k+'">プリントを開く</button></div>':'')+
      '<button class="btn fdone" type="button" data-fdone="'+x.key+'"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg>終わった</button></div>'};
    $('#focus').innerHTML='<div class="steps" role="list" aria-label="今日の順番">'+seq.map(x=>{const d=done.has(x.key),cur=x===f,gk=x.s.og||x.s.g;return '<button type="button" role="listitem" class="sq'+(d?' d':'')+(cur?' cur':'')+'" style="--gc:'+GROUP[gk][1]+'" '+(d?'disabled':'data-pick="'+x.key+'"')+' aria-label="'+esc(x.s.n)+(d?'（終わり）':cur?'（今やる）':'')+'"><span>'+(ABBR[x.s.k]||'')+'</span>'+(d?'<i><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></i>':'')+'</button>'}).join('')+'</div>'+
      '<div class="fk"><span class="fk-k">今やる</span><span class="fk-n"><b class="num">'+(fin.length+1)+'つ目</b><span class="num"> / '+L.length+'</span></span></div>'+
      '<div class="fsw'+(open.length<2?' one':'')+'" id="fSw">'+open.map(pan).join('')+'</div>'+
      (open.length>1?'<div class="fhint"><button type="button" data-fstep="-1" aria-label="前のやること">‹ 前</button><span id="fHintT">左右にずらして選べる</span><button type="button" data-fstep="1" aria-label="次のやること">次 ›</button></div>':'')+
      (open.length>1?'<button class="later" type="button" data-later="'+f.key+'">後にする（最後に回す）</button>':'');
    $('#focus').hidden=false;
  }else{$('#focus').style.removeProperty('--gc');$('#focus').innerHTML='<div class="fall"><span class="cav">'+charSVG('happy')+'</span><div><b>今日の分は、全部終わり</b><p>おつかれさま。明日の分は、夜のうちに'+bn()+'が用意しておくね。</p></div></div>'}
  // この後・終わった
  renderRest(L,open,fin);
  bindFocusSwipe(L,open);
  const lt=$('[data-later]');if(lt)lt.onclick=()=>{const k=focusKey;later=later.filter(x=>x!==k).concat(k);TP.setLater(later);const x=L.find(z=>z.key===k);if(x&&pref[x.s.k]>0){pref[x.s.k]--;store.set('orderPref',pref)}focusKey=null;renderHome();toast('最後にまわしたよ。次はこれ','happy')};
  $$('#focus [data-fpdf]').forEach(b=>b.onclick=()=>openPdfOf(SUBJ.find(z=>z.k===b.dataset.fpdf)));
  $$('#focus [data-fdone]').forEach(fd=>fd.onclick=()=>{done.add(fd.dataset.fdone);save();focusKey=null;renderAll();celebrate()});
  renderAlert();
  $('#qcSubj').textContent=subs().length;
  const todayOpen=tasksOn(TODAY).filter(x=>!done.has(x.key)).length,bd=$('#todoBadge');bd.textContent=todayOpen||'';bd.hidden=!todayOpen;
}


/* ===== todo ===== */
let todoDay=TODAY;
/* ===== 自分で足すやること =====
   1つずつ別の行（まとまり「自分で追加」）。本番はサーバーに保存、見本はこの端末だけ */
const MY_MAX=60;
let myOpen=false,myDraft={title:'',subject:'',day:null},myBusy=false,myErr='',myAsk=null,myAskT=null;
function myRow(t){const k='my_'+String(t.id).replace(/-/g,'').slice(0,12);
  if(!SUBJ.some(s=>s.k===k)){const d=['','','','','','',''];d[t.di]=t.title;
    SUBJ.push({k,n:t.subject||'自分で追加',g:'my',d,t:'',mine:true,id:t.id});ABBR[k]=(t.subject||'自分').slice(0,2);
    if(window.TP&&TP.ids)TP.ids[t.di+'-'+k]=t.id}
  sel.add(k);return k}
if(!(window.TP&&TP.real))store.get('mine',[]).forEach(myRow);
const myDays=()=>{const a=[];for(let d=Math.max(0,TODAY);d<=5;d++)a.push(d);return a};
const myDayLabel=d=>d===TODAY?'今日':d===TODAY+1?'明日':DOW[d]+' '+DATES[d];
function renderMyAdd(){
  const el=$('#myAdd');if(!el)return;
  const days=myDays();
  if(!days.length){el.innerHTML='';return}
  if(!myOpen){el.innerHTML='<button type="button" class="myadd-go" id="myGo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>やることを足す</button>';
    $('#myGo').onclick=()=>{myOpen=true;myErr='';if(myDraft.day==null||!days.includes(myDraft.day))myDraft.day=days.includes(todoDay)?todoDay:days[0];renderMyAdd();const i=$('#myT');if(i)i.focus()};return}
  if(!days.includes(myDraft.day))myDraft.day=days[0];
  const sj=[...new Set(SUBJ.filter(s=>!s.mine&&s.g!=='rv'&&sel.has(s.k)).map(s=>s.n))];
  const len=[...myDraft.title].length;
  el.innerHTML='<form class="myadd" id="myF" novalidate><div class="mh"><b>やることを足す</b><small>週の80%には数えません</small></div>'+
    '<label class="mf"><span>やること</span><input id="myT" maxlength="'+MY_MAX+'" autocomplete="off" enterkeyhint="done" placeholder="例：英単語 1〜100 をもう1周" value="'+esc(myDraft.title)+'"><span class="cnt" id="myCnt">'+len+' / '+MY_MAX+'</span></label>'+
    '<div class="mf"><span>いつ</span><div class="mychips" role="radiogroup" aria-label="いつ">'+days.map(d=>'<button type="button" role="radio" aria-checked="'+(d===myDraft.day)+'" class="'+(d===myDraft.day?'on':'')+'" data-myd="'+d+'">'+esc(myDayLabel(d))+'</button>').join('')+'</div></div>'+
    (sj.length?'<div class="mf"><span>科目（選ばなくても大丈夫）</span><div class="mychips" role="radiogroup" aria-label="科目">'+sj.map(n=>'<button type="button" role="radio" aria-checked="'+(n===myDraft.subject)+'" class="'+(n===myDraft.subject?'on':'')+'" data-mys="'+esc(n)+'">'+esc(n)+'</button>').join('')+'</div></div>':'')+
    (myErr?'<p class="err" role="alert">'+esc(myErr)+'</p>':'')+
    '<div class="mb"><button type="button" class="btn ghost" id="myX">やめる</button><button type="submit" class="btn" id="myOk"'+(len&&!myBusy?'':' disabled')+'>'+(myBusy?'保存しています…':esc(myDayLabel(myDraft.day))+'に足す')+'</button></div></form>';
  const t=$('#myT');
  t.oninput=()=>{myDraft.title=t.value.slice(0,MY_MAX);const n=[...t.value.trim()].length;$('#myCnt').textContent=[...t.value].length+' / '+MY_MAX;$('#myOk').disabled=!n||myBusy};
  $$('#myF [data-myd]').forEach(b=>b.onclick=()=>{myDraft.day=+b.dataset.myd;renderMyAdd()});
  $$('#myF [data-mys]').forEach(b=>b.onclick=()=>{myDraft.subject=myDraft.subject===b.dataset.mys?'':b.dataset.mys;renderMyAdd()});
  $('#myX').onclick=()=>{myOpen=false;myErr='';renderMyAdd()};
  $('#myF').onsubmit=e=>{e.preventDefault();myAdd()};
}
async function myAdd(){
  const title=myDraft.title.replace(/\s+/g,' ').trim(),d=myDraft.day;
  if(!title||myBusy||d==null)return;
  myBusy=true;myErr='';renderMyAdd();
  try{
    let t;
    if(window.TP&&TP.real){const r=await TP.addMine({day:TP.week[d],subject:myDraft.subject,title});t={id:r.id,di:d,subject:r.subject,title:r.title}}
    else{t={id:'d'+Date.now(),di:d,subject:myDraft.subject,title};store.set('mine',[...store.get('mine',[]),t])}
    myRow(t);myBusy=false;myOpen=false;myDraft={title:'',subject:'',day:d};
    if(todoDay!==d&&d>=TODAY)todoDay=d;
    renderAll();toast(myDayLabel(d)+'のやることに足しました','happy');
  }catch(e){myBusy=false;
    myErr=e&&e.code==='read_only'?'見るだけのアカウントなので、足せません。':e&&e.code==='too_many'?'この日は、もう20個あります。どれか終わらせるか消してから足してください。':e&&e.code==='bad_day'?'この日には足せません。今日より後の日を選んでください。':'保存できませんでした。通信を確かめて、もう一度押してください。';
    renderMyAdd()}
}
async function myDel(key){
  const k=key.slice(key.indexOf('-')+1),row=SUBJ.find(s=>s.k===k);if(!row)return;
  try{
    if(window.TP&&TP.real)await TP.removeMine(row.id);
    else store.set('mine',store.get('mine',[]).filter(x=>x.id!==row.id));
    SUBJ.splice(SUBJ.indexOf(row),1);sel.delete(k);done.delete(key);delete ABBR[k];if(window.TP&&TP.ids)delete TP.ids[key];
    if(!(window.TP&&TP.real))save();
    renderAll();toast('消しました','normal');
  }catch(e){toast(e&&e.code==='read_only'?'見るだけのアカウントなので、消せません':'消せませんでした。もう一度お試しください','think')}
}
function bindMyDel(root){root.querySelectorAll('[data-mydel]').forEach(b=>b.onclick=()=>{const key=b.dataset.mydel;
  if(myAsk!==key){myAsk=key;clearTimeout(myAskT);root.querySelectorAll('.mydel.ask').forEach(x=>{x.classList.remove('ask');x.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>'});
    b.classList.add('ask');b.textContent='消す';myAskT=setTimeout(()=>{myAsk=null;b.classList.remove('ask');b.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>'},3000);return}
  clearTimeout(myAskT);myAsk=null;b.disabled=true;myDel(key)})}
function renderTodo(){
  renderBoard();
  $('#todoTitle').textContent=DATES[todoDay]+'（'+DOW[todoDay]+'）'+(todoDay===TODAY?'・今日':'');
  if(todoDay===6){
    $('#todoCount').textContent='';
    $('#todoList').innerHTML='<div class="group"><div class="rowi"><span class="ic" style="background:var(--warn-soft);color:var(--warn)"><svg viewBox="0 0 24 24"><path d="M5 20V10M12 20V4M19 20v-7"/></svg></span><span class="tx"><b>小テストの日</b><small>セット3の範囲から、選んだ科目だけ出ます</small></span></div>'+
      subs().map(s=>'<div class="rowi"><span class="tx"><small style="font-weight:700;color:var(--muted)"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:'+GROUP[s.g][1]+';margin-right:8px"></span>'+esc(s.n)+'</small><b>'+esc(s.t)+'</b></span></div>').join('')+'</div>'+
      '<section class="card" style="display:flex;flex-direction:column;gap:12px"><b style="font-size:15px">テストのあとの1分振り返り</b><p style="font-size:13px;color:var(--ink2)">今週できたこと、できなかった理由をひとこと。'+bn()+'が来週の声かけに使います。</p><div class="field"><textarea id="refl" aria-label="振り返り" placeholder="例：英文法は毎日できた。古文法は暗記の日に後回しにした"></textarea></div><button class="btn" type="button" id="reflBtn">'+bn()+'に送る</button><div class="fb" id="reflFb" hidden><span class="cav">'+charSVG('happy')+'</span><span>ありがと。古文法の暗記の日は、来週は朝のうちに声かけるね。英文法が毎日続いたの、ちゃんと見てたよ。</span></div></section>';
    $('#reflBtn').onclick=()=>{if($('#refl').value.trim())$('#reflFb').hidden=false};
  }else{
    const t=tasksOn(todoDay),c=t.filter(x=>done.has(x.key)).length;
    $('#todoCount').textContent=c+' / '+t.length;
    const G={};(todoDay===TODAY?[...reviewsToday(),...t]:t).filter(x=>!x.s.mine).forEach(x=>{const g=x.s.g==='rv'?'復習':genreOf(x.s.k,x.raw);G[g]=(G[g]||0)+1});
    $('#genreSum').innerHTML=['復習','暗記','講義','演習'].filter(g=>G[g]).map(g=>'<span>'+g+' <b class="num">'+G[g]+'</b></span>').join('');
    $('#todoList').innerHTML=grouped(todoDay===TODAY?[...reviewsToday(),...t]:t,(window.TP&&TP.real)?'この日のやることは、まだありません':'科目が選ばれていません');bindChecks($('#todoList'));bindMyDel($('#todoList'));
  }
  renderMyAdd();
  const pdfs=subs().filter(s=>s.pdf);
  $('#prints').innerHTML=pdfs.length?pdfs.map((s,i)=>'<button class="rowi" type="button" data-pr="'+i+'"><span class="ic"><svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/></svg></span><span class="tx"><b>'+esc(s.n)+'・'+esc(s.t)+'</b><small>'+esc(pdfTabs(s).map(t=>t[0]).join('と'))+'</small></span><svg class="chev" viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></button>').join(''):'<div class="empty">今週のプリントはありません</div>';
  $$('#prints [data-pr]').forEach(b=>b.onclick=()=>openPdfOf(pdfs[+b.dataset.pr]));
}

/* ===== room ===== */
let room=TP.room, roomTimer=null;
const ATT=[2,3,5,6,8,9];
const ROOM_MIN=TP.monthRoom;   /* 2月の自習（分）・ダミー */
const WEEK_ROOM=TP.weekRoom;
const hm=m=>Math.floor(m/60)+'時間'+(m%60?String(m%60).padStart(2,'0')+'分':'');
/* 合計（見出しの横）：数字を太く「12時間30分」。棒の上：幅が狭いので「1時間」「30分」の2段 */
const hmB=m=>{m=Math.round(m);const h=Math.floor(m/60),mm=m%60;return (h?'<b class="num">'+h+'</b>時間':'')+(mm||!h?'<b class="num">'+mm+'</b>分':'')};
const wvHM=m=>{m=Math.round(m);const h=Math.floor(m/60),mm=m%60;return h?'<i>'+h+'時間</i>'+(mm?'<i>'+mm+'分</i>':''):'<i>'+mm+'分</i>'};
const at=(h,mi)=>{const d=new Date();d.setHours(h,mi,0,0);return d};
/* 自習室の決まり（21:00までに入る・22:00より後に出る）。まだ全体に話していないので、本番は roomrule がオンの時だけ出す */
const roomRule=()=>!(window.TP&&TP.real)||TP.on('roomrule');
/* 自習の時間の見せ方：「1:35」は時計か時間かわからないので、いつも「1時間35分」。数字を大きく、単位は小さく。
   入室中は秒も小さく出して、動いているのがわかるようにする */
const roomLastMin=()=>typeof room.last==='number'?room.last:room.last?84:0;
function hmHTML(min,sec){min=Math.max(0,Math.floor(min));const h=Math.floor(min/60),m=min%60;
  return (h?h+'<small>時間</small>'+String(m).padStart(2,'0'):m)+'<small>分</small>'+(sec==null?'':'<span class="rsec">'+String(sec).padStart(2,'0')+'<small>秒</small></span>')}
const hmText=min=>{min=Math.max(0,Math.round(min));const h=Math.floor(min/60),m=min%60;return h?h+'時間'+(m?m+'分':''):m+'分'};
function renderRoom(){
  const card=$('#roomCard'),now=new Date(),dl=at(21,0),rec=at(22,0),RULE=roomRule();
  const rr=card.querySelector('.rrule');if(rr)rr.hidden=!RULE;
  card.className='rhero '+(room.in?'in':room.last?'done':'pre');
  $('#rmGoT').textContent=room.in?'開き直す':'入る';$('#roomBtn').hidden=false;$('#roomBtnT').textContent=room.in?'Zoomを開き直す':room.last?'もう一度入る':'自習室に入る';$('#roomLeave').hidden=true;
  const open=tasksOn(TODAY).filter(x=>!done.has(x.key)).length;
  const rt=$('#roomTodo');rt.hidden=!room.in||!open;rt.innerHTML='今日の残り <b class="num">'+open+'</b> 個 ・ ホームで1つずつ進める <svg class="chev" viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg>';
  clearInterval(roomTimer);
  if(room.in){
    $('#roomState').textContent=room.base?'入室中・今日の合計':'入室中';$('#qcRoom').textContent='入室中';$('#qcRoomS').textContent='Zoomで自習中';
    const since=new Date(room.since);$('#roomFrom').textContent=since.getHours()+':'+String(since.getMinutes()).padStart(2,'0')+' 入室';$('#roomProg').hidden=!RULE;if(!RULE)$('#roomCap').textContent='抜けても、何度でも入り直せます。時間は合計で記録されます';
    const tick=()=>{const t=Date.now(),sec=Math.floor((t-room.since)/1000)+(room.base||0)*60;
      $('#roomClock').innerHTML=hmHTML(sec/60,sec%60);$('#roomClock').setAttribute('aria-label',hmText(sec/60));
      const span=Math.max(1,rec-room.since),p=Math.min(1,(t-room.since)/span),left=Math.ceil((rec-t)/60000);
      $('#roomBar').style.width=(p*100)+'%';
      if(RULE)$('#roomCap').textContent=left>0?'今日の記録まで あと'+(left>=60?Math.floor(left/60)+'時間'+(left%60?left%60+'分':''):left+'分')+'。そのまま続けよう':'記録OK。キリのいい所で出ても大丈夫';
    };tick();roomTimer=setInterval(tick,1000);
  }else if(room.last){
    $('#roomState').textContent='今日の自習（合計）';$('#roomClock').innerHTML=hmHTML(roomLastMin());$('#roomClock').setAttribute('aria-label',hmText(roomLastMin()));$('#roomProg').hidden=true;
    $('#roomCap').textContent='抜けても、何度でも入り直せます。時間は合計で記録されます';
    $('#qcRoom').textContent=hmText(roomLastMin());$('#qcRoomS').textContent='今日の自習（合計）';
  }else{
    $('#roomProg').hidden=true;
    const left=Math.ceil((dl-now)/60000);
    if(!RULE){$('#roomState').textContent='今日の自習（合計）';$('#roomClock').innerHTML=hmHTML(0);$('#roomCap').textContent='Zoomの自習室は24時間あいています。入った時間が合計で記録されます'}
    else if(left>0){$('#roomState').textContent='入室の締め切りまで あと';$('#roomClock').innerHTML=(left>=60?Math.floor(left/60)+'<small>時間</small>':'')+String(left%60).padStart(left>=60?2:1,'0')+'<small>分</small>';$('#roomCap').textContent='21:00 までに入ると、今日の記録になります'}
    else{$('#roomState').textContent='今日の締め切りは過ぎました';$('#roomClock').textContent='24h';$('#roomCap').textContent='自習室には入れます。今日の記録は、明日は 21:00 までに入ろう'}
    $('#qcRoom').textContent='未入室';$('#qcRoomS').textContent=presShort();
    if(RULE)roomTimer=setInterval(()=>{if(!room.in&&!room.last){const l=Math.ceil((at(21,0)-new Date())/60000);if(l>0)$('#roomClock').innerHTML=(l>=60?Math.floor(l/60)+'<small>時間</small>':'')+String(l%60).padStart(l>=60?2:1,'0')+'<small>分</small>'}},30000);
  }
  // 今週の棒
  const todayMin=roomMin(),wk=WEEK_ROOM.map((v,i)=>i===TODAY?todayMin:v),mx=Math.max(120,...wk);
  $('#wkRoomH').innerHTML=hmB(wk.reduce((a,v)=>a+v,0));
  $('#wkBars').innerHTML=wk.map((v,i)=>'<div class="wb'+(i===TODAY?' today':'')+(i>TODAY?' fut':'')+'"><span class="wv num">'+(v?wvHM(v):i>TODAY?'':'—')+'</span><span class="wt"><i style="height:'+(v/mx*100)+'%"></i></span><span class="wd">'+DOW[i]+'</span></div>').join('');
  // 2月のカレンダー（濃さ＝時間）
  const M=Object.assign({},ROOM_MIN);if(roomMin())M[TP.dom]=Math.max(1,roomMin());
  const tot=Object.values(M).reduce((a,v)=>a+v,0);$('#calN').textContent=Object.keys(M).length;$('#calH').innerHTML=hmB(tot);
  let h='';['月','火','水','木','金','土','日'].forEach(w=>h+='<div>'+w+'</div>');
  for(let i=0;i<TP.firstDow;i++)h+='<span class="blank"></span>';for(let d=1;d<=TP.monthDays;d++){const v=M[d]||0,l=!v?'':v<60?'l1':v<120?'l2':'l3';h+='<span class="'+l+(d===TP.dom?' today':'')+'" title="'+(v?hm(v):'')+'">'+d+'</span>'}
  $('#cal').innerHTML=h;
  renderStreak();renderLeague();$('#accAv').innerHTML=charSVG('happy');renderRoomLog();
}

/* 今日の入室の記録：入った・抜けた時刻と、それぞれの時間。本番は Zoom から届いた記録（TP.todayRoom）*/
// 本番は日本時間で出す（端末の時計の地域に左右されない）
const hhmm=t=>{if(window.TP&&TP.real)return new Date(t+9*3600e3).toISOString().slice(11,16).replace(/^0/,'');const d=new Date(t);return d.getHours()+':'+String(d.getMinutes()).padStart(2,'0')};
const durTx=m=>m<1?'1分未満':m<60?Math.floor(m)+'分':Math.floor(m/60)+'時間'+(Math.floor(m%60)?Math.floor(m%60)+'分':'');
function roomLogRows(){
  if(window.TP&&TP.real)return TP.todayRoom||[];
  const r=[];if(room.last||room.in)r.push({a:at(19,2).getTime(),b:at(20,26).getTime()});if(room.in)r.push({a:room.since,b:null});return r;
}
function renderRoomLog(){
  const box=$('#roomLogBox');if(!box||box.hidden)return;
  const rows=roomLogRows(),now=Date.now();
  if(!rows.length){box.innerHTML='<p>今日はまだ入室の記録がありません。Zoomに入ると、1分ほどでここに出ます。</p>';return}
  let tot=0;
  const h=rows.map(x=>{const m=((x.b||now)-x.a)/60000;tot+=m;return '<div class="lr"><span>'+hhmm(x.a)+' 〜 '+(x.b?hhmm(x.b):'')+'</span>'+(x.b?'<b>'+durTx(m)+'</b>':'<em>入室中</em>')+'</div>'}).join('');
  box.innerHTML=h+'<div class="lt"><span>今日の合計</span><b class="num">'+durTx(tot)+'</b></div><p>Zoomの入室・退室から自動で入ります。会議が終わった後、Zoomのレポートで正しい時刻に直ることがあります。</p>';
}
/* ホームの上の「入る」：自習室の画面のボタンと同じ動き。入れない時（先生の画面・リンクの準備中）は、わけが読める自習室の画面へ */
$('#rmGo').onclick=()=>{if(window.TP&&TP.real&&((TP.role==='staff'&&!TP.beta)||!TP.joinUrl))go('room');$('#roomBtn').click()};
$('#roomLogBtn').onclick=()=>{const b=$('#roomLogBox'),open=b.hidden;b.hidden=!open;$('#roomLogBtn').setAttribute('aria-expanded',open);renderRoomLog()};
/* 自分専用の自習室リンク：本番は app-real.js が TP.roomGo を入れて rlkOn() を呼ぶ。先生が生徒の画面を見ている時は出さない（鍵は本人だけ） */
function rlkOn(){$$('[data-rlk]').forEach(b=>{b.hidden=false;const s=b.querySelector('span'),t0=s.textContent;b.onclick=()=>{const u=window.TP&&TP.roomGo||'https://thinking-online.com/room/mihon',
  old=()=>{const a=document.createElement('textarea');a.value=u;a.setAttribute('readonly','');a.style.cssText='position:fixed;top:0;opacity:0';document.body.appendChild(a);a.select();a.setSelectionRange(0,999);let ok=false;try{ok=document.execCommand('copy')}catch(e){}a.remove();return ok},
  done=ok=>{s.textContent=ok?'コピーしました':'コピーできませんでした';clearTimeout(b._t);b._t=setTimeout(()=>{s.textContent=t0},3000)};
  navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(u).then(()=>done(true),()=>done(old())):done(old())}});$('#rlkCard').hidden=false}
window.__RLK=rlkOn;if(!window.TP)rlkOn();
$('#roomBtn').onclick=()=>{if(!TP.joinUrl){toast('自習室のリンクは、準備ができたらここから入れます','think');return}TP.openRoom()};TP.onRoom=()=>{room=TP.room;renderRoom();if($('#p-more').classList.contains('on'))renderMore()};

/* ===== tests ===== */
/* 本番の小テスト：3つに切りかえ
   小テスト … いちばん新しい週の平均（1回目の点）と推移、科目ごとの最近の点
   攻略マップ … 小テストスケジュールの範囲ごとに、いちばん良かった点の色（80%以上で攻略）
   ランキング … 週ごと（ペンネームだけ）。サーバーで集計した物を読む
   点数の日付から、その週の日曜（小テストの日）を出して、スケジュールの範囲につなぐ */
const QZ_ORDER=['英単語','英熟語','英文法','古文単語','古文法','現代文読解','数学1A','数学2B','日本史','世界史'];
const qzOrd=k=>{const i=QZ_ORDER.indexOf(k);return i<0?99:i};
const sunOf=ymd=>{const d=new Date(ymd+'T00:00:00Z');return addDaysYmd(ymd,-d.getUTCDay())};
const md=ymd=>(+ymd.slice(5,7))+'/'+(+ymd.slice(8,10));
const pctBand=v=>v>=90?'b4':v>=80?'b3':v>=70?'b2':'b1';
const QZ={tab:'sum',subj:null,sel:null,rk:'',rg:''};
function qzData(){
  const Q=(window.TP&&TP.quiz)||[],SC=(window.TP&&TP.sched)||[];
  const sched={};SC.forEach(x=>{sched[x.day+'|'+x.subject]=x});
  // 週×科目：1回目と、その週のうちの再テスト（いちばん良い点）
  const wk={};
  Q.slice().sort((p,q)=>p.day<q.day?-1:p.day>q.day?1:0).forEach(x=>{
    const w=sunOf(x.day),key=w+'|'+x.subject,e=wk[key];
    if(!e)wk[key]={w,subject:x.subject,day:x.day,pct:x.pct,re:null,range:sched[key]?sched[key].range:''};
    else e.re=e.re==null?x.pct:Math.max(e.re,x.pct);
  });
  const E=Object.values(wk),weeks=[...new Set(E.map(e=>e.w))].sort();
  const subjects=[...new Set(E.map(e=>e.subject))].sort((a,b)=>qzOrd(a)-qzOrd(b));
  const today=jstYmd(),dow=new Date(today+'T00:00:00Z').getUTCDay(),cur=addDaysYmd(today,(7-dow)%7);
  return {E,weeks,subjects,sched,SC,cur,today};
}
function jstYmd(){return new Date(Date.now()+9*3600e3).toISOString().slice(0,10)}
function renderQuiz(){
  const D=qzData();if(!D.E.length)return false;
  const el=$('#quizReal');
  if(!el.dataset.built){el.dataset.built='1';
    el.innerHTML='<div class="seg" role="tablist" aria-label="テストの表示" style="grid-template-columns:repeat(3,1fr)"><button type="button" role="tab" data-qz="sum">小テスト</button><button type="button" role="tab" data-qz="map">攻略マップ</button><button type="button" role="tab" data-qz="rank">ランキング</button></div>'+
      '<div class="qz-pane" id="qzSum"></div><div class="qz-pane" id="qzMap"></div><div class="qz-pane" id="qzRank"></div>';
    $$('#quizReal [data-qz]').forEach(b=>b.onclick=()=>{QZ.tab=b.dataset.qz;renderQuiz()});
  }
  $$('#quizReal [data-qz]').forEach(b=>{const on=b.dataset.qz===QZ.tab;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
  ['sum','map','rank'].forEach(t=>{$('#qz'+t[0].toUpperCase()+t.slice(1)).hidden=t!==QZ.tab});
  if(QZ.tab==='sum')qzSum(D);else if(QZ.tab==='map')qzMap(D);else qzRank(D);
  return true}
function qzSum(D){
  const avgOf=w=>{const a=D.E.filter(e=>e.w===w);return a.length?a.reduce((s,e)=>s+e.pct,0)/a.length:null};
  const last=D.weeks[D.weeks.length-1],prev=D.weeks[D.weeks.length-2],la=avgOf(last),pa=prev?avgOf(prev):null;
  const n=D.E.filter(e=>e.w===last).length,dl=pa==null?null:Math.round((la-pa)*10)/10;
  let h='<section class="card qz-hero"><div class="top"><div><div class="k">'+esc(mdj(last))+'の小テスト・'+n+'科目</div><div class="big">'+la.toFixed(1)+'<small>%</small></div><div class="s">受けた科目の平均（1回目の点）</div></div>'+
    (dl==null?'':'<span class="pill '+(dl>=0?'good':'info')+'">前回 '+(dl>0?'+':dl<0?'−':'±')+Math.abs(dl).toFixed(1)+'pt</span>')+'</div><div class="chart" id="qzChart"></div></section>';
  h+='<div class="qz-sec"><span>科目別</span><span class="rest">押すと、その科目の攻略マップ</span></div><div class="qz-list">'+D.subjects.map(k=>{
    const a=D.E.filter(e=>e.subject===k).sort((p,q)=>p.w<q.w?-1:1),l=a[a.length-1],r8=a.slice(-8);
    const sub=(l.w===last?'':md(l.w)+'・')+(l.range||'')+(l.re!=null&&l.re>l.pct?'　<span class="re2">再 '+l.re+'%</span>':'');
    return '<button type="button" class="qz-row" data-qs="'+esc(k)+'"><span class="nm"><b>'+esc(k)+'</b><small>'+(sub||'範囲の記録なし')+'</small></span>'+
      '<span class="qz-bars" aria-hidden="true">'+r8.map((x,i)=>'<i class="'+(i===r8.length-1?'last':'')+'" style="height:'+Math.max(2,Math.round(x.pct/100*28))+'px"></i>').join('')+'</span>'+
      '<span class="pc'+(l.pct<80?' low':'')+'">'+l.pct+'<small>%</small></span></button>'}).join('')+'</div>'+
    '<p class="qz-note">右の数字は、その科目のいちばん新しい正答率（1回目）。棒は最近8回分です。</p>';
  $('#qzSum').innerHTML=h;
  line($('#qzChart'),D.weeks.slice(-8).map(w=>[md(w),Math.round(avgOf(w)*10)/10]),60,100,80,'80%','%');
  $$('#qzSum [data-qs]').forEach(b=>b.onclick=()=>{QZ.tab='map';QZ.subj=b.dataset.qs;QZ.sel=null;renderQuiz();$('#quizReal').scrollIntoView({block:'start',behavior:'smooth'})});
}
// 科目の範囲（スケジュールに出る順・同じ範囲は1つにまとめる）と、その範囲の点
function qzUnits(D,k){
  const list=[],by={};
  D.SC.filter(x=>x.subject===k).forEach(x=>{if(!by[x.range]){by[x.range]={range:x.range,days:[],att:[],material:x.material};list.push(by[x.range])}by[x.range].days.push(x.day)});
  D.E.filter(e=>e.subject===k&&by[e.range]).forEach(e=>{by[e.range].att.push(e)});
  list.forEach(u=>{u.att.sort((p,q)=>p.day<q.day?-1:1);const all=u.att.flatMap(e=>[e.pct].concat(e.re!=null?[e.re]:[]));u.best=all.length?Math.max(...all):null;
    u.next=u.days.find(d=>d>=D.today)||null;u.cls=u.best!=null?pctBand(u.best):u.days.includes(D.cur)?'cur':'fut'});
  return list}
function qzMap(D){
  const subs=D.subjects.filter(k=>k!=='現代文読解'&&D.SC.some(x=>x.subject===k));
  if(!subs.length){$('#qzMap').innerHTML='<p class="qz-wait">範囲の表がまだ読み込めていません</p>';return}
  if(!subs.includes(QZ.subj))QZ.subj=subs[0];
  const U={};subs.forEach(k=>U[k]=qzUnits(D,k));
  let tested=0,clear=0,review=0;subs.forEach(k=>U[k].forEach(u=>{if(u.best==null)return;tested++;if(u.best>=80)clear++;else review++}));
  const cols=[...new Set(D.SC.map(x=>x.day))].filter(d=>d<=D.cur).sort().slice(-6);
  let h='<section class="mapsum"><div><div class="k">テストを受けた範囲のうち</div><div class="big num">'+clear+'<small> / '+tested+' 攻略</small></div></div>'+(review?'<span class="pill warn">80%未満 '+review+'範囲</span>':'')+'</section>'+
    '<div class="scale" aria-label="色の見方"><span><i class="b4"></i>90%〜</span><span><i class="b3"></i>80%〜</span><span><i class="b2"></i>70%〜</span><span><i class="b1"></i>〜69%</span><span><i class="cur"></i>今週</span><span><i class="fut"></i>まだ受けていない</span></div>'+
    '<div class="qz-sec"><span>最近6回</span><span class="rest">行を押すと、その科目の全範囲</span></div>'+
    '<div class="mx-wrap"><table class="mx" aria-label="科目と週ごとの点"><thead><tr><th scope="col">科目</th>'+cols.map(d=>'<th scope="col" class="num">'+md(d)+'</th>').join('')+'<th scope="col" class="r">攻略</th></tr></thead><tbody>'+
    D.subjects.map(k=>{const inMap=subs.includes(k);
      return '<tr'+(inMap?' data-qm="'+esc(k)+'" tabindex="0"':'')+' class="'+(k===QZ.subj?'on':'')+'"><th scope="row">'+esc(k)+'</th>'+cols.map(d=>{const e=D.E.find(x=>x.w===d&&x.subject===k);
        const cls=e?pctBand(e.pct):d===D.cur?'cur':'fut';return '<td><span class="c '+cls+'" title="'+esc(md(d)+(e&&e.range?'・'+e.range:''))+'">'+(e?'<b class="num">'+e.pct+'</b>':d===D.cur?'今週':'')+(e&&e.re!=null&&e.re>e.pct?'<i class="re">再</i>':'')+'</span></td>'}).join('')+
        '<td class="r num">'+(inMap?U[k].filter(u=>u.best!=null&&u.best>=80).length+'<small>/'+U[k].length+'</small>':'')+'</td></tr>'}).join('')+'</tbody></table></div>';
  const us=U[QZ.subj],cl=us.filter(u=>u.best!=null&&u.best>=80).length;
  if(QZ.sel==null||!us[QZ.sel]){let i=us.findIndex(u=>u.best!=null&&u.best<80);if(i<0)i=us.findIndex(u=>u.cls==='cur');if(i<0)i=0;QZ.sel=i}
  h+='<div class="qz-sec"><span>'+esc(QZ.subj)+'の全範囲</span><span class="rest">攻略 <b class="num">'+cl+'</b> / '+us.length+'</span></div>'+
    '<div class="subjchips" role="tablist" aria-label="科目">'+subs.map(k=>'<button type="button" role="tab" aria-selected="'+(k===QZ.subj)+'" class="'+(k===QZ.subj?'on':'')+'" data-qc="'+esc(k)+'">'+esc(k)+'</button>').join('')+'</div>'+
    '<div class="ugrid" aria-label="'+esc(QZ.subj)+'の範囲">'+us.map((u,i)=>'<button type="button" class="t '+u.cls+(i===QZ.sel?' sel':'')+'" data-qt="'+i+'" aria-label="'+esc(u.range+(u.best!=null?'・'+u.best+'%':''))+'"><span class="n num">'+(i+1)+'</span><span class="v">'+(u.best!=null?'<b class="num">'+u.best+'</b>':u.cls==='cur'?'今週':'')+'</span></button>').join('')+'</div>';
  const u=us[QZ.sel];
  let d='<div class="dh"><span class="c '+u.cls+'">'+(u.best!=null?'<b class="num">'+u.best+'</b>':u.cls==='cur'?'今週':'—')+'</span><div style="min-width:0"><small>'+esc(QZ.subj)+'・'+(QZ.sel+1)+'番目の範囲</small><b data-jw>'+esc(u.range)+'</b></div></div>';
  if(u.att.length){d+='<div class="qz-att">'+u.att.map(e=>'<div class="sc"><span>'+esc(md(e.day))+'</span><div class="bar"><i class="'+pctBand(e.pct)+'" style="width:'+e.pct+'%"></i><em></em></div><b class="num">'+e.pct+'%</b></div>'+
      (e.re!=null?'<div class="sc"><span>再テスト</span><div class="bar"><i class="'+pctBand(e.re)+'" style="width:'+e.re+'%"></i><em></em></div><b class="num">'+e.re+'%</b></div>':'')).join('')+'</div>';
    d+='<p>'+(u.best>=80?'攻略済みです。':'まだ80%に届いていません。間違えた所を見直しておこう。')+(u.next?'次にこの範囲が出るのは '+esc(mdj(u.next))+'。':'')+'</p>'}
  else d+='<p>'+(u.cls==='cur'?'今週の範囲です。'+esc(mdj(D.cur))+'の小テストで結果が入ります。':u.next?esc(mdj(u.next))+'の小テストに出る範囲です。':'この範囲は、まだ受けた記録がありません。')+'</p>';
  const m=String(u.material||'').trim();
  if(m){const urls=m.split(/\s+/).filter(x=>/^https:\/\//.test(x));
    d+=urls.length?'<div class="qz-mat">'+urls.map((x,i)=>'<a href="'+esc(x)+'" target="_blank" rel="noopener">教材を開く'+(urls.length>1?'（'+(i+1)+'）':'')+'</a>').join('')+'</div>':'<p>教材：'+esc(m)+'</p>'}
  h+='<section class="card udetail">'+d+'</section><p class="qz-note">80%以上で攻略。同じ範囲は何週かあとにまた出るので、そこで取り返せます。現代文読解は毎回全範囲なので、上の表だけに出ます。</p>';
  $('#qzMap').innerHTML=h;
  $$('#qzMap [data-qm]').forEach(r=>{const go=()=>{QZ.subj=r.dataset.qm;QZ.sel=null;renderQuiz()};r.onclick=go;r.onkeydown=e=>{if(e.key==='Enter')go()}});
  $$('#qzMap [data-qc]').forEach(b=>b.onclick=()=>{QZ.subj=b.dataset.qc;QZ.sel=null;renderQuiz()});
  $$('#qzMap [data-qt]').forEach(b=>b.onclick=()=>{QZ.sel=+b.dataset.qt;renderQuiz()});
}
/* ランキング：形（自分の欄・10行・注意書き）はいつも同じ。切りかえても高さが変わらない
   読み込む間は前の中身を薄くして残す。科目の並びは作り直さない（横スクロールの位置が戻らない） */
function qzRank(D){
  const chips=['',...D.subjects];if(!chips.includes(QZ.rk))QZ.rk='';
  const myG=(window.TP&&TP.grade)||'';if(!myG)QZ.rg='';
  const el=$('#qzRank'),sig=chips.join('|')+'#'+myG;
  if(el.dataset.sig!==sig){el.dataset.sig=sig;
    el.innerHTML='<div class="subjchips" id="qzRkChips" role="tablist" aria-label="ランキングの科目">'+chips.map(k=>'<button type="button" role="tab" data-qr="'+esc(k)+'">'+(k?esc(k):'総合')+'</button>').join('')+'</div>'+
      (myG?'<div class="seg qz-rg" role="tablist" aria-label="学年"><button type="button" role="tab" data-qg="">全学年</button><button type="button" role="tab" data-qg="'+esc(myG)+'">'+esc(myG)+'だけ</button></div>':'')+
      '<div id="qzRkBody" class="qz-rkb"><section class="card qz-me"><div style="min-width:0"><div class="k" id="qzRkK">&nbsp;</div><div class="big" id="qzRkBig">&nbsp;</div></div><div class="side" id="qzRkSide"></div><div class="gap" id="qzRkGap">&nbsp;</div></section>'+
      '<div class="qz-sec"><span>上位10人</span><span class="rest" id="qzRkN"></span></div><div class="group rank" id="qzRkList">'+Array.from({length:10},(_,i)=>'<div class="rowi none"><span class="no">'+(i+1)+'</span><span class="tx"><b>&nbsp;</b></span><span class="pt"></span></div>').join('')+'</div>'+
      '<div class="group rank qz-rkme" id="qzRkMe"><div class="rowi info"><span class="tx"><b>&nbsp;</b></span></div></div>'+
      '<p class="qz-note" id="qzRkNote">1回目の正答率の平均で並べています（再テストは入りません）。総合は、その週に3科目以上受けた人。名前はペンネームで出ます。</p></div>';
    $$('#qzRank [data-qr]').forEach(b=>b.onclick=()=>{if(QZ.rk===b.dataset.qr)return;QZ.rk=b.dataset.qr;qzRankLoad()});
    $$('#qzRank [data-qg]').forEach(b=>b.onclick=()=>{if((QZ.rg||'')===b.dataset.qg)return;QZ.rg=b.dataset.qg;qzRankLoad()});
  }
  qzRankLoad();
}
function qzRankLoad(){
  const want=QZ.rk,wg=QZ.rg||'',body=$('#qzRkBody');if(!body)return;
  $$('#qzRank [data-qr]').forEach(b=>{const on=b.dataset.qr===want;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
  $$('#qzRank [data-qg]').forEach(b=>{const on=b.dataset.qg===wg;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
  if(!(window.TP&&TP.rank)){$('#qzRkK').textContent='ランキングはまだ出せません';return}
  body.classList.add('busy');body.setAttribute('aria-busy','true');
  TP.rank(want||null,wg||null).then(r=>{
    if(QZ.rk!==want||(QZ.rg||'')!==wg)return;
    body.classList.remove('busy');body.removeAttribute('aria-busy');
    const top=(r&&r.top)||[],me=r&&r.me,mv=me&&r.prev?r.prev-me.rk:null,scope=(want||'総合')+(wg?'・'+wg:'');
    $('#qzRkK').textContent=r?mdj(r.week)+'の小テスト・'+scope:scope;
    $('#qzRkBig').innerHTML=me?me.rk+'<small>位 / '+r.total+'人</small>':'<span class="out">—</span><small>'+(r?'この週は対象外':'まだ人数が少ないため、ありません')+'</small>';
    $('#qzRkSide').innerHTML=me?'平均 <b>'+Number(me.avg).toFixed(1)+'</b>%<br><span class="'+(mv>0?'up':'')+'">'+(mv?'前回から '+(mv>0?'↑':'↓')+Math.abs(mv):'&nbsp;')+'</span>':'&nbsp;<br>&nbsp;';
    $('#qzRkGap').innerHTML=qzGap(me,top);
    $('#qzRkN').textContent=r?r.total+'人中':'';
    const row=x=>'<div class="rowi'+(x.me?' me':'')+'"><span class="no">'+x.rk+'</span><span class="tx"><b>'+(x.nm?esc(x.nm)+'<span class="pn">'+esc(x.pen)+'</span>':esc(x.pen)+(x.me?'（あなた）':''))+'</b></span>'+(x.g?'<span class="gr">'+esc(x.g)+'</span>':'')+'<span class="pt">'+Number(x.avg).toFixed(1)+'</span></div>';
    const info=t=>'<div class="rowi info"><span class="tx"><b>'+t+'</b></span></div>';
    $('#qzRkMe').innerHTML=me&&me.rk>10?row({...me,me:true}):me?info('あなたは上位10人に入っています'):info(r?'この週は、あなたの順位はありません':'&nbsp;');
    $('#qzRkList').innerHTML=Array.from({length:10},(_,i)=>{const x=top[i];
      return x?row(x)
        :'<div class="rowi none"><span class="no">'+(i+1)+'</span><span class="tx"><b>—</b></span><span class="pt"></span></div>'}).join('');
    qzRankWarm(wg);
  }).catch(()=>{if(QZ.rk!==want||(QZ.rg||'')!==wg)return;body.classList.remove('busy');body.removeAttribute('aria-busy');
    $('#qzRkK').textContent='読み込めませんでした';$('#qzRkBig').innerHTML='<button type="button" class="qz-retry" id="qzRkRe">もう一度</button>';$('#qzRkRe').onclick=()=>qzRankLoad()});
}
/* 上との差：10位の外なら10位まで、10位の中なら1つ上まで、1位なら2位との差 */
function qzGap(me,top){if(!me)return '&nbsp;';const a=Number(me.avg),f=v=>'<b>'+Math.max(0,v).toFixed(1)+'</b>ポイント';
  if(me.rk>10){const t=top[top.length-1];return t?'10位まで あと '+f(t.avg-a):'&nbsp;'}
  if(me.rk===1){const s=top.find(x=>Number(x.avg)<a);return s?'2位と '+f(a-s.avg)+'差':'1位です'}
  const up=top.filter(x=>Number(x.avg)>a).pop();return up?'1つ上（'+up.rk+'位）まで あと '+f(up.avg-a):'&nbsp;'}
// ほかの科目も先に読んでおく（押した時にすぐ出るように）。1つずつ順番に
let qzWarmed={};
function qzRankWarm(wg){if(qzWarmed[wg]||!(window.TP&&TP.rank))return;qzWarmed[wg]=1;
  const ks=[...new Set(['',...qzData().subjects])];ks.reduce((p,k)=>p.then(()=>TP.rank(k||null,wg||null).catch(()=>{})),Promise.resolve())}
function addDaysYmd(ymd,n){const d=new Date(ymd+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
const MINI={eitan:92,eijuku:85,eibun:74,gkw:88,kotan:80,kobun:66,nihon:83,sekai:78,chiri:84,seikei:81,su1a:72,su2b:69};
function renderTest(){
  const real=!!(window.TP&&TP.real);
  // 本番で、まだ小テストの結果がない間は、見本の数字（グラフ・科目別・ランキング）を出さない
  $('#testEmpty').hidden=!real;$('#testSeg').hidden=real;
  const recR=real&&!TP.on('record');$('#recEmpty').hidden=!recR;$('#recDemo').hidden=recR;if(recR)$('#recEmpty .cav').innerHTML=charSVG('happy');
  if(real){['#segMini','#segMap','#segReal'].forEach(q=>$(q).style.display='none');$('#testEmpty .cav').innerHTML=charSVG('normal');
    qinRealBtn();const has=renderQuiz();$('#testEmpty').hidden=has;$('#quizReal').hidden=!has;return}
  const ss=subs().filter(s=>Number.isFinite(MINI[s.k]));const avg=ss.length?ss.reduce((a,s)=>a+MINI[s.k],0)/ss.length:NaN;
  $('#miniAvg').innerHTML=Number.isFinite(avg)?avg.toFixed(1)+'<small style="font-size:18px">%</small>':'--';
  $('#scores').innerHTML=ss.map(s=>{const v=MINI[s.k],low=v<80;return '<div class="score'+(low?' low':'')+'"><span>'+esc(s.n)+'</span><div class="bar"><i class="'+(low?'low':'')+'" style="width:'+v+'%"></i><b></b></div><span class="pt">'+v+'</span></div>'}).join('')||'<div class="empty">科目が選ばれていません</div>';
  const lows=ss.filter(s=>MINI[s.k]<80);
  $('#makeup').hidden=!lows.length;
  $('#makeup').innerHTML='<span class="cav" style="width:28px;flex:none">'+charSVG('think')+'</span><span><b>補講の案内</b>　'+lows.map(s=>esc(s.n)).join('・')+' が80%未満でした。補講は 2/11（木）20:00〜。その前に、間違えた所を'+bn()+'と見直そ。</span>';
  const R=[['みお',97.4],['そうた',96.1],['Haru',95.8],['りん',94.9],['けい',94.2]];
  $('#rank').innerHTML=R.map((r,i)=>'<div class="rowi"><span class="no">'+(i+1)+'</span><span class="tx"><b>'+r[0]+'</b></span><span class="pt">'+r[1]+'</span></div>').join('')+'<div class="rowi me"><span class="no" style="color:var(--accent)">31</span><span class="tx"><b>'+TP.given+'（あなた）</b><small>146人中・上位21%・前回から ↑9</small></span><span class="pt">'+(Number.isFinite(avg)?avg.toFixed(1):'--')+'</span></div>';
  line($('#chMini'),[['既存06',71],['既存07',76],['既存08',74],['セット1',79],['セット2',Math.round(avg*10)/10]],60,100,80,'80%ライン','%');
  line($('#chReal'),[['第1回',54.2],['第2回',56.9],['第3回',58.6]],45,65,null,null,'');
}
function line(el,data,lo,hi,ref,refLbl,unit){
  data=(data||[]).filter(d=>d&&Number.isFinite(d[1]));
  if(!data.length){el.innerHTML='<p class="chart-empty">まだ記録がありません</p>';return}
  {const mn=Math.min(...data.map(d=>d[1])),mx=Math.max(...data.map(d=>d[1])),st=(hi-lo)/4||10;
   while(mn<lo)lo-=st;while(mx>hi)hi+=st}
  const W=360,Hh=150,pl=30,pr=14,pt=14,pb=24,y=v=>pt+(Hh-pt-pb)*(1-(v-lo)/(hi-lo)),x=i=>pl+(W-pl-pr)*(data.length>1?i/(data.length-1):.5);
  let s='<svg viewBox="0 0 '+W+' '+Hh+'" role="img" aria-label="推移">';
  const step=(hi-lo)/4;for(let g=lo;g<=hi+.01;g+=step)s+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y(g)+'" y2="'+y(g)+'" stroke="var(--hair)"/><text class="ax" x="'+(pl-6)+'" y="'+(y(g)+4)+'" text-anchor="end">'+Math.round(g)+'</text>';
  if(ref!=null)s+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y(ref)+'" y2="'+y(ref)+'" stroke="var(--warn)" stroke-width="1.5" stroke-dasharray="4 4"/><text x="'+(pl+4)+'" y="'+(y(ref)-5)+'" font-size="10.5" font-weight="700" fill="var(--warn)">'+refLbl+'</text>';
  const P=data.map((d,i)=>[x(i),y(d[1])]);
  s+='<path d="M'+P[0][0]+' '+y(lo)+' L'+P.map(p=>p.join(' ')).join(' L')+' L'+P[P.length-1][0]+' '+y(lo)+' Z" fill="none"/><path d="M'+P.map(p=>p.join(' ')).join(' L')+'" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/>';
  data.forEach((d,i)=>{const last=i===data.length-1;s+='<circle cx="'+P[i][0]+'" cy="'+P[i][1]+'" r="'+(last?5.5:4)+'" fill="'+(last?'var(--accent)':'var(--surface)')+'" stroke="var(--accent)" stroke-width="2"/><text class="ax" x="'+P[i][0]+'" y="'+(Hh-6)+'" text-anchor="middle">'+d[0]+'</text><circle class="hit" data-i="'+i+'" cx="'+P[i][0]+'" cy="'+P[i][1]+'" r="16" fill="transparent"/>'});
  el.innerHTML=s+'</svg>';const tip=document.createElement('div');tip.className='tip';el.appendChild(tip);
  el.querySelectorAll('.hit').forEach(h=>{h.onpointerenter=()=>{const d=data[+h.dataset.i],b=h.getBoundingClientRect(),e=el.getBoundingClientRect();tip.textContent=d[0]+'　'+d[1]+unit;tip.style.left=(b.left-e.left+b.width/2)+'px';tip.style.top=(b.top-e.top+8)+'px';tip.classList.add('on')};h.onpointerleave=()=>tip.classList.remove('on')});
}
$$('[data-seg]').forEach(b=>b.onclick=()=>{$$('[data-seg]').forEach(x=>x.classList.toggle('on',x===b));const v=b.dataset.seg;$('#segMini').style.display=v==='mini'?'flex':'none';$('#segMap').style.display=v==='map'?'flex':'none';$('#segReal').style.display=v==='real'?'flex':'none';if(v==='map')renderMap()});

/* ===== 単元別の攻略マップ: unit = 科目 × セット (names from the schedule sheet's セット rows) ===== */
const UNITS={
 eitan:[[1,'標準 1〜100',94],[2,'標準 101〜200',92],[3,'標準 201〜300'],[4,'標準 301〜400'],[6,'標準 401〜500']],
 eijuku:[[1,'入門 1〜50',88],[2,'入門 51〜100',85],[3,'入門 101〜150'],[4,'入門 151〜200'],[6,'入門 201〜250']],
 eibun:[[1,'文・時制・受動態・助動詞',82],[2,'仮定法・不定詞・動名詞',74,null,'Vintage 132・147・151・163'],[3,'分詞・関係詞'],[4,'接続詞・一致・話法'],[6,'前置詞・疑問文']],
 gkw:[[1,'評論語句（対義語）',90],[2,'評論語句（一般）',88],[3,'評論語句（難読）'],[4,'評論語句（思想系）'],[6,'評論語句（カタカナ語系）']],
 kotan:[[1,'必修 1〜25',76,90],[2,'必修 26〜50',80],[3,'必修 51〜75'],[4,'必修 76〜100'],[6,'必修 101〜125']],
 kobun:[[1,'古文法入門',72,88],[2,'用言｜動詞',66,null,'Chapter2 基本練習 4・7・9'],[3,'用言｜形容詞・形容動詞/音便'],[4,'Chapter4'],[6,'Chapter5']],
 nihon:[[1,'旧石器文化〜小国の分立',86],[2,'ヤマト政権〜飛鳥文化',83],[3,'大化改新〜天平文化'],[4,'平安京〜国風文化'],[6,'荘園と武士〜院政期']],
 sekai:[[1,'先史時代〜ペルシア戦争',80],[2,'ヘレニズム〜ササン朝',78,null,'一問一答 212・230'],[3,'インダス文明〜秦・漢'],[4,'東南アジア〜アフリカの諸文明'],[6,'魏晋南北朝〜隋・唐']],
 chiri:[[1,'地図投影法〜日本の自然環境',84],[2,'地形をつくる力〜世界の大地形',84],[3,'平野の地形〜三角州'],[4,'台地・海岸平野・気候'],[6,'風・ケッペンの気候区分']],
 seikei:[[1,'政治と権力〜市民革命',79,85],[2,'近代市民革命〜議院内閣制',81],[3,'イギリスの政治制度〜日本国憲法'],[4,'爽快講義 3章3-7'],[6,'爽快講義 4章1-5']],
 su1a:[[1,'整式〜因数分解',75,82],[2,'実数／一次不等式と絶対値',72,null,'実数 問題3・8'],[3,'集合／命題と条件'],[4,'関数とグラフ'],[6,'二次関数の最大最小']],
 su2b:[[1,'整式の乗除〜不等式の証明',70,84],[2,'複素数〜高次方程式',69,null,'2章 練習問題6・9'],[3,'点と直線'],[4,'円'],[6,'軌跡']]
};
const uStatus=u=>u[0]>=3?(u[0]===3?'doing':'todo'):((u[3]!=null?u[3]:u[2])>=80?'clear':'review');
let mapSubj=null;
function reviewsToday(){if(!TP.on('reviews'))return [];return subs().flatMap(s=>(UNITS[s.k]||[]).filter(u=>uStatus(u)==='review').map(u=>({key:'rv-'+s.k+'-'+u[0],s:{n:s.n,g:'rv',k:s.k,og:s.g},raw:u[1].replace(/｜/g,'・')+'｜1回目 '+u[2]+'%・間違えた問題だけ解き直す'})))}
const TOTAL_SETS=48, REST_SETS=[5], TEST1=new Date(2027,0,31);
const band=v=>v>=90?'b4':v>=80?'b3':v>=70?'b2':'b1';
const best=u=>u[3]!=null?u[3]:u[2];
const setDate=n=>{const d=new Date(TEST1);d.setDate(d.getDate()+7*(n-1));return (d.getMonth()+1)+'/'+d.getDate()};
function unitOf(k,n){return (UNITS[k]||[]).find(u=>u[0]===n)}
function cell(k,n){
  if(REST_SETS.includes(n))return{cls:'off',txt:'休'};
  const u=unitOf(k,n);
  if(n<3&&u)return{cls:band(best(u)),txt:best(u),re:u[3]!=null,u};
  if(n===3)return{cls:'cur',txt:'今週',u};
  return{cls:'fut',txt:'',u};
}
let mapSel=null;
function renderMap(){
  const ss=subs();if(!ss.find(s=>s.k===mapSubj))mapSubj=ss[0]?ss[0].k:null;
  let clear=0,tested=0,review=0;ss.forEach(s=>(UNITS[s.k]||[]).forEach(u=>{const st=uStatus(u);if(st==='clear'||st==='review')tested++;if(st==='clear')clear++;if(st==='review')review++}));
  $('#mapClear').textContent=clear;$('#mapTested').textContent=tested;
  const p=$('#mapReviewPill');p.hidden=!review;p.textContent='要復習 '+review+'単元';
  // 全科目 × セット（いま見えている範囲）
  const COLS=[1,2,3,4,5,6];
  $('#mapMatrix').innerHTML='<thead><tr><th scope="col">科目</th>'+COLS.map(n=>'<th scope="col" class="num">'+n+'</th>').join('')+'<th scope="col" class="r">攻略</th></tr></thead><tbody>'+
    ss.map(s=>{const us=UNITS[s.k]||[],c=us.filter(u=>uStatus(u)==='clear').length;
      return '<tr data-mk="'+s.k+'" class="'+(s.k===mapSubj?'on':'')+'" tabindex="0"><th scope="row">'+esc(s.n).replace('現代文キーワード','<span class="ib">現代文</span><span class="ib">キーワード</span>').replace('（私大）','<span class="ib">（私大）</span>')+'</th>'+COLS.map(n=>{const x=cell(s.k,n);return '<td><span class="c '+x.cls+'" title="'+(x.u?esc('セット'+n+'・'+x.u[1]):'セット'+n)+'">'+(typeof x.txt==='number'?'<b class="num">'+x.txt+'</b>':x.txt)+(x.re?'<i class="re">再</i>':'')+'</span></td>'}).join('')+'<td class="r num">'+c+'<small>/'+TOTAL_SETS+'</small></td></tr>'}).join('')+'</tbody>';
  $$('[data-mk]').forEach(r=>{const go=()=>{mapSubj=r.dataset.mk;mapSel=null;renderMap();$('#gridTitle').scrollIntoView({block:'start',behavior:'smooth'})};r.onclick=go;r.onkeydown=e=>{if(e.key==='Enter')go()}});
  $('#mapChips').innerHTML=ss.map(s=>'<button type="button" role="tab" aria-selected="'+(s.k===mapSubj)+'" class="'+(s.k===mapSubj?'on':'')+'" data-ms="'+s.k+'">'+esc(s.n)+'</button>').join('');
  $$('[data-ms]').forEach(b=>b.onclick=()=>{mapSubj=b.dataset.ms;mapSel=null;renderMap()});
  if(!mapSubj){$('#mapGrid').innerHTML='';$('#mapDetail').innerHTML='<p>科目が選ばれていません</p>';return}
  const subj=SUBJ.find(s=>s.k===mapSubj),us=UNITS[mapSubj]||[];
  const cl=us.filter(u=>uStatus(u)==='clear').length;
  $('#gridTitle').textContent=subj.n+'の全単元';
  $('#gridSum').innerHTML='攻略 <b class="num">'+cl+'</b> / '+TOTAL_SETS+'単元';
  if(mapSel==null){const r=us.find(u=>uStatus(u)==='review');mapSel=r?r[0]:3}
  let g='';
  for(let n=1;n<=TOTAL_SETS;n++){const x=cell(mapSubj,n);
    g+='<button type="button" class="t '+x.cls+(n===mapSel?' sel':'')+'" data-t="'+n+'" aria-label="セット'+n+(x.u?'・'+esc(x.u[1]):'')+'"><span class="n num">'+n+'</span><span class="v">'+(typeof x.txt==='number'?'<b class="num">'+x.txt+'</b>':x.txt)+'</span>'+(x.re?'<i class="re">再</i>':'')+'</button>'}
  $('#mapGrid').innerHTML=g;
  $$('#mapGrid [data-t]').forEach(b=>b.onclick=()=>{mapSel=+b.dataset.t;renderMap()});
  // 選んだ単元の中身
  const n=mapSel,x=cell(mapSubj,n),u=x.u;let h='<div class="dh"><span class="c '+x.cls+'">'+(typeof x.txt==='number'?'<b class="num">'+x.txt+'</b>':x.txt)+'</span><div><small>セット'+n+'・小テスト '+setDate(n)+'</small><b>'+(u?esc(u[1]):REST_SETS.includes(n)?'お休みの週':'範囲は日割りシートから入ります')+'</b></div></div>';
  if(u&&n<3){const st=uStatus(u);
    h+='<div class="sc"><span>1回目</span><div class="bar"><i class="'+band(u[2])+'" style="width:'+u[2]+'%"></i><em></em></div><b class="num">'+u[2]+'%</b></div>';
    if(u[3]!=null)h+='<div class="sc"><span>再テスト</span><div class="bar"><i class="'+band(u[3])+'" style="width:'+u[3]+'%"></i><em></em></div><b class="num">'+u[3]+'%</b></div>';
    if(st==='review')h+='<p>復習の予定　<span class="rv-d done">2/10</span> <span class="rv-d">2/14</span> <span class="rv-d">3/7</span></p>'+(u[4]?'<p class="miss">間違えた問題：'+esc(u[4])+'</p>':'')+'<p class="hint2">2/11（木）20:00の補講でも扱います。</p>';
    else h+='<p class="hint2">'+(u[3]!=null?'1回目は80%に届かなかったけど、再テストで攻略。':'1回目で攻略。')+'</p>';
  }else if(n===3)h+='<p class="hint2">今週の範囲です。2/14（日）の小テストで結果が入ります。</p>';
  else if(!REST_SETS.includes(n))h+='<p class="hint2">'+setDate(n)+'の小テストの単元です。始まる週になると、やることリストに出てきます。</p>';
  const hn=(askHistory||[]).filter(e=>e.type==='q'&&e.subject===subj.n).length;
  if(hn)h+='<button type="button" class="drow" id="mapHist" style="padding:8px 0;min-height:44px"><span class="tx"><b>'+esc(subj.n)+'の質問の履歴（'+hn+'件）</b><small>前に質問した問題を見直す</small></span></button>';
  $('#mapDetail').innerHTML=h;
  const mh=$('#mapHist');if(mh)mh.onclick=()=>goHist({kind:'all',subj:subj.n});
}

/* ===== more ===== */
function renderMore(){
  {const g=$('#sheetGo'),u=window.TP&&TP.real&&TP.sheetUrl;if(g){g.hidden=!u;g.onclick=u?()=>TP.openOut(TP.sheetUrl,'THINKINGシートを開きます'):null}}
  $('#subjSum').textContent=subs().map(s=>s.n).join('・')||'未選択';
  $('#subjList').innerHTML=SUBJ.map(s=>'<label class="rowi" style="cursor:pointer"><span class="ic" style="background:var(--sunken);color:'+GROUP[s.g][1]+';font-weight:700;font-size:12px">'+GROUP[s.g][0]+'</span><span class="tx"><b>'+esc(s.n)+'</b><small>今週：'+esc(s.t)+'</small></span><span class="switch"><input type="checkbox" data-subj="'+s.k+'"'+(sel.has(s.k)?' checked':'')+' aria-label="'+esc(s.n)+'"><span></span></span></label>').join('');
  $$('[data-subj]').forEach(c=>c.onchange=()=>{c.checked?sel.add(c.dataset.subj):sel.delete(c.dataset.subj);save();renderAll()});
  if(window.TP&&TP.real){const g=TP.legacy;if(g){$('#lgK').textContent='THINKINGでの記録'+(g.days?'・'+g.days+'日目':'');$('#lgTasks').textContent=g.tasks;
    /* 自習室：今日の分も、入った・抜けたらすぐ増える（自習室の記録を読み直すたびに書きかえる） */
    const L=TP.legRoom?TP.legRoom():{min:g.roomH*60,days:g.roomDays},m=L.min;
    {const h=Math.floor(m/60),r=m%60;$('#lgRoom').innerHTML=(h?h+'<i>時間</i>':'')+(h<100&&(r||!h)?r+'<i>分</i>':'');}$('#lgDays').textContent=L.days;
    const nt=$('#lgNote');if(nt)nt.textContent=TP.member==='room'?(TP.until?'自習室は '+mdj(TP.until)+' まで使えます。':'')+'自習室の時間と日数は、使い始めた日から数えています。':'ここにある記録は、THINKINGを続けている限りずっと残ります。自習室の時間と日数は、Zoomの記録が始まった 12/7 から数えています。'}}
  else $('#lgTasks').textContent=473+done.size;
  {const G=goals(),el=$('#goalSum');if(el)el.textContent=G.length?gname(G[0])+(G.length>1?' ほか'+(G.length-1)+'校':''):'まだ入っていません'}
}
function openSub(k){$('#moreMain').hidden=true;['tori','ask','subj','line','buddy','goal'].forEach(x=>$('#sub-'+x).hidden=x!==k);$('#scr').scrollTop=0;if(k==='line')renderLine();if(k==='buddy')renderBn();if(k==='goal')renderGoalForm()}
$$('[data-sub]').forEach(b=>b.onclick=()=>openSub(b.dataset.sub));
$$('[data-backsub]').forEach(b=>b.onclick=()=>{$('#moreMain').hidden=false;['tori','ask','subj','line','buddy','goal'].forEach(x=>$('#sub-'+x).hidden=true);renderMore()});

/* ===== 志望校と試験日 ===== */
const DEMO_GOALS=()=>{const y=new Date().getFullYear()+(new Date().getMonth()>=2?1:0);return[{university:'早稲田大学',faculty:'文化構想学部',exam_date:y+'-02-12'},{university:'明治大学',faculty:'文学部',exam_date:y+'-02-09'}]};
function goals(){return (window.TP&&TP.real)?(TP.targets||[]):store.get('goals',DEMO_GOALS())}
async function saveGoals(list){if(window.TP&&TP.real){await TP.saveTargets(list)}else store.set('goals',list)}
const todayYmd=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const daysTo=ymd=>Math.round((Date.parse(ymd+'T00:00:00Z')-Date.parse(todayYmd()+'T00:00:00Z'))/86400e3);
const mdj=ymd=>{const d=new Date(ymd+'T00:00:00Z');return (d.getUTCMonth()+1)+'/'+d.getUTCDate()+'（'+'日月火水木金土'[d.getUTCDay()]+'）'};
const gname=g=>g.university+(g.faculty?' '+g.faculty:'');
function nextExam(){return goals().filter(g=>g.exam_date&&daysTo(g.exam_date)>=0).sort((a,b)=>a.exam_date<b.exam_date?-1:1)[0]||null}
function renderRoad(){const el=$('#road');if(!el)return;const G=goals(),nx=nextExam();
  $('#roadRest').innerHTML='';   // 日数は下の一覧に出す（見出しにも出すと、どの志望校の数字か分かりにくい）
  if(!G.length){el.innerHTML='<div class="rd-empty"><p>志望校と試験日を入れると、本番まであと何日かがここに出ます。</p><button class="btn" type="button" id="roadGo">志望校を入れる</button></div>';$('#roadGo').onclick=()=>{go('more');openSub('goal')};return}
  el.innerHTML='<div class="rd-list">'+G.map((g,i)=>{const d=g.exam_date?daysTo(g.exam_date):null;
    return '<div class="rd-row"><div style="min-width:0"><small>第'+(i+1)+'志望</small><b>'+esc(gname(g))+'</b>'+(g.exam_date?'<small>'+esc(mdj(g.exam_date))+'</small>':'')+'</div>'+
      (d!=null&&d>=0?'<div class="dl"><span>あと</span> <strong>'+d+'</strong><span> 日</span></div>':d!=null?'<div class="dl"><span>終わりました</span></div>':'<button type="button" class="nod" data-goalgo>試験日を入れる</button>')+'</div>'}).join('')+'</div>';
  $$('#road [data-goalgo]').forEach(b=>b.onclick=()=>{go('more');openSub('goal')})}
let goalDraft=null;
function renderGoalForm(){goalDraft=goals().map(g=>Object.assign({},g));if(!goalDraft.length)goalDraft.push({university:'',faculty:'',exam_date:''});drawGoalRows()}
function drawGoalRows(){const min=todayYmd();
  $('#goalRows').innerHTML=goalDraft.map((g,i)=>'<div class="gcard"><div class="gh"><span>第'+(i+1)+'志望</span>'+(goalDraft.length>1?'<button type="button" data-grm="'+i+'">外す</button>':'')+'</div>'+
    '<label>大学<input data-gf="university" data-gi="'+i+'" value="'+esc(g.university||'')+'" maxlength="60" placeholder="例：早稲田大学" autocomplete="off"></label>'+
    '<div class="g2"><label>学部・学科<input data-gf="faculty" data-gi="'+i+'" value="'+esc(g.faculty||'')+'" maxlength="60" placeholder="例：教育学部" autocomplete="off"></label>'+
    '<label>試験日<input type="date" data-gf="exam_date" data-gi="'+i+'" value="'+esc(g.exam_date||'')+'" min="'+min+'"></label></div></div>').join('');
  $('#goalAdd').hidden=goalDraft.length>=3;
  $$('#goalRows [data-gf]').forEach(x=>x.oninput=()=>{goalDraft[+x.dataset.gi][x.dataset.gf]=x.value});
  $$('#goalRows [data-grm]').forEach(b=>b.onclick=()=>{goalDraft.splice(+b.dataset.grm,1);drawGoalRows()})}
$('#goalAdd').onclick=()=>{if(goalDraft.length<3){goalDraft.push({university:'',faculty:'',exam_date:''});drawGoalRows()}};
$('#goalF').onsubmit=async e=>{e.preventDefault();const list=goalDraft.map(g=>({university:String(g.university||'').trim(),faculty:String(g.faculty||'').trim(),exam_date:g.exam_date||''})).filter(g=>g.university);
  const bt=$('#goalSave');bt.disabled=true;bt.textContent='保存しています…';
  try{await saveGoals(list);toast('志望校を保存しました','happy');$('#moreMain').hidden=false;$('#sub-goal').hidden=true;renderMore();renderRoad();renderBubble()}
  catch(x){toast(x&&x.code==='read_only'?'見るだけのアカウントなので、保存できません':'保存できませんでした。もう一度お試しください','think')}
  bt.disabled=false;bt.textContent='保存する'};

/* ===== continuity: streaks, tickets, effort league, accumulated time ===== */
const WEEK_STREAK=7, WEEK_BEST=9, TOTAL_WEEKS=16, BASE_HOURS=186.5, TEAM_BASE=182;
const PAST_WEEKS=['ok','ok','ok','ng','ok','ok','rw','ok','ok','ok','ok','ok'];
const NOW_IN=['そうた','みお','Haru','けい','りん','あおい','たくみ','ゆい','こはく','れん','さき','いつき'];
/* いま自習室にいる人。本番はサーバーの room_now（自分と見本の生徒は数えない・名前はペンネームだけ・本名は出さない）
   n：自分以外で入室中の生徒 ／ names：そのうちペンネームがある人（新しく入った順）／ coach：スタッフが入室中 ／ today：今日来た生徒の数 */
const pres=()=>(window.TP&&TP.real)?(TP.pres||{n:0,names:[],coach:false,today:0}):{n:NOW_IN.length,names:NOW_IN,coach:true,today:18};
const presOn=()=>!(window.TP&&TP.real)||TP.on('people');
// ホームの「自習室」の行の小さい文字（入っていない時）
function presShort(){
  if(!presOn())return (typeof roomRule==='function'&&roomRule())?'入室は21:00まで':'24時間あいています';
  const P=pres();
  if(P.n)return P.coach?'自習中 '+P.n+'人・コーチも':'いま'+P.n+'人が自習中';   // 320px でも1行に入る長さ
  if(P.coach)return 'いまコーチがいます';
  return P.today?'今日は'+P.today+'人が来た':'24時間あいています';
}
function renderPeople(){
  const P=pres(),me=room.in?1:0,n=P.n+me,box=$('#presTx');if(!box)return;
  // 顔：自分（入室中なら先頭）→ ペンネームの頭文字 → 名前のない人は「・」→ 6人目からは「+○」
  const show=Math.min(P.n,5-me),named=P.names.slice(0,show),faces=(me?'<i class="me">'+esc(TP.given.slice(0,1))+'</i>':'')+named.map(x=>'<i>'+esc([...x][0])+'</i>').join('')+'<i class="anon"></i>'.repeat(show-named.length)+(P.n>show?'<i class="more">+'+(P.n-show)+'</i>':'');
  $('#faces').innerHTML=faces;$('#faces').hidden=!n;
  const coach=P.coach?'<span class="pcoach">コーチ在室</span>':'';
  if(n){
    const cut=x=>[...x].length>7?[...x].slice(0,6).join('')+'…':x;
    const who=me&&!P.n?'いまは、あなただけ':named.length?named.slice(0,2).map(cut).join('・')+(P.n>2?' ほか'+(P.n-2)+'人':'')+(me?' と一緒':' が来てる'):me?'ほか'+P.n+'人と一緒':'みんな、もくもく自習中';
    box.innerHTML='<span class="pn"><b class="num" id="presN">'+n+'</b>人が自習中'+coach+'</span><small id="presWho">'+esc(who)+'</small>';
  }else{
    box.innerHTML='<span class="pn">いまは、だれもいません'+coach+'</span><small id="presWho">'+(P.today?'今日はこれまでに'+P.today+'人が来ました。':'今日はまだだれも来ていません。')+'入ると一番乗り</small>';
  }
}
const roomMin=()=>TP.closedMin+(room.in?Math.floor((Date.now()-room.since)/60000):0);
/* 積み上げた時間。本番は 2026/12/6（新しい自習室の記録が始まった日）からの合計＋いま入っている分 */
const ACC_FROM='2026-12-06';
const accH=()=>(window.TP&&TP.real)?((TP.accMin||0)+(room.in?Math.floor((Date.now()-room.since)/60000):0))/60:BASE_HOURS+roomMin()/60;
const todayMet=()=>tasksOn(TODAY).some(x=>done.has(x.key))||roomMin()>=15||!!room.last;

/* ===== 毎月の振り返り ===== */
const SUBJ_COLOR={'英':'var(--s-en)','国':'var(--s-ja)','社':'var(--s-so)'};
const MONTHS=(()=>{
  // 1月だけ詳しく。ほかはサンプル用に形だけ
  const jan={id:'2027-01',m:'1月',y:2027,first:4,len:31,title:'4週全部クリアした月',color:'英',
    weeks:['ok','ok','ok','ok'],room:41,roomPrev:32,
    days:[0,0,0,95,120,0,0, 90,60,0,150,110,80,0, 95,0,140,90,120,60,0, 100,85,0,160,90,130,0, 120,95,70],
    tests:[['既存06',71,'1/10'],['既存07',76,'1/17'],['既存08',74,'1/24'],['セット1',79,'1/31']],avgPrev:71.6,
    subj:[['英単語',91,+2],['英熟語',83,+3],['英文法',82,+8],['現代文キーワード',89,+1],['古文単語',78,-1],['古文法',70,-3],['日本史',85,+4]],
    best:['英単語',96,'セット1'],units:['古文単語 必修1〜25','英文法 関係詞','英文法 時制','日本史 原始・旧石器','英単語 基礎 1〜100','英熟語 1〜50','現代文キーワード 1〜40'],
    qs:38,hint:[58,72],
    records:[['1日で一番長く自習した日','2時間40分','1月25日（月）'],['攻略した単元','7単元','入塾してから一番多い'],['ヒントだけで解けた質問','72%','12月は58%'],['連続クリア','6週','自己ベストまで あと3週']],
    prevGoal:{t:'自習室を週8時間',res:'週平均 10.3時間',ok:true},
    prevNote:'冬休み明けも、夜の自習室は休まない',
    shink:'1月は、クリアできなかった週が1つもなかった。一番伸びたのは英文法（+8pt）。古文法だけ少し下がったから、2月は古文の暗記を朝に回してみよう。',
    goals:[['wk','連続クリアを9週に（自己ベスト）'],['ko','古文法の小テストを80%に'],['rm','自習室を週10時間']]};
  const old=[['12月','2026-12',1,'自習室が30時間を超えた月','国',['ok','ok','ok','ng','ok'],32,24,72,'英単語 98'],['11月','2026-11',6,'初めて80%を超えた月','英',['ok','ng','ok','ok'],24,20,70,'英単語 94'],['10月','2026-10',3,'質問を20回した月','社',['ok','ok','ng','rw','ok'],20,22,68,'日本史 90'],
    ['9月','2026-09',1,'連続クリアが始まった月','英',['ng','ok','ok','ok'],22,18,66,'英熟語 88'],['8月','2026-08',5,'夏期講習で一番自習した月','国',['ok','ok','rw','ok'],46,15,64,'現代文 86'],['7月','2026-07',2,'自習室デビューの月','社',['ng','ok','ng','ok','ok'],15,6,61,'日本史 84'],
    ['6月','2026-06',0,'小テストに慣れた月','英',['ng','ok','ng','ok'],6,3,58,'英単語 82'],['5月','2026-05',4,'やることリストを始めた月','国',['rw','ng','ok','ng','ok'],3,0,55,'古文単語 80'],['4月','2026-04',2,'THINKINGに入った月','英',['ng','ok','ok','ng'],0,0,52,'英単語 78']];
  return [jan].concat(old.map(o=>({id:o[1],m:o[0],y:+o[1].slice(0,4),first:o[2],title:o[3],color:o[4],weeks:o[5],room:o[6],roomPrev:o[7],avg:o[8],bestTx:o[9],lite:true})));
})();
/* 表紙の色：テーマ（明暗）に左右されない、白い文字が読める濃さ */
const COVER={'英':'#2b4aa8','国':'#b0412e','社':'#1c7450'},DEEP={'英':'#1b2f6e','国':'#7a2a1d','社':'#12503a'};
let mrSeen=store.get('mrSeen',[]),mrCur=null,mrPage=0,mrGoal=store.get('mrGoal',null),mrNote=store.get('mrNote','');
const mAvg=m=>m.tests?Math.round(m.tests.reduce((a,t)=>a+t[1],0)/m.tests.length*10)/10:m.avg;
const mClear=m=>m.weeks.filter(w=>w==='ok').length;
const CHK16='<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';
// 振り返りの題は、区切りの良い所だけで折り返す（「4週全部クリアし／た月」にしない）
const MR_BR={'4週全部クリアした月':'4週全部/クリアした月','THINKINGに入った月':'THINKINGに/入った月','やることリストを始めた月':'やること/リストを/始めた月',
 '初めて80%を超えた月':'初めて80%を/超えた月','夏期講習で一番自習した月':'夏期講習で/一番自習した月','小テストに慣れた月':'小テストに/慣れた月',
 '自習室が30時間を超えた月':'自習室が/30時間を/超えた月','自習室デビューの月':'自習室/デビューの月','質問を20回した月':'質問を/20回した月','連続クリアが始まった月':'連続クリアが/始まった月'};
const mrT=t=>(MR_BR[t]||t).split('/').map(esc).join('<wbr>');
function cover(m){
  return '<span class="cv-y num">'+m.y+'</span><span class="cv-m num">'+m.m.replace('月','')+'<small>月</small></span><span class="cv-t">'+mrT(m.title)+'</span><span class="cv-w">'+m.weeks.map(w=>'<i class="'+w+'"></i>').join('')+'</span>';
}
function renderShelf(){
  $('#shelf').innerHTML=MONTHS.map((m,i)=>'<button type="button" class="cvr'+(i===0?' new':'')+'" style="--mc:'+COVER[m.color]+'" data-mr="'+i+'" aria-label="'+m.m+'の振り返り">'+cover(m)+(i===0&&!mrSeen.includes(m.id)?'<span class="cv-dot">未読</span>':'')+'</button>').join('')+'<div class="cvr next"><span class="cv-m num">2<small>月</small></span><span class="cv-t">3月1日に届く</span></div>';
  $$('[data-mr]').forEach(b=>b.onclick=()=>openMR(+b.dataset.mr));
  const m=MONTHS[0],h=$('#mrHome');h.hidden=!TP.on('mr')||mrSeen.includes(m.id);
  h.innerHTML='<span class="cvr mini" style="--mc:'+COVER[m.color]+'">'+cover(m)+'</span><span class="mh-tx"><b>'+m.m+'の振り返りが届きました</b><small>'+esc(m.title)+'</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  h.onclick=()=>openMR(0);
}
/* 小テスト平均の折れ線（引くように描く・80%の目標線つき） */
function mLine(m){
  const T=m.tests,W=300,H=128,pl=24,pr=16,pt=16,pb=24,lo=60,hi=90,x=i=>pl+(W-pl-pr)*i/(T.length-1),y=v=>pt+(H-pt-pb)*(1-(v-lo)/(hi-lo));
  const P=T.map((t,i)=>[x(i).toFixed(1),y(t[1]).toFixed(1)]),last=P[P.length-1];
  return '<svg class="mline" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="1月の小テスト平均の推移">'+
    [60,70,80,90].map(g=>'<text x="'+(pl-6)+'" y="'+(y(g)+3)+'" text-anchor="end">'+g+'</text>').join('')+
    '<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y(80)+'" y2="'+y(80)+'" class="goal"/><text x="'+(pl+4)+'" y="'+(y(80)-6)+'" class="gl">80%ライン</text>'+
    '<path class="ln" pathLength="100" d="M'+P.map(p=>p.join(' ')).join(' L')+'"/>'+
    P.map((p,i)=>'<circle class="pt" style="--i:'+i+'" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(i===P.length-1?5:3.5)+'"/><text class="xl" x="'+p[0]+'" y="'+(H-6)+'" text-anchor="middle">'+T[i][2]+'</text>').join('')+
    '<text class="vl" x="'+(+last[0]-8)+'" y="'+(+last[1]-10)+'" text-anchor="end">'+T[T.length-1][1]+'%</text></svg>';
}
/* 科目ごと：先月（白い丸）→今月（色の丸）。一番伸びた科目だけ色、ほかは薄く */
function mDumb(m){
  const mx=Math.max(...m.subj.map(x=>x[2])),X=v=>((v-60)/40*100).toFixed(1);
  return '<div class="mdb">'+m.subj.slice().sort((a,b)=>b[2]-a[2]).map((s,i)=>{const pv=s[1]-s[2],a=Math.min(pv,s[1]),b=Math.max(pv,s[1]),top=s[2]===mx;
    return '<div class="dr'+(top?' top':'')+(s[2]<0?' dn':'')+'" style="--i:'+i+'"><span class="dn2">'+s[0]+'</span><span class="tr"><em style="left:'+X(80)+'%"></em><u style="left:'+X(a)+'%;width:'+(X(b)-X(a))+'%"></u><i class="p" style="left:'+X(pv)+'%"></i><i class="n" style="left:'+X(s[1])+'%"></i></span><b class="num">'+s[1]+'</b><span class="df num">'+(s[2]>0?'+':'')+s[2]+'</span></div>'}).join('')+
    '<div class="dleg"><span><i class="p"></i>12月</span><span><i class="n"></i>1月</span><span><em></em>80%</span></div></div>';
}
function mrPages(m){
  /* 1ページに1つの話。色はその月の1色の濃淡だけ（b=その月の色・d=濃い色・l=淡い色） */
  const P=[],avg=mAvg(m);
  P.push({th:'b',cls:'cover',html:'<div class="mc-top"><span>THINKING</span><span>'+m.y+'年'+m.m+'の振り返り</span></div><div class="mc-m num">'+m.m.replace('月','')+'<small>月</small></div><h2 class="mc-t">'+esc(m.title)+'</h2>'+
    (m.prevNote?'<p class="mc-note"><span>12月のあなたから</span>「'+esc(m.prevNote)+'」</p>':'')+
    '<div class="mc-ch">'+charFull('cheer')+'</div><p class="mc-tap">画面の右側をタップすると次へ</p>'});
  // 続けた
  P.push({th:'d',html:'<p class="lead">'+m.m+'、80%をクリアした週は</p><div class="hero"><b class="num" data-count="'+mClear(m)+'">'+mClear(m)+'</b><span class="of num">/ '+m.weeks.length+'週</span></div>'+
    '<div class="mwk">'+m.weeks.map((w,i)=>'<span class="'+w+'" style="--i:'+i+'"><i>'+(w==='ok'?CHK16:w==='rw'?'休':'')+'</i>'+(i+1)+'週目</span>').join('')+'</div>'+
    (mClear(m)===m.weeks.length?'<p class="say">1週も落とさなかった月は、入塾してから初めて。</p>':'')});
  // 自習室
  const rmax=Math.max(m.room,m.roomPrev,1);let cal='';
  if(m.days){const pad=Array(m.first).fill('<i class="x"></i>').join('');cal='<div class="mcal">'+'月火水木金土日'.split('').map(d=>'<span>'+d+'</span>').join('')+pad+m.days.map((v,i)=>'<i class="l'+(v===0?0:v<90?1:v<130?2:3)+(v===Math.max(...m.days)?' best':'')+'" style="--i:'+i+'"><b class="num">'+(i+1)+'</b></i>').join('')+'</div>'}
  P.push({th:'l',html:'<p class="lead">自習室にいた時間は</p><div class="hero"><b class="num"><span data-count="'+m.room+'">'+m.room+'</span><small>時間</small></b><span class="cap">先月より '+(m.room-m.roomPrev)+'時間 多い（先月 '+m.roomPrev+'時間）</span></div>'+cal+
    (m.days?'<p class="say">一番長かったのは <b>1月25日（月）の2時間40分</b>。</p>':'')});
  // 小テスト
  if(m.tests){
    const d=Math.round((avg-m.avgPrev)*10)/10;
    P.push({th:'b',html:'<p class="lead">'+m.m+'の小テストの平均は</p><div class="hero"><b class="num"><span data-count="'+avg+'">'+avg+'</span><small>%</small></b><span class="cap">12月の '+m.avgPrev+'% から <b>+'+d+'pt</b></span></div>'+mLine(m)});
    const top=m.subj.slice().sort((a,b)=>b[2]-a[2])[0];
    P.push({th:'l',html:'<p class="lead">一番伸びたのは、'+top[0]+'</p><div class="hero"><b class="num">+'+top[2]+'<small>pt</small></b><span class="cap">'+(top[1]-top[2])+'% → '+top[1]+'%</span></div>'+mDumb(m)});
  }else{
    P.push({th:'b',html:'<p class="lead">'+m.m+'の小テストの平均は</p><div class="hero"><b class="num">'+m.avg+'<small>%</small></b><span class="cap">一番良かったのは '+m.bestTx.replace(' ','（')+'%）</span></div>'});
  }
  // 自己ベスト
  if(m.records){
    P.push({th:'d',html:'<div class="rec-top"><p class="lead" style="word-break:keep-all">'+m.m+'の、<wbr>あなたの<wbr>自己ベスト</p><span class="rec-ch">'+charFull('wow')+'</span></div><ol class="recs">'+m.records.map((r,i)=>'<li style="--i:'+i+'"><span class="rk">'+r[0]+'</span><b class="num">'+r[1]+'</b><small>'+r[2]+'</small></li>').join('')+'</ol>'});
  }
  // シンクから
  if(!m.lite){
    P.push({th:'l',html:'<p class="lead">'+bn()+'から、'+m.m+'のあなたへ</p><div class="letter"><span class="cav lg">'+charSVG('happy')+'</span><p>'+esc(m.shink)+'</p></div>'+
      '<div class="pgoal"><span class="k">12月のあなたが決めた目標</span><b>'+esc(m.prevGoal.t)+'</b><span class="res">結果：'+esc(m.prevGoal.res)+'</span>'+(m.prevGoal.ok?'<span class="hanko" aria-label="達成">達成</span>':'')+'</div>'});
    const g=mrGoal;
    P.push({th:'l',html:'<p class="lead">2月の自分へ</p><p class="mq">2月は、何を目指す？<small>1つだけ。3月1日の振り返りで、結果が自動で分かる</small></p><div class="mgoals" role="radiogroup">'+m.goals.map(x=>'<button type="button" role="radio" aria-checked="'+(g===x[0])+'" data-goal="'+x[0]+'" class="'+(g===x[0]?'on':'')+'">'+esc(x[1])+'</button>').join('')+'</div>'+
      '<div class="field"><label for="mrNoteIn">2月の終わりの自分へ、ひとこと<small>3月の振り返りの表紙に出る</small></label><input id="mrNoteIn" maxlength="40" value="'+esc(mrNote)+'" placeholder="例：古文は朝にやる、を続けてる？"></div>'+
      '<p class="mnote" id="mgDone">'+(g?'目標を決めました。保護者の月間レポートにも、この目標が載ります。':'選ぶと、ホームの「今週」の下に小さく出ます。')+'</p>'});
  }
  P.push({th:'d',cls:'save',html:'<p class="lead">この1か月を、1枚に</p><div class="shot"><img id="mrImg" alt="'+m.m+'の振り返りの画像"></div><p class="mnote">長押しで写真に保存できます。載るのは下の名前と、続けたことだけ（点数は載りません）。</p>'});
  return P;
}
/* 保存用の画像（1080×1350）。点数は載せず、続けたことだけ */
async function mrImage(m){
  const c=document.createElement('canvas');c.width=1080;c.height=1350;const x=c.getContext('2d'),col=COVER[m.color];
  try{await document.fonts.ready}catch(e){}
  try{await Promise.all([document.fonts.load('800 60px "M PLUS 1"'),document.fonts.load('800 60px Inter')])}catch(e){}
  const F=(w,s)=>(w>=700?800:w)+' '+s+'px '+(w>=700?'"M PLUS 1",':'')+'-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif',N=(w,s)=>'800 '+s+'px Inter,-apple-system,sans-serif';
  x.fillStyle=col;x.fillRect(0,0,1080,1350);x.fillStyle='#fff';
  x.font=F(700,30);x.globalAlpha=.8;x.fillText('THINKING',88,120);x.fillText(m.y+'年'+m.m+'の振り返り',88,166);x.globalAlpha=1;
  x.font=N(700,300);x.fillText(m.m.replace('月',''),76,470);const mw=x.measureText(m.m.replace('月','')).width;x.font=F(700,84);x.fillText('月',96+mw,470);
  x.font=F(700,60);x.fillText(m.title,88,590);
  const rows=[['80%をクリアした週',mClear(m)+' / '+m.weeks.length+'週'],['自習室',m.room+'時間'],m.units?['攻略した単元',m.units.length+'単元']:['先月の自習室',m.roomPrev+'時間']];
  x.globalAlpha=.25;x.fillRect(88,660,904,2);x.globalAlpha=1;
  rows.forEach((r,i)=>{const yy=760+i*150;x.font=F(400,34);x.globalAlpha=.85;x.fillText(r[0],88,yy);x.globalAlpha=1;x.font=N(700,72);x.textAlign='right';x.fillText(r[1],992,yy+8);x.textAlign='left';x.globalAlpha=.25;x.fillRect(88,yy+50,904,2);x.globalAlpha=1});
  x.font=F(700,34);x.fillText(''+TP.given+'',88,1270);x.textAlign='right';x.globalAlpha=.8;x.font=F(400,28);x.fillText('オンライン塾 THINKING',992,1270);
  return c.toDataURL('image/png');
}
function openMR(i){
  mrCur=MONTHS[i];mrPage=0;
  if(!mrSeen.includes(mrCur.id)){mrSeen.push(mrCur.id);store.set('mrSeen',mrSeen)}
  const src=document.querySelector('[data-mr="'+i+'"]')||$('#mrHome'),dv=$('#device').getBoundingClientRect(),r=src&&src.getBoundingClientRect();
  if(r&&r.width)$('#mr').style.transformOrigin=(r.left-dv.left+r.width/2)+'px '+(r.top-dv.top+r.height/2)+'px';
  $('#mr').hidden=false;requestAnimationFrame(()=>requestAnimationFrame(()=>$('#mr').classList.add('on')));drawMR();$('#mr').focus();
}
function closeMR(){$('#mr').classList.remove('on');setTimeout(()=>{$('#mr').hidden=true},240);renderShelf()}
function drawMR(){
  const P=mrPages(mrCur);mrPage=Math.max(0,Math.min(P.length-1,mrPage));const pg=P[mrPage];
  const mr=$('#mr');mr.style.setProperty('--mc',COVER[mrCur.color]);mr.classList.toggle('is-cover',pg.cls==='cover');mr.dataset.th=pg.th;mr.classList.toggle('dk',pg.th!=='l');mr.style.setProperty('--pg',pg.th==='d'?DEEP[mrCur.color]:COVER[mrCur.color]);
  $('#mrSeg').innerHTML=P.map((_,i)=>'<i class="'+(i<mrPage?'on':i===mrPage?'cur':'')+'"></i>').join('');
  $('#mrBody').innerHTML='<div class="mp '+(pg.cls||'')+(RM()?'':' anim')+'">'+pg.html+'</div>';$('#mrBody').scrollTop=0;
  $('#mrPrev').style.visibility=mrPage?'visible':'hidden';
  $('#mrNext').textContent=mrPage===P.length-1?'閉じる':mrPage===0?'始める':'次へ';
  if(!RM())$$('#mrBody [data-count]').forEach(countUp);
  $$('[data-goal]').forEach(b=>b.onclick=()=>{mrGoal=b.dataset.goal;store.set('mrGoal',mrGoal);drawMR();renderGoalLine()});
  const ni=$('#mrNoteIn');if(ni)ni.oninput=()=>{mrNote=ni.value;store.set('mrNote',mrNote)};
  if(pg.cls==='save'){const m=mrCur;mrImage(m).then(u=>{if(mrCur!==m)return;const im=$('#mrImg');if(im){im.src=u}}).catch(()=>{})}
}
function renderGoalLine(){
  const g=MONTHS[0].goals.find(x=>x[0]===mrGoal),el=$('#wkGoal');if(!el)return;
  el.hidden=!g;if(g)el.innerHTML='<span>2月の目標</span><b>'+esc(g[1])+'</b>';
}
$('#mrX').onclick=closeMR;
$('#mrPrev').onclick=()=>{mrPage--;drawMR()};
$('#mrNext').onclick=()=>{if(mrPage>=mrPages(mrCur).length-1)closeMR();else{mrPage++;drawMR()}};
/* ストーリーのように：右側をタップで次、左側で前（ボタンや入力の上は除く） */
$('#mrBody').addEventListener('click',e=>{if(e.target.closest('button,a,input,label,textarea,select'))return;const r=$('#mrBody').getBoundingClientRect();if(e.clientX-r.left<r.width*0.3){if(mrPage)$('#mrPrev').click()}else $('#mrNext').click()});
$('#mr').addEventListener('keydown',e=>{if(e.target.closest('input,textarea'))return;if(e.key==='Escape')closeMR();if(e.key==='ArrowRight')$('#mrNext').click();if(e.key==='ArrowLeft'&&mrPage)$('#mrPrev').click()});

function renderStreak(){
  const st=stats(),clear=st.need===0,n=WEEK_STREAK+(clear?1:0);
  $('#cwN').textContent=n;
  const r=26,C=2*Math.PI*r,pc=Math.min(1,st.pct/100);
  $('#cwRing').innerHTML=gauge(st.pct,st.proj,'s');$('#cwPct').textContent=st.pct+'%';
  $('#cwMsg').innerHTML=clear?'今週クリア。<b>連続'+n+'週</b>につながった。'+(n>=WEEK_BEST?'自己ベスト更新':'自己ベストまで あと'+(WEEK_BEST-n+1)+'週'):'あと<b class="num">'+st.need+'</b>個で80%。クリアすると<b>連続'+(n+1)+'週</b>（1日'+st.perDay+'個で届く）';
  $('#cwWeeks').innerHTML=PAST_WEEKS.map((w,i)=>'<span class="'+w+'" title="'+(12-i)+'週前">'+(w==='ok'?'<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg>':w==='rw'?'休':'')+'</span>').join('')+'<span class="cur'+(clear?' ok':'')+'"><b class="num">'+st.pct+'</b></span>';
  // 先週の自分と（水曜の時点どうし）
  const lastPct=45,lastRoom=174,thisRoom=WEEK_ROOM.slice(0,TODAY).reduce((a,v)=>a+v,0)+(room.last?84:roomMin()),lastQ=4,thisQ=(askHistory||[]).filter(h=>h.type==='q'&&DATES.slice(0,TODAY+1).includes(h.when)).length;
  const row=(k,a,b,unit,fmt)=>{const d=b-a,same=Math.abs(d)<0.05*Math.max(1,Math.abs(a)),up=d>0;return '<div class="cw"><span class="cl">'+k+'</span><span class="cv"><small>先週 '+fmt(a)+'</small><b class="num">'+fmt(b)+'</b></span><span class="pill '+(same?'info':up?'good':'warn')+'">'+(same?'先週と同じ':up?'↑ '+fmt(Math.abs(d)):'あと '+fmt(Math.abs(d))+'で並ぶ')+'</span></div>'};
  $('#cmpw').innerHTML=row('やることの達成',lastPct,st.pct,'%',v=>v+'%')+row('自習室',lastRoom,thisRoom,'',v=>hmText(v))+row('質問して解決',lastQ,thisQ,'',v=>v+'件');
  // 減らない記録
  const hrs=accH(),units=subs().reduce((a,x)=>a+(UNITS[x.k]||[]).filter(u=>uStatus(u)==='clear').length,0);
  $('#kpWeeks').textContent=TOTAL_WEEKS+(clear?1:0);$('#kpHours').textContent=hrs.toFixed(1);$('#kpUnits').textContent=units;
  $('#kpAv').innerHTML=charSVG('happy');
  const nextW=20-(TOTAL_WEEKS+(clear?1:0));$('#kpNext').textContent='通算クリア20週で、'+bn()+'に新しい表情が増える。あと'+nextW+'週';
}

function renderLeague(){
  // 本番：みんなの合計はまだ出せないので隠す。積み上げは 12/6 から
  if(!TP.on('team')){$('#teamSec').hidden=true;$('#teamCard').hidden=true}if(window.TP&&TP.real){$('#accFrom').textContent=+ACC_FROM.slice(5,7)+'/'+(+ACC_FROM.slice(8))+'から'}
  renderPeople();
  const h=accH();$('#accH').textContent=h.toFixed(1);$('#accBar').style.width=Math.min(100,h/200*100)+'%';
  $('#accNext').textContent='200時間で'+bn()+'に新しい表情が増える。あと '+(200-h).toFixed(1)+' 時間';
  // みんなで目指す
  const mine=(WEEK_ROOM.slice(0,TODAY).reduce((a,v)=>a+v,0)+(room.last?84:roomMin()))/60,team=TEAM_BASE+mine,goal=300;
  $('#teamH').textContent=team.toFixed(0);$('#teamBar').style.width=Math.min(100,team/goal*100)+'%';
  const u=$('#teamMe');u.style.left=Math.min(100,(team-mine)/goal*100)+'%';u.style.width=Math.min(100,mine/goal*100)+'%';
  const left=goal-team,p=$('#teamPill');p.className='pill '+(left<=0?'good':'info');p.textContent=left<=0?'達成':'あと '+left.toFixed(0)+' 時間';
  $('#teamNote').textContent='このうち '+TP.given+'の分は '+mine.toFixed(1)+' 時間。達成したら、日曜に'+bn()+'から全員にお祝いが届きます。';
  // 先週の比べる数字は、本番では記録が2週分たまるまで出さない（見本の数字を出さない）
  const lw=$('#wkRoomVs');if(lw)lw.textContent=(window.TP&&TP.real)?'':'（先週の同じ曜日まで 2.9）';
}


/* ===== LINE: what シンク sends automatically ===== */
let lineTo='me', lineDone=[];
const NOTIF=[['毎日の声かけ','いつも始める時間の10分前（'+TP.given+'は 19:50）',true],['自習室の締め切り前','20:45 にまだ入っていなければ',true],['週80%のピンチ','水・金の夜、ペースが80%を下回っていたら',true],['退室したら記録','自習室を出たら、やったことをボタンで記録',true],['23時以降は送らない','睡眠を削らせないための固定設定',true,true]];
function renderLine(){
  $('#lpAv').innerHTML=charSVG('happy');
  const s=stats(),open=tasksOn(TODAY).filter(x=>!done.has(x.key));
  let h='';
  if(lineTo==='me'){
    $('#lpName').textContent='THINKING（シンク）';
    h+='<div class="lt">19:50</div><div class="lm"><span class="cav">'+charSVG('happy')+'</span><div class="lb">'+TP.given+'、そろそろいつもの時間。今日は'+(open[0]?esc(open[0].s.n):'復習')+'からいこ。'+(open.length?'残り'+open.length+'個。':'')+'</div></div>';
    h+='<div class="lt">20:45</div><div class="lm"><span class="cav">'+charSVG('think')+'</span><div class="lb">自習室、あと15分で入室締め切り。いま'+NOW_IN.length+'人いるよ</div></div>';
    h+='<div class="lt">21:30</div><div class="lm"><span class="cav">'+charSVG('fire')+'</span><div class="lb">今週いま'+s.pct+'%。80%まであと'+s.need+'個。木金土で1日'+s.perDay+'個ならいける</div></div>';
    h+='<div class="lt">22:10</div><div class="lm"><span class="cav">'+charSVG('happy')+'</span><div class="lb">自習室おつかれ。1時間24分いたね。今日やったのはどれ？押すと記録されるよ</div></div>';
    h+='<div class="qr">'+open.slice(0,4).map(x=>'<button type="button" data-lk="'+x.key+'">'+esc(x.s.n)+'</button>').join('')+(open.length?'':'<span style="font-size:13px;color:var(--muted)">今日の分はもう全部チェック済み</span>')+'</div>';
    lineDone.forEach(n=>h+='<div class="me">'+esc(n)+' やった</div><div class="lm"><span class="cav">'+charSVG('happy')+'</span><div class="lb">記録した。今週あと'+stats().need+'個で80%</div></div>');
  }else{
    $('#lpName').textContent='THINKING（保護者さま向け）';
    h+='<div class="lt">日曜 21:00</div><div class="lm"><span class="cav">'+charSVG('normal')+'</span><div class="lb"><small>今週の'+TP.given+'さん</small>やることリスト 86%（80%クリア・連続クリア8週）<br>自習室 9時間30分（5日）<br>小テスト 81.1%（英文法が前回から+6pt）<br><br>今週は関係詞を集中して進めていました。ご家庭でもひとこと声をかけていただけると励みになります。</div></div>';
    h+='<div class="lt">毎月1日</div><div class="lm"><span class="cav">'+charSVG('happy')+'</span><div class="lb"><small>1月の振り返り</small>自習室 41時間（先月+9時間）。トリセツ第3版を更新しました。ポータルの「その他」からご覧いただけます。</div></div>';
  }
  $('#lpBody').innerHTML=h;
  $$('#lpBody [data-lk]').forEach(b=>b.onclick=()=>{done.add(b.dataset.lk);lineDone.push(b.textContent);save();renderAll();renderLine()});
  $('#notifSet').innerHTML=NOTIF.map((n,i)=>'<label class="rowi" style="cursor:pointer"><span class="tx"><b>'+n[0]+'</b><small>'+n[1]+'</small></span><span class="switch"><input type="checkbox" id="nt'+i+'"'+(n[2]?' checked':'')+(n[3]?' disabled':'')+' aria-label="'+n[0]+'"><span></span></span></label>').join('');
}
$$('[data-lt]').forEach(b=>b.onclick=()=>{$$('[data-lt]').forEach(x=>x.classList.toggle('on',x===b));lineTo=b.dataset.lt;renderLine()});
$('#toriAv').innerHTML=charSVG('happy');$('#fbAv').innerHTML=charSVG('think');

/* 質問の3つの型 */
const qv=()=>[$('#q1').value.trim(),$('#q2').value.trim(),$('#q3').value.trim()];
function askReady(){const v=qv();$('#askSend').disabled=!v.every(x=>x.length>=6)}
['#q1','#q2','#q3'].forEach(s=>$(s).addEventListener('input',askReady));
$('#askCheck').onclick=async()=>{
  const v=qv();const fb=$('#askFb'),tx=$('#fbText');fb.hidden=false;
  if(sample){
    tx.textContent='見てる…';
    try{await sample('あなたは塾の相棒キャラ「'+bn()+'」。タメ口、短く。生徒が先生に送る質問を、3つの型（①聞きたいことの結論 ②何に悩んでいるか ③自分はどうした方が良いと考えているか）で添削する。代わりに書き直さず、足りない所を問い返す形で、各項目に1行ずつ、最後に「送ってOK」か「もう一歩」を1行。全体で4行以内。\n\n①'+(v[0]||'（空欄）')+'\n②'+(v[1]||'（空欄）')+'\n③'+(v[2]||'（空欄）'),{task:'line',modelTier:'quick',cache:false,onText:({text})=>{tx.textContent=text}});return}catch(e){if(e&&['not_granted','sampling_disabled'].includes(e.code))sample=null}
  }
  const tips=[];
  tips.push(v[0].length<6?'① 結論がまだない。「何をどうしたい」を一文で言うと？':'① 結論は伝わる。');
  tips.push(v[1].length<12?'② 悩みをもう少し具体的に。いつ・どこで困ってる？':'② 具体的でいいね。');
  tips.push(v[2].length<6?'③ 自分の考えを書くと、先生も答えやすくなるよ。外れててもOK':'③ 自分の考えがあるのがえらい。');
  tips.push(v.every(x=>x.length>=6)?'→ このまま送ってOK':'→ あと少し直そう');
  tx.textContent=tips.join('\n');
};
$('#askSend').onclick=()=>{const v=qv();$('#asked').insertAdjacentHTML('afterbegin','<div class="rowi"><span class="tx"><b>'+esc(v[0])+'</b><small>2/10 送信・回答待ち</small></span><span class="pill info">送信済み</span></div>');['#q1','#q2','#q3'].forEach(s=>$(s).value='');$('#askFb').hidden=true;askReady();toast('先生に送ったよ。返事が来たらLINEで知らせるね','happy')};

/* ===== navigation ===== */
function go(p){if(p==='test'&&!countedTest){countedTest=true;setTimeout(()=>['#cwN','#kpWeeks','#kpHours','#kpUnits'].forEach(k=>countUp($(k))),60)}if(p==='more'){$('#moreMain').hidden=false;['tori','ask','subj','line','buddy'].forEach(x=>{const e=$('#sub-'+x);if(e)e.hidden=true})}$$('.page').forEach(x=>x.classList.toggle('on',x.id==='p-'+p));$$('#tabbar button').forEach(x=>x.classList.toggle('on',x.dataset.go===p));$('#scr').scrollTop=0;if(p==='todo')renderTodo()}
/* ===== メニュー：ホーム／やること／テスト／自習室／マイページ。「聞く」は右上（どの画面でも同じ場所）
   テスト … 小テスト（結果・攻略マップ・ランキング）と、合格までの道のり
   マイページ … レベル・続けた記録と、設定（志望校・相棒の名前など）
   本番では、最新版を先に見る生徒（features の nav2）から ===== */
let navBack='home';
function nav2(){
  document.documentElement.classList.add('nav2');
  const SV=(d)=>'<svg viewBox="0 0 24 24">'+d+'</svg>';
  const tb=$('#tabbar'),bt=k=>tb.querySelector('[data-go="'+k+'"]');
  const t=bt('test');t.innerHTML=SV('<path d="M9 3.5h6v3H9z"/><path d="M7.5 5H5.5v15.5h13V5h-2"/><path d="M9 13.5l2 2 4-4"/>')+'テスト';tb.insertBefore(t,bt('room'));
  bt('ask').remove();
  const me=document.createElement('button');me.type='button';me.dataset.go='more';me.innerHTML=SV('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c1.3-3.6 4.2-5.6 7.5-5.6s6.2 2 7.5 5.6"/>')+'マイページ';tb.appendChild(me);
  // テスト：小テストを上に、合格までの道のりをその下に
  const pt=$('#p-test'),th=pt.querySelector('.top');
  th.querySelector('h1').textContent='テスト';th.querySelector('.sub').textContent='小テストの結果と、合格までの道のり';
  const gear=th.querySelector('.gear');if(gear)gear.remove();
  const road=$('#road'),roadSec=road.previousElementSibling,qSec=$('#qinReal').previousElementSibling;
  qSec.querySelector('span').textContent='小テスト';
  const lastQ=$('#segReal')||$('#testEmpty');lastQ.after(roadSec,road);
  // マイページ：レベルと続けた記録を、設定の上へ
  const pm=$('#p-more'),mh=pm.querySelector('.top'),mm=$('#moreMain');
  const bk=mh.querySelector('.back');if(bk)bk.remove();mh.querySelector('h1').textContent='マイページ';
  const recSec=document.createElement('div');recSec.className='sec';recSec.innerHTML='<span>続けた記録</span>';
  const myl=document.createElement('div');myl.className='group mylinks';myl.appendChild($('#stkHome'));
  mm.prepend($('#lvCard'),recSec,myl,$('#recEmpty'),$('#recDemo'));
  // 記録の中の「連続クリア週」は、上の継続の記録と同じ物なので出さない
  const cw=$('#recDemo .clear');if(cw)cw.hidden=true;
  $$('#p-more [data-backsub]').forEach(b=>b.textContent='‹ マイページ');
  // 右上：シンクの顔・カメラ・歯車は「聞く」1つにまとめる（聞くの画面の中で、写真で聞く・シンクと話す・間違いノート）
  const ASK=SV('<path d="M4 5h16v11H9l-5 4z"/><path d="M10 9.3a2 2 0 1 1 2.6 1.9c-.4.2-.6.5-.6.9M12 13.6h.01"/>')+'聞く';
  $$('.page:not(#p-ask) .top').forEach(h=>{
    h.querySelectorAll('.avbtn.cam,.avbtn.cav[data-chat]').forEach(x=>x.remove());
    let box=h.querySelector('.hbtns');if(!box){box=document.createElement('div');box.className='hbtns';h.appendChild(box)}
    const a=document.createElement('button');a.type='button';a.className='askbtn';a.setAttribute('aria-label','わからない問題を聞く');a.innerHTML=ASK;
    a.onclick=()=>{navBack=curPage==='ask'?navBack:curPage;go('ask');$$('#tabbar button').forEach(x=>x.classList.remove('on'))};box.appendChild(a)});
  const ah=$('#p-ask .top > div'),ab=document.createElement('button');ab.type='button';ab.className='back askback';ab.style.padding='0';ab.textContent='‹ 戻る';
  ab.onclick=()=>go(navBack||'home');ah.prepend(ab);
}
if(!(window.TP&&TP.real)||TP.on('nav2'))nav2();
$$('[data-go]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.go==='todo'&&b.closest('#tabbar'))todoDay=TODAY;go(b.dataset.go)}));
/* ===== 印刷用PDF（ライブラリなし：紙面をキャンバスに描いて、そのままPDFに書き出す） ===== */
const PR={W:1240,H:1754,mm:1240/210,font:'"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic",Meiryo,sans-serif'};
const PCOL={en:'#2d5bd2',ja:'#d1503d',so:'#1f8a5b',ma:'#4f6478',rv:'#b4610d',ink:'#111a2b',ink2:'#3d4a5c',muted:'#6c7889',line:'#c9d1dc',hair:'#e3e7ed',soft:'#f3f5f8',good:'#1f8a5b',warn:'#b4610d'};
const NG_HEAD='、。，．・：；？！）」』】〕ー～…';
function prWrap(g,text,maxW,maxLines){
  const out=[];let line='';const chars=[...String(text||'')];
  for(let i=0;i<chars.length;i++){const c=chars[i];if(c==='\n'){out.push(line);line='';continue}
    const t=line+c;if(g.measureText(t).width>maxW&&line){if(NG_HEAD.includes(c)&&line.length>1){out.push(line.slice(0,-1));line=line.slice(-1)+c}else{out.push(line);line=c}}else line=t}
  if(line)out.push(line);
  if(maxLines&&out.length>maxLines){const k=out.slice(0,maxLines);let l=k[maxLines-1];while(l&&g.measureText(l+'…').width>maxW)l=l.slice(0,-1);k[maxLines-1]=l+'…';return k}
  return out.length?out:[''];
}
function prCanvas(){const c=document.createElement('canvas');c.width=PR.W;c.height=PR.H;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,PR.W,PR.H);g.textBaseline='alphabetic';return[c,g]}
const prF=(w,s)=>w+' '+s+'px '+PR.font;
function prBox(g,x,y,s,on,col){g.lineWidth=2.5;g.strokeStyle=on?col:PCOL.ink2;g.fillStyle=on?col:'#fff';g.beginPath();g.roundRect?g.roundRect(x,y,s,s,5):g.rect(x,y,s,s);g.fill();g.stroke();
  if(on){g.strokeStyle='#fff';g.lineWidth=4;g.beginPath();g.moveTo(x+s*.22,y+s*.52);g.lineTo(x+s*.43,y+s*.72);g.lineTo(x+s*.8,y+s*.3);g.stroke()}}
function prHeader(g,title,sub,right,page,pages,mono){const M=14*PR.mm;
  g.fillStyle=PCOL.ink;g.font=prF(700,22);g.fillText('THINKING',M,M+18);
  g.font=prF(700,58);g.fillText(title,M,M+92);
  g.font=prF(400,26);g.fillStyle=PCOL.ink2;g.fillText(sub,M,M+136);
  g.textAlign='right';g.font=prF(700,34);g.fillStyle=PCOL.ink;g.fillText(right[0],PR.W-M,M+80);g.font=prF(400,24);g.fillStyle=PCOL.ink2;g.fillText(right[1],PR.W-M,M+118);g.textAlign='left';
  g.fillStyle=mono?PCOL.ink:'#1a2a44';g.fillRect(M,M+160,PR.W-M*2,4);
  return M+196;
}
function prFooter(g,page,pages){const M=14*PR.mm;g.strokeStyle=PCOL.hair;g.lineWidth=2;g.beginPath();g.moveTo(M,PR.H-M-30);g.lineTo(PR.W-M,PR.H-M-30);g.stroke();
  g.font=prF(400,20);g.fillStyle=PCOL.muted;g.fillText('オンライン塾 THINKING ・ '+DATES[TODAY]+' に印刷',M,PR.H-M);g.textAlign='right';g.fillText(page+' / '+pages,PR.W-M,PR.H-M);g.textAlign='left'}
/* 今日のやること（入りきらない時は次のページへ） */
function prToday(mono){
  const L=todayList(),s=stats(),M=14*PR.mm,X1=PR.W-M,pages=[];
  const dateLabel=DATES[TODAY].replace('/','月')+'日（'+DOW[TODAY]+'）';
  let c,g,y,pi=0;
  const cols={ck:M+8,no:M+60,sub:M+110,cont:M+330,kind:X1-300,start:X1-150};
  const newPage=cont=>{[c,g]=prCanvas();pages.push(c);pi++;
    y=prHeader(g,cont?'今日のやること（つづき）':'今日のやること',''+TP.given+' ・ 1つ終わるごとに□にチェック',[dateLabel,'今日 '+L.length+'個'],pi,0,mono);
    if(!cont){
      // 今週の進み具合
      g.fillStyle=PCOL.soft;g.fillRect(M,y,PR.W-M*2,96);
      g.font=prF(700,24);g.fillStyle=PCOL.ink2;g.fillText('今週',M+24,y+40);
      g.font=prF(700,44);g.fillStyle=PCOL.ink;g.fillText(s.pct+'%',M+24,y+84);
      const bx=M+180,bw=PR.W-M*2-180-360,by=y+44;g.fillStyle='#e1e6ee';g.fillRect(bx,by,bw,16);g.fillStyle=mono?PCOL.ink2:'#2d5bd2';g.fillRect(bx,by,bw*Math.min(1,s.pct/100),16);
      g.fillStyle=PCOL.ink;g.fillRect(bx+bw*.8-1.5,by-10,3,36);g.font=prF(700,18);g.fillText('80%',bx+bw*.8-16,by-16);
      g.font=prF(400,22);g.fillStyle=PCOL.ink2;g.fillText(s.need?'80%まで あと'+s.need+'個（1日'+s.perDay+'個）':'今週は80%クリア',X1-340,y+42);g.fillText('自習室は 21:00 までに入室',X1-340,y+78);
      y+=128;
    }
    g.font=prF(700,20);g.fillStyle=PCOL.muted;g.fillText('順番',cols.no-8,y);g.fillText('科目',cols.sub,y);g.fillText('やること',cols.cont,y);g.fillText('種類',cols.kind,y);g.fillText('始めた時間',cols.start,y);
    y+=14;g.strokeStyle=PCOL.line;g.lineWidth=2;g.beginPath();g.moveTo(M,y);g.lineTo(X1,y);g.stroke();y+=8};
  newPage(false);
  if(!L.length){g.font=prF(400,30);g.fillStyle=PCOL.ink2;g.fillText('今日のやることはありません。',M,y+60);y+=100}
  L.forEach((x,i)=>{
    const[mt,rg]=split(x.raw);const gen=genreKey(x),gk=x.s.og||x.s.g,col=mono?PCOL.ink:(PCOL[gk]||PCOL.ink),fin=done.has(x.key);
    g.font=prF(400,26);const contTxt=(mt===x.s.n?'':mt+'　')+(rg||'');const lines=prWrap(g,contTxt.replace(/\(/g,'（').replace(/\)/g,'）'),cols.kind-cols.cont-24,3);
    const rh=Math.max(92,32+lines.length*38);
    if(y+rh>PR.H-M-220){newPage(true)}
    if(i%2===1){g.fillStyle='#fafbfc';g.fillRect(M,y,X1-M,rh)}
    prBox(g,cols.ck,y+24,38,fin,mono?PCOL.ink:PCOL.good);
    g.font=prF(700,26);g.fillStyle=PCOL.muted;g.fillText(String(i+1),cols.no,y+54);
    if(!mono){g.fillStyle=col;g.beginPath();g.arc(cols.sub+8,y+45,8,0,Math.PI*2);g.fill()}
    g.font=prF(700,28);g.fillStyle=PCOL.ink;g.fillText(prWrap(g,x.s.n,cols.cont-cols.sub-(mono?16:40),1)[0],cols.sub+(mono?0:26),y+54);
    g.font=prF(400,26);g.fillStyle=fin?PCOL.muted:PCOL.ink;lines.forEach((l,k)=>g.fillText(l,cols.cont,y+54+k*38));
    g.font=prF(700,22);g.fillStyle=gen==='復習'?(mono?PCOL.ink:PCOL.warn):PCOL.ink2;g.fillText(gen,cols.kind,y+54);
    g.strokeStyle=PCOL.line;g.lineWidth=2;g.beginPath();g.moveTo(cols.start,y+60);g.lineTo(X1-10,y+60);g.stroke();g.font=prF(700,22);g.fillStyle=PCOL.line;g.fillText('：',cols.start+52,y+54);
    y+=rh;g.strokeStyle=PCOL.hair;g.lineWidth=1.5;g.beginPath();g.moveTo(M,y);g.lineTo(X1,y);g.stroke();
  });
  // 下：メモの罫線（残りの高さに合わせる）
  const top=y+40,bottom=PR.H-M-70;
  if(bottom-top>120){g.font=prF(700,24);g.fillStyle=PCOL.ink2;g.fillText('メモ・分からなかった所（あとで'+bn()+'に聞く）',M,top);
    g.strokeStyle=PCOL.hair;g.lineWidth=2;for(let ly=top+56;ly<bottom;ly+=56){g.beginPath();g.moveTo(M,ly);g.lineTo(X1,ly);g.stroke()}}
  return pages;
}
/* 今週の計画（科目 × 曜日の表） */
function prWeek(mono){
  const[c,g]=prCanvas();const M=14*PR.mm,X1=PR.W-M,S=subs(),s=stats();
  let y=prHeader(g,'今週の計画',''+TP.given+' ・ 1つ終わるごとに□にチェック ・ 日曜 23:59 に80%で判定',['セット3',DATES[0]+'〜'+DATES[6]],1,1,mono);
  g.font=prF(400,24);g.fillStyle=PCOL.ink2;g.fillText('全部で '+s.total+'個 ・ 80%は '+s.goal+'個 ・ いま '+s.dn+'個おわり（'+s.pct+'%）',M,y+10);y+=44;
  const labW=150,cw=(X1-M-labW)/7,rows=Math.max(1,S.length);
  const avail=PR.H-M-260-y,rh=Math.min(170,Math.max(84,Math.floor((avail-56)/rows)));
  g.font=prF(700,24);for(let d=0;d<7;d++){const x=M+labW+d*cw;if(d===TODAY){g.fillStyle=mono?'#eeeeee':'#e8eefc';g.fillRect(x,y,cw,56+rh*rows)}g.fillStyle=d===6?(mono?PCOL.ink:PCOL.warn):PCOL.ink;g.textAlign='center';g.fillText(DOW[d],x+cw/2,y+28);g.font=prF(400,20);g.fillStyle=PCOL.ink2;g.fillText(DATES[d],x+cw/2,y+50);g.font=prF(700,24)}
  g.textAlign='left';y+=56;
  g.strokeStyle=PCOL.line;g.lineWidth=2;
  S.forEach((sb,r)=>{const yy=y+r*rh,gk=sb.og||sb.g,col=mono?PCOL.ink:(PCOL[gk]||PCOL.ink);
    g.beginPath();g.moveTo(M,yy);g.lineTo(X1,yy);g.stroke();
    if(!mono){g.fillStyle=col;g.fillRect(M,yy+14,6,rh-28)}
    g.font=prF(700,24);g.fillStyle=PCOL.ink;prWrap(g,sb.n,labW-24,2).forEach((l,k)=>g.fillText(l,M+16,yy+38+k*30));
    for(let d=0;d<7;d++){const x=M+labW+d*cw+8;
      if(d===6){g.font=prF(700,20);g.fillStyle=mono?PCOL.ink2:PCOL.warn;g.fillText('小テスト',x+4,yy+38);continue}
      const raw=sb.d[d]||'';if(!raw){g.font=prF(400,20);g.fillStyle=PCOL.muted;g.fillText('—',x+4,yy+38);continue}
      const[mt,rg]=split(raw);const fin=done.has(d+'-'+sb.k);prBox(g,x,yy+12,30,fin,mono?PCOL.ink:PCOL.good);
      g.font=prF(400,19);g.fillStyle=fin?PCOL.muted:PCOL.ink;prWrap(g,((rg||mt)).replace(/\(/g,'（').replace(/\)/g,'）'),cw-20,Math.max(1,Math.floor((rh-56)/24))).forEach((l,k)=>g.fillText(l,x,yy+68+k*24))}
  });
  const yb=y+rows*rh;g.beginPath();g.moveTo(M,yb);g.lineTo(X1,yb);g.stroke();
  for(let d=0;d<=7;d++){const x=M+labW+d*cw;g.strokeStyle=PCOL.hair;g.beginPath();g.moveTo(x,y-56);g.lineTo(x,yb);g.stroke()}
  // 1日ごとの数
  g.font=prF(700,20);g.fillStyle=PCOL.ink2;g.fillText('1日の数',M+16,yb+36);for(let d=0;d<6;d++){const t=tasksOn(d).length,x=M+labW+d*cw;g.textAlign='center';g.fillText(t+'個',x+cw/2,yb+36)}g.textAlign='left';
  // 今週の目標
  const ty=yb+90;g.font=prF(700,24);g.fillStyle=PCOL.ink2;g.fillText('今週の目標（自分で書く）',M,ty);g.strokeStyle=PCOL.hair;g.lineWidth=2;for(let k=1;k<=2;k++){g.beginPath();g.moveTo(M,ty+k*56);g.lineTo(X1,ty+k*56);g.stroke()}
  return[c];
}
/* JPEGの画像を1ページずつ並べたPDFを、そのまま組み立てる */
async function canvasJPEG(c){const q=.9;
  const blob=await new Promise(r=>{try{c.toBlob(b=>r(b),'image/jpeg',q)}catch(e){r(null)}});
  if(blob)return new Uint8Array(await blob.arrayBuffer());
  const u=c.toDataURL('image/jpeg',q),b=atob(u.split(',')[1]),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}
async function buildPDF(canvases){
  const enc=new TextEncoder(),parts=[],offs=[];let len=0;const push=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);len+=b.length};
  const n=canvases.length,obj=k=>{offs[k]=len};
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1);push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const kids=[];for(let i=0;i<n;i++)kids.push((3+i*3)+' 0 R');
  obj(2);push('2 0 obj\n<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+n+' >>\nendobj\n');
  for(let i=0;i<n;i++){const P=3+i*3,I=P+1,C=P+2,c=canvases[i],jpg=await canvasJPEG(c);
    obj(P);push(P+' 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+I+' 0 R >> >> /Contents '+C+' 0 R >>\nendobj\n');
    obj(I);push(I+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+c.width+' /Height '+c.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.length+' >>\nstream\n');push(jpg);push('\nendstream\nendobj\n');
    const cs='q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';obj(C);push(C+' 0 obj\n<< /Length '+cs.length+' >>\nstream\n'+cs+'\nendstream\nendobj\n')}
  const total=3+n*3,xref=len;let x='xref\n0 '+total+'\n0000000000 65535 f \n';for(let k=1;k<total;k++)x+=String(offs[k]).padStart(10,'0')+' 00000 n \n';
  push(x+'trailer\n<< /Size '+total+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  const out=new Uint8Array(len);let o=0;parts.forEach(p=>{out.set(p,o);o+=p.length});return new Blob([out],{type:'application/pdf'});
}
function prPages(kind,mono){const a=kind!=='week'?prToday(mono):[],b=kind!=='today'?prWeek(mono):[];const all=a.concat(b);
  all.forEach((c,i)=>{const g=c.getContext('2d');prFooter(g,i+1,all.length)});return all}
/* 画面：選ぶ → 見本 → 保存 */
let prKind='today',prMono=false,prDl;
function prPreview(){const box=$('#prPrev');box.innerHTML='';try{const pg=prPages(prKind,prMono);pg.forEach((c,i)=>{c.className='prpg';c.setAttribute('aria-label',(i+1)+'ページ目の見本');box.appendChild(c)});$('#prInfo').textContent='A4・'+pg.length+'ページ'}catch(e){box.textContent='見本を作れませんでした。もう一度開いてください。';$('#prInfo').textContent=''}}
function openPrint(){const sh=$('#prSheet');sh.hidden=false;requestAnimationFrame(()=>sh.classList.add('on'));prPreview();$('#prMsg').textContent=''}
function closePrint(){$('#prSheet').classList.remove('on');setTimeout(()=>{$('#prSheet').hidden=true},250)}
async function savePDF(){const btn=$('#prSave'),msg=$('#prMsg');btn.disabled=true;msg.textContent='PDFを作っています…';
  try{const blob=await buildPDF(prPages(prKind,prMono));const name='THINKING_'+DATES[TODAY].replace('/','-')+'_'+(prKind==='today'?'今日のやること':prKind==='week'?'今週の計画':'やること')+'.pdf';
    if(prDl===undefined){try{prDl=window.claude&&claude.use?await claude.use('downloads'):null}catch(e){prDl=null}}
    if(prDl){try{await prDl.save({filename:name,data:blob});msg.textContent='保存しました。ファイルを開いて、印刷を選んでください。'}catch(e){const c=e&&e.code;msg.textContent=c==='declined'?'保存をやめました。':c==='rate_limited'?'少し待ってから、もう一度押してください。':'この画面では保存できませんでした。'}}
    else{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);msg.textContent='保存しました。ファイルを開いて、印刷を選んでください。'}
    window.__lastPDF=blob;
  }catch(e){msg.textContent='PDFを作れませんでした。もう一度押してください。'}
  btn.disabled=false}

$('#prOpen').onclick=openPrint;$('#prClose').onclick=closePrint;$('#prSave').onclick=()=>TP.print(prKind,prMono);window.__TP_PAGES=(k,m)=>prPages(k,m);
$$('[data-pk]').forEach(b=>b.onclick=()=>{prKind=b.dataset.pk;$$('[data-pk]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',String(x===b))});prPreview()});
$$('[data-pc]').forEach(b=>b.onclick=()=>{prMono=b.dataset.pc==='mono';$$('[data-pc]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',String(x===b))});prPreview()});
/* 本番：あとから届く記録（THINKINGでの記録・小テストの点数）で、記録の画面だけ描き直す */
window.__TP_REFRESH=()=>{renderTest();renderMore();renderLeague()};
function renderAll(){renderRoad();renderHome();setTimeout(()=>{firstPaint=false},0);renderTodo();renderTest();renderMore();renderStreak();renderLeague();renderMap();renderShelf();renderGoalLine()}

/* ===== シンク chat sheet ===== */
const log=$('#log');let lastFrom=null,sceneEl=null,sceneFrom=null,sample=null,busy=false,ctl=null,greeted=false;const turns=store.get('turns',[]);
let sheetT;
function openChat(){clearTimeout(sheetT);const sh=$('#sheet');sh.hidden=false;void sh.offsetWidth;sh.classList.add('on');$('#scrim').classList.add('on');if(!greeted){greeted=true;if(window.TP&&TP.real&&TP.loadChat)pastChat().then(fresh=>{if(fresh)greet()});else greet()}setTimeout(()=>$('#msg').focus({preventScroll:true}),300)}
function closeChat(){const sh=$('#sheet');sh.classList.remove('on');$('#scrim').classList.remove('on');clearTimeout(sheetT);sheetT=setTimeout(()=>{if(!sh.classList.contains('on'))sh.hidden=true},340)}
$('#grabClose').onclick=closeChat;
$$('[data-chat]').forEach(b=>b.onclick=openChat);$('#scrim').onclick=closeChat;$('#closeSheet').onclick=closeChat;
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closePicker();closeChat()}});
const nowT=()=>{const d=new Date();return d.getHours()+':'+String(d.getMinutes()).padStart(2,'0')};
/* 生徒が送ったら、シンクは必ずリアクションを付ける（中身で絵を変える） */
const REACT_RULES=[[/終わ|おわ|できた|解けた|入った|合格|上がった/,'👏'],[/疲|つかれ|しんど|眠|ねむ|だる/,'🫶'],[/むず|わから|分から|なんで|どう|[?？]/,'🤔'],[/やる|頑張|がんば|いける|今日/,'🔥'],[/笑|w{2,}|草|おもろ/,'😂'],[/ありがと|感謝|たすか/,'❤️']];
function reactTo(b,t){const r=REACT_RULES.find(([re])=>re.test(t));const em=r?r[1]:['👍','👀','🙌'][t.length%3];b.parentElement.querySelector('.reacts').insertAdjacentHTML('beforeend','<span class="react by-shink"><span class="cav" aria-hidden="true">'+charSVG('happy')+'</span>'+em+'</span>')}
let moodT;function moodTo(m){if(!m||m==='normal')return;paintChars(m);$$('.avbtn.cav,#sheetAv').forEach(e=>{e.classList.remove('hop');void e.offsetWidth;e.classList.add('hop')});clearTimeout(moodT);moodT=setTimeout(()=>paintChars('normal'),4000)}
function addMsg(from,html,mood,at){if(from==='char'&&!at)moodTo(mood);
  const r=document.createElement('div');r.className='msg '+from;
  const st=document.createElement('div');st.className='st';
  const b=document.createElement('div');b.className='bub';b.tabIndex=0;b.innerHTML=html;st.appendChild(b);
  st.insertAdjacentHTML('beforeend','<div class="reacts"></div><div class="meta">'+(at||nowT())+'</div>');
  if(from==='char'){const a=document.createElement('div');a.className='mini cav'+(lastFrom==='char'?' ghost':'');a.innerHTML=charSVG(mood||'normal');r.appendChild(a);r.appendChild(st);reactable(b)}else r.appendChild(st);
  log.appendChild(r);lastFrom=from;log.scrollTop=log.scrollHeight;return b;
}
/* 本番：前の会話（14日分）をデータベースから読んで並べる。ログインし直しても消えない。
   戻り値：あいさつを出すか（最後の会話から3時間以上たっていれば出す） */
async function pastChat(){let rows=[];try{rows=await TP.loadChat()}catch(e){return true}
  if(!rows.length)return true;rows=rows.slice().reverse();
  const W='日月火水木金土',dk=t=>{const d=new Date(Date.parse(t)+9*3600e3);return (d.getUTCMonth()+1)+'/'+d.getUTCDate()+'（'+W[d.getUTCDay()]+'）'},hm=t=>{const d=new Date(Date.parse(t)+9*3600e3);return d.getUTCHours()+':'+String(d.getUTCMinutes()).padStart(2,'0')};
  const top=document.createElement('p');top.className='dsep old';top.textContent='この14日の会話';log.appendChild(top);
  let day='';rows.forEach(m=>{const k=dk(m.created_at);if(k!==day){day=k;const d=document.createElement('p');d.className='dsep';d.textContent=k;log.appendChild(d);lastFrom=null}
    if(m.role==='student')addMsg('me',fmt(m.content),null,hm(m.created_at));
    else m.content.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean).forEach(x=>addMsg('char',fmt(x),'normal',hm(m.created_at)))});
  if(!turns.length){rows.slice(-10).forEach(m=>turns.push({role:m.role==='student'?'user':'assistant',content:m.content}));while(turns.length&&turns[0].role!=='user')turns.shift()}
  const now=document.createElement('p');now.className='dsep';now.textContent='今日';if(day!==dk(new Date().toISOString()))log.appendChild(now);
  log.scrollTop=log.scrollHeight;return Date.now()-Date.parse(rows[rows.length-1].created_at)>3*3600e3}
function showScene(k){hideScene();sceneFrom=lastFrom;const[c,svg]=SCENES[k];sceneEl=document.createElement('div');sceneEl.className='scene';sceneEl.innerHTML='<div class="mini" style="width:28px"></div><div class="boxs">'+svg+'<div class="cap">'+c+'</div></div>';log.appendChild(sceneEl);lastFrom=null;log.scrollTop=log.scrollHeight;const s=$('#status');s.className='status busy';s.lastElementChild.textContent=k==='type'?'入力中…':k==='think'?'考え中…':'記録を見てる…'}
function hideScene(){if(sceneEl){sceneEl.remove();sceneEl=null;lastFrom=sceneFrom}const s=$('#status');s.className='status';s.lastElementChild.textContent='オンライン'}
let picker=null;
function closePicker(){if(picker){picker.remove();picker=null}}
function reactable(b){let t;b.onpointerdown=()=>{t=setTimeout(()=>pick(b),420)};b.onpointerup=b.onpointerleave=()=>clearTimeout(t);b.oncontextmenu=e=>{e.preventDefault();pick(b)}}
function pick(b){closePicker();picker=document.createElement('div');picker.className='picker';['👍','😂','🤔','🔥','❤️'].forEach(em=>{const x=document.createElement('button');x.type='button';x.textContent=em;x.onclick=e=>{e.stopPropagation();closePicker();b.parentElement.querySelector('.reacts').insertAdjacentHTML('beforeend','<span class="react">'+em+'</span>');if(em==='🤔')send('（さっきの説明に🤔をつけた。分かりにくかった）',true)};picker.appendChild(x)});log.appendChild(picker);const lr=log.getBoundingClientRect(),br=b.getBoundingClientRect(),ph=picker.offsetHeight||44;let top=br.top-lr.top+log.scrollTop-ph-8;if(br.top-lr.top-ph-8<0)top=br.bottom-lr.top+log.scrollTop+8;picker.style.top=top+'px';picker.style.left=Math.max(8,Math.min(br.left-lr.left,log.clientWidth-picker.offsetWidth-8))+'px';picker.querySelector('button').focus({preventScroll:true})}
document.addEventListener('click',e=>{if(picker&&!picker.contains(e.target))closePicker()});
/* AIの文章から、アスタリスクやシャープなどのマークダウン記号を必ず取りのぞく */
function noMd(t){return String(t==null?'':t).replace(/\*\*([^*\n]+)\*\*/g,'$1').replace(/__([^_\n]+)__/g,'$1').replace(/^[ \t]{0,3}#{1,6}[ \t]*/gm,'').replace(/^[ \t]*[-*+][ \t]+/gm,'・').replace(/^[ \t]*>[ \t]?/gm,'').replace(/`+/g,'').replace(/[*＊]/g,'')}
function cleanDeep(o,k){if(typeof o==='string')return k==='expr'?o:noMd(o);if(Array.isArray(o))return o.map(x=>cleanDeep(x,k));if(o&&typeof o==='object'){const r={};for(const kk in o)r[kk]=cleanDeep(o[kk],kk);return r}return o}
const NO_MD='\n\n【書き方】アスタリスク（*）・シャープ（#）・バッククォートなどの記号や、マークダウンの書式は絶対に使わない。強調したい時も記号は使わず、言葉で伝える。';
function fmt(t){return esc(noMd(t)).replace(/\n/g,'<br>')}
function setChips(a){const c=$('#chips');c.innerHTML='';a.forEach(x=>{const b=document.createElement('button');b.type='button';b.textContent=x;b.onclick=()=>send(x);c.appendChild(b)})}
async function sayLines(lines,mood='normal',scene='type'){showScene(scene);await wait(1100);for(let i=0;i<lines.length;i++){if(i){showScene('type');await wait(500+lines[i].length*12)}hideScene();addMsg('char',fmt(lines[i]),mood)}hideScene()}
function greet(){const s=stats(),open=tasksOn(TODAY).filter(x=>!done.has(x.key));
  function hello(){const h=new Date().getHours();return h>=4&&h<10?'おはよう':h<17?'おつかれ':h<23?'こんばんは':'夜おそくまでおつかれ'}
  if(window.TP&&TP.real){const nm=TP.given?TP.given+'、':'';const any=tasksOn(TODAY).length;
    sayLines(any?[nm+hello(),open.length?'今日の残りは'+open.length+'個。どれからいく？':'今日の分、もう全部終わってる。えらい']:[nm+hello(),'勉強のこと、今日のこと、ちょっとした相談でも。なんでも聞いて'],'happy','book');
    setChips(['今日なにからやる？','わからない問題がある','やる気が出ない','自習室の使い方']);return}
  sayLines(s.need?[''+TP.given+'、'+hello(),'今週いま'+s.pct+'%。80%まであと'+s.need+'個で、今日の残りは'+open.length+'個。','どれからいく？']:[hello()+'。今週の80%はもうクリア','日曜の小テスト、英文法と古文法だけ一緒に見とく？'],'happy','book');
  setChips(['今日なにからやる？','古文法むずい','自習室いつ入ればいい？','つかれた…'])}
function context(){const s=stats();const open=tasksOn(TODAY).filter(x=>!done.has(x.key)).map(x=>x.s.n+'：'+x.raw).join('\n');
  return 'あなたは「'+bn()+'」。オンライン塾THINKINGの塾生ポータルに住む相棒キャラ。タメ口で、LINEのように短く（1つの吹き出し50字以内、1〜3個、空行区切り）。説教しない。数字で具体的に励ます。問題の答えはすぐ言わずヒントで考えさせる。つらそうなら勉強の話をやめて、てった先生や保護者に話すよう伝える。\n塾のルール：やることリストは週単位。日曜に達成率80%未満だと保護者に連絡がいく。小テストは日曜、80%未満は補講。自習室はZoomで、21:00までに入室、22:00以降に退室すると記録。\n'+bn()+'の役目：保護者に連絡がいく前に、本人が自分で立て直せるよう助ける。\n\n生徒：'+TP.given+'（高3・文系・早稲田志望）。今日は2/10（水）、セット3。\n今週の達成：'+s.dn+'/'+s.total+'（'+s.pct+'%）。保護者への連絡はこれまで'+PARENT_ALERTS.length+'回（9回目で最終警告、10回目で退塾）。脅さず、事実と今日やれることをセットで伝える。連続クリア週：'+WEEK_STREAK+'週（週80%でつながる。クリアで'+(WEEK_STREAK+1)+'週）。80%まであと'+s.need+'個。今のペースだと'+s.proj+'%。\n前回の小テスト：英文法74%、古文法66%（補講対象）、ほかは80%以上。\n今日まだ終わってないやること：\n'+(open||'なし')}
async function send(text,hidden){
  if(busy)return;const t=String(text).trim();if(!t)return;
  if(!hidden){const mb=addMsg('me',fmt(t));const meta=mb.parentElement.querySelector('.meta');setTimeout(()=>{meta.textContent='既読 '+meta.textContent;reactTo(mb,t)},500)}
  turns.push({role:'user',content:t});while(turns.length>14)turns.shift();
  if(sample){busy=true;ctl=new AbortController();$('#sendBtn').textContent='■';
    showScene(/[?？]|むず|わから|どう/.test(t)?'think':'type');let bubs=[];let started=false;
    try{const r=await sample([{role:'user',content:context()},...turns],{task:'chat',modelTier:'quick',cache:false,signal:ctl.signal,onText:({text})=>{const parts=text.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);if(!parts.length)return;if(!started){started=true;hideScene()}parts.forEach((p,i)=>{if(!bubs[i])bubs[i]=addMsg('char',fmt(p),'normal');else bubs[i].innerHTML=fmt(p)});log.scrollTop=log.scrollHeight}});
      turns.push({role:'assistant',content:r.text});store.set('turns',turns)}
    catch(e){hideScene();turns.pop();if(e&&['not_granted','sampling_disabled','not_declared'].includes(e.code)){sample=null;scripted(t)}else if(!(e&&e.code==='cancelled'))addMsg('char','うまくつながらなかった。もう一回送って？','normal')}
    finally{hideScene();busy=false;$('#sendBtn').textContent='↑'}
    return}
  busy=true;await scripted(t);busy=false;
}
async function scripted(t){const s=stats(),open=tasksOn(TODAY).filter(x=>!done.has(x.key));
  if(/なにから|何から|今日/.test(t))await sayLines(['今日の残りは'+open.length+'個。','おすすめは '+(open[0]?open[0].s.n:'復習')+' から。軽いのから片づけると、勢いつくよ'],'happy','book');
  else if(/古文|むず|わから/.test(t))await sayLines(['古文法、前回66%だったもんね','今日の「2周目」は、初見で×だった問題だけでいいよ。全部やり直さなくていい'],'think','think');
  else if(/自習室|zoom/i.test(t))await sayLines(['入室は21:00まで。22:00以降に出れば記録されるよ','退室ボタンはいらない。Zoom閉じたら自動で記録されるから'],'normal','type');
  else if(/疲|つかれ|しんど|眠/.test(t))await sayLines(['今日もがんばってるもんね','今日は古文単語だけやって寝よ。それでも80%には間に合う計算にしとく'],'sleepy','think');
  else await sayLines(['なるほどね','それ、もうちょっと聞かせて？'],'normal','think');
  setChips(['今日なにからやる？','古文法むずい','自習室いつ入ればいい？','つかれた…'])}
$('#comp').addEventListener('submit',e=>{e.preventDefault();if(busy&&ctl){ctl.abort();return}const v=$('#msg').value;$('#msg').value='';send(v)});

/* ===== boot ===== */
paintChars('normal');renderAll();renderRoom();
const wrapSample=raw=>{const f=(m,o)=>{let msgs=m;if(typeof m==='string')msgs=m+NO_MD;else if(Array.isArray(m)&&m.length&&typeof m[0].content==='string')msgs=[Object.assign({},m[0],{content:m[0].content+NO_MD}),...m.slice(1)];
  const oo=o&&o.onText?Object.assign({},o,{onText:a=>o.onText(Object.assign({},a,{text:noMd(a.text)}))}):o;return raw(msgs,oo).then(r=>typeof r==='string'?noMd(r):r)};
  f.json=(p,o)=>raw.json(p+NO_MD,o).then(r=>cleanDeep(r));f.limits=raw.limits?(...a)=>raw.limits(...a):undefined;return f};
if(window.claude&&claude.use)claude.use('sample').then(s0=>{const s=s0&&wrapSample(s0);if(s){sample=s;s.limits&&s.limits().then(l=>{askImgOK=!!(l&&l.images)}).catch(()=>{})}}).catch(()=>{});

/* ===== シンクに聞く：写真 → 囲む → ヒント → 解説・図解 → 確認の1問 ===== */
let askImgOK=false,askBlob=null,askURL='',askRect=null,askMode='hint',askCtl=null,askData=null,askHintI=0,askCropURL='';
var askHistory=TP.notesRO||TP.notes?TP.notes:store.get('askHist2',null),curHist=null,histF={kind:'all',subj:''};
function stage(k){['In','Crop','Wait','Out'].forEach(x=>$('#ask'+x).hidden=x!==k);$('#scr').scrollTop=0}
function saveHist(){askHistory=(askHistory||[]).slice(0,40);if(TP.notesRO)return;store.set('askHist2',askHistory);if(TP.saveNotes)TP.saveNotes(askHistory)}
function shrink(src,max){return new Promise(res=>{if(!src)return res('');const im=new Image();im.onload=()=>{const k=Math.min(1,(max||640)/im.naturalWidth),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);try{res(c.toDataURL('image/jpeg',.75))}catch(e){res('')}};im.onerror=()=>res('');im.src=src})}
const subjOf=n=>SUBJ.find(x=>x.n===n);
function histRow(h){
  const sj=subjOf(h.subject),g=h.type==='ten'?'var(--ink2)':sj?GROUP[sj.g][1]:'var(--muted)',ab=h.type==='ten'?'添削':h.type==='drill'?'問題':sj?ABBR[sj.k]:'質問';
  const st=h.type==='drill'?'':h.status==='done'?'<span class="pill good">分かった</span>':'<span class="pill warn">まだ</span>';
  return '<button type="button" class="drow" data-h="'+h.id+'" style="--gc:'+g+'"><span class="sblk">'+ab+'</span><span class="tx"><b>'+esc(h.unit)+'</b><small>'+esc(h.subject)+'・'+esc(h.when)+'・'+esc(h.res)+'</small></span>'+st+'</button>';
}
function bindHist(root){root.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>openHist(askHistory.find(h=>String(h.id)===b.dataset.h)))}
function renderHist(){
  const all=(askHistory||[]).filter(h=>DRILL_ON||h.type!=='drill'),yet=all.filter(h=>h.status!=='done').length;
  const CHEV='<svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg>';
  const Q=all.filter(h=>h.type==='q').slice(0,3);
  $('#askHist').innerHTML='<div class="nc-h"><div><b>間違いノート</b><small>聞いた問題は、ぜんぶここに残る</small></div><div class="nc-n"><span class="'+(yet?'ng':'')+'"><b class="num">'+yet+'</b>まだ</span><span><b class="num">'+(all.length-yet)+'</b>分かった</span></div></div>'+
    (Q.length?Q.map(histRow).join(''):'<p class="empty">まだ質問はありません。撮って聞くと、ここにたまっていきます。</p>')+
    (all.length?'<button type="button" class="nc-all" id="histAll">ノートを開く（'+all.length+'件）'+CHEV+'</button>':'');
  const T=all.filter(h=>h.type==='ten');
  $('#tenHist').innerHTML='<div class="nc-h"><div><b>これまでの添削</b><small>押すと、赤ペンがそのまま開く</small></div></div>'+
    (T.length?T.slice(0,2).map(histRow).join(''):'<p class="empty">まだ添削はありません。</p>')+
    (T.length>2?'<button type="button" class="nc-all" id="tenAll">すべての添削を見る（'+T.length+'件）'+CHEV+'</button>':'');
  $('#habitGo').innerHTML='<span class="cav">'+charSVG('think')+'</span><span><b>'+bn()+'が見つけた、くせ</b><small>関係詞の「名詞の穴」で迷うことが多い</small></span><svg class="chev" viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg>';
  bindHist($('#askHist'));bindHist($('#tenHist'));
  const a=$('#histAll');if(a)a.onclick=()=>goHist({kind:'all',subj:''});
  const t=$('#tenAll');if(t)t.onclick=()=>goHist({kind:'all',subj:'',type:'ten'});
  /* くせの分析は、本当の質問の記録がたまるまで本番では出さない（今は見本の中身だけ） */
  if(!TP.on('habit')){$('#habitGo').hidden=true}
  $('#habitGo').onclick=()=>{goTab('habit');renderHabit();$('#scr').scrollTop=0};
}
function goHist(f){histF=Object.assign({kind:'all',subj:''},f||{});go('ask');askSub('hist');$$('[data-at]').forEach(x=>{const on=x.dataset.at==='hist';x.classList.toggle('on',on);x.setAttribute('aria-selected',String(on))});['q','ten','drill','habit','hist'].forEach(k=>$('#at-'+k).hidden=k!=='hist');renderHistPage();$('#scr').scrollTop=0}
/* 開き直す：保存した中身を表示するだけ（AIは呼ばない） */
function openHist(h){
  if(!h)return;curHist=h;
  if(h.type==='q'){goTab('q');askData=JSON.parse(JSON.stringify(h.data));askCropURL=h.img||'';askHintI=0;renderAnswer(true,true)}
  else if(h.type==='ten'){goTab('ten');if(tenURL&&tenURL.startsWith('blob:'))URL.revokeObjectURL(tenURL);tenURL=h.img||'';showTen(h.data,h.trans,true)}
  else{goTab('drill');drillHome()}
}
function askSub(k){const sub=k==='hist'||k==='habit';$('#askSeg').hidden=sub;$("#askUp").hidden=!sub}
function goTab(k){askSub(k);$$('[data-at]').forEach(x=>{const on=x.dataset.at===k;x.classList.toggle('on',on);x.setAttribute('aria-selected',String(on))});['q','ten','drill','habit','hist'].forEach(x=>$('#at-'+x).hidden=x!==k)}
renderHist();
let ttsA=null;if(window.claude&&claude.use)claude.use('tts').then(t=>{ttsA=t}).catch(()=>{});
$("#askUp").onclick=()=>{fromNote=false;goTab("q");renderHist();$('#scr').scrollTop=0};
$$('[data-at]').forEach(b=>b.onclick=()=>{askSub(b.dataset.at);$$('[data-at]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-selected',String(x===b))});['q','ten','drill','habit','hist'].forEach(k=>$('#at-'+k).hidden=k!==b.dataset.at);if(b.dataset.at==='drill')drillHome();if(b.dataset.at==='hist')renderHistPage();if(b.dataset.at==='habit')renderHabit();$('#scr').scrollTop=0});

/* ---- 添削：答案に赤ペン（位置つきの指摘） ---- */
function tenStage(k){['In','Read','Wait','Out'].forEach(x=>$('#ten'+x).hidden=x!==k);$('#scr').scrollTop=0}
let tenURL='';
function demoAnswer(){
  const c=document.createElement('canvas');c.width=960;c.height=520;const g=c.getContext('2d');
  g.fillStyle='#fbfaf7';g.fillRect(0,0,960,520);g.strokeStyle='#c9d3e0';g.lineWidth=1;
  for(let y=130;y<=480;y+=70){g.beginPath();g.moveTo(30,y+12);g.lineTo(930,y+12);g.stroke()}
  g.fillStyle='#1b1b1b';g.font='bold 22px sans-serif';g.fillText('英作文　あなたが大切にしている物について、60語程度で書きなさい。',30,50);
  g.fillStyle='#22304a';g.font='30px "Segoe Print","Bradley Hand","Comic Sans MS",cursive';
  ['The thing I most important is my watch.','My grandfather gave it to me when I enter high school.','Every morning, I look it and remember his word,','"Time is the only thing you can\'t buy."','So I try to use my time carefully for study.'].forEach((t,i)=>g.fillText(t,40,130+i*70));
  return new Promise(r=>c.toBlob(b=>r(b),'image/png'));
}
const TEN_DEMO={score:14,max:20,summary:'言いたいことは伝わっていて、おじいさんの言葉の引用がとてもいい。直す所は「時制」と「前置詞の抜け」の2種類に集中してる。',
  marks:[{x:.06,y:.25,type:'fix',quote:'The thing I most important',fix:'The thing that is most important to me',comment:'important は形容詞なので、動詞 is が要る。「私にとって」は to me。'},
         {x:.8,y:.385,type:'fix',quote:'when I enter',fix:'when I entered',comment:'もらったのは過去の話。enter も過去形にそろえる。'},
         {x:.25,y:.52,type:'fix',quote:'I look it',fix:'I look at it',comment:'look は「〜を見る」の時に at が要る。前置詞の抜けは今月3回目。'},
         {x:.68,y:.52,type:'fix',quote:'his word',fix:'his words',comment:'「言葉（発言）」は複数形 words が自然。'},
         {x:.4,y:.655,type:'good',quote:'"Time is the only thing you can\'t buy."',fix:'',comment:'具体的な言葉の引用で、文章に説得力が出ている。このまま。'},
         {x:.75,y:.79,type:'fix',quote:'for study',fix:'for studying',comment:'for の後ろは名詞か動名詞。study を使うなら to study でもOK。'}],
  rewrite:'The thing that is most important to me is my watch. My grandfather gave it to me when I entered high school. Every morning, I look at it and remember his words: "Time is the only thing you can\'t buy." So I try to use my time carefully for studying.',
  next:'次は「時制をそろえる」だけを意識して、もう1本書いてみよう。'};
/* 塾の問題（模範解答と採点基準は、問題ごとに1回だけシンクが作って保存し、全員で使い回す） */
const TEN_BANK=[
  {id:'e3',title:'英作文演習（セット3）',kind:'英作文',task:'あなたが大切にしている物について、60語程度の英語で書きなさい。',max:20,key:'模範解答・採点基準あり（内容8・文法8・語数4）'},
  {id:'w3',title:'和訳演習（セット3・関係詞）',kind:'和訳',task:'次の英文を日本語にしなさい。The man who lives next door is a doctor.',max:10,key:'模範解答・採点基準あり（構造5・語句3・日本語2）'},
  {id:'k2',title:'古文の現代語訳（セット2・用言）',kind:'国語の記述',task:'傍線部を現代語訳しなさい。',max:10,key:'模範解答・採点基準あり（語句4・文法4・日本語2）'}
];
let tenPS='photo',tenAS='photo',tenQ=null,tenA=[];
function tenRender(){
  ['photo','same','type'].forEach(k=>$('#ps-'+k).hidden=k!==tenPS);
  ['photo','type'].forEach(k=>$('#as-'+k).hidden=k!==tenAS);
  $('#tenThumbs').innerHTML=tenA.map((f,i)=>'<span class="th1"><img src="'+URL.createObjectURL(f)+'" alt="答案'+(i+1)+'枚目"><button type="button" data-rm="'+i+'" aria-label="'+(i+1)+'枚目を外す">×</button></span>').join('');
  $$('[data-rm]').forEach(x=>x.onclick=()=>{tenA.splice(+x.dataset.rm,1);tenRender()});
  $('#tenQLab').innerHTML=tenQ?'問題の写真：1枚<small>撮り直す時は、もう一度どちらかを押す</small>':'問題のページ<small>問題文と、字数・語数の指定が入るように</small>';
  const t=$('#tenText').value.trim();$('#tenCount').textContent=(t?t.split(/\s+/).length:0)+'語';
  const probOK=tenPS==='photo'?!!tenQ:tenPS==='type'?$('#tenProbIn').value.trim().length>0:true, ansOK=tenAS==='photo'?tenA.length>0:t.length>0;
  $('#tenNext').disabled=!(probOK&&ansOK);
}
$$('[data-ps]').forEach(b=>b.onclick=()=>{tenPS=b.dataset.ps;$$('[data-ps]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',String(x===b))});tenRender()});
$$('[data-as]').forEach(b=>b.onclick=()=>{tenAS=b.dataset.as;$$('[data-as]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',String(x===b))});tenRender()});
$('#tenFile').onchange=$('#tenLib').onchange=e=>{tenA=tenA.concat([...(e.target.files||[])]).slice(0,4);e.target.value='';tenRender()};
$('#tenQFile').onchange=$('#tenQLib').onchange=e=>{const f=e.target.files&&e.target.files[0];if(f)tenQ=f;e.target.value='';tenRender()};
$('#tenText').addEventListener('input',tenRender);$('#tenProbIn').addEventListener('input',tenRender);
tenRender();
const TEN_DEMO_TEXT='The thing I most important is my watch.\nMy grandfather gave it to me when I enter high school.\nEvery morning, I look it and remember his word,\n"Time is the only thing you can\'t buy."\nSo I try to use my time carefully for study.';
/* 3. 読み取り：安いモデルで文字起こしだけ */
$('#tenNext').onclick=async()=>{
  $('#tenScene').innerHTML=SCENES.read[1];$('#tenWait .waitbox p').textContent='答案を読み取ってる…';$('#tenSub').textContent='';tenStage('Wait');
  let prob=tenPS==='type'?$('#tenProbIn').value.trim():'',trans=tenAS==='type'?$('#tenText').value.trim():'';
  if(sample&&askImgOK&&(tenAS==='photo'||tenPS!=='type')){
    try{const imgs=[...(tenPS==='photo'&&tenQ?[tenQ]:[]),...(tenAS==='photo'?tenA:[])];
      const r=await sample.json('画像を文字に起こすだけの仕事。'+(tenPS==='photo'?'1枚目は問題、2枚目以降は生徒の手書き答案。':tenPS==='same'?'答案の画像に問題文も写っている。':'画像は生徒の手書き答案。')+'直したり補ったりせず、書いてある通りに起こす（スペルミスもそのまま）。読めない所は［？］にする。JSONだけ：{"problem":"問題文（なければ空）","answer":"答案の文字起こし"}',{images:imgs,task:'read',modelTier:'quick',cache:false});
      if(!prob)prob=r.problem||'';if(!trans)trans=r.answer||'';}catch(e){toast('読み取りにつながらなかったので、デモの読み取りを出します','think')}}
  else await new Promise(r=>setTimeout(r,1200));
  if(!trans)trans=TEN_DEMO_TEXT;if(!prob)prob=TEN_BANK[0].task;
  $('#tenProb').value=prob;$('#tenTrans').value=trans;
  $('#tenKey').textContent='模範解答を'+bn()+'が作ってから、それをもとに採点します（'+$('#tenKind').value+'）。';
  tenStage('Read');
};
$('#tenBack').onclick=()=>tenStage('In');
$('#tenDemo').onclick=async()=>{tenPS='type';$('#tenProbIn').value=TEN_BANK[0].task;tenAS='photo';tenA=[await demoAnswer()];
  $$('[data-ps]').forEach(x=>x.classList.toggle('on',x.dataset.ps==='type'));$$('[data-as]').forEach(x=>x.classList.toggle('on',x.dataset.as==='photo'));tenRender();
  $('#tenProb').value=TEN_BANK[0].task;$('#tenTrans').value=TEN_DEMO_TEXT;$('#tenKey').textContent='模範解答を'+bn()+'が作ってから、それをもとに採点します（英作文）。';tenStage('Read')};
/* 4. 添削：確認済みの文字と、塾の基準で採点。赤ペンの位置は1枚目の答案画像の上 */
$('#tenGo').onclick=async()=>{
  const prob=$('#tenProb').value.trim(),trans=$('#tenTrans').value.trim(),img=tenAS==='photo'?tenA[0]:null;
  if(tenURL)URL.revokeObjectURL(tenURL);tenURL=img?URL.createObjectURL(img):'';
  $('#tenScene').innerHTML=SCENES.type[1];$('#tenWait .waitbox p').textContent='答案を読んで、赤ペンを入れてる…';$('#tenSub').textContent=sample&&askImgOK?'1分くらいかかることがあります':'デモ：用意した添削を表示します';tenStage('Wait');
  let d=TEN_DEMO;
  if(sample&&(askImgOK||!img)){try{d=await sample.json('あなたは塾の相棒キャラ「'+bn()+'」で、添削のうまい先生。\n問題：'+prob+'\n'+'答案の種類：'+$('#tenKind').value+'。模範解答は自分で作ってから採点する。\n'+'生徒の答案（生徒が確認した文字起こし。これを正とする）：\n'+trans+'\n\n良い所も1つ以上見つける。'+(img?'直す所は、画像の答案の中の位置（左上0,0・右下1,1の割合）も付ける。':'位置は付けなくてよい（x,yは0）。')+'次の形のJSONだけ：{"score":点,"max":満点,"summary":"講評2文","marks":[{"x":0.1,"y":0.3,"type":"fix|good","quote":"答案の該当部分そのまま","fix":"直した形（goodは空）","comment":"理由1文"}],"rewrite":"直した全文","next":"次に意識すること1文"}',Object.assign({task:'ten',modelTier:'default',cache:false},img?{images:[img]}:{}))}catch(e){if((window.TP&&TP.real)){toast(aiFailMsg(e),'think');tenStage('Read');return}toast('AIにつながらなかったので、デモの添削を出します','think')}}
  else await new Promise(r=>setTimeout(r,2200));
  showTen(d,trans);
};
function showTen(d,trans,fromHist){
  const fixes=(d.marks||[]).filter(m=>m.type!=='good').length;
  let h=(fromNote?'<button type="button" class="backlink" id="backNoteT"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>間違いノート</button>':'')+'<button type="button" class="newq" id="newT"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>新しく添削してもらう</button><section class="card" style="display:flex;flex-direction:column;gap:8px"><div class="score"><b>'+d.score+'</b><small>/ '+d.max+' 点</small><span class="pill warn" style="margin-left:auto">直す所 '+fixes+'</span></div><p style="font-size:14px;color:var(--ink2);line-height:1.8">'+esc(d.summary)+'</p></section>';
  if(tenURL)h+='<div class="sheet2"><img src="'+tenURL+'" alt="答案">'+(d.marks||[]).map((m,i)=>'<span class="pin'+(m.type==='good'?' good':'')+'" style="left:'+(m.x*100)+'%;top:'+(m.y*100)+'%">'+(i+1)+'</span>').join('')+'</div>';
  else{let t=esc(trans);(d.marks||[]).forEach((m,i)=>{const q=esc(m.quote);if(q&&t.includes(q))t=t.replace(q,'<mark class="'+(m.type==='good'?'good':'')+'">'+q+'<sup>'+(i+1)+'</sup></mark>')});h+='<section class="card typed">'+t.replace(/\n/g,'<br>')+'</section>'}
  h+='<section class="card"><ol class="marks">'+(d.marks||[]).map((m,i)=>'<li><span class="no'+(m.type==='good'?' good':'')+'">'+(i+1)+'</span><span><q class="'+(m.type==='good'?'good':'')+'">'+esc(m.quote)+'</q>'+(m.fix?'<span class="fx">→ '+esc(m.fix)+'</span>':'')+'<p>'+esc(m.comment)+'</p></span></li>').join('')+'</ol></section>';
  h+='<section class="card" style="display:flex;flex-direction:column;gap:8px"><b style="font-size:15px">直した全文</b><p class="rewrite">'+esc(d.rewrite)+'</p>'+(ttsA?'<button class="spk" type="button" id="tenSay"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>読み上げを聞く</button>':'')+'</section>';
  h+='<p class="saved">'+esc(d.next)+'</p><div class="fbrow"><button class="btn ghost" type="button" id="tenRe">書き直して出し直す</button><button class="btn" type="button" id="tenOk">分かった</button></div>';
  $('#tenOut').innerHTML=h;tenStage('Out');
  $('#newT').onclick=()=>{curHist=null;fromNote=false;tenA=[];$('#tenText').value='';tenRender();tenStage('In')};
  {const bn=$('#backNoteT');if(bn)bn.onclick=()=>backToNote()}
  $('#tenRe').onclick=()=>{tenA=[];$('#tenText').value='';tenRender();tenStage('In')};
  $('#tenOk').onclick=()=>{toast('直した所は、3日後にもう一度だけ確かめよう','happy');if(curHist&&curHist.type==='ten'){curHist.status='done';saveHist();renderHist()}tenA=[];$('#tenText').value='';tenRender();tenStage('In')};
  const ts=$('#tenSay');if(ts)ts.onclick=()=>ttsA.speak(d.rewrite,{language:'en'}).catch(()=>{});
  if(!fromHist){const e={id:Date.now(),type:'ten',unit:$('#tenKind').value,subject:'添削',when:DATES[TODAY],res:d.score+'/'+d.max+'点',status:'yet',data:d,trans:trans,img:''};curHist=e;askHistory.unshift(e);saveHist();renderHist();if(tenURL)shrink(tenURL,720).then(u=>{e.img=u;saveHist()})}
  else{const t=$('#tenOk');if(t)t.textContent='分かった'}
}

/* ---- 問題集：苦手の単元から、その場で5問（DRILL_ON=true で戻す） ---- */
const DRILL_REL=[{q:'This is the book (   ) I bought yesterday.',choices:['which','where','what','whose'],correct:0,why:'bought の目的語が欠けているので、関係代名詞 which。'},
 {q:'I remember the day (   ) we first met.',choices:['which','when','what','whom'],correct:1,why:'we first met に名詞の穴はない。先行詞が「時」なので when。'},
 {q:'The girl (   ) is singing is my sister.',choices:['who','whom','whose','which'],correct:0,why:'is singing の主語が欠けていて、先行詞が人なので who。'},
 {q:'(   ) he said was true.',choices:['That','What','Which','Who'],correct:1,why:'先行詞がなく「〜すること」の意味になるのは what。'},
 {q:'This is the house in (   ) he lives.',choices:['that','which','where','who'],correct:1,why:'前置詞の後ろに置ける関係代名詞は which（that は置けない）。前置詞＋関係詞は'+TP.given+'の苦手ポイント。'}];
let drill=null;
function drillHome(){
  $('#drillRun').hidden=true;$('#drillHome').hidden=false;
  const weak=subs().flatMap(s=>(UNITS[s.k]||[]).filter(u=>uStatus(u)==='review').map(u=>({s,u,why:'小テスト '+u[2]+'%・要復習'})));
  const now=subs().slice(0,3).map(s=>({s,u:(UNITS[s.k]||[]).find(u=>u[0]===3),why:'今週の範囲'})).filter(x=>x.u);
  const rel={s:SUBJ.find(x=>x.k==='eibun'),u:[3,'前置詞＋関係詞'],why:'質問のくせから：今月4回質問している'};
  const list=[rel,...weak,...now];
  $('#drillHome').innerHTML='<p class="lead">苦手な単元から、'+bn()+'がその場で5問つくります。答えるとすぐ丸つけと解説が出ます。</p><div class="group">'+list.map((x,i)=>'<button class="drow" type="button" data-dr="'+i+'" style="--gc:'+GROUP[x.s.g][1]+'"><span class="sblk">'+ABBR[x.s.k]+'</span><span class="tx"><b>'+esc(x.u[1])+'</b><small>'+esc(x.s.n)+'・'+esc(x.why)+'</small></span><span class="go">5問</span></button>').join('')+'</div><p class="saved">本番では、塾の解答で確かめた問題を単元ごとに貯めておき、全員で使い回します。新しく作るのは、足りない時だけです。</p>';
  $$('[data-dr]').forEach(b=>b.onclick=()=>startDrill(list[+b.dataset.dr]));
}
async function startDrill(x){
  let qs=DRILL_REL,note='';
  if(sample&&!(x.u[1]==='前置詞＋関係詞')){try{const r=await sample.json('高3の受験生向けに、'+x.s.n+'「'+x.u[1]+'」の4択問題を5問つくる。大学入試の標準レベル。1問ずつ自分で解いて、答えが1つに決まることを確かめてから出す。JSONだけ：{"questions":[{"q":"問題文","choices":["4つ"],"correct":0,"why":"解説1文"}]}',{task:'drill',modelTier:'default',cache:{gcTime:86400000}});if(r&&r.questions&&r.questions.length)qs=r.questions.slice(0,5)}catch(e){note='（AIにつながらなかったので、関係詞の5問を出します）'}}
  else if(!(x.u[1]==='前置詞＋関係詞'))note='（デモでは関係詞の5問を出します）';
  drill={x,qs,i:0,ok:0,note,answered:false};$('#drillHome').hidden=true;$('#drillRun').hidden=false;drillQ();
}
function drillQ(){
  const d=drill,q=d.qs[d.i];
  if(!q){const pass=d.ok/d.qs.length>=.8;$('#drillRun').innerHTML='<section class="card" style="display:flex;flex-direction:column;gap:8px;text-align:center"><div class="score" style="justify-content:center"><b>'+d.ok+'</b><small>/ '+d.qs.length+' 問</small></div><p style="font-size:14px;color:var(--ink2)">'+(pass?'この単元は攻略マップで「攻略」に近づいた。3日後にもう一度だけ確かめよう。':'間違えた問題は、間違いノートに入れたよ。明日のやることに復習として戻ってくる。')+'</p></section><div class="fbrow"><button class="btn ghost" type="button" id="drBack">単元を選び直す</button><button class="btn" type="button" id="drAgain">もう5問</button></div>';
    $('#drBack').onclick=drillHome;$('#drAgain').onclick=()=>startDrill(d.x);
    askHistory.unshift({id:Date.now(),type:'drill',unit:'問題集：'+d.x.u[1],subject:d.x.s.n,when:DATES[TODAY],res:d.ok+'/'+d.qs.length+'問正解'});saveHist();renderHist();return}
  $('#drillRun').innerHTML='<div class="dprog"><span>'+esc(d.x.u[1])+'</span><span class="bar"><i style="width:'+(d.i/d.qs.length*100)+'%"></i></span><span class="num">'+(d.i+1)+' / '+d.qs.length+'</span></div>'+(d.note?'<p class="saved">'+esc(d.note)+'</p>':'')+'<div class="dq">'+esc(q.q)+'</div><section class="check"><div class="opts">'+q.choices.map((c,i)=>'<button type="button" data-dc="'+i+'">'+esc(c)+'</button>').join('')+'</div><p class="res" id="dRes" hidden></p></section><button class="btn" type="button" id="dNext" hidden>次へ</button>';
  $$('[data-dc]').forEach(b=>b.onclick=()=>{if(d.answered)return;d.answered=true;const i=+b.dataset.dc,ok=i===q.correct;if(ok)d.ok++;b.classList.add(ok?'ok':'ng');if(!ok)$$('[data-dc]')[q.correct].classList.add('ok');const r=$('#dRes');r.hidden=false;r.textContent=(ok?'正解。':'おしい。')+q.why;$('#dNext').hidden=false});
  $('#dNext').onclick=()=>{d.i++;d.answered=false;drillQ()};
}

/* ---- くせ：質問・添削・問題集の記録から ---- */
function renderHabit(){
  const bars=(rows,w)=>'<div class="hb">'+rows.map(r=>'<div class="r"><span>'+r[0]+'</span><span class="b"><i class="'+(r[2]?'w':'')+'" style="width:'+r[1]/w*100+'%"></i></span><span>'+r[1]+(r[3]||'')+'</span></div>').join('')+'</div>';
  const hrs=[2,3,4,6,9,14,11,5],lab=['16','17','18','19','20','21','22','23'];
  $('#at-habit').innerHTML='<section class="hint"><div class="hbody"><span class="cav">'+charSVG('think')+'</span><span>今月の質問を見てると、関係詞の「後ろに名詞の穴があるか」で迷うことが多いね。あと、長文の最後の段落で読み落としが増えてる。'+'</span></div></section>'+
   '<div class="sec"><span>今月の質問</span><span class="rest"><b class="num">23</b> 件・添削 4</span></div><section class="card">'+bars([['英文法',9],['古文法',6],['日本史',3],['英熟語',2],['現代文',2],['英単語',1]],9)+'</section>'+
   '<div class="sec"><span>つまずきの種類</span><span class="rest">'+bn()+'が質問ごとに分類</span></div><section class="card">'+bars([['文法の知識',40,0,'%'],['問題文の読み落とし',26,1,'%'],['解き方の手順',22,0,'%'],['うっかりミス',12,0,'%']],40)+'</section>'+
   '<div class="sec"><span>どこで分かったか</span><span class="rest">ヒントの段数</span></div><section class="card">'+bars([['ヒント1で',30,0,'%'],['ヒント2で',34,0,'%'],['ヒント3で',18,0,'%'],['解説まで見た',18,1,'%']],40)+'<p class="saved" style="padding:8px 0 0">8割以上をヒントの段階で自分で解けている。先月は6割だった。</p></section>'+
   '<div class="sec"><span>質問する時間</span><span class="rest">21時台がいちばん多い</span></div><section class="card"><div class="hours">'+hrs.map((v,i)=>'<i class="'+(i===5?'hpeak':'')+'" style="height:'+v/14*100+'%"></i>').join('')+'</div><div class="hlab">'+lab.map(x=>'<span>'+x+'</span>').join('')+'</div></section>'+
   '<div class="sec"><span>'+bn()+'からの提案</span></div><div class="group"><div class="rowi"><span class="tx"><b>前置詞＋関係詞は、写真で1問ずつ聞く</b><small>今月4回質問している。似た問題が出たら、そのまま撮って聞こう</small></span></div><div class="rowi"><span class="tx"><b>長文は、最後の段落の前で一度止まる</b><small>読み落としの質問の7割が、最後の段落の設問</small></span></div><div class="rowi"><span class="tx"><b>英作文は「時制をそろえる」だけ意識</b><small>添削4回のうち3回で時制の指摘</small></span></div></div>'+
   '<p class="saved">このまとめは、毎月1日に保護者さま向けのレポートにもなります。</p>';
}
/* 例のプリント（デモ用に画面の中で描く） */
function demoSheet(){
  const c=document.createElement('canvas');c.width=960;c.height=640;const g=c.getContext('2d');
  g.fillStyle='#fbfaf7';g.fillRect(0,0,960,640);g.fillStyle='#1b1b1b';
  g.font='bold 26px sans-serif';g.fillText('英文法 演習プリント  セット3「分詞・関係詞」',40,60);
  g.fillRect(40,78,880,2);
  const L=[['問2  次の英文の（　）に入る最も適切なものを選びなさい。',150,'bold 24px sans-serif'],['She has a friend (     ) father is a doctor.',200,'28px serif'],['①  who     ②  whose     ③  which     ④  whom',250,'26px serif'],
           ['問3  次の英文の（　）に入る最も適切なものを選びなさい。',360,'bold 24px sans-serif'],['This is the town (     ) I was born.',410,'28px serif'],['①  which     ②  where     ③  what     ④  that',460,'26px serif'],
           ['問4  次の英文を日本語にしなさい。',570,'bold 24px sans-serif'],['The man who lives next door is a doctor.',615,'28px serif']];
  L.forEach(([t,y,f])=>{g.font=f;g.fillText(t,40,y)});
  return new Promise(r=>c.toBlob(b=>r(b),'image/png'));
}
async function loadImage(blob){askBlob=blob;if(askURL)URL.revokeObjectURL(askURL);askURL=URL.createObjectURL(blob);const im=$('#cropImg');im.onload=()=>{if(!askRect){askRect=Object.assign({},CROP_ALL);drawSel()}};im.src=askURL;askRect=null;$('#cropSel').hidden=true;stage('Crop')}
const CROP_ALL={x:.05,y:.04,w:.9,h:.92};
$('#askFile').onchange=$('#askLib').onchange=e=>{const fs=[...(e.target.files||[])];if(fs[0]){moreReset();loadImage(fs[0]);fs.slice(1).forEach(moreAdd)}e.target.value=''};
/* 続きの写真（1枚目の続きのページ・図・表）。囲まずにそのまま送る */
let askMore=[];const MORE_MAX=3;
function moreAdd(f){if(askMore.length>=MORE_MAX){toast('続きの写真は'+MORE_MAX+'枚までです','think');return}askMore.push({f,u:URL.createObjectURL(f)});moreRender()}
function moreReset(){askMore.forEach(m=>URL.revokeObjectURL(m.u));askMore=[];moreRender()}
function moreRender(){const el=$('#mStrip');if(!el)return;
  el.innerHTML=askMore.map((m,i)=>'<div class="mt"><img src="'+m.u+'" alt="続きの写真'+(i+2)+'枚目"><span>'+(i+2)+'枚目</span><button type="button" data-mrm="'+i+'" aria-label="'+(i+2)+'枚目を外す"></button></div>').join('')+
    (askMore.length<MORE_MAX?'<label class="madd" for="moreLib"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>アルバム</label><label class="madd" for="moreFile"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>撮る</label>':'');
  $$('#mStrip [data-mrm]').forEach(b=>b.onclick=()=>{const m=askMore.splice(+b.dataset.mrm,1)[0];if(m)URL.revokeObjectURL(m.u);moreRender()})}
$('#moreFile').onchange=$('#moreLib').onchange=e=>{[...(e.target.files||[])].forEach(moreAdd);e.target.value=''};
const moreBlobs=()=>askMore.map(m=>m.f);
const morePrompt=()=>askMore.length?'\n\n【続きの写真】2枚目'+(askMore.length>1?'〜'+(askMore.length+1)+'枚目':'')+'は、1枚目と同じ問題の続き（次のページ・図・表など）。1枚目と合わせて1つの問題として読む。':'';
moreRender();
let askDemoKind='en';
async function mathSheet(){const c=document.createElement('canvas');c.width=900;c.height=260;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,900,260);g.fillStyle='#111';g.font='bold 26px sans-serif';g.fillText('問1',40,70);g.font='28px serif';g.fillText('関数  y = x² − 4x + 3  (0 ≦ x ≦ 3)  の',40,130);g.fillText('最大値と最小値を求めよ。',40,180);return new Promise(r=>c.toBlob(b=>r(b),'image/png'))}
$('#askDemoM').onclick=async()=>{askDemoKind='math';await loadImage(await mathSheet());setTimeout(()=>{askRect={x:.02,y:.1,w:.96,h:.8};drawSel()},60)};
$('#askDemo').onclick=async()=>{askDemoKind='en';await loadImage(await demoSheet());/* 問3 を囲んだ状態から始める */setTimeout(()=>{const b=$('#cropBox').getBoundingClientRect();askRect={x:.02,y:.5,w:.9,h:.25};drawSel()},60)};
$('#askBack').onclick=()=>{keyReset();moreReset();stage('In')};
function drawSel(){const s=$('#cropSel');if(!askRect){s.hidden=true;return}s.hidden=false;s.style.left=askRect.x*100+'%';s.style.top=askRect.y*100+'%';s.style.width=askRect.w*100+'%';s.style.height=askRect.h*100+'%'}
(function(){const box=$('#cropBox');let drag=null;const MIN=.08;
  const pt=e=>{const b=box.getBoundingClientRect();return{x:Math.min(1,Math.max(0,(e.clientX-b.left)/b.width)),y:Math.min(1,Math.max(0,(e.clientY-b.top)/b.height))}};
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  box.addEventListener('pointerdown',e=>{const q=pt(e),h=e.target.dataset&&e.target.dataset.h;box.setPointerCapture(e.pointerId);e.preventDefault();
    if(h&&askRect)drag={h,r:Object.assign({},askRect)};
    else if(askRect&&e.target.closest('#cropSel'))drag={h:'move',r:Object.assign({},askRect),q};
    else{drag={h:'new',q};askRect={x:q.x,y:q.y,w:0,h:0};drawSel()}});
  box.addEventListener('pointermove',e=>{if(!drag)return;const q=pt(e),r=drag.r;
    if(drag.h==='new'){askRect={x:Math.min(drag.q.x,q.x),y:Math.min(drag.q.y,q.y),w:Math.abs(q.x-drag.q.x),h:Math.abs(q.y-drag.q.y)}}
    else if(drag.h==='move'){askRect={x:clamp(r.x+q.x-drag.q.x,0,1-r.w),y:clamp(r.y+q.y-drag.q.y,0,1-r.h),w:r.w,h:r.h}}
    else{let x1=r.x,y1=r.y,x2=r.x+r.w,y2=r.y+r.h;
      if(drag.h.includes('w'))x1=clamp(q.x,0,x2-MIN);if(drag.h.includes('e'))x2=clamp(q.x,x1+MIN,1);
      if(drag.h.includes('n'))y1=clamp(q.y,0,y2-MIN);if(drag.h.includes('s'))y2=clamp(q.y,y1+MIN,1);
      askRect={x:x1,y:y1,w:x2-x1,h:y2-y1}}
    drawSel()});
  const end=()=>{if(drag&&drag.h==='new'&&askRect&&(askRect.w<.04||askRect.h<.03)){askRect=Object.assign({},CROP_ALL);drawSel()}drag=null};
  box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);
  $('#cropAll').onclick=()=>{askRect=Object.assign({},CROP_ALL);drawSel()};
})();
$$('[data-mode]').forEach(b=>b.onclick=()=>{askMode=b.dataset.mode;$$('[data-mode]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',String(x===b))})});
async function cropBlob(){
  const img=$('#cropImg');const r=askRect||{x:0,y:0,w:1,h:1};const W=img.naturalWidth,H=img.naturalHeight;
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(r.w*W));c.height=Math.max(1,Math.round(r.h*H));
  c.getContext('2d').drawImage(img,r.x*W,r.y*H,r.w*W,r.h*H,0,0,c.width,c.height);
  askCropURL=c.toDataURL('image/png');return new Promise(res=>c.toBlob(b=>res(b),'image/png'));
}
const norm=t=>String(t||'').replace(/[\s①-⑳()（）.。、,「」]/g,'').toLowerCase();
async function verifyAI(d){
  const list=(d.checks||[]).map(c=>({m:c.method,r:c.result,d:c.detail}));
  try{
    const v=await sample.json('画像の問題を、説明を書かずに自分で解いて、答えだけを返す。JSONで：{"answer":"答え","how":"どう確かめたか20字以内"}'+morePrompt(),{images:[await cropBlob(),...moreBlobs()],task:'verify',modelTier:'quick',cache:false});
    const a=norm(v.answer),b=norm(d.answer),same=!!a&&(a===b||b.includes(a)||a.includes(b));
    d._alt=v.answer;list.unshift({m:'別のモデルで解き直し',r:same?'一致':'不一致',d:'答え：'+v.answer+(v.how?'（'+v.how+'）':'')});
    if(!same)d.confidence='low';
  }catch(e){list.unshift({m:'別のモデルで解き直し',r:'未確認',d:'つながらなかった'});d.confidence='low'}
  if(list.some(x=>x.r!=='一致'))d.confidence='low';
  return list;
}
/* 検算で答えが割れた時だけ：一番賢いモデルでじっくり解き直して、多数決で決める */
async function tieBreak(d){
  try{
    const t=await sample.json('画像の問題を、時間をかけて慎重に解く。途中で2通りの方法で確かめる。最後に答えだけをJSONで：{"answer":"答え"}'+morePrompt(),{images:[await cropBlob(),...moreBlobs()],task:'tie',modelTier:'complex',effort:'high',cache:false});
    const a=norm(t.answer),main=norm(d.answer),alt=norm(d._alt),eq=(x,y)=>!!x&&!!y&&(x===y||x.includes(y)||y.includes(x));
    if(eq(a,main)){d.confidence='high';return d}
    if(eq(a,alt)){const r=await askAI('検算の結果、正しい答えは「'+d._alt+'」だと確認できた。この答えになるように、解説を最初から作り直して。');r.confidence='high';return r}
  }catch(e){}
  d.confidence='low';return d;
}
const WAIT=[['read','問題を読んでる…'],['think','どこでつまずきそうか考えてる…'],['type',''+TP.given+'向けに説明を書いてる…']];
let waitT;
function startWait(){let i=0;const show=()=>{const [k,t]=WAIT[i%WAIT.length];$('#waitScene').innerHTML=SCENES[k][1];$('#waitTx').textContent=t;i++};show();waitT=setInterval(show,2400);
  $('#waitSub').textContent=sample&&askImgOK?'じっくり考えるので、30秒〜1分くらいかかることがあります':'デモ：用意した解説を表示します';stage('Wait')}
function stopWait(){clearInterval(waitT)}
function aiFailMsg(e){const c=e&&e.code;return c==='limit'?'今日はたくさん聞いたので、続きはまた明日。急ぎの時は先生に聞いてね':c==='expired'?'しばらく開いていたので、もう一度開き直してね':c==='refusal'?'この写真にはうまく答えられなかった。問題の部分だけを囲んで、もう一度送ってみて':'うまく考えきれなかった。もう一度送ってみて。続く時は先生に聞いてね'}
$('#askStop').onclick=()=>{if(askCtl)askCtl.abort();stopWait();stage('Crop')};
const ASK_RULES='あなたは「シンク」。オンライン塾THINKINGの、生徒の相棒キャラで、日本一解説がうまい先生でもある。目標は、どの参考書よりも分かりやすく、次に同じ形が出たら自力で解ける解説。方針は「考えて解く」：いきなり答えを言わず、ヒントで考えさせてから解説する。__STU__\n\n画像は、生徒が囲んだ問題の部分。まず問題文を正確に読み取る。書く前に必ず自分で解き、別の方法でも確かめる。自信がない時は confidence を "low" にする。\n\n【解説の決まり】\n1. point：この問題の正体を1行で（何を見抜けば解けるか）。\n2. plan：方針。どこに目をつけて、なぜその解き方を選ぶか。\n3. steps：1つのステップに1つの考えだけ。title は動詞で終わる短い見出し。text は説明、eq は式の変形（あれば）、why は「なぜそうするのか」を1文。式だけ並べて理由を書かないのは禁止。\n4. 数式は LaTeX で書き、文中は $...$、独立した式は eq に $$...$$ で入れる。分数は \\frac、不等号は \\le \\ge。\n5. figure：図があると一瞬で分かる時だけ。英文＝english（文の役割）、関数・図形＝plot（expr は x を使った式、xr と yr は表示範囲、domain は範囲、axis は軸、points は大事な点）、現代文・古文の根拠＝marks（本文と根拠の部分）、古文の品詞分解＝kobun、歴史の流れ＝flow、式の変形の一覧＝math。\n6. traps：この問題でよくある間違いを1〜2個。何を間違えるかと、なぜ間違えるか。\n7. summary：rule は次に同じ形が出たら使う1行のルール、tips は手順や見分け方を3つ以内。\n8. check：理解を確かめる、少し形を変えた1問。\n9. 生徒の弱点や、いま進めている範囲と関係があれば、そこに触れる。\n10. 日本語はタメ口だけど正確に。1文60字以内。難しい言葉は、かみくだいて言い換える。\n\n次の形のJSONだけを返す：\n{"subject":"科目名","unit":"単元名","set_hint":"日割りのどの範囲に近いか（分からなければ空）","question":"読み取った問題文（数式は$...$）","point":"この問題の正体を1行で","hints":["ヒント1（気づかせる問い）","ヒント2（もう一歩）","ヒント3（答えの直前まで）"],"answer":"答え","plan":"方針","steps":[{"title":"見出し","text":"説明","eq":"$$式$$（なければ空）","why":"なぜそうするか"}],"figure":{"type":"english|plot|marks|kobun|flow|math|none","chunks":[{"text":"英文のかたまり","role":"S|V|O|C|M|節"}],"fns":[{"expr":"x^2-4*x+3"}],"xr":[-1,5],"yr":[-2,5],"domain":[0,3],"axis":2,"points":[{"x":0,"y":3,"label":"最大 3"}],"passage":"本文","marks":[{"quote":"根拠の部分","label":"なぜ根拠か"}],"tokens":[{"w":"語","pos":"品詞","note":"意味"}],"items":["流れ1","流れ2"],"lines":["式1","式2"],"note":"図の読み方をひとこと"},"traps":[{"wrong":"よくある間違い","why":"なぜ間違えるか"}],"summary":{"rule":"1行のルール","tips":["手順や見分け方"]},"check":{"q":"確認の1問","choices":["選択肢"],"correct":0,"why":"なぜそれが正解か"},"checks":[{"method":"確かめ方","result":"一致|不一致","detail":"何をして、どうだったか"}],"confidence":"high|low"}\n\n答えを出したら、別の方法で2つ確かめて checks に書く。どれかが不一致なら confidence は "low"。';
let askKey=null,askKeyURL='';
function keyRender(){const t=$('#keyThumb');if(askKey){t.hidden=false;t.innerHTML='<img src="'+askKeyURL+'" alt="手元の答えの写真"><span>答えの写真を受け取りました</span><button type="button" id="keyRm" aria-label="答えの写真を外す">外す</button>';$('#keyRm').onclick=()=>{askKey=null;if(askKeyURL)URL.revokeObjectURL(askKeyURL);askKeyURL='';keyRender()}}else{t.hidden=true;t.innerHTML=''}}
$('#keyFile').onchange=$('#keyLib').onchange=e=>{const f=e.target.files&&e.target.files[0];if(f){askKey=f;if(askKeyURL)URL.revokeObjectURL(askKeyURL);askKeyURL=URL.createObjectURL(f)}e.target.value='';keyRender()};
function keyReset(){askKey=null;if(askKeyURL)URL.revokeObjectURL(askKeyURL);askKeyURL='';$('#keyText').value='';keyRender()}
const hasKey=()=>!!(askKey||$('#keyText').value.trim());
function keyPrompt(){const t=$('#keyText').value.trim();if(!askKey&&!t)return '';
  return '\n\n【手元の正式な解答】'+(t?'生徒が入力した答え：「'+t+'」。':'')+(askKey?'最後の画像は、生徒の参考書・問題集の解答（と解説）のページ。':'')+'これを正しい答えとして扱い、絶対に否定しない。自分の解き方がこの答えと合わない時は、自分の解き方を見直して、この答えにたどり着く正しい道すじで説明する。解答ページに解説がある時は、その解説の流れを生かしながら、省かれている理由や途中の式を補って、もっと分かりやすくする。checks には、この解答と照らし合わせた結果も書く。';}
async function askAI(extra){
  const blob=await cropBlob();askCtl=new AbortController();
  const note=$('#askNote').value.trim();
  const prompt=ASK_RULES.replace('__STU__',(window.TP&&TP.real)?'生徒のことは、別に渡す「この生徒のこと」を使う。':'生徒：'+TP.given+'（高3・文系・早稲田志望）。英文法は関係詞まで進んでいて、前置詞＋関係詞が弱い。今週はセット3「分詞・関係詞」。').replace(/シンク/g,bn())+(note?'\n\n生徒のひとこと：'+note:'')+keyPrompt()+(extra?'\n\n'+extra:'');
  return sample.json(prompt+morePrompt(),{images:[blob,...moreBlobs(),...(askKey?[askKey]:[])],signal:askCtl.signal,task:'ask',modelTier:'complex',effort:'high'});
}
/* AIが使えない時の、デモ用の解説（問2・問3） */
const DEMO={
 m1:{subject:'数学I',unit:'2次関数の最大・最小',set_hint:'',question:'関数 $y=x^2-4x+3\\ (0\\le x\\le 3)$ の最大値と最小値を求めよ。',
  point:'範囲つきの2次関数は「頂点が範囲の中にあるか」と「軸から遠い端」で決まる。',
  hints:['まず、グラフの形が分かる形（平方完成）にできる？','$y=(x-2)^2-1$。頂点は $(2,-1)$。この $x=2$ は、範囲 $0\\le x\\le 3$ の中にある？','中にあるなら最小は頂点。最大は、両端 $x=0$ と $x=3$ のどちらが軸から遠い？'],
  answer:'最大値 3（$x=0$ のとき）、最小値 $-1$（$x=2$ のとき）',
  plan:'下に凸の放物線は、最小が頂点、最大が「軸から遠い方の端」。だから、平方完成で頂点を出して、範囲と比べる。',
  steps:[{title:'平方完成して頂点を出す',text:'$x^2-4x$ は $(x-2)^2-4$ と同じ形に直せる。',eq:'$$y=x^2-4x+3=(x-2)^2-1$$',why:'頂点が分かると、グラフの形と一番低い点が一度に分かるから。'},
   {title:'頂点が範囲の中か確かめる',text:'頂点の $x=2$ は $0\\le x\\le 3$ の中にある。',why:'中にあれば最小は頂点。外にあれば、端のどちらかが最小になる。'},
   {title:'最小値を出す',eq:'$$x=2\\ \\text{のとき}\\ \\ y=-1$$',text:'下に凸なので、頂点が一番低い。',why:'放物線は頂点から離れるほど高くなるから。'},
   {title:'最大値は、軸から遠い端',eq:'$$x=0:\\ y=3,\\qquad x=3:\\ y=0$$',text:'軸 $x=2$ から、$x=0$ は距離2、$x=3$ は距離1。遠い $x=0$ が最大。',why:'軸から離れるほど高いので、端どうしは「軸からの距離」で比べればいい。'}],
  figure:{type:'plot',fns:[{expr:'x^2-4*x+3'}],xr:[-1,5],yr:[-2,5],domain:[0,3],axis:2,points:[{x:0,y:3,label:'最大 3'},{x:2,y:-1,label:'最小 −1'},{x:3,y:0,label:''}],note:'色の帯が $0\\le x\\le 3$ の範囲、点線が軸 $x=2$。太い線の部分だけを見ればいい。'},
  traps:[{wrong:'最大値を、右端 $x=3$ のときの 0 にしてしまう',why:'「右の端が最大」と思い込むミス。軸からの距離で決まる。'},{wrong:'頂点の $-1$ だけ答えて、最大値を出し忘れる',why:'範囲つきの問題は、端の値も必ず計算する。'}],
  summary:{rule:'範囲つきの2次関数：平方完成 → 頂点と範囲の位置 → 端と比べる',tips:['頂点が範囲の中なら、最小は頂点（下に凸の時）','最大は、軸から遠い方の端','頂点が範囲の外なら、両端だけで決まる']},
  verify:[],check:{q:'$y=x^2-4x+3\\ (3\\le x\\le 5)$ の最小値は？',choices:['$-1$','$0$','$8$'],correct:1,why:'頂点 $x=2$ は範囲の外。この範囲では右上がりなので、左端 $x=3$ の $y=0$ が最小。'},confidence:'high'},
 q3:{subject:'英文法',unit:'関係副詞 where',set_hint:'セット3「分詞・関係詞」',question:'This is the town (     ) I was born.  ① which ② where ③ what ④ that',
  hints:['（　）のうしろ「I was born」だけで、文として足りないものはある？','I was born は、主語も動詞もそろっていて、名詞が欠けていない「完全な文」だよね。','名詞が欠けていない文の前に置けて、「場所」の名詞（the town）を説明できる語はどれ？'],
  answer:'② where',
  steps:[{title:'（　）の後ろを見る',text:'I was born は主語 I と動詞 was born がそろっていて、名詞が1つも欠けていない。',why:'関係詞の種類は「後ろに何が欠けているか」で決まるから、まずそこを見る。'},{title:'関係代名詞か関係副詞かを決める',text:'which・that は、後ろに名詞が1つ欠けている時に使う。欠けていないなら関係副詞。',why:'関係代名詞は、欠けた名詞の代わりをする言葉だから。'},{title:'先行詞の種類を見る',text:'the town は「場所」。場所を説明する関係副詞は where。',why:'関係副詞は先行詞の種類（場所・時・理由）で決まる。'},{title:'言い換えて確かめる',text:'where = in which。This is the town in which I was born. と言い換えても同じ意味になる。',why:'前置詞＋関係詞（in which）は、'+TP.given+'が前に間違えた形。ここでつながりを確認しておく。'}],
  diagram:{type:'english',chunks:[{text:'This',role:'S'},{text:'is',role:'V'},{text:'the town',role:'C'},{text:'where I was born',role:'節'}],note:'下線の色は文の役割。where 以下の節は、まるごと the town の説明になっている。'},
  verify:[{m:'塾の解答と照合',r:'一致',d:'日割りシート セット3 英文法の解答（問3：②）'},{m:'言い換えで確認',r:'一致',d:'where を in which に置き換えても文が成り立つ'},{m:'選択肢を全部当てはめ',r:'一致',d:'which・that は後ろに名詞の穴が要る。what は先行詞を取らない'}],
  point:'（　）の後ろが「完全な文」かどうかで、関係代名詞か関係副詞かが決まる。',
  plan:'関係詞の問題は、まず（　）の後ろに名詞の穴があるかを見る。穴がなければ関係副詞。そのあと先行詞の種類で where・when・why を選ぶ。',
  traps:[{wrong:'先行詞が場所だから、という理由だけで which を選ぶ',why:'which は後ろに名詞の穴が要る。場所の名詞でも、穴がなければ where。'},{wrong:'that なら何でも入ると思う',why:'that は関係副詞の代わりには使えない（この形では入らない）。'}],
  summary:{rule:'（　）の後ろに名詞の穴なし → 関係副詞、穴あり → 関係代名詞',tips:['後ろの文に、主語・目的語の抜けがあるか見る','抜けがなければ、先行詞が場所なら where・時なら when','迷ったら in which に言い換えて確かめる']},
  check:{q:'This is the house (   ) my father built. の（　）に入るのは？',choices:['where','which'],correct:1,why:'built の目的語（何を建てた？）が欠けているので、関係代名詞 which。後ろに名詞の欠けがあるかで決まる。'},confidence:'high'},
 q2:{subject:'英文法',unit:'関係代名詞 whose',set_hint:'セット3「分詞・関係詞」',question:'She has a friend (     ) father is a doctor.  ① who ② whose ③ which ④ whom',
  hints:['（　）のすぐ後ろが father。「だれの」father だと思う？','a friend の father、つまり「友だちのお父さん」という関係になっているね。','「〜の」をあらわして、すぐ後ろに名詞を置ける関係代名詞はどれ？'],
  answer:'② whose',
  steps:[{title:'（　）の直後を見る',text:'すぐ後ろに名詞 father が来ている。who・whom の直後に名詞は来ない。'},{title:'意味のつながりを見る',text:'a friend と father は「友だちの父」という所有の関係。'},{title:'所有の関係代名詞',text:'「〜の」をあらわすのは whose。whose father で「その人の父」。'}],
  diagram:{type:'english',chunks:[{text:'She',role:'S'},{text:'has',role:'V'},{text:'a friend',role:'O'},{text:'whose father is a doctor',role:'節'}],note:'whose father が1つのかたまりで、節の主語になっている。'},
  verify:[{m:'塾の解答と照合',r:'一致',d:'日割りシート セット3 英文法の解答（問2：②）'},{m:'選択肢を全部当てはめ',r:'一致',d:'who・whom・which の直後に冠詞のない名詞 father は置けない'}],
  check:{q:'I know a girl (   ) name is Emma. の（　）は？',choices:['whose','who'],correct:0,why:'直後が名詞 name で、「その女の子の名前」という所有の関係なので whose。'},confidence:'high'}
};
$('#askGo').onclick=async()=>{
  startWait();
  try{
    if((window.TP&&TP.real)&&!(sample&&askImgOK))throw Object.assign(new Error('not_ready'),{code:'not_ready'});
    if(sample&&askImgOK){askData=await askAI();if(hasKey()){askData.confidence='high';askData.withKey=true}else{$('#waitTx').textContent='別の方法で検算してる…';askData.verify=await verifyAI(askData);}
      if(!hasKey()&&askData.confidence==='low'){$('#waitTx').textContent='答えが割れたので、じっくり解き直してる…';askData=await tieBreak(askData)}}
    else{await cropBlob();await new Promise(r=>setTimeout(r,2600));askData=Object.assign({},askDemoKind==='math'?DEMO.m1:(askRect&&askRect.y<.45)?DEMO.q2:DEMO.q3,hasKey()?{withKey:true}:{})}
  }catch(e){stopWait();if(e&&e.code==='cancelled')return;if((window.TP&&TP.real)){stage('Crop');toast(aiFailMsg(e),'think');return}askData=askDemoKind==='math'?DEMO.m1:(askRect&&askRect.y<.45)?DEMO.q2:DEMO.q3;toast('AIにつながらなかったので、デモの解説を出します','think')}
  stopWait();askHintI=0;renderAnswer(askMode==='full');
  curHist={id:Date.now(),type:'q',unit:askData.unit||'質問',subject:askData.subject||'',when:DATES[TODAY],res:'解説を見た',status:'yet',data:askData,img:await shrink(askCropURL,640)};askHistory.unshift(curHist);saveHist();renderHist();
};
/* ===== 解説の見せ方（数式・図・1ステップずつ） ===== */
/* 数式：$...$ と $$...$$ を見つけて、読み込むまでは読みやすい文字で出し、数式の部品が届いたら本物の数式に置き換える */
const texFallback=t=>t.replace(/\\le(q)?/g,'≦').replace(/\\ge(q)?/g,'≧').replace(/\\times/g,'×').replace(/\\cdot/g,'・').replace(/\\qquad|\\quad|\\,|\\;|\\ /g,' ').replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g,'($1)/($2)').replace(/\\sqrt\{([^{}]*)\}/g,'√($1)').replace(/\^\{?2\}?/g,'²').replace(/\^\{?3\}?/g,'³').replace(/\\pi/g,'π').replace(/\\(left|right)/g,'').replace(/\\text\{([^{}]*)\}/g,'$1').replace(/[{}]/g,'').replace(/-/g,'−');
function fmtM(s){
  const src=String(s==null?'':s);let out='',i=0;const re=/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;let m;
  while((m=re.exec(src))){out+=esc(noMd(src.slice(i,m.index)));const tex=m[1]||m[2],disp=!!m[1];out+='<t-m class="mx'+(disp?' disp':'')+'" data-tex="'+esc(tex)+'">'+esc(texFallback(tex))+'</t-m>';i=re.lastIndex}
  return out+esc(noMd(src.slice(i)));
}
let mjP=null;
function loadMath(){if(mjP)return mjP;
  mjP=new Promise((res,rej)=>{window.MathJax={options:{enableAssistiveMml:false},tex:{inlineMath:[],displayMath:[]},svg:{fontCache:'local'},startup:{typeset:false,ready:()=>{MathJax.startup.defaultReady();MathJax.startup.promise.then(res)}}};
    const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-svg.js';sc.async=true;sc.onerror=rej;document.head.appendChild(sc)});
  return mjP}
function typesetIn(root){const els=[...root.querySelectorAll('.mx:not(.done)')];if(!els.length)return;
  loadMath().then(()=>{els.forEach(e=>{try{const dp=e.classList.contains('disp'),tx=dp?e.dataset.tex:e.dataset.tex.replace(/\\displaystyle\s*/g,'');const n=MathJax.tex2svg(tx,{display:dp});n.querySelectorAll('mjx-assistive-mml').forEach(x=>x.remove());e.setAttribute('role','img');e.setAttribute('aria-label',e.textContent);e.textContent='';e.appendChild(n);e.classList.add('done')}catch(_){}})}).catch(()=>{})}
/* グラフ：式は数字と x と + - * / ^ ( ) と sin cos sqrt などだけを許す */
function compileFn(expr){const s=String(expr).replace(/\s+/g,'');if(!/^[0-9+\-*\/^().]*$/.test(s.replace(/sin|cos|tan|sqrt|abs|log|exp|pi|x/g,'')))return null;
  const js=s.replace(/\^/g,'**').replace(/(\d)(x|\()/g,'$1*$2').replace(/(sin|cos|tan|sqrt|abs|log|exp)\(/g,'Math.$1(').replace(/pi/g,'Math.PI');
  try{const f=new Function('x','return '+js);f(1);return f}catch(e){return null}}
function plotSVG(g){
  const W=320,H=240,pl=28,pr=12,pt=12,pb=24,[x0,x1]=g.xr||[-5,5],[y0,y1]=g.yr||[-5,5];
  const X=x=>pl+(x-x0)/(x1-x0)*(W-pl-pr),Y=y=>pt+(1-(y-y0)/(y1-y0))*(H-pt-pb);
  let s='<svg class="plot" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="グラフ">';
  for(let x=Math.ceil(x0);x<=x1;x++)s+='<line x1="'+X(x)+'" x2="'+X(x)+'" y1="'+pt+'" y2="'+(H-pb)+'" class="gr"/>'+(x!==0?'<text x="'+X(x)+'" y="'+(Math.min(H-pb,Math.max(pt,Y(0)))+14)+'" text-anchor="middle" class="ax">'+x+'</text>':'');
  for(let y=Math.ceil(y0);y<=y1;y++)s+='<line y1="'+Y(y)+'" y2="'+Y(y)+'" x1="'+pl+'" x2="'+(W-pr)+'" class="gr"/>'+(y!==0?'<text x="'+(Math.min(W-pr,Math.max(pl,X(0)))-5)+'" y="'+(Y(y)+3)+'" text-anchor="end" class="ax">'+y+'</text>':'');
  if(g.domain){const[a,b]=g.domain;s+='<rect x="'+X(a)+'" y="'+pt+'" width="'+(X(b)-X(a))+'" height="'+(H-pt-pb)+'" class="dom"/>'}
  if(y0<=0&&y1>=0)s+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(0)+'" y2="'+Y(0)+'" class="axl"/>';
  if(x0<=0&&x1>=0)s+='<line y1="'+pt+'" y2="'+(H-pb)+'" x1="'+X(0)+'" x2="'+X(0)+'" class="axl"/><text x="'+(X(0)-4)+'" y="'+(Y(0)+13)+'" text-anchor="end" class="ax">O</text>';
  if(g.axis!=null)s+='<line x1="'+X(g.axis)+'" x2="'+X(g.axis)+'" y1="'+pt+'" y2="'+(H-pb)+'" class="axs"/>';
  (g.fns||[]).forEach((fn,k)=>{const f=compileFn(fn.expr);if(!f)return;let d='',on=false;
    for(let i=0;i<=200;i++){const x=x0+(x1-x0)*i/200,y=f(x);if(!isFinite(y)||y<y0-2||y>y1+2){on=false;continue}d+=(on?'L':'M')+X(x).toFixed(1)+' '+Y(y).toFixed(1);on=true}
    s+='<path d="'+d+'" class="fn f'+k+'"/>';
    if(g.domain){let dd='';for(let i=0;i<=60;i++){const x=g.domain[0]+(g.domain[1]-g.domain[0])*i/60,y=f(x);dd+=(i?'L':'M')+X(x).toFixed(1)+' '+Y(y).toFixed(1)}s+='<path d="'+dd+'" class="fn hot"/>'}});
  (g.points||[]).forEach(p=>{s+='<circle cx="'+X(p.x)+'" cy="'+Y(p.y)+'" r="4" class="pt"/>'+(p.label?'<text x="'+(X(p.x)+7)+'" y="'+(Y(p.y)+((p.y-y0)/(y1-y0)<.25?16:-7))+'" class="pl">'+esc(p.label)+'</text>':'')});
  return s+'</svg>';
}
function figureHTML(d){
  if(!d||d.type==='none')return '';
  let h='<section class="diag"><div class="dt">図で見る</div>';
  if(d.type==='english'&&d.chunks&&d.chunks.length)h+='<div class="sent">'+d.chunks.map(c=>'<span class="chunk'+(c.role==='節'?' par':'')+'" style="--rc:'+(RC[c.role]||'var(--line)')+'"><span>'+esc(c.text)+'</span><small>'+(RL[c.role]||esc(c.role||''))+'</small></span>').join('')+'</div>';
  if(d.type==='plot')h+=plotSVG(d);
  if(d.type==='math'&&d.lines)h+='<div class="mathl">'+d.lines.map(l=>fmtM('$$'+String(l).trim().replace(/^\$+|\$+$/g,'')+'$$')).join('')+'</div>';
  if(d.type==='flow'&&d.items)h+='<ol class="flow">'+d.items.map(t=>'<li>'+fmtM(t)+'</li>').join('')+'</ol>';
  if(d.type==='marks'&&d.passage){let t=esc(d.passage);(d.marks||[]).forEach((m,i)=>{const q=esc(m.quote);if(q&&t.includes(q))t=t.replace(q,'<mark>'+q+'<sup>'+(i+1)+'</sup></mark>')});h+='<p class="psg">'+t+'</p><ol class="mlist">'+(d.marks||[]).map(m=>'<li>'+esc(m.label||'')+'</li>').join('')+'</ol>'}
  if(d.type==='kobun'&&d.tokens)h+='<div class="sent ko">'+d.tokens.map(c=>'<span class="chunk"><span>'+esc(c.w)+'</span><small>'+esc(c.pos||'')+'</small>'+(c.note?'<em>'+esc(c.note)+'</em>':'')+'</span>').join('')+'</div>';
  if(d.note)h+='<p class="note">'+fmtM(d.note)+'</p>';
  if(d.type==='english'&&d.chunks&&ttsA)h+='<button class="spk" type="button" data-say="'+esc(d.chunks.map(c=>c.text).join(' ').replace(/\s+/g,' ').trim()+'.')+'"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>英文の発音を聞く</button>';
  return h+'</section>';
}
let stepI=0;
function stepsHTML(d,all){const S=d.steps||[];const n=all?S.length:Math.min(S.length,stepI+1);
  return '<section class="card stepc"><div class="sh2"><b>解き方</b><span class="num">'+n+' / '+S.length+'</span></div><ol class="steps2">'+S.slice(0,n).map((s,i)=>'<li class="'+(i===n-1&&!all?'cur':'')+'"><span><b>'+fmtM(s.title)+'</b>'+(s.text?'<p>'+fmtM(s.text)+'</p>':'')+(s.eq?'<div class="eq">'+fmtM(s.eq.includes('$')?s.eq:'$$'+s.eq+'$$')+'</div>':'')+(s.why?'<p class="why"><b>なぜ？</b>'+fmtM(s.why)+'</p>':'')+'</span></li>').join('')+'</ol>'+
    (n<S.length?'<div class="stepnav"><button class="btn" type="button" id="nextStep">次のステップ</button><button class="btn ghost" type="button" id="allSteps">全部見る</button></div><p class="think">次の行を自分で考えてから、押してみよう。</p>':'')+'</section>';
}

const RC={S:'var(--s-en)',V:'var(--s-ja)',O:'var(--s-so)',C:'var(--s-so)',M:'var(--muted)','節':'var(--ink2)'};
const RL={S:'主語 S',V:'動詞 V',O:'目的語 O',C:'補語 C',M:'修飾 M','節':'説明の節'};
function diagramHTML(d){
  if(!d||d.type==='none')return '';
  let h='<section class="diag"><div class="dt">図で見る</div>';
  if(d.type==='english'&&d.chunks&&d.chunks.length)h+='<div class="sent">'+d.chunks.map(c=>'<span class="chunk'+(c.role==='節'?' par':'')+'" style="--rc:'+(RC[c.role]||'var(--line)')+'"><span>'+esc(c.text)+'</span><small>'+(RL[c.role]||esc(c.role||''))+'</small></span>').join('')+'</div>';
  if(d.type==='math'&&d.lines)h+='<div class="mathl">'+d.lines.map(esc).join('<br>')+'</div>';
  if(d.note)h+='<p class="note">'+esc(d.note)+'</p>';
  if(d.type==='english'&&d.chunks&&ttsA)h+='<button class="spk" type="button" data-say="'+esc(d.chunks.map(c=>c.text).join(' ').replace(/\s+/g,' ').trim()+'.')+'"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>英文の発音を聞く</button>';
  return h+'</section>';
}
function renderAnswer(full,fromHist){
  if(curHist&&curHist.type==='q'&&!fromHist&&askData!==curHist.data){curHist.data=askData;saveHist()}
  const d=askData,H=d.hints||[];if(!fromHist&&!full)stepI=0;let h=(fromNote?'<button type="button" class="backlink" id="backNote"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>間違いノート</button>':'')+'<button type="button" class="newq" id="newQ"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>新しい問題を聞く</button><div class="qhead"><div class="tags"><span class="tag">'+esc(d.subject||'')+'</span><span class="tag unit">'+esc(d.unit||'')+'</span>'+(d.set_hint?'<span class="tag">'+esc(d.set_hint)+'</span>':'')+'</div>'+(askCropURL?'<img class="qthumb" src="'+askCropURL+'" alt="囲んだ問題">':'')+(d.question?'<p class="qtext">'+fmtM(d.question)+'</p>':'')+'</div>';
  if(!full){
    h+='<section class="hint"><div class="hn"><span>ヒント '+(askHintI+1)+' / '+H.length+'</span><span class="hdots">'+H.map((_,i)=>'<i class="'+(i<=askHintI?'on':'')+'"></i>').join('')+'</span></div><div class="hbody"><span class="cav">'+charSVG('think')+'</span><span>'+fmtM(H[askHintI]||'')+'</span></div></section>';
    h+='<div class="row2">'+(askHintI<H.length-1?'<button class="btn ghost" type="button" id="nextHint">次のヒント</button>':'<span></span>')+'<button class="btn" type="button" id="showAll">答えと解説を見る</button></div>';
  }else if(d.confidence==='low'){
    /* 検算が合わなかった問題は、先生が確かめるまで答えを出さない（検算の中身は生徒には見せない） */
    h+='<section class="hint"><div class="hbody"><span class="cav">'+charSVG('think')+'</span><span>この問題は、何回か解き直しても答えが1つに決めきれなかった。まちがった答えを教えたくないから、手元に解答があれば入れて。その答えになる理由を説明するね。</span></div></section>';
    h+='<div class="field"><label for="ownKey">手元の解答<small>問題集や過去問の解答に書いてある答え</small></label><input id="ownKey" class="tin" placeholder="例：②"></div>';
    h+='<div class="fbrow"><button class="btn ghost" type="button" data-fb="hintback">ヒントに戻る</button><button class="btn" type="button" data-fb="withkey">この答えで解説して</button></div>';
  }else{
    h+='<div class="ansbox"><small>答え</small><b>'+fmtM(d.answer||'')+'</b></div>'+(d.withKey?'<p class="keyok"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>手元の答えに合わせて解説しています</p>':'');
    if(false){const ok=d.verify.every(v=>v.r==='一致');h+='<section class="verify"><div class="vt"><b>検算</b><span class="pill '+(ok?'good':'warn')+'">'+(ok?'すべて一致':'先生が確認中')+'</span></div>'+d.verify.map(v=>'<div class="vr"><i class="'+(v.r==='一致'?'ok':'ng')+'">'+(v.r==='一致'?'<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg>':'!')+'</i><span><b>'+esc(v.m)+'　'+esc(v.r)+'</b><small>'+esc(v.d||'')+'</small></span></div>').join('')+'</section>'}
    if(d.point)h+='<section class="pointb"><small>この問題の正体</small><b>'+fmtM(d.point)+'</b></section>';
    if(d.plan)h+='<section class="plan"><small>方針</small><p>'+fmtM(d.plan)+'</p></section>';
    h+=figureHTML(d.figure||d.diagram);
    h+=stepsHTML(d,fromHist||stepI>=((d.steps||[]).length-1));
    const done=fromHist||stepI>=((d.steps||[]).length-1);
    if(done&&d.traps&&d.traps.length)h+='<section class="traps"><b>ここで間違えやすい</b><ul>'+d.traps.map(t=>'<li><span class="x" aria-hidden="true">×</span><span><b>'+fmtM(t.wrong)+'</b><small>'+fmtM(t.why)+'</small></span></li>').join('')+'</ul></section>';
    if(done&&d.summary&&d.summary.rule)h+='<section class="sumcard"><small>これだけ覚える</small><b>'+fmtM(d.summary.rule)+'</b>'+((d.summary.tips||[]).length?'<ol>'+d.summary.tips.map(t=>'<li>'+fmtM(t)+'</li>').join('')+'</ol>':'')+'</section>';
    if(fromHist)h+='<div class="histbar"><span>'+esc(curHist.when)+' の解説（保存したもの）</span><button class="btn ghost" type="button" data-fb="retry">答えをかくして、もう一度解く</button></div>';
    if(!(fromHist||stepI>=((d.steps||[]).length-1))){}else if(d.check&&d.check.q)h+='<section class="check"><b>確認の1問</b><p style="font-size:15px">'+fmtM(d.check.q)+'</p><div class="opts">'+(d.check.choices||[]).map((c,i)=>'<button type="button" data-ck="'+i+'">'+fmtM(c)+'</button>').join('')+'</div><p class="res" id="ckRes" hidden></p></section>';
    h+='<div class="fbrow"><button class="btn ghost" type="button" data-fb="easy">もっとかんたんに</button><button class="btn" type="button" data-fb="ok">分かった</button></div><button type="button" class="fbmore" id="fbMore" aria-expanded="false">ほかの頼み方</button><div class="fbrow" id="fbMoreRow" hidden><button class="btn ghost" type="button" data-fb="sim">似た問題を出して</button><button class="btn ghost" type="button" data-fb="other">別の解き方で</button></div>';
    h+='<p class="saved">この質問は「'+esc(d.unit||'')+'」として'+((window.TP&&TP.real)?'間違いノートに残しました。':'記録しました。攻略マップと、くせの分析に反映されます。')+'</p>';
  }
  $('#askOut').innerHTML=h;stage('Out');typesetIn($('#askOut'));
  const ns=$('#nextStep');if(ns)ns.onclick=()=>{stepI++;renderAnswer(true,fromHist);const c=$('#askOut .steps2 li.cur')||$('#askOut .steps2 li:last-child');if(c)c.scrollIntoView({block:'center',behavior:'smooth'})};
  const as=$('#allSteps');if(as)as.onclick=()=>{stepI=99;renderAnswer(true,fromHist)};
  $('#newQ').onclick=()=>{curHist=null;fromNote=false;keyReset();moreReset();stage('In')};
  {const bn=$('#backNote');if(bn)bn.onclick=()=>backToNote()}
  const nx=$('#nextHint');if(nx)nx.onclick=()=>{askHintI++;renderAnswer(false)};
  const sa=$('#showAll');if(sa)sa.onclick=()=>{stepI=0;renderAnswer(true)};
  $$('#askOut [data-ck]').forEach(b=>b.onclick=()=>{const i=+b.dataset.ck,ok=i===d.check.correct;$$('#askOut [data-ck]').forEach(x=>x.classList.remove('ok','ng'));b.classList.add(ok?'ok':'ng');const r=$('#ckRes');r.hidden=false;r.innerHTML=(ok?'正解。':'おしい。')+fmtM(d.check.why);typesetIn(r);if(curHist&&curHist.type==='q'){curHist.res=ok?'確認問題も正解':'確認問題を間違えた';curHist.status=ok?'done':'yet';saveHist();renderHist()}});
  $$('#askOut [data-fb]').forEach(b=>b.onclick=()=>feedback(b.dataset.fb));
  {const fm=$('#fbMore');if(fm)fm.onclick=()=>{const r=$('#fbMoreRow');r.hidden=!r.hidden;fm.setAttribute('aria-expanded',String(!r.hidden));fm.textContent=r.hidden?'ほかの頼み方':'閉じる'}}
  $$('#askOut [data-say]').forEach(b=>b.onclick=()=>{if(ttsA)ttsA.speak(b.dataset.say,{language:'en'}).catch(()=>{})});
}
async function feedback(k){
  const d=askData;
  if(k==='hintback'){askHintI=0;renderAnswer(false);return}
  if(k==='withkey'){const key=($('#ownKey')&&$('#ownKey').value.trim())||'';if(!key){toast('解答を入れてね','think');return}
    if(sample&&askImgOK){startWait();try{askData=await askAI('生徒の手元の正式な解答は「'+key+'」。この答えを正として、そこに至る解説を作って。');askData.confidence='high'}catch(e){stopWait();toast('うまくつながらなかった。もう一回押してみて','think');stage('Out');return}stopWait();renderAnswer(true);return}
    askData=Object.assign({},askData,{answer:key,confidence:'high'});renderAnswer(true);return}
  if(k==='ok'){toast('いいね。3日後にもう一回だけ確かめよう','happy');if(curHist&&curHist.type==='q'){if(curHist.res!=='確認問題も正解')curHist.res='分かった';curHist.status='done';saveHist();renderHist()}stage('In');return}
  if(k==='retry'){askHintI=0;renderAnswer(false);return}
  if(k==='other'){if(sample&&askImgOK){startWait();try{askData=await askAI('前回の解説（JSON）：'+JSON.stringify(d)+'\n\n同じ問題を、前回とは別の考え方・別の手順で解く解説を、同じ形のJSONで作って。')}catch(e){stopWait();toast('うまくつながらなかった。もう一回押してみて','think');stage('Out');return}stopWait();renderAnswer(true);return}
    askData=Object.assign({},d,{steps:[{title:'選択肢から考える',text:'①〜④を1つずつ（　）に入れて、後ろの文に名詞の穴が残るかを見る。'},{title:'穴が残らないのは',text:'which・that・what を入れると「born の後ろに何か足りない？」となるが、足りない物はない。'},{title:'where だけが自然',text:'where を入れると「私が生まれた町」とすっきりつながる。'}]});renderAnswer(true);return}
  if(k==='teacher_unused'){go('more');openSub('ask');$('#q1').value=(d.unit||'この問題')+'の解き方';$('#q2').value=''+bn()+'の解説で「'+((d.steps&&d.steps[1]&&d.steps[1].title)||'')+'」のところが分からなかった';$('#q3').value='';askReady();toast('3つめの「自分はどう考えたか」だけ書いて送ってね','normal');return}
  if(sample&&askImgOK){
    startWait();
    try{askData=await askAI(k==='easy'?'前回の解説（JSON）：'+JSON.stringify(d)+'\n\nこの解説が難しかったので、中学生にも分かる言葉で、たとえを1つ使って、同じ形のJSONで説明し直して。':'前回の解説（JSON）：'+JSON.stringify(d)+'\n\n同じ単元の、少しだけ形を変えた類題を1問作り、それを question にして、同じ形のJSONで返して。画像の問題そのものではなく、新しい類題を解説する。')}
    catch(e){stopWait();if(e&&e.code==='cancelled')return;toast('うまくつながらなかった。もう一回押してみて','think');stage('Out');return}
    stopWait();askHintI=0;renderAnswer(k==='easy');return}
  if(k==='easy'){askData=Object.assign({},d,{steps:[{title:'まず1つだけ見る',text:'（　）の後ろに、名詞が抜けている穴があるかどうか。'},{title:'穴がない時',text:'穴がないなら where や when の仲間。場所なら where。'},{title:'たとえるなら',text:'which は「穴うめ係」、where は「場所の案内係」。穴がなければ案内係の出番。'}]});renderAnswer(true);return}
  askData=Object.assign({},DEMO.q3,{question:'This is the park (   ) we played as children.',hints:['（　）の後ろ「we played as children」に、名詞の穴はある？','play は目的語がなくても成り立つので、穴はないね。','穴がなくて、the park（場所）を説明できる語は？'],answer:'where',check:DEMO.q3.check});askCropURL='';askHintI=0;renderAnswer(false);
}
// 本番：見本の3件（質問2つ・添削1つ）は出さない。前に保存されてしまった分も消す
if(window.TP&&TP.real&&askHistory){const demoU=[DEMO.q2.unit,DEMO.q3.unit,'英作文演習（セット3）'];const n=askHistory.length;askHistory=askHistory.filter(h=>!(demoU.includes(h.unit)&&['2/9','2/8','2/6'].includes(h.when)));if(askHistory.length!==n)saveHist()}
if(!askHistory&&window.TP&&TP.real)askHistory=[];
if(!askHistory){
  askHistory=[
    {id:3,type:'q',unit:DEMO.q2.unit,subject:'英文法',when:'2/9',res:'確認問題を間違えた',status:'yet',data:DEMO.q2,img:''},
    {id:2,type:'ten',unit:'英作文演習（セット3）',subject:'添削',when:'2/8',res:'14/20点',status:'yet',data:TEN_DEMO,trans:TEN_DEMO_TEXT,img:''},
    {id:1,type:'q',unit:DEMO.q3.unit,subject:'英文法',when:'2/6',res:'確認問題も正解',status:'done',data:DEMO.q3,img:''}];
  demoSheet().then(b=>{const u=URL.createObjectURL(b);Promise.all([shrink(u,640)]).then(([full])=>{
    const im=new Image();im.onload=()=>{const W=im.naturalWidth,H=im.naturalHeight,crop=(y,h)=>{const c=document.createElement('canvas');c.width=Math.round(W*.9);c.height=Math.round(H*h);c.getContext('2d').drawImage(im,W*.02,H*y,W*.9,H*h,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.75)};
      askHistory[0].img=crop(.19,.24);askHistory[2].img=crop(.5,.25);saveHist();renderHist()};im.src=full})});
  demoAnswer().then(b=>{const u=URL.createObjectURL(b);shrink(u,720).then(x=>{askHistory[1].img=x;saveHist()})});
  saveHist();
}
/* ===== 間違いノート ===== */
let noteScroll=0,fromNote=false;
const dayLabel=w=>{const i=DATES.indexOf(w);if(i===TODAY)return '今日';if(i===TODAY-1)return '昨日';return i>=0?w+'（'+DOW[i]+'）':w};
function noteRow(h){
  const sj=subjOf(h.subject),g=h.type==='ten'?'var(--ink2)':sj?GROUP[sj.g][1]:'var(--muted)',ab=h.type==='ten'?'添削':sj?ABBR[sj.k]:'質問',yet=h.status!=='done';
  return '<button type="button" class="nnrow'+(yet?' yet':'')+'" data-h="'+h.id+'" style="--gc:'+g+'">'+
    (h.img?'<img class="nth" src="'+h.img+'" alt="">':'<span class="sblk nth">'+ab+'</span>')+
    '<span class="ntx"><b>'+esc(h.unit)+'</b><small>'+esc(h.type==='ten'?'添削':h.subject||'質問')+' ・ '+esc(h.res)+'</small></span>'+
    '<span class="nst">'+(yet?'まだ':'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>分かった')+'</span></button>';
}
function renderHistPage(){
  const all=(askHistory||[]).filter(h=>DRILL_ON||h.type!=='drill');
  const yet=all.filter(h=>h.status!=='done'),ok=all.length-yet.length;
  const subjects=[...new Set(all.filter(h=>h.type==='q').map(h=>h.subject).filter(Boolean))];
  const st=histF.kind==='yet'?'yet':histF.kind==='done'?'done':'all';
  const L=all.filter(h=>(st==='all'||(st==='yet'?h.status!=='done':h.status==='done'))&&(!histF.type||h.type===histF.type)&&(!histF.subj||h.subject===histF.subj));
  const groups=[];L.forEach(h=>{let g=groups.find(x=>x.w===h.when);if(!g){g={w:h.when,items:[]};groups.push(g)}g.items.push(h)});
  const chip=(on,attr,label)=>'<button type="button" class="'+(on?'on':'')+'" '+attr+'>'+esc(label)+'</button>';
  $('#at-hist').innerHTML=
    '<section class="nhead"><div><h2>間違いノート</h2><p>押すと、その時の解説や添削がそのまま開く</p></div></section>'+
    '<section class="nsum"><div class="'+(yet.length?'ng':'')+'"><b class="num">'+yet.length+'</b><span>まだ</span></div><div><b class="num">'+ok+'</b><span>分かった</span></div><div><b class="num">'+all.length+'</b><span>ぜんぶ</span></div></section>'+
    (yet.length?'<button class="btn nretry" type="button" id="noteRetry"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg>まだの問題を、もう一度解く（'+yet.length+'問）</button>':'')+
    '<div class="seg3 nseg" role="radiogroup" aria-label="表示する問題">'+[['all','すべて'],['yet','まだ'],['done','分かった']].map(k=>'<button type="button" role="radio" aria-checked="'+(st===k[0])+'" class="'+(st===k[0]?'on':'')+'" data-hk="'+k[0]+'">'+k[1]+'</button>').join('')+'</div>'+
    '<div class="nchips">'+chip(!histF.type&&!histF.subj,'data-hc=""','すべての科目')+chip(histF.type==='ten','data-ht="ten"','添削')+subjects.map(n=>chip(histF.subj===n,'data-hs="'+esc(n)+'"',n)).join('')+'</div>'+
    (groups.length?groups.map(g=>'<section class="ngroup"><h3>'+esc(dayLabel(g.w))+'</h3><div class="nlist">'+g.items.map(noteRow).join('')+'</div></section>').join('')
      :'<section class="nempty"><span class="cav">'+charSVG(st==='yet'?'happy':'normal')+'</span><b>'+(st==='yet'?'まだの問題はありません':'ここに入る問題はまだありません')+'</b><p>'+(st==='yet'?'全部、分かったになっている。いいペース。':'分からない問題を「質問」から聞くと、ここにたまっていく。')+'</p></section>')+
    '<p class="nfoot">THINKINGを続けている限り、ずっと残ります。</p>';
  $$('#at-hist [data-hk]').forEach(b=>b.onclick=()=>{histF=Object.assign({},histF,{kind:b.dataset.hk});renderHistPage()});
  $$('#at-hist [data-hc]').forEach(b=>b.onclick=()=>{histF=Object.assign({},histF,{type:'',subj:''});renderHistPage()});
  $$('#at-hist [data-ht]').forEach(b=>b.onclick=()=>{histF=Object.assign({},histF,{type:'ten',subj:''});renderHistPage()});
  $$('#at-hist [data-hs]').forEach(b=>b.onclick=()=>{histF=Object.assign({},histF,{type:'',subj:b.dataset.hs});renderHistPage()});
  $$('#at-hist [data-h]').forEach(b=>b.onclick=()=>{noteScroll=$('#scr').scrollTop;fromNote=true;openHist(askHistory.find(h=>String(h.id)===b.dataset.h));markHist()});
  const r=$('#noteRetry');if(r)r.onclick=()=>{const h=yet.find(x=>x.type==='q')||yet[0];if(!h)return;noteScroll=$('#scr').scrollTop;fromNote=true;openHist(h);if(h.type==='q'){askHintI=0;stepI=0;renderAnswer(false,true)}markHist()};
}
function markHist(){$$('[data-at]').forEach(x=>{const on=x.dataset.at==='hist';x.classList.toggle('on',on);x.setAttribute('aria-selected',String(on))})}
function backToNote(){fromNote=false;ovPop('askout');ovPop('tenout');_stage('In');askStageNow='In';_tenStage('In');tenStageNow='In';goHist(histF);requestAnimationFrame(()=>{$('#scr').scrollTop=noteScroll})}

/* ===== 移動のしくみ ===== */
/* 1) タブ：前にいた場所（スクロール位置）を覚える。同じタブをもう一度押すと上へ、上にいる時はそのタブの最初の画面へ */
let curPage='home',tapPrev=null;const scrollMem={};
$('#tabbar').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;tapPrev={p:curPage,y:$('#scr').scrollTop}},true);
$('#tabbar').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b||!tapPrev)return;const p=b.dataset.go,sc=$('#scr');
  if(tapPrev.p===p){if(tapPrev.y>40){sc.scrollTop=tapPrev.y;sc.scrollTo({top:0,behavior:'smooth'})}else resetTab(p)}
  else{scrollMem[tapPrev.p]=tapPrev.y;if(scrollMem[p]!=null)sc.scrollTop=scrollMem[p]}
  curPage=p;tapPrev=null});
const _go=go;go=function(p){_go(p);curPage=p};
/* ===== 自習室だけ使う人（招待リンクから登録・ほかのプランの人など）：自習室とマイページだけ =====
   やること・テスト・聞く・レベルや継続の記録・設定は出さない。開いたら自習室から */
function roomOnly(){
  if(!document.documentElement.classList.contains('nav2'))nav2();
  document.documentElement.classList.add('roomonly');
  $$('.askbtn').forEach(x=>{x.hidden=true});
  $$('#p-more .sec').forEach(x=>{if(x.textContent.trim()==='続けた記録')x.classList.add('ro-hide')});
  const _g=go;go=function(p){_g(p==='room'||p==='more'?p:'room')};
  go('room');
  renderStk=renderRstk;
  const paint=()=>{try{renderRsCard();renderRsBud()}catch(e){console.error(e)}};
  const _rr=renderRoom;renderRoom=function(){_rr();paint();setTimeout(rsCheck,400)};
  const _rf=window.__TP_REFRESH;window.__TP_REFRESH=function(){if(_rf)_rf();paint();setTimeout(rsCheck,400)};
  $('#rStk').onclick=()=>openStk();
  paint();setInterval(()=>{if(!document.hidden&&room.in){paint();rsCheck()}},30e3);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(rsCheck,800)});
  // はじめて開いた時：相棒の名前と、ペンネーム（「〇人が自習中」に出る名前）
  if(TP.role==='student'&&!store.get('setup1',0))setTimeout(openFs,600);else setTimeout(rsCheck,900);
}
/* ----- 自習室プランの「毎日の継続」 -----
   その日に自習室に30分以上いたら、その日はクリア。月〜日の1週間で1日までは休んでも、連続は切れない。
   今日はまだ途中なので、30分に届いていなくても切れない（今日がクリアなら連続に入る） */
const RS_MIN=30,RS_MS=[[3,'3日'],[7,'1週間'],[14,'2週間'],[30,'1か月'],[50,'50日'],[100,'100日'],[200,'200日'],[365,'1年']];
const RS_FIRE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.6 2.5c.5 3-1.2 4.6-2.7 6.2C8.4 10.3 7 11.9 7 14.6A5 5 0 0 0 12 19.5a5 5 0 0 0 5-4.9c0-2.4-1.3-3.6-2-5.5-.4 1.4-1.2 2.3-2.2 2.6.6-3.1.1-6.1-.2-9.2z"/></svg>';
const rsMon=d=>addDaysYmd(d,-((new Date(d+'T00:00:00Z').getUTCDay()+6)%7));
function rsCalc(){
  const M=(window.TP&&TP.roomDayMin)?TP.roomDayMin():{},today=jstYmd(),start=(window.TP&&TP.roomStart)||today;
  const min=d=>M[d]||0,ok=d=>min(d)>=RS_MIN;
  // いまの連続：今日（クリアなら）→ 昨日 → … とさかのぼる
  let n=0,d=ok(today)?today:addDaysYmd(today,-1);const used={},st={};
  while(d>=start){if(ok(d)){n++;st[d]='on'}else{const w=rsMon(d);if(used[w])break;used[w]=1;st[d]='rest'}d=addDaysYmd(d,-1)}
  // いちばん長い連続：始めた日から順に
  let run=0,best=0,u2={};
  for(let x=start;x<=today;x=addDaysYmd(x,1)){if(ok(x)){run++;best=Math.max(best,run)}else if(x!==today){const w=rsMon(x);if(u2[w]){run=0;u2={}}else u2[w]=1}}
  best=Math.max(best,n);
  const mon=rsMon(today),week=[];let miss=0;
  for(let i=0;i<7;i++){const x=addDaysYmd(mon,i),m=min(x);let cl=x>today?'f':ok(x)?'on':x===today?'':x<start?'f':st[x]==='rest'?'rest':'miss';
    if(x<today&&x>=start&&!ok(x))miss++;week.push({d:x,m,cl:cl+(x===today?' rtd':''),w:'月火水木金土日'[i]})}
  const total=Object.keys(M).filter(x=>x>=start&&ok(x)).length,sum=Object.keys(M).filter(x=>x>=start).reduce((a,x)=>a+min(x),0);
  return {n,best,today,todayMin:min(today),todayOk:ok(today),need:Math.max(0,Math.ceil(RS_MIN-min(today))),restLeft:miss?0:1,week,total,sum,M,start,st};
}
function rsHM(m){m=Math.floor(m);const h=Math.floor(m/60),r=m%60;return h?'<small>'+h+'時間</small>'+(r?'<small>'+r+'分</small>':''):'<small>'+r+'分</small>'}
function rsCell(x){return '<div><span class="'+(x.cl.includes('rtd')?'tdl':'')+'">'+(x.cl.includes('rtd')?'今日':x.w)+'</span><i class="'+x.cl+'"'+(x.cl.includes('rtd')&&!x.cl.includes('on')?' style="--p:'+Math.min(100,x.m/RS_MIN*100).toFixed(0)+'%"':'')+'>'+(x.cl.includes('on')?SK_CHK:x.cl.includes('rest')?'休':'')+'</i></div>'}
function renderRsCard(){
  const b=$('#rStk');if(!b)return;const k=rsCalc(),nx=RS_MS.find(m=>m[0]>k.n);
  b.hidden=false;b.classList.toggle('lit',k.todayOk);b.setAttribute('aria-label','毎日の継続 '+k.n+'日連続。開くとくわしく見られます');
  b.innerHTML='<div class="rstk-top"><span class="rstk-fl">'+RS_FIRE+'</span><span class="rstk-mid"><span class="rstk-n"><b class="num">'+k.n+'</b><span>日連続</span></span>'+
    '<span class="rstk-s" style="display:block">'+(k.todayOk?'<b>今日はクリア</b>（30分以上）':k.n?'あと<b class="num">'+k.need+'</b>分いれば、今日もクリア':'自習室に30分いると、1日目になります')+'</span></span><svg class="chev" viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></div>'+
    '<div class="rsw">'+k.week.map(rsCell).join('')+'</div>'+
    '<div class="rstk-foot"><span>今週のおやすみ あと<b class="num">'+k.restLeft+'</b>日</span>'+(nx?'<span>次の目標 <b>'+nx[1]+'</b>（あと<b class="num">'+(nx[0]-k.n)+'</b>日）</span>':'')+'</div>';
}
function renderRstk(){
  const k=rsCalc(),nx=RS_MS.find(m=>m[0]>k.n)||[k.n+100,''],pv=[...RS_MS].reverse().find(m=>m[0]<=k.n)||[0,''];
  const ym=k.today.slice(0,7),m1=ym+'-01',dim=new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5,7),0)).getUTCDate(),lead=(new Date(m1+'T00:00:00Z').getUTCDay()+6)%7;
  let cal='月火水木金土日'.split('').map(w=>'<span>'+w+'</span>').join('')+'<i></i>'.repeat(lead),act=0;
  for(let i=1;i<=dim;i++){const x=ym+'-'+String(i).padStart(2,'0'),m=k.M[x]||0;let cl=x>k.today?'f':m>=RS_MIN?'rs-a':m>0?'rs-p':k.st[x]==='rest'?'rs-r':'';if(m>=RS_MIN&&x>=k.start)act++;if(x===k.today)cl+=' t';cal+='<i class="'+cl+'">'+i+'</i>'}
  const day=k.week.map(x=>'<div class="skd'+(x.cl.includes('on')?' sk-on':'')+(x.cl.includes('f')?' sk-f':'')+(x.cl.includes('rtd')?' sk-td':'')+'"><span class="w">'+(x.cl.includes('rtd')?'今日':x.w)+'</span><i>'+(x.m>=1?rsHM(x.m):x.cl.includes('rest')?'<small>休み</small>':'')+'</i><small>'+(+x.d.slice(5,7))+'/'+(+x.d.slice(8))+'</small></div>').join('');
  const tp=Math.min(100,k.todayMin/RS_MIN*100);
  $('#stkBody').innerHTML=
   '<section class="sk-hero">'+charFull(k.todayOk?'fire':'cheer')+'<p class="sk-what">自習室に<b>30分以上</b>いた日が</p>'+
     '<div class="sk-big"><b class="sk-num num">'+k.n+'</b><span>日 連続</span></div>'+
     '<p class="sk-best">'+(k.n>=k.best?(k.n?'<b>自己ベストを更新中</b>':'30分いた日から、数え始めます'):'自己ベストは <b class="num">'+k.best+'</b>日。あと<b class="num">'+(k.best-k.n+1)+'</b>日で更新')+'</p></section>'+
   '<section class="sk-card sk-now"><h3>今日の自習室<small>30分でクリア</small></h3><div class="rs-today"><div class="skm rs-skm"><div class="skm-v"><b class="num">'+hmText(k.todayMin)+'</b><span>いた時間</span></div><div class="skm-p">'+(k.todayOk?'クリア':'あと'+k.need+'分')+'</div></div>'+
     '<div class="rs-tbar" role="img" aria-label="今日 '+hmText(k.todayMin)+'。30分でクリア"><i style="width:'+tp.toFixed(1)+'%"></i></div><div class="rs-tl"><span>0分</span><span>30分でクリア</span></div></div>'+
     '<h4 class="sk-sub">今週（月〜日）の自習室</h4><div class="skds rs-days">'+day+'</div>'+
     '<div class="sk-leg"><span><i class="rs-a"></i>30分以上いた日</span><span><i></i>まだ・30分未満</span></div>'+
     '<p class="sk-cap" style="margin-top:8px">今週のおやすみは、あと <b>'+k.restLeft+'</b>日 使えます。</p></section>'+
   '<section class="sk-card"><h3>連続の目標<small>'+(nx[1]?'次は <b>'+nx[1]+'</b>（あと'+(nx[0]-k.n)+'日）':'')+'</small></h3>'+
     '<div class="sk-prog" role="img" aria-label="次の目標まで あと'+(nx[0]-k.n)+'日"><i style="width:'+Math.round((k.n-pv[0])/Math.max(1,nx[0]-pv[0])*100)+'%"></i></div>'+
     '<div class="sk-ms">'+RS_MS.slice(0,5).map(m=>{const cl=m[0]<=k.n?'done':m===nx?'next':'';return '<div class="'+cl+'"><i><span><b class="num">'+m[0]+'</b><small>日</small></span></i><span>'+m[1]+'</span></div>'}).join('')+'</div></section>'+
   '<section class="sk-card"><h3>'+(+ym.slice(5))+'月の自習室<small>クリアした日 <b>'+act+'</b>日</small></h3><div class="sk-cal">'+cal+'</div>'+
     '<div class="sk-leg" style="margin-top:10px"><span><i class="rs-a"></i>30分以上</span><span><i class="rs-p"></i>30分未満</span><span><i class="rs-r"></i>おやすみ</span></div></section>'+
   '<section class="sk-card"><h3>これまでの合計<small>使い始めてから</small></h3><div class="sk-stats">'+
     '<div><span>クリアした日</span><b>'+k.total+'<small>日</small></b></div><div><span>自習室にいた時間</span><b>'+Math.floor(k.sum/60)+'<small>時間</small></b></div>'+
     '<div><span>いちばん長い連続</span><b>'+k.best+'<small>日</small></b></div><div><span>いまの連続</span><b>'+k.n+'<small>日</small></b></div></div></section>'+
   '<section class="sk-card sk-rules"><h3>つながり方のルール</h3><ul>'+
     '<li>その日（0時〜24時）に自習室に<b>30分以上</b>いると、その日はクリア。何回に分けて入ってもかまいません。</li>'+
     '<li>月曜〜日曜の1週間で、<b>1日までは休んでも</b>連続は切れません。2日休むと、0からになります。</li>'+
     '<li>入った・出た時刻はZoomの記録から自動で入ります。今日の分は、30分に届くまでは切れません。</li></ul></section>';
}
/* お祝い：今日はじめて30分に届いたあと、ポータルを開いた時に1回だけ */
async function playRstk(){
  if(skPlaying)return;skPlaying=true;
  const k=rsCalc(),to=k.n,from=Math.max(0,to-1),ms=RS_MS.find(m=>m[0]===to);
  const c=$('#stkC');c.classList.remove('out');c.hidden=false;ovPush('stkc',()=>skClose(true));c.setAttribute('aria-label','今日の自習室クリア');
  ['#stkBg','#stkCImg','#stkRoll','#stkT1','#stkT2','#stkGo'].forEach(q=>$(q).classList.remove('on'));
  $('#stkCImg').innerHTML=charFull('fire');$('#stkFrom').textContent=from;$('#stkTo').textContent=to;
  $('#stkT1').textContent=ms?to+'日連続。「'+ms[1]+'」達成':to===1?'1日目、クリア':to+'日連続でクリア';
  $('#stkT2').innerHTML='今日、自習室に'+hmText(k.todayMin)+'いました<br>'+(to>=k.best?(to>1?'自己ベストを更新中':'あしたも30分で、2日連続'):'自己ベストまで、あと'+(k.best-to+1)+'日');
  $('#stkWk').innerHTML=k.week.map(x=>'<span>'+x.w+'</span>').join('')+k.week.map(()=>'<i>'+SK_CHK+'</i>').join('');
  const svg=$('#stkGooSvg'),neck=$('#sgNeck'),drop=$('#sgDrop'),flood=$('#sgFlood');svg.style.display='';[neck,drop,flood].forEach(e=>e.setAttribute('r',0));
  await skTween(420,t=>{const e=skEase(t);neck.setAttribute('cy',6+e*40);neck.setAttribute('r',10+e*8);drop.setAttribute('cy',6+e*80);drop.setAttribute('r',8+e*16)});
  await skTween(380,t=>{const e=skIn(t);neck.setAttribute('cy',46-e*40);neck.setAttribute('r',18-e*14);drop.setAttribute('cy',86+e*244);drop.setAttribute('r',24-e*4)});
  await skTween(480,t=>{const e=skEase(t);drop.setAttribute('r',20*(1-e));flood.setAttribute('r',20+e*640)});
  $('#stkBg').classList.add('on');svg.style.display='none';
  $('#stkCImg').classList.add('on');skSparks();
  await skWait(260);$('#stkRoll').classList.add('on');
  await skWait(380);$('#stkT1').classList.add('on');$('#stkT2').classList.add('on');
  const cells=$$('#stkWk i');
  for(let i=0;i<cells.length;i++){await skWait(70);cells[i].classList.add('show');if(k.week[i].cl.includes('on')){await skWait(40);cells[i].classList.add('ok')}}
  if(navigator.vibrate)try{navigator.vibrate(18)}catch(e){}
  await skWait(200);$('#stkGo').classList.add('on');skPlaying=false;
}
function rsCheck(){
  if(!document.documentElement.classList.contains('roomonly')||document.hidden||!$('#fs').hidden||!$('#stkC').hidden)return;
  const k=rsCalc();if(!k.todayOk||store.get('rsc','')===k.today)return;
  store.set('rsc',k.today);playRstk();
}
/* シンクのひとこと（自習室の画面のいちばん上）。毎晩作った文があればそれ、なければ記録から作る */
function rsBuddyLine(k){
  const h=new Date().getHours(),slot=room.in?'room':k.todayOk?'done':h>=4&&h<11?'morning':h<17&&h>=11?'day':h>=17&&h<23?'evening':'night';
  const L=window.TP&&TP.buddy&&TP.buddy[slot];
  if(L&&L.length)return L[(+k.today.slice(8))%L.length];
  if(slot==='room')return k.todayOk?'今日はもうクリア。'+k.n+'日連続、このままいこう':'入ったね。あと'+k.need+'分で今日もクリア';
  if(slot==='done')return '今日は'+hmText(k.todayMin)+'。'+k.n+'日連続、いい流れだね';
  if(slot==='night')return k.restLeft?'今日は休んでも大丈夫。おやすみは週に1日まで':'もう遅いから、あしたの30分に回そう';
  return k.n?k.n+'日連続中。今日も30分だけ来よう':'まずは30分。今日を1日目にしよう';
}
function renderRsBud(){
  const b=$('#rBud');if(!b)return;const k=rsCalc();
  b.hidden=false;$('#rBudN').textContent=bn();$('#rBudT').textContent=rsBuddyLine(k);
  if(!$('#rBudAv').firstChild)$('#rBudAv').innerHTML=charSVG(k.todayOk?'happy':'cheer');
}

function resetTab(p){if(p==='ask'){fromNote=false;goTab('q');stage('In');tenStage('In')}if(p==='more'||p==='test'){$('#scr').scrollTop=0}if(p==='todo'){todoDay=TODAY;renderTodo()}}

/* 2) スマホの「戻る」：開いている画面（チャット・振り返り・印刷・解説）を閉じる。アプリごと閉じない */
const OV=[];let ovSkip=0;
function ovPush(name,close){if(OV.length&&OV[OV.length-1].name===name)return;OV.push({name,close});try{history.pushState({ov:name},'')}catch(e){}}
function ovPop(name){const i=OV.map(o=>o.name).lastIndexOf(name);if(i<0)return;const top=i===OV.length-1;OV.splice(i,1);if(top){ovSkip++;try{history.back()}catch(e){ovSkip--}}}
window.addEventListener('popstate',()=>{if(vwClosing){vwClosing=0;clearTimeout(vwTimer);return}if(ovSkip>0){ovSkip--;return}const t=OV.pop();if(t)t.close()});
const _openChat=openChat,_closeChat=closeChat;
openChat=function(){_openChat();ovPush('chat',_closeChat)};closeChat=function(){_closeChat();ovPop('chat')};
$$('[data-chat]').forEach(b=>b.onclick=openChat);$('#scrim').onclick=closeChat;$('#closeSheet').onclick=closeChat;{const g=$('#grabClose');if(g)g.onclick=closeChat}
{$('#sBubTx').onclick=nextBubble;$('#sBubAv').onclick=nextBubble;$('#sBubAv').innerHTML=charSVG('happy')}
const _openMR=openMR,_closeMR=closeMR;
openMR=function(i){_openMR(i);ovPush('mr',_closeMR)};closeMR=function(){_closeMR();ovPop('mr')};$('#mrX').onclick=closeMR;
const _openPrint=openPrint,_closePrint=closePrint;
openPrint=function(){_openPrint();ovPush('print',_closePrint)};closePrint=function(){_closePrint();ovPop('print')};$('#prOpen').onclick=openPrint;$('#prClose').onclick=closePrint;
/* 解説の画面：戻ると、間違いノートから来た時はノートへ、それ以外は質問の最初へ */
let askStageNow='In';const _stage=stage;
stage=function(k){const was=askStageNow;_stage(k);askStageNow=k;
  if(k==='Out'&&was!=='Out')ovPush('askout',()=>{if(fromNote)backToNote();else{_stage('In');askStageNow='In'}});
  if(k!=='Out'&&was==='Out')ovPop('askout')};
let tenStageNow='In';const _tenStage=tenStage;
tenStage=function(k){const was=tenStageNow;_tenStage(k);tenStageNow=k;
  if(k==='Out'&&was!=='Out')ovPush('tenout',()=>{if(fromNote)backToNote();else{_tenStage('In');tenStageNow='In'}});
  if(k!=='Out'&&was==='Out')ovPop('tenout')};

/* ===== 継続の記録（週80%の連続）と、達成の瞬間 ===== */
const SK_CHK='<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const SK_MS=[[1,'はじめの1週'],[4,'1か月'],[8,'2か月'],[12,'3か月'],[20,'20週']];
function skNow(){const st=stats(),clear=st.total>0&&st.need===0;return{st,clear,n:WEEK_STREAK+(clear?1:0)}}
function skDays(){return DOW.map((w,d)=>{if(d>5)return{w,cl:'',lab:''};const t=tasksOn(d),c=t.filter(x=>done.has(x.key)).length;const cl=(t.length&&c===t.length)?'on':c>0?'part':'';return{w,cl:cl+(d===TODAY?' td':''),lab:cl==='on'?SK_CHK:cl==='part'?c+'/'+t.length:''}})}
function stkHomeUpd(){const k=skNow(),a=$('#stkHomeV'),b=$('#stkHomeS');if(!a)return;a.textContent=k.n+'週連続';b.textContent=k.clear?'今週はクリア済み':'今週クリアで'+(k.n+1)+'週'}
/* ---------- レベルとランキング（XP） ----------
   XP は下がらない。今週の分は4つの柱（習慣・やること・自習時間・小テスト）で、どれも割合で数え、柱ごとに上限がある。
   国公立で科目が多くても、私大で少なくても、同じだけやれば同じ XP。必要な XP は 30×レベルの2乗。
   ランキングは「今月」（毎月の戦い）と「累計」（積み重ね）の2つ。名前はペンネームと学年だけ。 */
const LV_T=[[1,'はじめの一歩'],[10,'一人前'],[20,'熟練'],[30,'達人'],[40,'伝説']];
const lvOf=x=>Math.max(1,Math.floor(Math.sqrt(x/30)));
const xpAt=l=>30*l*l;
const titleOf=l=>LV_T.filter(t=>l>=t[0]).pop()[1];
const nf=n=>Math.round(n).toLocaleString('ja-JP');
const ME={me:true,pen:(window.TP&&TP.real)?(TP.pen||''):store.get('pen1',''),g:'高2',total:5046,month:2140,hours:186.5,boost:58,trophies:3,
  week:[['習慣','Boost 6回',120,140],['やること','平均 74%',252,340],['自習時間','15時間',150,350],['小テスト','平均81%・伸び+2',96,200]]};
// 学年の表示：本番は本人の学年（「その他」「未設定」は出さない）。見本は ME.g
const gLabel=()=>(window.TP&&TP.real)?(['その他','未設定'].includes(TP.grade||'')?'':(TP.grade||'')):ME.g;
const RK=(()=>{let sd=11;const rn=()=>(sd=sd*16807%2147483647)/2147483647;
  const P=['よるのとら','まめしば','はるかぜ','ぴの','くじら','そらまめ','ネオ','かもめ','りんご飴','しろくま','たぬき','ゆず胡椒','とうふ','みかん','こはる','ルカ','ひつじ','あんず','カイ','もぐら','ちくわ','ひばり','マロン','つばめ','ほたる','すずめ','らいち','おもち','キリン','なぎ','ぺんぎん','ふくろう','ミント','ことり','ゆきみ','ポテト','うみねこ','とんぼ','あおば'];
  const G=['高1','高2','高2','高3','高3','既卒'];
  return P.map((pen,i)=>{const total=i===0?61240:i===1?44810:Math.round(600+rn()*rn()*38000);const month=i===4?2930:i===20?2660:Math.round(260+rn()*2500);
    return {pen,g:i===0?'既卒':G[Math.floor(rn()*G.length)],total,month,hours:Math.round(total/52),boost:Math.round(total/150),trophies:i===0?41:Math.floor(rn()*rn()*16)}})})();
const NOBI=[['ちくわ','+18'],['まめしば','+14'],['ゆず胡椒','+11']];
const CUP='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.5 4M17 6h2.5a2.5 2.5 0 0 1-2.5 4M12 13v4M8.5 20h7l-1-3h-5z"/></svg>';
let rkMode='month',rkOpen=-1,penStep='',penDraft='',rkSubj='eitan';
/* 小テストの科目別：先週の正答率。同じ科目を受けた人の中での順位 */
const QT_S=['eitan','eijuku','eibun','gkw','kotan','kobun','nihon'];
const QT=(()=>{let sd=7;const rn=()=>(sd=sd*16807%2147483647)/2147483647,o={},me=[86,92,78,71,95,64,83],pv=[78,92,81,60,90,52,83];
  QT_S.forEach((k,j)=>{o[k]={me:me[j],prev:pv[j],rows:RK.filter(()=>rn()<.5).map(x=>({p:x,v:Math.round(48+rn()*52)}))}});return o})();
function rkRows(){if(rkMode==='quiz'){const q=QT[rkSubj];return q.rows.concat([{p:ME,v:q.me}]).sort((a,b)=>b.v-a.v)}
  return RK.concat([ME]).map(x=>({p:x,v:x[rkMode]})).sort((a,b)=>b.v-a.v)}
function rkAll(){return RK.concat([ME]).slice().sort((a,b)=>b[rkMode]-a[rkMode])}
function rkPos(mode){return RK.concat([ME]).filter(x=>x[mode]>ME[mode]).length+1}
function lvHead(){const l=lvOf(ME.total),a=xpAt(l),b=xpAt(l+1);return {l,b,pct:Math.min(100,(ME.total-a)/(b-a)*100)}}
function renderLv(){
  const {l,b,pct}=lvHead();
  $('#lvCard').innerHTML='<span class="lv-em"><small>Lv</small><b class="num">'+l+'</b></span>'+
    '<span class="mid"><b>'+esc(titleOf(l))+'</b><span class="lv-bar"><i style="width:'+pct.toFixed(1)+'%"></i></span><small>Lv'+(l+1)+'まで あと <span class="num">'+nf(b-ME.total)+'</span> XP</small></span>'+
    '<span class="rk">今月<b class="num">'+rkPos('month')+'位</b></span><svg class="chev" viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg>';
}
let rkAllOpen=false;
function renderRk(){
  const all=rkRows(),i=all.findIndex(z=>z.p===ME),me=all[i],up=all[i-1],qz=rkMode==='quiz',SN=Object.fromEntries(SUBJ.map(x=>[x.k,x]));
  const val=v=>qz?v+'%':nf(v);
  const pfHtml=x=>'<div class="rk-pf'+(x.me?' me':'')+'"><div><b class="num">'+nf(x.total)+'<i>XP</i></b><small>累計</small></div><div><b class="num">'+nf(x.hours)+'<i>時間</i></b><small>自習した時間</small></div><div><b class="num">'+nf(x.boost)+'<i>回</i></b><small>Boost出席</small></div><div><b class="num">'+x.trophies+'<i>個</i></b><small>トロフィー</small></div></div>';
  const row=(z,n)=>{const x=z.p,l=lvOf(x.total),op=rkOpen===n;
    const sub=x.me?'<small class="up"><span class="you">自分</span>'+(up?i+'位まで'+nf(up.v-me.v+1)+(qz?'%':'XP'):'いちばん上')+'</small>':'<small>'+esc(titleOf(l))+'<span class="rk-sl">・Lv'+l+'</span></small>';
    return '<button class="rk-row'+(x.me?' me':'')+'" type="button" data-pf="'+n+'" aria-expanded="'+op+'"><span class="rk-no num'+(n<3?' m'+(n+1):'')+'">'+(n+1)+'</span>'+
      '<span class="rk-nm"><b>'+esc(x.pen||'あなた')+'</b>'+sub+'</span>'+
      '<span class="rk-g">'+x.g+'</span><span class="rk-l num'+(l>=30?' hi':'')+'">Lv'+l+'</span><span class="rk-xp num">'+val(z.v)+'</span></button>'+(op?pfHtml(x):'')};
  const QLINE=90;
  const idx=qz?all.map((z,k)=>z.v>=QLINE?k:-1).filter(k=>k>=0).slice(0,10):[...new Set([0,1,2,3,4,i-2,i-1,i,i+1,i+2])].filter(k=>k>=0&&k<all.length).sort((a,b)=>a-b);
  let list='',prev=-1;idx.forEach(k=>{if(k>prev+1)list+='<div class="rk-gap" aria-hidden="true">⋮</div>';list+=row(all[k],k);prev=k});
  if(!qz&&prev<all.length-1)list+='<div class="rk-gap" aria-hidden="true">⋮</div>';
  const {l,b,pct}=lvHead(),wk=ME.week.reduce((n,x)=>n+x[2],0);
  $('#rkBody').innerHTML=
    '<section class="lvd2"><span class="lv-em"><small>Lv</small><b class="num">'+l+'</b></span>'+
      '<div class="mid"><b>'+esc(titleOf(l))+'</b><span class="lv-bar" role="img" aria-label="次のレベルまで '+Math.round(pct)+'%"><i style="width:'+pct.toFixed(1)+'%"></i></span><small>Lv'+(l+1)+'まで あと <span class="num">'+nf(b-ME.total)+'</span> XP</small></div>'+
      '<div class="tot"><small>累計</small><b class="num">'+nf(ME.total)+'<small>XP</small></b></div></section>'+
    '<section class="wk4"><h3>今週の XP<small><b class="num">'+nf(wk)+'</b>XP</small></h3><dl>'+ME.week.map(x=>'<div><dt>'+x[0]+'</dt><dd><b class="num">'+x[2]+'</b><small class="num">/ '+x[3]+'</small></dd></div>').join('')+'</dl></section>'+
    (ME.pen?'<div class="pen">ペンネーム<b>'+esc(ME.pen)+'</b>'+(gLabel()?'<span>（'+esc(gLabel())+'）</span>':'')+'<small>変えたい時は先生へ</small></div>'
      :'')+
    '<div class="seg rk-seg" role="tablist">'+[['month','今月'],['total','累計'],['quiz','小テスト']].filter(m=>!(window.TP&&TP.real&&m[0]==='quiz')).map(m=>'<button type="button" role="tab" data-rm="'+m[0]+'" class="'+(rkMode===m[0]?'on':'')+'" aria-selected="'+(rkMode===m[0])+'">'+m[1]+'</button>').join('')+'</div>'+
    (qz?'<div class="qchips" role="tablist" aria-label="科目">'+QT_S.map(k=>'<button type="button" role="tab" data-qs="'+k+'" class="'+(rkSubj===k?'on':'')+'" aria-selected="'+(rkSubj===k)+'" style="--qc:var(--s-'+SN[k].g+')">'+esc(SN[k].n)+'</button>').join('')+'</div>'+
      '<section class="qsum"><p>'+esc(SN[rkSubj].n)+'の正答率<small>'+(me.v>=QLINE?'9割をこえた':'あと '+(QLINE-me.v)+'% で9割')+'</small></p><b class="num">'+me.v+'<small>%</small></b><div class="r"><b class="num">'+((me.v-QT[rkSubj].prev)>0?'+':'')+(me.v-QT[rkSubj].prev)+'</b>先週より</div></section>'+
      '<div class="sec"><span>9割をこえた人</span><span class="rest">2/7（日）の小テスト</span></div>':'')+
    (qz&&!idx.length?'<p class="rk-note">今回は9割をこえた人がいません。次はあなたが最初の1人に。</p>':'<div class="rk-list"><div class="rk-th" aria-hidden="true"><span>順位</span><span>ペンネーム</span><span>学年</span><span>Lv</span><span>'+(qz?'正答率':'XP')+'</span></div>'+list+'</div>')+
    '<p class="rk-note">'+(qz?'名前が出るのは9割をこえた人だけです。正答率が低い人の名前や、全体の平均は出しません。':rkMode==='month'?'上位5人と、あなたの前後2人ずつを出しています。毎月1日に0から始まります。':'上位5人と、あなたの前後2人ずつを出しています。入塾してからためた XP で、下がりません。')+'名前を押すと、その人の積み重ねが見られます。</p>'+
    '<section class="nbc"><h3>先週いちばん伸びた人<small>小テスト平均の上がり幅</small></h3><ol class="nobi">'+NOBI.map((z,k)=>'<li><span class="rk-no num">'+(k+1)+'</span><span>'+esc(z[0])+'</span><b class="num">'+z[1]+'pt</b></li>').join('')+'</ol></section>';
  $$('#rkBody [data-rm]').forEach(b=>b.onclick=()=>{rkMode=b.dataset.rm;rkOpen=-1;rkAllOpen=false;renderRk()});
  $$('#rkBody [data-qs]').forEach(b=>b.onclick=()=>{rkSubj=b.dataset.qs;rkOpen=-1;rkAllOpen=false;const sl=$('#rkBody .qchips').scrollLeft;renderRk();$('#rkBody .qchips').scrollLeft=sl});
  $$('#rkBody [data-pf]').forEach(b=>b.onclick=()=>{const n=+b.dataset.pf;rkOpen=rkOpen===n?-1:n;renderRk()});
  const rm=$('#rkMore');if(rm)rm.onclick=()=>{rkAllOpen=!rkAllOpen;rkOpen=-1;renderRk()};
  const pfm=$('#penF');if(pfm)pfm.onsubmit=e=>{e.preventDefault();const v=$('#penI').value.trim().slice(0,10);if(!v){$('#penI').focus();return}penDraft=v;penStep='ok';renderRk()};
  const pb=$('#penBack');if(pb)pb.onclick=()=>{penStep='';renderRk();const t=$('#penI');t.focus()};
  const po=$('#penOk');if(po)po.onclick=()=>{ME.pen=penDraft;store.set('pen1',penDraft);penStep='';renderRk();toast('ペンネームは「'+penDraft+'」に決まりました','happy')};
}
function openRk(){rkOpen=-1;renderRk();const o=$('#rkv');o.hidden=false;$('#rkBody').scrollTop=0;requestAnimationFrame(()=>o.classList.add('on'))}
function closeRk(){const o=$('#rkv');o.classList.remove('on');setTimeout(()=>{o.hidden=true},RM()?0:220)}
/* ---------- 小テストの正答率を入れる（Google フォームの代わり） ----------
   科目はその生徒の今週の科目だけ。正答率は 0〜100 の整数。受けていない科目は「受けていない」。
   入れる → 確かめる → 送る。送ったあとも、締め切り（次の土曜 23:59）までは直せる。 */
let qinV={},qinStep='in',qinSent=false,qinAdd=new Set(),qinErr='',qinBusy=false;
const QIN_PREV=k=>MINI[k];
/* 本番：受講科目（students.subjects）だけを並べる。ほかの科目は「表示されていない科目も受けた時」から足せる */
const QIN_ALL=['英単語','英熟語','英文法','古文単語','古文法','現代文読解','日本史','世界史','数学1A','数学2B'];
const qinG=n=>/^英/.test(n)?'en':/^(古|現代文)/.test(n)?'ja':/^数学/.test(n)?'ma':'so';
function qinDay(){const real=!!(window.TP&&TP.real);if(!real)return null;
  if(!TP.on('quizform'))return null;
  const d=sunOf(jstYmd());return (d<'2026-12-13'&&!TP.beta)?null:d}
function qinCtx(){
  const real=!!(window.TP&&TP.real);
  if(!real){const all=SUBJ.filter(s=>!s.mine);return {real,day:null,label:'2/14（日）',close:'土曜 23:59',main:subs(),extra:all.filter(s=>!sel.has(s.k)),prev:k=>MINI[k]}}
  const day=qinDay(),sc=(TP.sched||[]),my=TP.subjects&&TP.subjects.length?TP.subjects:QIN_ALL;
  const mk=n=>{const r=sc.find(x=>x.day===day&&x.subject===n);return {k:n,n,g:qinG(n),t:r?r.range||'':''}};
  const Q=(TP.quiz||[]).filter(x=>x.day<day).sort((a,b)=>a.day<b.day?1:-1);
  return {real,day,label:mdj(day),close:mdj(addDaysYmd(day,6))+' 23:59',
    main:QIN_ALL.filter(n=>my.includes(n)).concat(my.filter(n=>!QIN_ALL.includes(n))).map(mk),
    extra:QIN_ALL.filter(n=>!my.includes(n)).map(mk),
    prev:k=>{const r=Q.find(x=>x.subject===k);return r?r.pct:NaN}}}
const qinList=C=>C.main.concat(C.extra.filter(s=>qinAdd.has(s.k)));
function qinState(){const C=qinCtx(),ss=qinList(C),bad=ss.filter(x=>{const v=qinV[x.k];return v!==undefined&&v!=='skip'&&v!==''&&(+v>100)});
  const done=ss.filter(x=>{const v=qinV[x.k];return v==='skip'||(v!==undefined&&v!==''&&+v<=100)});return {C,ss,bad,done}}
function qinFoot(){const {ss,bad,done}=qinState(),c=$('#qinCnt'),b=$('#qinNext');if(!c)return;
  c.innerHTML='<small>入力済み</small><b class="num">'+done.length+' / '+ss.length+'</b>';b.disabled=done.length<ss.length||bad.length>0;
  b.textContent=bad.length?'数字を直してください':done.length<ss.length?'あと'+(ss.length-done.length)+'科目':'入力内容を確認'}
/* 本番：送った分を読み込んで、入力欄に入れておく（直す時にそのまま見える） */
function qinLoad(){const C=qinCtx();if(!C.real||!C.day)return;
  const rows=(TP.quiz||[]).filter(x=>x.day===C.day);qinSent=rows.length>0;qinV={};qinAdd=new Set();
  if(!qinSent)return;
  rows.forEach(r=>{qinV[r.subject]=String(r.pct);if(C.extra.some(s=>s.k===r.subject))qinAdd.add(r.subject)});
  C.main.forEach(s=>{if(qinV[s.k]===undefined)qinV[s.k]='skip'})}
function qinSend(){const {C,ss}=qinState();
  if(!C.real){qinSent=true;qinStep='done';renderQin();$('#qinBody').scrollTop=0;const st=$('#qinSt');st.textContent='送信済み・土曜 23:59 まで修正できます';st.classList.add('ok');return}
  const body={};ss.forEach(s=>{body[s.k]=qinV[s.k]==='skip'?null:+qinV[s.k]});
  (TP.quiz||[]).forEach(x=>{if(x.day===C.day&&!(x.subject in body))body[x.subject]=null});
  qinBusy=true;qinErr='';renderQin();
  TP.quizSubmit(C.day,body).then(rows=>{
    TP.quiz=(TP.quiz||[]).filter(x=>x.day!==C.day).concat(rows||[]);
    qinBusy=false;qinSent=true;qinStep='done';renderQin();$('#qinBody').scrollTop=0;qinRealBtn();
    if(typeof renderTest==='function'){const D=$('#quizReal');if(D)delete D.dataset.built;renderTest()}
  }).catch(e=>{qinBusy=false;
    qinErr=/closed/.test(String(e&&e.message||e))?'締め切りを過ぎたので、送れませんでした。直したい時は、塾生LINEで先生に伝えてください。':'送れませんでした。電波のよい所で、もう一度「この内容で送る」を押してください。';
    renderQin()})}
function renderQin(){
  const {C,ss}=qinState(),col=s=>'var(--s-'+s.g+')',avgOf=L=>L.length?L.reduce((a,s)=>a+ +qinV[s.k],0)/L.length:NaN;
  const pv=ss.filter(s=>Number.isFinite(C.prev(s.k))),prevAvg=pv.length?pv.reduce((a,s)=>a+C.prev(s.k),0)/pv.length:NaN;
  const sg=d=>(d>0?'+':d<0?'−':'±')+Math.abs(d);
  $('#qinT').textContent=qinStep==='ok'?'入力内容の確認':qinStep==='done'?'':'小テストの結果';
  if(qinStep==='in'){
    const left=C.extra.filter(s=>!qinAdd.has(s.k));
    $('#qinBody').innerHTML='<div class="qhd"><b>'+esc(C.label)+'</b><p>Drokke の結果画面に出ている正答率を、そのまま入れてください。</p></div>'+
      '<div class="qlist">'+ss.map(s=>{const v=qinV[s.k],off=v==='skip',err=!off&&v!==undefined&&v!==''&&+v>100,ex=!C.main.includes(s);
        return '<div class="qrow'+(off?' off':'')+(err?' err':'')+'" data-row="'+esc(s.k)+'" style="--qc:'+col(s)+'"><i></i><div class="qnm"><b>'+esc(s.n)+'</b><small>'+esc(ex?'追加した科目':s.t||'')+'</small></div>'+
        '<label class="qval">'+(off?'<em>受けていない</em>':'<input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" enterkeyhint="next" autocomplete="off" placeholder="--" aria-label="'+esc(s.n)+'の正答率" data-qk="'+esc(s.k)+'" value="'+(v===undefined?'':esc(v))+'"><span>%</span>')+'</label>'+
        (ex?'<button type="button" class="qskip" data-qdel="'+esc(s.k)+'">外す</button>':'<button type="button" class="qskip" data-qskip="'+esc(s.k)+'" aria-pressed="'+off+'">'+(off?'受けた':'受けていない')+'</button>')+
        (err?'<p class="qerr">0〜100 の整数で入れてください</p>':'')+'</div>'}).join('')+'</div>'+
      (left.length?'<div class="qmore"><button type="button" class="qlink" id="qinMore" aria-expanded="false">＋ ここにない科目も受けた時</button><div class="qchips" id="qinChips" hidden>'+left.map(s=>'<button type="button" data-qadd="'+esc(s.k)+'">'+esc(s.n)+'</button>').join('')+'</div></div>':'')+
      '<p class="qnote">「受けていない」にした科目は、記録にも順位にも入りません。</p>'+
      '<div class="qfoot"><span class="cnt" id="qinCnt"></span><button class="btn" type="button" id="qinNext" disabled>入力内容を確認</button></div>';
    const ins=$$('#qinBody [data-qk]');
    ins.forEach((t,i)=>{
      t.oninput=()=>{const d=t.value.replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/[^0-9]/g,'').slice(0,3);if(d!==t.value)t.value=d;qinV[t.dataset.qk]=d;
        const row=t.closest('.qrow'),err=d!==''&&+d>100;row.classList.toggle('err',err);let e=row.querySelector('.qerr');if(err&&!e){e=document.createElement('p');e.className='qerr';e.textContent='0〜100 の整数で入れてください';row.appendChild(e)}else if(!err&&e)e.remove();qinFoot()};
      t.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const nx=ins[i+1];nx?nx.focus():t.blur()}}});
    const keep=f=>()=>{const y=$('#qinBody').scrollTop;f();renderQin();$('#qinBody').scrollTop=y};
    $$('#qinBody [data-qskip]').forEach(b=>b.onclick=keep(()=>{const k=b.dataset.qskip;qinV[k]=qinV[k]==='skip'?'':'skip'}));
    $$('#qinBody [data-qdel]').forEach(b=>b.onclick=keep(()=>{qinAdd.delete(b.dataset.qdel);delete qinV[b.dataset.qdel]}));
    $$('#qinBody [data-qadd]').forEach(b=>b.onclick=()=>{qinAdd.add(b.dataset.qadd);renderQin();const t=$('#qinBody [data-qk="'+b.dataset.qadd+'"]');if(t){t.scrollIntoView({block:'center'});t.focus()}});
    const mo=$('#qinMore');if(mo)mo.onclick=()=>{const c=$('#qinChips'),o=c.hidden;c.hidden=!o;mo.setAttribute('aria-expanded',o)};
    $('#qinNext').onclick=()=>{qinStep='ok';qinErr='';renderQin();$('#qinBody').scrollTop=0};qinFoot();
  }else if(qinStep==='ok'){
    const got=ss.filter(s=>qinV[s.k]!=='skip'),avg=avgOf(got),d=Math.round((avg-prevAvg)*10)/10;
    $('#qinBody').innerHTML='<div class="qhd"><b>'+esc(C.label)+'の小テスト</b><p>Drokke の画面と、数字が同じか見てください。</p></div>'+
      '<div class="qlist qok"><div class="qth"><span></span><span>科目</span><span>前回差</span><span>正答率</span></div>'+ss.map(s=>{const v=qinV[s.k],off=v==='skip',pv=C.prev(s.k),df=off||!Number.isFinite(pv)?null:+v-pv;
        return '<div class="qrow" style="--qc:'+col(s)+'"><i></i><div class="qnm"><b>'+esc(s.n)+'</b></div>'+
          (off?'<span class="val none" style="grid-column:3/5">受けていない</span>':'<span class="df num'+(df>0?' up':df<0?' dn':'')+'">'+(df==null?'':sg(df))+'</span><span class="val num">'+(+v)+'<small>%</small></span>')+'</div>'}).join('')+
      '<div class="qavg"><span>平均（受けた '+got.length+'科目）</span><b class="num">'+(Number.isFinite(avg)?avg.toFixed(1)+'%':'--')+'</b>'+(Number.isFinite(d)?'<em class="num'+(d<0?' dn':'')+'">前回 '+sg(d)+'pt</em>':'')+'</div></div>'+
      (qinErr?'<p class="qerr" role="alert" style="margin:0;padding:0 4px">'+esc(qinErr)+'</p>':'')+
      '<div class="qfoot two"><button class="btn ghost" type="button" id="qinBack"'+(qinBusy?' disabled':'')+'>直す</button><button class="btn" type="button" id="qinSend"'+(qinBusy?' disabled':'')+'>'+(qinBusy?'送っています…':'この内容で送る')+'</button></div>';
    $('#qinBack').onclick=()=>{qinStep='in';qinErr='';renderQin()};
    $('#qinSend').onclick=()=>{if(!qinBusy)qinSend()};
  }else{
    const got=ss.filter(s=>qinV[s.k]!=='skip'),avg=avgOf(got),d=Math.round((avg-prevAvg)*10)/10,xp=Math.round(Math.min(200,avg*1.6+Math.max(0,d)*5));
    $('#qinBody').innerHTML='<div class="qdone"><span class="cav">'+charSVG('happy')+'</span><h3>送信しました</h3><span class="sub">'+esc(C.label)+'の小テスト</span>'+
      (got.length?'<div class="qres"><b class="v num">'+avg.toFixed(1)+'<small>%</small></b><span class="l">今回の平均</span>'+(Number.isFinite(d)?'<span class="d num'+(d<0?' dn':'')+'">前回 '+sg(d)+'pt</span>':'')+(C.real?'':'<span class="x num">+'+xp+' XP</span>')+'</div>':'<p class="qnote" style="text-align:center">受けた科目はありません</p>')+'</div>'+
      '<button class="btn" type="button" id="qinEnd" style="flex:none;min-height:52px">記録に戻る</button>'+
      '<button class="qlink" type="button" id="qinFix">結果を修正する</button><p class="qnote" style="text-align:center;margin-top:-8px">'+esc(C.close)+' まで修正できます。</p>';
    $('#qinFix').onclick=()=>{qinStep='in';renderQin()};$('#qinEnd').onclick=()=>closeQin();
  }
}
/* 本番：テストの画面の入口。
   日曜（小テストの日）は、いちばん上に大きく「小テストの結果を入れる」。
   月〜土は、日曜に受けられなかった人・あとで直したい人のために、結果の下に小さく出す（土曜 23:59 まで） */
function qinRealBtn(){const b=$('#qinReal'),l=$('#qinLate');if(!b||!l)return;const day=qinDay();
  const sun=!!day&&jstYmd()===day;b.hidden=!sun;l.hidden=!day||sun;if(!day)return;
  const sent=(TP.quiz||[]).some(x=>x.day===day),until=mdj(addDaysYmd(day,6))+' 23:59';
  if(sun){$('#qinRD').textContent=+day.slice(8,10);$('#qinRS').textContent=mdj(day)+'の小テスト';
    const st=$('#qinRSt');st.textContent=sent?'送信済み・'+until+' まで直せます':'まだ入れていません';st.classList.toggle('ok',sent);return}
  $('#qinLB').textContent=sent?mdj(day)+'は送信済み':'あとから受けた人へ';
  $('#qinLS').textContent=sent?'まちがえた時は、'+until+' まで直せます':mdj(day)+'の結果は、'+until+' まで入れられます';
  l.querySelector('.go').textContent=sent?'直す':'入れる'}
function openQin(){if(window.TP&&TP.real){qinLoad();qinErr=''}qinStep=qinSent?'done':'in';renderQin();const o=$('#qin');o.hidden=false;$('#qinBody').scrollTop=0;requestAnimationFrame(()=>o.classList.add('on'))}
function closeQin(){const o=$('#qin');o.classList.remove('on');setTimeout(()=>{o.hidden=true},RM()?0:220)}
function renderStk(){
  /* 継続の記録：だれが見ても、何の数字かがすぐわかるように。どの数字にも「何の」を横に書く
     1. いまの連続（大きな数字）と、何が続いているのか
     2. 今週のようす：今週のやることを何個終えたか・80%の線・あと何個か。毎日の「終えた数／その日のやること」
     3. 連続のバッジ  4. これまでの13週  5. 今月の勉強した日  6. 通算の記録  7. つながり方のルール */
  const {st,clear,n}=skNow();const nx=SK_MS.find(m=>m[0]>n)||[n+4,''],pv=[...SK_MS].reverse().find(m=>m[0]<=n)||[0,''];
  const best=Math.max(WEEK_BEST,n);
  // 月のカレンダー（今週の月曜から逆算）
  const md=parseInt(DATES[0].split('/')[1],10),mon=DATES[0].split('/')[0];let cal=DOW.map(w=>'<span>'+w+'</span>').join('');
  for(let d=1;d<=28;d++){const wi=d-md;let cl='';
    if(wi<0)cl=(d*7%10<7)?'a':'';else if(wi<=TODAY){const t=tasksOn(wi);cl=t.some(x=>done.has(x.key))?'a':''}else cl='f';
    if(wi===TODAY)cl='t'+(tasksOn(wi).some(x=>done.has(x.key))?' a':'');cal+='<i class="'+cl+'">'+d+'</i>'}
  const act=(cal.match(/class="a"|class="t a"/g)||[]).length;
  const hrs=accH(),qn=(askHistory||[]).filter(h=>h.type==='q').length,units=subs().reduce((a,x)=>a+(UNITS[x.k]||[]).filter(u=>uStatus(u)==='clear').length,0);
  const pc=Math.min(100,st.total?st.dn/st.total*100:0);
  // 毎日：終えた数／その日のやること（日曜は小テストの日）
  const day=DOW.map((w,d)=>{
    if(d>5)return '<div class="skd sun"><span class="w">'+w+'</span><i>テスト</i><small>'+DATES[d]+'</small></div>';
    const t=tasksOn(d).filter(x=>!x.s.mine),c=t.filter(x=>done.has(x.key)).length,all=t.length&&c===t.length,fut=d>TODAY;
    const cl=(all?'sk-on':c?'sk-pt':'')+(fut?' sk-f':'')+(d===TODAY?' sk-td':'');
    return '<div class="skd '+cl+'"><span class="w">'+(d===TODAY?'今日':w)+'</span><i>'+(t.length?(all?SK_CHK:'')+'<b class="num">'+c+'</b><small>/'+t.length+'</small>':'<small>なし</small>')+'</i><small>'+DATES[d]+'</small></div>'}).join('');
  const NG='<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  $('#stkBody').innerHTML=
   (!(window.TP&&TP.real)||(window.TP&&TP.beta)?'<section class="sk-demo" aria-label="スタッフ用：演出の確認"><div class="sk-demoh"><span class="sk-staff">スタッフ用</span><b>演出を確認する</b></div><p>生徒には出ません。見本の生徒の時だけ表示しています。</p><div class="sk-demob"><button class="btn" type="button" id="skDemo1">80%クリアした時</button><button class="btn" type="button" id="skDemo2">レベルが上がった時</button></div></section>':'')+
   '<section class="sk-hero">'+charFull(clear?'fire':'cheer')+
     '<p class="sk-what">やることを<b>80%以上</b>終えた週が</p>'+
     '<div class="sk-big"><b class="sk-num num">'+n+'</b><span>週 連続</span></div>'+
     '<p class="sk-best">'+(n>=best?'<b>自己ベストを更新中</b>':'自己ベストは <b class="num">'+best+'</b>週。あと<b class="num">'+(best-n+1)+'</b>週で更新')+'</p></section>'+
   '<section class="sk-card sk-now"><h3>今週のようす<small>'+DATES[0]+'（月）〜'+DATES[6]+'（日）</small></h3>'+
     '<div class="skm"><div class="skm-v"><b class="num">'+st.dn+'</b><span>/ '+st.total+'個 終わり</span></div><div class="skm-p num">'+st.pct+'%</div></div>'+
     '<div class="skbar" role="img" aria-label="今週のやること '+st.total+'個のうち '+st.dn+'個 終わり。80%は'+st.goal+'個"><i style="width:'+pc.toFixed(1)+'%"></i><em style="left:80%"></em></div>'+
     '<div class="skbar-l"><span>0</span><span class="g" style="left:80%">80%＝'+st.goal+'個でクリア</span></div>'+
     '<div class="sk-today '+(clear?'ok':'ng')+'"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/>'+(clear?'<path d="M8 12.5l2.7 2.7L16 9.8"/>':'<path d="M12 7v5l3 2"/>')+'</svg><p>'+
       (!st.total?'<b>今週のやることは、まだありません。</b>用意されると、ここに数が出ます。':clear?'<b>今週はクリアしました。</b>これで'+n+'週連続です。':'<b>あと'+st.need+'個でクリア</b>（日曜23:59まで）。1日'+st.perDay+'個ずつで届きます。クリアすると'+(n+1)+'週連続に。')+'</p></div>'+
     '<h4 class="sk-sub">1日ごとの「終えた数 / その日のやること」</h4><div class="skds">'+day+'</div>'+
     '<div class="sk-leg"><span><i class="ok"></i>その日の分を全部終えた</span><span><i class="pt"></i>一部終えた</span><span><i></i>まだ</span></div></section>'+
   '<section class="sk-card"><h3>連続のバッジ<small>'+(nx[1]?'次は <b>'+nx[0]+'週連続</b>（あと'+(nx[0]-n)+'週）':'')+'</small></h3>'+
     '<div class="sk-prog" role="img" aria-label="次のバッジまで あと'+(nx[0]-n)+'週"><i style="width:'+Math.round((n-pv[0])/Math.max(1,nx[0]-pv[0])*100)+'%"></i></div>'+
     '<div class="sk-ms">'+SK_MS.map(m=>{const cl=m[0]<=n?'done':m===nx?'next':'';return '<div class="'+cl+'"><i><span><b class="num">'+m[0]+'</b><small>週</small></span></i><span>'+m[1]+'</span></div>'}).join('')+'</div></section>'+
   '<section class="sk-card"><h3>これまでの13週<small>クリアした週 通算 <b>'+(TOTAL_WEEKS+(clear?1:0))+'</b>週</small></h3><div class="sk-weeks">'+PAST_WEEKS.map((w,i)=>'<i class="'+w+'" title="'+(12-i)+'週前">'+(w==='ok'?SK_CHK:w==='rw'?'休':'')+'</i>').join('')+'<i class="cur'+(clear?' ok':'')+'" title="今週">'+(clear?SK_CHK:st.pct+'%')+'</i></div>'+
     '<div class="sk-ax"><span>12週前</span><span>今週</span></div>'+
     '<div class="sk-leg"><span><i class="ok"></i>クリア（80%以上）</span><span><i></i>届かなかった</span><span><i class="rw"></i>お休みの週</span></div></section>'+
   '<section class="sk-card"><h3>'+mon+'月に勉強した日<small><b>'+act+'</b>日</small></h3><p class="sk-cap">やることを1つでも終えた日に色が付きます。点線は今日です。</p><div class="sk-cal">'+cal+'</div></section>'+
   '<section class="sk-card"><h3>これまでの合計<small>入塾してから</small></h3><div class="sk-stats">'+
     '<div><span>クリアした週</span><b>'+(TOTAL_WEEKS+(clear?1:0))+'<small>週</small></b></div><div><span>自習室にいた時間</span><b>'+Math.floor(hrs)+'<small>時間</small></b></div>'+
     '<div><span>質問した数</span><b>'+qn+'<small>回</small></b></div><div><span>クリアした単元</span><b>'+units+'<small>個</small></b></div></div></section>'+
   '<section class="sk-card sk-rules"><h3>つながり方のルール</h3><ul>'+
     '<li>月曜〜日曜の1週間で、その週のやることの<b>80%以上</b>を終えるとクリア。連続が1週ふえます。</li>'+
     '<li>しめきりは<b>日曜23:59</b>。1日休んでも、週で80%なら切れません。</li>'+
     '<li>保護者がフォームで連絡した「お休みの週」は、数えず、切れもしません。</li>'+
     '<li>自分で足したやることは、80%の計算に入りません。</li></ul></section>'+
   '';
  const d1=$('#skDemo1');if(d1)d1.onclick=()=>playStk(true);
  const d2=$('#skDemo2');if(d2)d2.onclick=()=>window.thinkingDemo.lv();
}
function openStk(){renderStk();const o=$('#stk');o.hidden=false;$('#stkBody').scrollTop=0;requestAnimationFrame(()=>o.classList.add('on'))}
function closeStk(){$('#stk').classList.remove('on');setTimeout(()=>{$('#stk').hidden=true},RM()?0:250)}
{const _o=openStk,_c=closeStk;openStk=function(){_o();ovPush('stk',_c)};closeStk=function(){_c();ovPop('stk')}}

/* ===== 過去問ポータル：塾生ポータルの中で開く ===== */
/* ビューア */
let pdfLib=null;
function loadPdfJs(){if(pdfLib)return pdfLib;pdfLib=new Promise((ok,ng)=>{const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';sc.onload=()=>{try{window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';ok(window.pdfjsLib)}catch(e){ng(e)}};sc.onerror=ng;document.head.appendChild(sc)});return pdfLib}
let vwTok=0;
/* プリント（PDF）：全部のページを、ポータルの中で上から順に見られる
   ・教材の置き場（cloudfront）はほかのサイトから読めないので、本番は /app/pdf/ を通して読む（netlify.toml）
   ・ページが多くても重くならないように、見えそうなページだけを描く。離れたページは描いた絵を捨てる
   ・上の真ん中に「3 / 12 ページ」 */
const PDF_SRC='https://d27rnpuamwvieu.cloudfront.net/pdf/';
function pdfUrl(u){const h=location.hostname;return u.indexOf(PDF_SRC)===0&&(/thinking-online\.com$/.test(h)||/netlify\.app$/.test(h))?'/app/pdf/'+u.slice(PDF_SRC.length):u}
async function showPdf(url){const body=$('#vwBody'),tok=++vwTok;body.innerHTML='<div class="vw-load">開いています…</div>';
  try{const lib=await loadPdfJs();const doc=await lib.getDocument({url:pdfUrl(url)}).promise;if(tok!==vwTok)return;
    const N=doc.numPages,p1=await doc.getPage(1);if(tok!==vwTok)return;
    body.innerHTML='<div class="vw-pages">'+(N>1?'<div class="vw-cnt" id="vwCnt">1 / '+N+' ページ</div>':'')+'</div>';
    const box=body.firstChild,W=Math.min(box.clientWidth-24,900),v1=p1.getViewport({scale:1}),dpr=Math.min(2,window.devicePixelRatio||1);
    const pgs=[];for(let i=1;i<=N;i++){const d=document.createElement('div');d.className='vw-pg';d.dataset.n=i;d.style.aspectRatio=v1.width+' / '+v1.height;d.innerHTML='<span>'+i+' ページ</span>';box.appendChild(d);pgs.push(d)}
    const drawn=new Map();let busy=Promise.resolve();
    const draw=n=>{if(drawn.has(n))return;drawn.set(n,null);busy=busy.then(async()=>{if(tok!==vwTok||!drawn.has(n))return;
      const pg=n===1?p1:await doc.getPage(n);const v0=pg.getViewport({scale:1}),vp=pg.getViewport({scale:W/v0.width*dpr}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;
      const el=pgs[n-1];el.style.aspectRatio=v0.width+' / '+v0.height;await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
      if(tok!==vwTok||!drawn.has(n))return;el.replaceChildren(c);drawn.set(n,c)}).catch(()=>{})};
    const drop=n=>{const c=drawn.get(n);drawn.delete(n);if(c){const el=pgs[n-1];el.innerHTML='<span>'+n+' ページ</span>';c.width=c.height=0}};
    const cnt=$('#vwCnt');let dimT=0;
    const io=new IntersectionObserver(es=>{if(tok!==vwTok){io.disconnect();return}es.forEach(e=>{const n=+e.target.dataset.n;if(e.isIntersecting)draw(n);else if(drawn.size>8)drop(n)})},{root:body,rootMargin:'150% 0px'});
    pgs.forEach(d=>io.observe(d));
    if(cnt)body.onscroll=()=>{const mid=body.scrollTop+body.clientHeight/3;let k=1;for(const d of pgs){if(d.offsetTop<=mid)k=+d.dataset.n;else break}
      cnt.textContent=k+' / '+N+' ページ';cnt.classList.remove('dim');clearTimeout(dimT);dimT=setTimeout(()=>cnt.classList.add('dim'),1400)};
  }catch(e){if(tok!==vwTok)return;body.onscroll=null;body.innerHTML='<iframe title="PDF" src="'+esc(url)+'"></iframe>'}}
/* ×で閉じる時：過去問ポータルの中で進んだ分も含めて、ポータルの画面まで戻す */
let vwClosing=0,vwTimer=0;
function vwBackStep(){clearTimeout(vwTimer);if(!vwClosing)return;vwTimer=setTimeout(vwBackStep,350);try{history.back()}catch(e){vwClosing=0}}
function showPage(url,title){const body=$('#vwBody');vwTok++;
  const h=location.hostname,live=/thinking-online\.com$/.test(h)||h==='localhost'||h==='127.0.0.1'||/at=kouza/.test(url);   // 講座は、確認用のページでも見本が動く
  if(!live){body.innerHTML='<div class="vw-ph"><b>'+esc(title)+'</b><p>ここに「'+esc(title)+'」がそのまま開きます。サイトの見本ページ（thinking-online.com）では実物が表示されます。</p></div>';return}
  body.innerHTML='<div class="vw-load">開いています…</div><iframe title="'+esc(title)+'" src="'+esc(url)+'"></iframe>';
  const fr=body.querySelector('iframe');fr.style.opacity='0';
  fr.addEventListener('load',()=>{fr.style.opacity='';const l=body.querySelector('.vw-load');if(l)l.remove();
    try{const w=fr.contentWindow,d=w.document;w.addEventListener('popstate',()=>{if(vwClosing)setTimeout(vwBackStep,0)});
      const st=d.createElement('style');st.textContent='#pv{display:none!important}';d.head.appendChild(st)}catch(e){}},{once:true})}
let vwCur=null,vwInner=0;   // vwInner：中の画面（過去問ポータル）がホームより先に進んでいる
function vwTab(i){const o=vwCur,t=o.tabs[i];$$('#vwSeg button').forEach((b,k)=>b.classList.toggle('on',k===i));
  showPdf(t[1]);$('#vwBody').scrollTop=0;
  const f=$('#vwFoot');f.hidden=o.kind!=='pdf';f.innerHTML='<span>印刷・保存は端末のブラウザで</span><a href="'+(o.kind==='pdf'?esc(t[1]):'#')+'" target="_blank" rel="noopener">ブラウザで開く</a>'}
/* 戻り先の名前：別のサイト（過去問ポータル）は「塾生ポータル」、教材はいたページの名前 */
const VW_FROM={home:'ホーム',todo:'やること',ask:'聞く',room:'自習室',test:'記録',more:'その他'};
// プリント：範囲・問題・解答のタブ（種類が分からない時は、1枚目が問題・2枚目が解答）
function pdfTabs(s){return (s.pdf||[]).map((u,i)=>[(s.pdfk&&s.pdfk[i])||(s.pdf.length===1?'プリント':['問題','解答'][i])||'プリント '+(i+1),u])}
function openPdfOf(s){if(s&&s.pdf)openVw({kind:'pdf',title:s.n+'・'+s.t,sub:'今週のプリント',tabs:pdfTabs(s)})}
function openVw(o){vwCur=o;vwInner=0;$('#vwT').textContent=o.title;$('#vwS').textContent=o.sub||'';
  const pg=($$('.page.on')[0]||{id:''}).id.replace('p-',''),back=o.kind==='page'?'塾生ポータル':(VW_FROM[pg]||'戻る');
  $('#vwBackL').textContent=back;$('#vwX').setAttribute('aria-label',back+'に戻る');$('.vw-top').classList.toggle('solo',o.kind==='page');const seg=$('#vwSeg');
  if(o.tabs&&o.tabs.length>1){seg.hidden=false;seg.innerHTML=o.tabs.map((t,i)=>'<button type="button" data-vt="'+i+'">'+t[0]+'</button>').join('');$$('#vwSeg [data-vt]').forEach(b=>b.onclick=()=>vwTab(+b.dataset.vt))}else seg.hidden=true;
  if(o.kind==='page'){$('#vwFoot').hidden=true;showPage(o.url,o.title)}else vwTab(0);
  const v=$('#vw');v.hidden=false;requestAnimationFrame(()=>v.classList.add('on'))}
window.thinkingDemo=Object.assign(window.thinkingDemo||{},{pdf:u=>openVw({kind:'pdf',title:'プリント',sub:'今週のプリント',tabs:[['問題',u]]})});
function closeVw(){vwTok++;$('#vwBody').onscroll=null;$('#vw').classList.remove('on');setTimeout(()=>{$('#vw').hidden=true;$('#vwBody').innerHTML=''},RM()?0:250)}
{const _o=openVw,_c=closeVw;openVw=function(o){_o(o);ovPush('vw',_c)};
 closeVw=function(){const pg=vwCur&&vwCur.kind==='page';_c();
  if(!pg)return ovPop('vw');const i=OV.map(o=>o.name).lastIndexOf('vw');if(i<0)return;const top=i===OV.length-1;OV.splice(i,1);if(top){vwClosing=1;vwBackStep()}}}
/* 過去問ポータル。見本ではテスト用の表示（?preview=1）で開く */
const KAKO_URL='/kakomon-portal/?in=portal';
$('#kakoOpen').onclick=()=>openVw({kind:'page',title:'過去問ポータル',url:KAKO_URL});
const KYOTSU_URL='/app/kyotsu/?in=portal';
$('#kyotsuOpen').onclick=()=>openVw({kind:'page',title:'共通テスト講座',url:KYOTSU_URL});
/* 過去問ポータルの中で進んだ時は、左上を「戻る」にして1つ前の画面へ（塾長 2026/12/25：戻りたいのに塾生ポータルまで戻ってしまわないように）。ホームに戻ったら「塾生ポータル」に戻す */
addEventListener('message',e=>{if(e.origin!==location.origin||!e.data||e.data.type!=='kp-where')return;
  const f=$('#vwBody iframe');if(!f||e.source!==f.contentWindow||!vwCur||vwCur.kind!=='page')return;
  vwInner=e.data.home?0:1;const l=vwInner?'戻る':'塾生ポータル';$('#vwBackL').textContent=l;$('#vwX').setAttribute('aria-label',vwInner?'前の画面に戻る':'塾生ポータルに戻る')});
$('#vwX').onclick=()=>{const f=$('#vwBody iframe');
  if(vwInner&&vwCur&&vwCur.kind==='page'&&f){try{f.contentWindow.postMessage({type:'kp-back'},location.origin);return}catch(e){}}
  closeVw()};
/* ===== 冬合宿への切りかえ（2026/12/23 塾長）=====
   合宿の画面（/app/ippan/?in=portal）を、ポータルの上に重ねて開く。行きは入口のカードが空になって広がり、帰りは同じ場所へたたまれる。
   中の画面（app/ippan/juku.js）は window.__FY とだけ話す。本番は TP.fuyu（app-real.js）が受け口 juku_… を呼ぶ。見本は下の FY_DEMO。
   どちら側を開いていたかは fySide に残し、次に開いた時もその側から */
const FY_OU='<span class="fy-ou" aria-hidden="true"><img src="/app/img/e5058b3ebd.webp" alt=""><img src="/app/img/e195ec4421.webp" alt=""></span>';
/* 県の名物の絵（app/img/ken/）。並びは都道府県の番号の順（app/ippan/gotochi.js の K と同じ） */
const FY_KEN=Object.fromEntries('北海道 hokkaido 青森 aomori 岩手 iwate 宮城 miyagi 秋田 akita 山形 yamagata 福島 fukushima 茨城 ibaraki 栃木 tochigi 群馬 gunma 埼玉 saitama 千葉 chiba 東京 tokyo 神奈川 kanagawa 新潟 niigata 富山 toyama 石川 ishikawa 福井 fukui 山梨 yamanashi 長野 nagano 岐阜 gifu 静岡 shizuoka 愛知 aichi 三重 mie 滋賀 shiga 京都 kyoto 大阪 osaka 兵庫 hyogo 奈良 nara 和歌山 wakayama 鳥取 tottori 島根 shimane 岡山 okayama 広島 hiroshima 山口 yamaguchi 徳島 tokushima 香川 kagawa 愛媛 ehime 高知 kochi 福岡 fukuoka 佐賀 saga 長崎 nagasaki 熊本 kumamoto 大分 oita 宮崎 miyazaki 鹿児島 kagoshima 沖縄 okinawa'.split(' ').reduce((a,x,i)=>(i%2?a[a.length-1].push(x):a.push([x]),a),[]));
const FY_DEMO={isNew:()=>!store.get('fyIn',0),camp:{today:0,n:1284,live:{all:186},rules:{stampMin:30},me:{rank:128,total:22,pref:'東京',mins:[22],missions:[{state:'open'},{state:'open'}]},prefs:[{p:'東京',n:42,r:3}]}};
const FY={st:null,up:false,open:false,fr:null,t:0,at:0};
const fyReal=()=>window.TP&&TP.fuyu;
const fyCan=k=>!window.TP||!TP.on||TP.on(k);
function fyDoor(){if(!fyReal())return Promise.resolve(FY_DEMO.isNew()?{on:true,state:'new',live:186,today:0}:{on:true,state:'in',camp:FY_DEMO.camp});return TP.fuyu('door')}
function fyPaint(){const c=$('#fyCard'),d=FY.st;c.classList.toggle('new',!!(d&&d.state!=='in'));c.hidden=!(d&&d.on);$('#fyDemo').hidden=c.hidden||!(window.TP&&TP.role==='staff');if(c.hidden)return;
  const day=x=>'冬休み合宿 '+(x+1)+'日目',live=n=>n?'<small>いま '+n+'人が自習中</small>':'',ch='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>';
  if(d.state!=='in'){c.innerHTML=FY_OU+'<span class="fyc-h"><span>冬休み合宿・開催中</span></span><span class="fyc-lead">この冬、<br>全員で追い込む。</span><span class="fyc-go">塾生は申し込みなし</span>';return}
  const k=d.camp,m=k.me,t=Math.max(0,Math.min(k.today,14)),min=m.mins[t]||0,p=(k.prefs||[]).find(x=>x.p===m.pref),left=Math.max(0,k.rules.stampMin-min),ms=(m.missions||[]).filter(x=>x.state==='open'||x.state==='wip').length;
  const num=(l,v,u)=>'<span><small>'+l+'</small><b>'+v+'<i>'+u+'</i></b></span>';
  c.innerHTML='<span class="fyc-h"><span>'+day(t)+'</span>'+live(k.live&&k.live.all)+'</span><span class="fyc-n">'+
    num('全国',m.total?m.rank:'-','位 / '+k.n+'人')+'<span class="mb">'+(FY_KEN[m.pref]?'<img src="/app/img/ken/'+FY_KEN[m.pref]+'.webp" alt="">':'')+num(esc(m.pref),p&&p.r?p.r:'-','位')+'</span>'+num('今日の自習',Math.floor(min/60)+':'+String(min%60).padStart(2,'0'),'')+'</span>'+
    '<span class="fyc-f"><span>'+(left?'今日のスタンプまで あと'+left+'分':ms?'挑戦できるミッション '+ms+'こ':'今日のスタンプ、もらいました')+'</span>'+ch+'</span>'}
/* はじめての時に1回だけ、自動で出す。もう何か始めている時は、じゃまをせず、次に開いた時に */
function fyFirst(d){if(!d.on||store.get('fyIntro',0)||FY.open||OV.length)return false;const staff=window.TP&&TP.role==='staff';if(d.state!=='new'&&!staff)return false;
  if(!$('#p-home').classList.contains('on')&&!$('html').classList.contains('roomonly'))return false;if(['#fs','#tut','#mr','#tour'].some(x=>{const e=$(x);return e&&!e.hidden}))return false;
  if(/[?&]print=/.test(location.search)||!window.TP&&!/[?&]fuyu=1/.test(location.search))return false;fyOpen(false,true);return true}
function fySky(){const d=FY.st,n=d&&d.camp?Math.max(0,Math.min(d.camp.today,14))+1:0;$('#fySky').innerHTML=(FY.intro?'':FY_OU)+'<b>冬休み合宿</b>'+(n?'<span>'+n+'日目</span>':'')}
/* 入口のカードの場所（見えていない時は、下のメニューの右はし＝「通常メニュー」のある所） */
function fyRect(){const v=$('#fy').getBoundingClientRect(),c=$('#fyCard').getBoundingClientRect(),ok=c.width&&c.bottom>v.top+20&&c.top<v.bottom-70;
  return ok?'inset('+Math.max(0,c.top-v.top)+'px '+(v.right-c.right)+'px '+Math.max(0,v.bottom-c.bottom)+'px '+(c.left-v.left)+'px round 16px)':'inset('+(v.height-56)+'px 0px 0px '+(v.width*.8)+'px round 16px)'}
function fyMove(a,b,ms){const v=$('#fy');if(RM()||!v.animate)return Promise.resolve();
  return new Promise(ok=>{const go=()=>ok(),an=v.animate([{clipPath:a},{clipPath:b}],{duration:ms,easing:'cubic-bezier(.3,.7,.2,1)',fill:'both'});an.onfinish=()=>{an.cancel();go()};setTimeout(go,ms+200)})}
function fyFrame(){if(FY.fr)return;FY.up=false;const f=document.createElement('iframe');f.title='冬休み合宿';f.src='/app/ippan/?in=portal'+(fyReal()?'':'&pv=camp&day=0&plan=1');FY.fr=f;$('#fy').insertBefore(f,$('#fySky'))}
function fyDrop(){if(FY.fr){FY.fr.remove();FY.fr=null}FY.up=false}
function fyChild(){try{return FY.fr&&FY.fr.contentWindow.Juku}catch(e){return null}}
function fyLift(){clearTimeout(FY.t);if(FY.open&&FY.up&&FY.grown){$('#fy').classList.add('up')}}
function fyOpen(quiet,intro){if(FY.open)return;FY.open=true;FY.grown=false;const v=$('#fy');v.classList.remove('up');FY.intro=!!intro;if(intro)store.set('fyIntro',1);fySky();v.hidden=false;store.set('fySide','fuyu');
  ovPush('fuyu',fyShut);const j=fyChild();if(j&&FY.up){if(intro){FY.intro=false;j.play()}else j.wake()}fyFrame();
  (quiet?Promise.resolve():fyMove(fyRect(),'inset(0px 0px 0px 0px round 0px)',420)).then(()=>{FY.grown=true;fyLift()});
  clearTimeout(FY.t);FY.t=setTimeout(()=>{if(!FY.open||FY.up)return;$('#fySky').insertAdjacentHTML('beforeend','<span>読みこみに時間がかかっています</span><button type="button" id="fyBack">通常メニューへもどる</button>');$('#fyBack').onclick=()=>{fyDrop();fyClose()}},7000);
  v.focus({preventScroll:true})}
function fyShut(){if(!FY.open)return;FY.open=false;clearTimeout(FY.t);store.set('fySide','home');const v=$('#fy'),j=fyChild();if(j)j.asleep=true;
  try{const c=FY.fr&&FY.fr.contentWindow.ipCamp.st.camp;if(c&&FY.st){FY.st={...FY.st,state:'in',camp:c}}}catch(e){}
  fyPaint();fySky();v.classList.remove('up');
  fyMove('inset(0px 0px 0px 0px round 0px)',fyRect(),380).then(()=>{if(!FY.open)v.hidden=true})}
function fyClose(){fyShut();ovPop('fuyu')}
window.__FY={view:window.TP&&TP.view||'mihon',isNew:FY_DEMO.isNew,
  pass:(at,again)=>{if(!fyReal())return Promise.resolve({});if(at==='kouza')return TP.fuyu('open');if(!again&&FY.st&&FY.st.session&&FY.st.at>performance.now()-60e3)return Promise.resolve(FY.st);return TP.fuyu('door').then(d=>{d.at=performance.now();if(!d.on)throw new Error('off');FY.st=d;return d})},
  join:v=>{if(!fyReal()){store.set('fyIn',1);const c=JSON.parse(JSON.stringify(FY_DEMO.camp));c.me.pref=v.pref;FY.st={on:true,state:'in',camp:c};return Promise.resolve({camp:FY.fr.contentWindow.__jkCamp(v)})}return TP.fuyu('join',v).then(d=>{d.at=performance.now();FY.st=d;return d})},
  intro:()=>{const x=!!FY.intro;FY.intro=false;return x},   // 中の画面が、はじめの演出を流すか（1回だけ）
  ready:()=>{FY.up=true;fyLift()},
  exit:p=>{   // 通常メニューへ：開く前にいた画面・同じ場所のまま（スクロールも動かさない）
    if(p&&p!=='home')go(p);fyClose()},
  room:()=>{if(fyReal())TP.openRoom();else toast('見本なので、Zoom は開きません')},
  todo:()=>{const q=$('#p-home [data-go="test"].rowi'),t=q&&!q.hidden?q.querySelector('.val').textContent.trim():'';return{left:todayList().filter(x=>!done.has(x.key)).length,test:t}},
  out:u=>{if(window.TP&&TP.openExt)TP.openExt(u);else window.open(u,'_blank','noopener')},
  inLine:()=>!!(window.TP&&TP.inLine&&TP.inLine())};
$('#fyCard').onclick=()=>fyOpen();
$('#fyDemo').onclick=()=>fyOpen(false,true);
{const on=fyCan('fuyu');if(window.TP&&TP.member==='room')$('#p-room .top').after($('#fyCard'));   // 自習室だけの人は、ホームが無いので自習室の画面に
 if(on){const back=store.get('fySide','home')==='fuyu';
  if(back){fySky();$('#fy').hidden=false;FY.t=setTimeout(()=>{if(!FY.open)$('#fy').hidden=true},7000)}   // 前に開いていたのが合宿なら、はじめから空の幕を出しておく（通常の画面をちらっと見せない）
  fyDoor().then(d=>{d.at=performance.now();FY.st=d;fyPaint();if(!back){fyFirst(d);return}if(FY.open)return;if(d.on&&d.state==='in'&&!$('#fy').hidden)fyOpen(true);else{$('#fy').hidden=true;fyFirst(d)}}).catch(()=>{if(!FY.open)$('#fy').hidden=true})}}
/* 講座（塾生に開いている物だけ）：共通テスト講座と同じ開き方 */
$('#jkzOpen').onclick=()=>openVw({kind:'page',title:'講座',url:'/app/ippan/?in=portal&at=kouza'+(fyReal()?'':'&pv=camp')});

{const _o=openRk,_c=closeRk;openRk=function(){_o();ovPush('rk',_c)};closeRk=function(){_c();ovPop('rk')}}
{const _o=openQin,_c=closeQin;openQin=function(){_o();ovPush('qin',_c)};closeQin=function(){_c();ovPop('qin')}}
$('#qinX').onclick=()=>closeQin();$('#qinGo').onclick=()=>openQin();$('#qinReal').onclick=()=>openQin();$('#qinLate').onclick=()=>openQin();
/* ===== 相棒の名前（設定） ===== */
function renderBn(){$('#bnFig').innerHTML=charFull('happy');const i=$('#bnI');i.value=store.get('buddy','')||'';i.placeholder=BN_DEF;$('#bnReset').hidden=!store.get('buddy','');
  i.oninput=()=>{$('#bnCnt').textContent=[...i.value].length+' / 8文字'};i.oninput()}
function setBn(v){v=(v||'').replace(/\s+/g,' ').trim();v=[...v].slice(0,8).join('');store.set('buddy',v===BN_DEF?'':v);applyBuddy();$('#bnSum').textContent=bn();try{renderAll();renderHist();renderLv()}catch(e){}}
$('#bnF').onsubmit=e=>{e.preventDefault();const v=$('#bnI').value.trim();setBn(v);renderBn();$('#bnI').blur();toast(v&&v!==BN_DEF?'これからは「'+bn()+'」です':'「シンク」のままにしました','happy')};
$('#bnReset').onclick=()=>{setBn('');renderBn();toast('「シンク」に戻しました','normal')};
$('#bnSum').textContent=bn();

/* ===== はじめての設定：相棒の名前 → ペンネーム → できあがり（あとで、もできる） ===== */
let fsStep=0,fsBn='',fsPen='',fsPenOk=false,fsErr='';
function renderFs(){
  $$('#fsDots i').forEach((d,k)=>d.classList.toggle('on',k<=(fsStep?1:0)));$('#fsSkip').hidden=fsStep===2;
  const B=$('#fsBody');
  if(fsStep===0){
    B.innerHTML='<span class="fs-fig">'+charFull('happy')+'</span><h2 class="fs-h">これから毎日いっしょに<br>勉強する相棒です</h2><p class="fs-p">名前を付けてあげてください。<br>付けた名前は、あなたの画面だけで使います。</p>'+
      '<input class="fs-in" id="fsBnI" maxlength="8" placeholder="シンク" autocomplete="off" enterkeyhint="next" aria-label="相棒の名前" value="'+esc(fsBn)+'"><div class="fs-meta"><span>あとで何回でも変えられます</span><span id="fsBnC">'+[...fsBn].length+' / 8</span></div>'+
      '<div class="fs-sp"></div><div class="fs-foot"><button class="btn" type="button" id="fsNext">'+(fsBn.trim()?'「'+esc(fsBn.trim())+'」にする':'「シンク」のままにする')+'</button></div>';
    const i=$('#fsBnI');i.oninput=()=>{fsBn=[...i.value].slice(0,8).join('');$('#fsBnC').textContent=[...fsBn].length+' / 8';$('#fsNext').textContent=fsBn.trim()?'「'+fsBn.trim()+'」にする':'「シンク」のままにする'};
    i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#fsNext').click()}};
    $('#fsNext').onclick=()=>{setBn(fsBn);fsStep=(window.TP&&TP.real&&TP.member==='room'&&!TP.pen)?1:2;renderFs()};
  }else if(fsStep===1&&!fsPenOk){
    B.innerHTML='<span class="fs-fig">'+charFull('think')+'</span><h2 class="fs-h">'+(window.TP&&TP.member==='room'?'自習室で使う<br>ペンネームを決めよう':'ランキングに出る<br>ペンネームを決めよう')+'</h2><p class="fs-p">'+(window.TP&&TP.member==='room'?'「〇人が自習中」やランキングに出る名前です。<br>本名は出ません。':'ほかの生徒に見えるのは、ペンネームと学年だけ。<br>本名は出ません。')+'</p>'+
      '<input class="fs-in" id="fsPenI" maxlength="10" placeholder="例：よるのとら" autocomplete="off" enterkeyhint="next" aria-label="ペンネーム" value="'+esc(fsPen)+'"><div class="fs-meta"><span'+(fsErr?' class="fs-err"':'')+'>'+(fsErr||'一度決めると、自分では変えられません')+'</span><span id="fsPenC">'+[...fsPen].length+' / 10</span></div>'+
      '<div class="fs-sp"></div><div class="fs-foot"><button class="btn" type="button" id="fsNext"'+(fsPen.trim()?'':' disabled')+'>次へ</button></div>';
    const i=$('#fsPenI');i.oninput=()=>{fsPen=[...i.value].slice(0,10).join('');fsErr='';$('#fsPenC').textContent=[...fsPen].length+' / 10';$('#fsNext').disabled=!fsPen.trim()};
    i.onkeydown=e=>{if(e.key==='Enter'&&fsPen.trim()){e.preventDefault();$('#fsNext').click()}};
    $('#fsNext').onclick=()=>{const v=fsPen.trim();if(typeof RK!=='undefined'&&RK.some(x=>x.pen===v)){fsErr='もう使われている名前です';renderFs();$('#fsPenI').focus();return}fsPen=v;fsPenOk=true;renderFs()};
  }else if(fsStep===1){
    B.innerHTML='<span class="fs-fig">'+charFull('think')+'</span><h2 class="fs-h">この名前で決めますか？</h2>'+
      '<div class="fs-who"><b>'+esc(fsPen)+'</b>'+(typeof gLabel==='function'&&gLabel()?'<span>'+esc(gLabel())+'</span>':'')+'</div><p class="fs-p">一度決めると、自分では変えられません。<br>ランキングでずっとこの名前になります。</p>'+
      '<div class="fs-sp"></div><div class="fs-foot"><button class="btn" type="button" id="fsOk">これで決める</button><button class="qlink" type="button" id="fsBack">直す</button></div>';
    $('#fsBack').onclick=()=>{fsPenOk=false;renderFs();$('#fsPenI').focus()};
    $('#fsOk').onclick=()=>{
      const fin=()=>{store.set('pen1',fsPen);if(typeof ME!=='undefined')ME.pen=fsPen;fsStep=2;renderFs()};
      if(!(window.TP&&TP.real&&TP.savePen))return fin();
      $('#fsOk').disabled=true;$('#fsOk').textContent='保存しています…';
      TP.savePen(fsPen).then(fin).catch(e=>{if(e.code==='already'){fsStep=2;renderFs();return}fsPenOk=false;fsErr=e.code==='taken'?'もう使われている名前です。ほかの名前にしてください':'保存できませんでした。もう一度押してください';renderFs()});
    };
  }else{
    const pen=(typeof ME!=='undefined'&&ME.pen)||'';
    B.innerHTML='<span class="fs-fig">'+charFull('cheer')+'</span><h2 class="fs-h">準備ができました</h2><p class="fs-p">'+esc(bn())+(window.TP&&TP.member==='room'?'が、自習室で待っています。<br>30分いると、今日はクリアです。':'が、今日のやることを<br>用意して待っています。')+'</p>'+
      '<div class="fs-sum"><div><span>相棒の名前</span><b>'+esc(bn())+'</b></div>'+(pen?'<div><span>ランキングの名前</span><b>'+esc(pen)+'</b></div>':'')+'</div>'+
      '<div class="fs-sp"></div><div class="fs-foot"><button class="btn" type="button" id="fsEnd">はじめる</button></div>';
    $('#fsEnd').onclick=()=>closeFs();
  }
}
function openFs(){fsStep=0;fsBn=store.get('buddy','')||'';fsPen='';fsPenOk=false;fsErr='';if(store.get('pen1',''))fsStep=0;renderFs();const o=$('#fs');o.hidden=false;$('#fsBody').scrollTop=0;requestAnimationFrame(()=>o.classList.add('on'))}
function closeFs(){setTimeout(()=>{try{rsCheck()}catch(e){}},500);setTimeout(()=>{try{tutAuto()}catch(e){}},700);store.set('setup1',1);const o=$('#fs');o.classList.remove('on');setTimeout(()=>{o.hidden=true},RM()?0:220);$('#bnSum').textContent=bn();if(typeof renderRk==='function'&&!$('#rkv').hidden)renderRk()}
$('#fsSkip').onclick=()=>{fsStep=2;renderFs()};
window.thinkingDemo=Object.assign(window.thinkingDemo||{},{setup:()=>openFs(),tut:()=>openTut()});
/* ----- このポータルの使い方：はじめて開いた時に1回（はじめての設定のあと）。マイページの「このポータルの使い方」からいつでも -----
   本番は features の guide がオンの時だけ（beta なら見本 太郎だけ）。 */
const tutOn=()=>!(window.TP&&TP.real)||(TP.on&&TP.on('guide'));
let tutI=0;
function tutTabs(on){
  const tb=$('#tabbar');if(!tb)return '';
  return '<div class="tb">'+[...tb.querySelectorAll('button')].slice(0,5).map(b=>{const sv=b.querySelector('svg'),t=[...b.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join('').trim();return '<span class="'+(b.dataset.go===on?'on':'')+'"><i>'+(sv?sv.outerHTML:'')+'</i>'+esc(t)+'</span>'}).join('')+'</div>'}
function tutPages(){
  const nm=(window.TP&&TP.given)||''+TP.given+'',B=bn();
  const ph=(on,body,ask)=>'<div class="ph2" aria-hidden="true"><span class="askp'+(ask?' on':'')+'">聞く</span><div class="scr">'+body+'</div>'+tutTabs(on)+'</div>';
  const say=(t,f)=>'<div class="say"><span class="cav">'+charSVG(f||'happy')+'</span><div class="b">'+t+'</div></div>';
  return [
    {cov:1,html:'<div class="cov"><span class="cav">'+charSVG('happy')+'</span><div class="tk2">THINKING ポータル</div><h2>このポータルの使い方</h2><p class="d">本物の画面を動かしながら、毎日どこで何をするか'+esc(B)+'が案内するよ。</p><div class="num"><span>全部で</span><b>7</b>画面</div><p class="note">「次へ」を押して、自分のペースで進めます。見ている間に押しても、何も記録されません</p></div>'}
  ]}
function openTut(){if(!$('#tut'))return;tutI=0;const o=$('#tut');o.hidden=false;requestAnimationFrame(()=>requestAnimationFrame(()=>o.classList.add('on')));drawTut();o.focus()}
function closeTut(){store.set('tut1',1);const o=$('#tut');o.classList.remove('on');setTimeout(()=>{o.hidden=true},RM()?0:240)}
function drawTut(){
  const P=tutPages();tutI=Math.max(0,Math.min(P.length-1,tutI));const pg=P[tutI],last=tutI===P.length-1;
  $('#tutSeg').innerHTML=P.map((_,i)=>'<i class="'+(i<tutI?'on':i===tutI?'cur':'')+'"></i>').join('');
  $('#tutBody').innerHTML='<div class="tp'+(RM()?'':' anim')+'">'+(pg.cov?pg.html:'<div class="tk2">'+pg.k+'</div><h2>'+pg.t+'</h2>'+pg.ph+'<p class="d">'+pg.d+'</p>'+(pg.say?'<div class="say"><span class="cav">'+charSVG(pg.f||'happy')+'</span><div class="b">'+pg.say+'</div></div>':''))+'</div>';
  $('#tutBody').scrollTop=0;
  $('#tutPrev').style.visibility=tutI?'visible':'hidden';
  $('#tutNext').textContent='見てみる'}
$('#tutX').onclick=closeTut;
$('#tutPrev').onclick=()=>{tutI--;drawTut()};
$('#tutNext').onclick=()=>{closeTut();tourStart()};
$('#tut').addEventListener('keydown',e=>{if(e.key==='Escape')closeTut();if(e.key==='ArrowRight')$('#tutNext').click();if(e.key==='ArrowLeft'&&tutI)$('#tutPrev').click()});
$('#tutRow').onclick=openTut;
/* ----- 使い方ツアー：本物の画面へ移って、指の丸が押して見せる。進むのは「次へ」を押した時だけ（戻る・次へ・閉じる）。
   画面を移る（go）と、見た目だけのチェックの他は何もしない。保存・送信・Zoom などは一切押さない ----- */
const TR={on:false,i:0,el:0,last:0,fired:0,pause:false,h:null,f:null,hc:null,fc:null,up:null,S:[]};
const trV=s=>{const e=typeof s==='string'?$(s):s;return e&&e.getClientRects().length&&e.offsetParent!==null?e:null};
const trPick=(...a)=>{for(const x of a){const e=trV(x);if(e)return e}return null};
const trTab=k=>trV('#tabbar [data-go="'+k+'"]');
function trGo(p){if(p==='todo')todoDay=TODAY;go(p);if(p==='ask')navBack='room'}
function trFakeOff(){$$('.task.tour-fake').forEach(x=>{x.classList.remove('done','tour-fake');const i=x.querySelector('input');if(i)i.checked=done.has(i.dataset.key)})}
function trShow(e){if(!e)return;const sc=$('#scr');if(!sc.contains(e))return;const r=e.getBoundingClientRect(),q=sc.getBoundingClientRect();if(r.top<q.top+60||r.bottom>q.bottom-230)sc.scrollTo({top:Math.max(0,sc.scrollTop+r.top-q.top-80),behavior:RM()?'auto':'smooth'})}
function trAim(h,f){TR.h=h||null;TR.f=f===undefined?(h||null):f;trShow(h);$('#tourFin').classList.toggle('on',!!TR.f)}
function trTap(){const f=$('#tourFin');if(!TR.f||!TR.fc)return;f.classList.add('tap');setTimeout(()=>f.classList.remove('tap'),200);if(RM())return;const rp=document.createElement('i');rp.className='tour-rp';rp.style.left=TR.fc.x+'px';rp.style.top=TR.fc.y+'px';$('#tour').appendChild(rp);setTimeout(()=>rp.remove(),650)}
function trLeave(p){TR.f=null;$('#tourFin').classList.remove('on');trGo(p)}
function trTabStep(k){return[[0,()=>trAim(trTab(k))],[1000,trTap],[1250,()=>trLeave(k)]]}
function tourSteps(){
  const more=!!trTab('more');
  const askBtn=()=>trPick('#p-room .askbtn','#tabbar [data-go="ask"]','#p-room [data-go="ask"]');
  return [
    {from:'home',k:'ホーム',t:'毎日、まずはホームを開く',d:'今日やることの数と、今週どこまで進んだかがひと目でわかります。迷ったらホームに戻ればOK。',f:'happy',dur:7000,a:[
      [0,()=>trAim(trPick('.today','#p-home .top'))],
      [2600,()=>trAim(trPick('.weekline','.today'))],
      [4600,()=>trAim(trPick('#focus','#nextList','.today'))]]},
    {from:'home',k:'やること',t:'今日の課題を、上から順に',d:'終わったら右の丸をタップしてチェック。全部チェックできたら、その日はクリアです。',f:'wink',dur:8000,a:[
      ...trTabStep('todo'),
      [1800,()=>{const t=$$('#todoList .task:not(.done)').find(x=>trV(x))||$$('#todoList .task').find(x=>trV(x));TR.task=t;trAim(t||trPick('#todoList','#p-todo .top'),t?t.querySelector('.box'):null)}],
      [3600,()=>{trTap();const t=TR.task;if(t&&!t.classList.contains('done')){t.classList.add('done','tour-fake');const i=t.querySelector('input');if(i)i.checked=true}}]]},
    {from:'todo',k:more?'テスト':'記録',t:'小テストの点数と、合格までの道のり',d:'小テストの点数はここで入れます。80%に届かなかった範囲は、やることに復習として戻ってきます。',f:'think',dur:7500,a:[
      ...trTabStep('test'),
      [1800,()=>trAim(trPick('#qinReal','#segReal','#testEmpty','#road','#p-test .top'))],
      [4400,()=>trAim(trPick('#road','#qinReal','#p-test .top'))]]},
    {from:'test',k:'自習室',t:'Zoomの自習室で、いっしょに勉強',d:'「自習室に入る」を押すとZoomの自習室に入れます。入った時間は自動で記録されます。',f:'happy',dur:7500,a:[
      ...trTabStep('room'),
      [1800,()=>trAim(trPick('#roomCard','#p-room .top'),trPick('#roomBtn'))],
      [3800,trTap]]},
    {from:'room',k:'聞く',t:'わからない所は「聞く」から',d:'写真をとって送ると、先生に質問できます。どの画面でも、右上の「聞く」から。',f:'think',dur:7500,a:[
      [0,()=>trAim(askBtn())],[1000,trTap],[1250,()=>trLeave('ask')],
      [1800,()=>trAim(trPick('#askIn .pick','#p-ask .top'),trPick('#askIn .pk.main'))]]},
    {from:'ask',k:'過去問ポータル',t:'志望校の過去問対策は、ここから',d:'大学・学部ごとの過去問の解説と対策が、ポータルの中でそのまま開きます。ホームの「過去問ポータル」から。',f:'think',dur:6500,a:[
      [0,()=>trGo('home')],[150,()=>trAim(trPick('#kakoOpen'))],[1500,trTap],
      [1750,()=>{TR.f=null;$('#tourFin').classList.toggle('on',false);const b=trPick('#kakoOpen');if(b){TR.vw=1;TR.kp=trKpSave();b.click()}}],
      [2500,()=>trAim(trPick('#vwBody'),null)]]},
    {from:'home',k:'マイページ',t:'この使い方は、いつでも見直せます',d:'続けた記録・志望校・設定はマイページに。「このポータルの使い方」から、もう一度この案内が見られます。',f:'cheer',dur:6500,a:[
      ...(more?trTabStep('more'):[[0,()=>trGo('test')],[300,()=>trAim(trPick('#p-test .gear'))],[1000,trTap],[1250,()=>trLeave('more')]]),
      [1900,()=>trAim(trPick('#tutRow','#p-more .top'))],
      [3600,()=>{const e=trPick('#tutRow');if(e)trAim(e,null)}]]}
  ]}
/* 案内で開いた過去問ポータルが自分で書くメモ（kp.〜）は、閉じたあと元の中身に戻す（見ただけで何も変えない） */
function trKpSave(){const o={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf('kp.')===0)o[k]=localStorage.getItem(k)}}catch(e){}return o}
function trKpBack(o){if(!o)return;try{const ks=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf('kp.')===0)ks.push(k)}ks.forEach(k=>{if(!(k in o))localStorage.removeItem(k)});Object.keys(o).forEach(k=>localStorage.setItem(k,o[k]))}catch(e){}}
function trVwOff(){if(TR.vw){TR.vw=0;const v=$('#vw');if(v&&!v.hidden)closeVw();const o=TR.kp;TR.kp=null;trKpBack(o);setTimeout(()=>trKpBack(o),400)}}
function trStep(i){
  trVwOff();TR.i=Math.max(0,Math.min(TR.S.length-1,i));TR.el=0;TR.fired=0;TR.f=null;TR.h=null;trFakeOff();
  const S=TR.S[TR.i];trGo(S.from);$('#scr').scrollTop=0;$('#tourFin').classList.remove('on');
  $('#tourAv').innerHTML=charSVG(S.f||'happy');$('#tourK').textContent=(TR.i+1)+' / '+TR.S.length+'　'+S.k;$('#tourT').textContent=S.t;$('#tourD').textContent=S.d;
  const last=TR.i===TR.S.length-1;$('#tourNext').textContent=last?'はじめる':'次へ';$('#tourPrev').disabled=TR.i===0;
  const c=$('#tourCard');c.classList.remove('sw');void c.offsetWidth;c.classList.add('sw');
  $('#tourSeg').innerHTML=TR.S.map(()=>'<i><b></b></i>').join('')}
function trPlayIc(){if(!$('#tourPlay'))return;$('#tourPlay').innerHTML=TR.pause?'<svg class="fl" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>':'<svg class="fl" viewBox="0 0 24 24"><rect x="6.5" y="5.5" width="4" height="13" rx="1"/><rect x="13.5" y="5.5" width="4" height="13" rx="1"/></svg>';$('#tourPlay').setAttribute('aria-label',TR.pause?'再生':'一時停止')}
function trRect(e,box){if(!e)return null;const r=e.getBoundingClientRect();return{x:r.left-box.left,y:r.top-box.top,w:r.width,h:r.height}}
function trLoop(t){
  if(!TR.on)return;const dt=Math.min(64,t-(TR.last||t));TR.last=t;const S=TR.S[TR.i];
  if(!TR.pause){TR.el+=dt;while(TR.on&&TR.fired<S.a.length&&S.a[TR.fired][0]<=TR.el){const fn=S.a[TR.fired][1];TR.fired++;try{fn()}catch(e){}}
    if(TR.el>=S.dur)TR.el=S.dur}
  {const n=$('#tourNext'),rd=TR.fired>=S.a.length&&TR.el>=(S.a.length?S.a[S.a.length-1][0]:0)+900;if(n.classList.contains('rdy')!==rd)n.classList.toggle('rdy',rd)}
  const S2=TR.S[TR.i];$$('#tourSeg b').forEach((b,j)=>b.style.transform='scaleX('+(j<=TR.i?1:0)+')');
  const tour=$('#tour'),box=tour.getBoundingClientRect(),k=RM()?1:.2,ho=$('#tourHole');
  const hr=trRect(TR.h,box),P=6,tgt=hr?{x:hr.x-P,y:hr.y-P,w:hr.w+P*2,h:hr.h+P*2}:{x:box.width/2,y:box.height/2,w:0,h:0};
  if(!TR.hc)TR.hc=Object.assign({},tgt);else['x','y','w','h'].forEach(q=>TR.hc[q]+=(tgt[q]-TR.hc[q])*k);
  ho.style.transform='translate('+TR.hc.x+'px,'+TR.hc.y+'px)';ho.style.width=TR.hc.w+'px';ho.style.height=TR.hc.h+'px';
  const fr=trRect(TR.f,box);if(fr){const ft={x:fr.x+fr.w/2,y:fr.y+fr.h/2};if(!TR.fc)TR.fc={x:box.width*.7,y:box.height*.62};const m=RM()?1:.14;TR.fc.x+=(ft.x-TR.fc.x)*m;TR.fc.y+=(ft.y-TR.fc.y)*m;$('#tourFin').style.transform='translate('+TR.fc.x+'px,'+TR.fc.y+'px)'}
  const up=hr?(hr.y+hr.h/2>box.height*.5):false;if(up!==TR.up){TR.up=up;const c=$('#tourCard');c.classList.toggle('up',up);c.classList.remove('sw');void c.offsetWidth;c.classList.add('sw')}
  requestAnimationFrame(trLoop)}
function tourStart(){const o=$('#tour');if(!o)return;store.set('tut1',1);TR.S=tourSteps();TR.on=true;TR.pause=false;TR.hc=null;TR.fc=null;TR.up=null;TR.last=0;o.hidden=false;trPlayIc();trStep(0);$('#tourCard').focus({preventScroll:true});requestAnimationFrame(trLoop)}
function tourEnd(){if(!TR.on)return;TR.on=false;trFakeOff();trVwOff();$('#tour').hidden=true;$$('#tour .tour-rp').forEach(x=>x.remove());trGo('home');$('#scr').scrollTop=0}
$('#tourNext').onclick=e=>{e.stopPropagation();if(TR.i>=TR.S.length-1)tourEnd();else trStep(TR.i+1)};
$('#tourPrev').onclick=e=>{e.stopPropagation();trStep(TR.i-1)};
$('#tourX').onclick=e=>{e.stopPropagation();tourEnd()};
$('#tourCard').addEventListener('click',e=>e.stopPropagation());
$('#tour').addEventListener('keydown',e=>{if(e.key==='Escape')tourEnd();else if(e.key==='ArrowRight')$('#tourNext').click();else if(e.key==='ArrowLeft'&&TR.i)$('#tourPrev').click()});
window.thinkingDemo.tour=()=>tourStart();
function tutAuto(){if(FY.open||!tutOn()||store.get('tut1',0))return;const f=$('#fs');if(f&&!f.hidden)return;if(!$('#mr').hidden)return;openTut()}
if(tutOn())$('#tutRow').hidden=false;
setTimeout(tutAuto,1400);
applyBuddy();
if(!window.TP&&/[?&]fuyu=1/.test(location.search)){store.set('setup1',1);store.set('tut1',1)}   // 見本：?fuyu=1 は、はじめの設定と案内をとばして冬合宿を見せる
if(!store.get('setup1',0)&&TP.on('setup'))setTimeout(openFs,600);

$('#rkX').onclick=()=>closeRk();$('#lvCard').onclick=()=>openRk();renderLv();
$('#stkX').onclick=()=>closeStk();$('#stkHome').onclick=()=>openStk();$('#stkRec').onclick=()=>openStk();
{const _rs=renderStreak;renderStreak=function(){_rs();stkHomeUpd();if(!$('#stk').hidden)renderStk()}}

const skEase=t=>1-Math.pow(1-t,3),skIn=t=>t*t*t;
function skTween(ms,fn){return new Promise(r=>{if(RM()){fn(1);return r()}const s0=performance.now();(function f(n){const t=Math.min(1,(n-s0)/ms);fn(t);t<1?requestAnimationFrame(f):r()})(s0)})}
const skWait=ms=>new Promise(r=>setTimeout(r,RM()?0:ms));
let skPlaying=false;
async function playStk(demo){
  if(skPlaying)return;skPlaying=true;
  const {st,n,clear}=skNow(),to=demo?n+(clear?0:1):n,from=to-1,days=skDays(),ms=SK_MS.find(m=>m[0]===to);
  const c=$('#stkC');c.classList.remove('out');c.hidden=false;ovPush('stkc',()=>skClose(true));
  ['#stkBg','#stkCImg','#stkRoll','#stkT1','#stkT2','#stkGo'].forEach(q=>$(q).classList.remove('on'));
  $('#stkCImg').innerHTML=charFull('fire');$('#stkFrom').textContent=from;$('#stkTo').textContent=to;
  // 大きな数字は「何週続いたか」。その下に、何をしたから続いたのかを書く
  $('#stkT1').textContent=ms?to+'週連続。「'+ms[1]+'」のバッジ':to+'週連続でクリア';
  $('#stkT2').innerHTML=(demo&&!clear?'これは見本の演出です'+(st.total?'。今週はあと'+st.need+'個でクリア':''):'今週のやることを80%以上終えました（'+st.dn+' / '+st.total+'個）')+'<br>'+(to>=WEEK_BEST?'自己ベストを更新中':'自己ベストまで、あと'+(WEEK_BEST-to+1)+'週');
  $('#stkWk').innerHTML=days.map(d=>'<span>'+d.w+'</span>').join('')+days.map(()=>'<i>'+SK_CHK+'</i>').join('');
  const svg=$('#stkGooSvg'),neck=$('#sgNeck'),drop=$('#sgDrop'),flood=$('#sgFlood');svg.style.display='';[neck,drop,flood].forEach(e=>e.setAttribute('r',0));
  // 上から水滴が伸びて、ちぎれて落ちて、広がる
  await skTween(420,t=>{const e=skEase(t);neck.setAttribute('cy',6+e*40);neck.setAttribute('r',10+e*8);drop.setAttribute('cy',6+e*80);drop.setAttribute('r',8+e*16)});
  await skTween(380,t=>{const e=skIn(t);neck.setAttribute('cy',46-e*40);neck.setAttribute('r',18-e*14);drop.setAttribute('cy',86+e*244);drop.setAttribute('r',24-e*4)});
  await skTween(480,t=>{const e=skEase(t);drop.setAttribute('r',20*(1-e));flood.setAttribute('r',20+e*640)});
  $('#stkBg').classList.add('on');svg.style.display='none';
  $('#stkCImg').classList.add('on');skSparks();
  await skWait(260);$('#stkRoll').classList.add('on');
  await skWait(380);$('#stkT1').classList.add('on');$('#stkT2').classList.add('on');
  const cells=$$('#stkWk i');
  for(let i=0;i<cells.length;i++){await skWait(70);cells[i].classList.add('show');if(days[i].cl.includes('on')||days[i].cl.includes('part')){await skWait(40);cells[i].classList.add('ok')}}
  if(navigator.vibrate)try{navigator.vibrate(18)}catch(e){}
  await skWait(200);$('#stkGo').classList.add('on');skPlaying=false;
}
function skSparks(sel){
  if(RM())return;const cv=$(sel||'#stkCv'),r=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);cv.width=r.width*dpr;cv.height=r.height*dpr;const x=cv.getContext('2d');x.scale(dpr,dpr);
  const cx=r.width/2,cy=r.height*.34,P=[],cols=['#f2c94c','#ffffff','#ffe08a','#bcd0ff'];
  for(let i=0;i<46;i++){const a=Math.random()*Math.PI*2,sp=2.5+Math.random()*4.5;P.push({x:cx,y:cy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-2,r:1.5+Math.random()*2.5,c:cols[i%4],rot:Math.random()*6,sq:i%3===0})}
  const s0=performance.now();
  (function f(n){const t=(n-s0)/1000;x.clearRect(0,0,r.width,r.height);
    P.forEach(p=>{p.vx*=.97;p.vy=p.vy*.97+.14;p.x+=p.vx;p.y+=p.vy;x.globalAlpha=Math.max(0,1-t/1.4);x.fillStyle=p.c;
      if(p.sq){x.save();x.translate(p.x,p.y);x.rotate(p.rot+t*6);x.fillRect(-p.r,-p.r*.5,p.r*2,p.r);x.restore()}else{x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fill()}});
    if(t<1.4)requestAnimationFrame(f);else x.clearRect(0,0,r.width,r.height)})(s0);
}
/* レベルアップ：輪が満ちる → 数字がひとつ上がる → 火花 → 称号 */
async function playLv(from){
  if(skPlaying)return;skPlaying=true;
  const to=from+1,c=$('#lvU'),nt=LV_T.find(t=>t[0]===to),nx=LV_T.find(t=>t[0]>to);
  c.classList.remove('out');c.hidden=false;ovPush('lvu',()=>lvClose(true));
  ['#lvBg','#lvT1','#lvF','#lvRoll','#lvCh','#lvTi','#lvT2','#lvGo'].forEach(q=>$(q).classList.remove('on'));
  $('#lvF').innerHTML='Lv'+from+' → <b>Lv'+to+'</b>';$('#lvFrom').textContent=from;$('#lvTo').textContent=to;
  $('#lvCh').innerHTML=charSVG('happy');
  $('#lvTi').innerHTML=nt?'<small>新しい称号</small>「'+esc(nt[1])+'」':'称号「'+esc(titleOf(to))+'」';
  $('#lvT2').innerHTML='次の Lv'+(to+1)+' まで <span class="num">'+nf(xpAt(to+1)-ME.total)+'</span> XP'+(nx&&!nt?'・次の称号は Lv'+nx[0]:'');
  requestAnimationFrame(()=>$('#lvBg').classList.add('on'));
  await skWait(200);$('#lvT1').classList.add('on');$('#lvF').classList.add('on');
  await skWait(450);$('#lvRoll').classList.add('on');
  await skWait(380);skSparks('#lvCv');if(navigator.vibrate)try{navigator.vibrate(18)}catch(e){}
  $('#lvCh').classList.add('on');
  await skWait(320);$('#lvTi').classList.add('on');$('#lvT2').classList.add('on');
  await skWait(350);$('#lvGo').classList.add('on');skPlaying=false;
}
function lvClose(fromBack){const c=$('#lvU');if(c.hidden)return;c.classList.add('out');setTimeout(()=>{c.hidden=true;c.classList.remove('out')},RM()?0:300);if(!fromBack)ovPop('lvu')}
$('#lvGo').onclick=()=>lvClose(false);
window.thinkingDemo.lv=()=>playLv(lvOf(ME.total));
function skClose(fromBack){const c=$('#stkC');if(c.hidden)return;c.classList.add('out');setTimeout(()=>{c.hidden=true;c.classList.remove('out')},RM()?0:300);if(!fromBack)ovPop('stkc')}
$('#stkGo').onclick=()=>skClose(false);

renderHist();renderStreak();
if(window.TP&&TP.real&&TP.member==='room')roomOnly();
};
