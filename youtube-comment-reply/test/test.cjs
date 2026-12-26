const vm=require('vm'),fs=require('fs'),A=require('assert');
const OUR='OUR_CHANNEL';
function env(rows,o={}){
  const g=[[],['g'],[],[],[],['','','','','OK','送り方','動画','','届いた日','送った日','コメントID','動画ID','','送信の記録','']].map(r=>Array.from({length:15},(_,i)=>r[i]??''));
  rows.forEach(r=>g.push(r));
  const rng=(r,c,h=1,w=1)=>({getValues:()=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>(g[r-1+i]||[])[c-1+j]??'')),setValue:v=>{g[r-1][c-1]=v},setValues:v=>v.forEach((x,i)=>x.forEach((y,j)=>g[r-1+i][c-1+j]=y)),copyTo(){}});
  const sh={getLastRow:()=>g.length,getRange:rng,insertRowsBefore:(r,n)=>g.splice(r-1,0,...Array.from({length:n},()=>Array(15).fill(''))),setRowHeights(){}};
  const sent=[],props={},trig=[];
  const T=o.threads||{};
  const mk=t=>({id:t.id,snippet:{videoId:'vid',totalReplyCount:(t.rep||[]).length,topLevelComment:cm(t.id,t.top)},replies:{comments:(t.rep||[]).slice(-5).map((x,i)=>cm(t.id+'.'+i,x))}});
  const cm=(id,[a,txt,at])=>({id,snippet:{authorChannelId:{value:a},textDisplay:txt,publishedAt:new Date(at).toISOString()}});
  const ctx={console:{log(){}},Date:o.Date||Date,Utilities:{formatDate:()=>'d'},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>props[k]=v})},
   LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},ScriptApp:{getProjectTriggers:()=>trig.slice(),deleteTrigger:t=>trig.splice(trig.indexOf(t),1),newTrigger:f=>{const b={f};for(const k of['timeBased','everyDays','atHour','inTimezone','everyMinutes'])b[k]=()=>b;b.create=()=>trig.push(b);return b}},
   SpreadsheetApp:{openById:()=>({getSheetByName:()=>sh}),flush(){},CopyPasteType:{}},
   YouTube:{Channels:{list:()=>({items:[{id:o.me||OUR,snippet:{title:'x'}}]})},Videos:{list:()=>({items:[{id:'vid',snippet:{title:'コレできてたら天才。明治商、マジで差がつく #大学受験'}}]})},
    Comments:{insert:(b)=>{if(o.fail)throw new Error('timeout');sent.push(b.snippet);(T[b.snippet.parentId].rep??=[]).push([OUR,b.snippet.textOriginal,Date.now()]);return{id:'new'}},list:(p,q)=>({items:(T[q.parentId].rep||[]).map((x,i)=>cm(q.parentId+'.'+i,x))})},
    CommentThreads:{list:(p,q)=>({items:q.id?(T[q.id]?[mk(T[q.id])]:[]):Object.values(T).map(mk)})}}};
  vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/../gas/Code.gs','utf8').replace('__CHANNEL_ID__',OUR),ctx);return{ctx,g,sent,trig,T};}
const now=Date.now(),h=3600e3;
const row=(id,x={})=>{const r=Array(15).fill('');r[1]='c';r[2]=x.t??'返信です';r[4]=x.ok??true;r[5]=x.way??'確認してから';r[8]=new Date();r[9]=x.sent??'';r[10]=id;r[11]='vid';r[13]=x.log??'';return r};
const th=(id,rep)=>({[id]:{id,top:['V','質問？',now-5*h],rep}});
let n=0;const t=(name,f)=>{f();n++;console.log('ok',name)};
t('OKなしは送らない',()=>{const e=env([row('a',{ok:false})],{threads:th('a')});e.ctx.B_1件だけ送る();A.equal(e.sent.length,0)});
t('人が返す・返さないは、チェックがあっても送らない',()=>{const e=env([row('a',{way:'人が返す'}),row('b',{way:'返さない'})],{threads:{...th('a'),...th('b')}});e.ctx.B_1件だけ送る();A.equal(e.sent.length,0)});
t('1件だけ',()=>{const e=env([row('a'),row('b')],{threads:{...th('a'),...th('b')}});e.ctx.B_1件だけ送る();A.equal(e.sent.length,1);A.equal(e.sent[0].textOriginal,'返信です');A.ok(e.g[6][9]);A.match(e.g[6][13],/^送信済み new/);e.ctx.B_1件だけ送る();e.ctx.B_1件だけ送る();A.equal(e.sent.length,2)});
t('自動は1回目は受付だけ・10分後に送る・外せば止まる',()=>{const e=env([row('a')],{threads:th('a')});e.ctx.autoSend();e.ctx.autoSend();A.equal(e.sent.length,0);const m=e.g[6][13].match(/^受付 (\d+) (\S+)/);e.g[6][13]='受付 '+(m[1]-11*60e3)+' '+m[2];e.g[6][4]=false;e.ctx.autoSend();A.equal(e.sent.length,0);e.g[6][4]=true;e.g[6][2]='直した文';e.ctx.autoSend();A.equal(e.sent.length,0);const k=e.g[6][13].match(/^受付 (\d+) (\S+)/);e.g[6][13]='受付 '+(k[1]-11*60e3)+' '+k[2];e.ctx.autoSend();A.equal(e.sent[0].textOriginal,'直した文')});
t('別のチャンネルなら送らない・始めない',()=>{const e=env([row('a')],{threads:th('a'),me:'OTHER'});A.throws(()=>e.ctx.B_1件だけ送る());A.throws(()=>e.ctx.A_はじめの確認());A.throws(()=>e.ctx.C_自動を始める());A.equal(e.sent.length,0);A.equal(e.trig.length,0)});
t('失敗したら止まり、送り直さない',()=>{const e=env([row('a')],{threads:th('a'),fail:1});e.ctx.B_1件だけ送る();A.match(e.g[6][13],/^止めた/);e.ctx.B_1件だけ送る();A.equal(e.g[6][9],'')});
t('途中で切れた行：届いていれば済み、なければ止める',()=>{let e=env([row('a',{log:'送信中 1'})],{threads:th('a',[[OUR,'返信です',now]])});e.ctx.B_1件だけ送る();A.ok(e.g[6][9]);A.equal(e.sent.length,0);e=env([row('a',{log:'送信中 1'})],{threads:th('a')});e.ctx.B_1件だけ送る();A.match(e.g[6][13],/^止めた/);A.equal(e.sent.length,0)});
t('スタッフが先に返していたら送らない',()=>{const e=env([row('a')],{threads:th('a',[[OUR,'別の返信',now-h]])});e.ctx.B_1件だけ送る();A.equal(e.sent.length,0);A.match(e.g[6][13],/もう返信がある/)});
t('再質問には送る',()=>{const e=env([row('a')],{threads:th('a',[[OUR,'x',now-2*h],['V','もう1つ？',now-h]])});e.ctx.B_1件だけ送る();A.equal(e.sent.length,1)});
t('空・よそのリンク・目印は止める',()=>{for(const s of['','見て https://evil.example/','［URL：x］','https://note.com/king_of_juken.evil.com/']){const e=env([row('a',{t:s})],{threads:th('a')});e.ctx.B_1件だけ送る();A.equal(e.sent.length,0,s);A.match(e.g[6][13],/^止めた/)}});
t('集める：未返信・再質問だけ、苦情は人が返す、数式にならない、二重に入れない',()=>{const T={...th('old'),...th('n1'),...th('ans',[[OUR,'x',now-h]]),...th('re',[[OUR,'x',now-2*h],['V','ではこれは？',now-h]]),...th('tk',[[OUR,'x',now-2*h],['V','ありがとうございます！',now-h]]),k:{id:'k',top:['V','買ったのに抜けてました',now-h]},f:{id:'f',top:['V','=IMPORTXML("x")',now-h]},z:{id:'z',top:['V','古い',now-40*24*h]}};const e=env([row('old',{ok:false})],{threads:T});e.ctx.autoCollect();const ids=e.g.slice(6).map(r=>r[10]).sort();A.deepEqual(ids,['f','k','n1','old','re']);const by=i=>e.g.find(r=>r[10]===i);A.equal(by('k')[5],'人が返す');A.match(by('f')[1],/^'=/);A.match(by('re')[1],/再質問/);A.equal(by('n1')[4],false);A.equal(by('n1')[6],'明治商、マジで差がつく');const L=e.g.length;e.ctx.autoCollect();A.equal(e.g.length,L)});
t('終わった行のあとの再質問は、新しい行になる',()=>{const r=row('a',{sent:new Date()});r[14]='a';const e=env([r],{threads:th('a',[[OUR,'x',now-2*h],['V','さらに？',now-h]])});e.ctx.autoCollect();A.equal(e.g.length,8)});
t('列がずれたら止まる',()=>{const e=env([row('a')],{threads:th('a')});e.g[5][9]='別';A.throws(()=>e.ctx.B_1件だけ送る());A.equal(e.sent.length,0)});
t('始める・止める',()=>{const e=env([row('a')],{threads:th('a')});e.ctx.C_自動を始める();e.ctx.C_自動を始める();A.equal(e.trig.length,2);e.ctx.D_自動を止める();A.equal(e.trig.length,0);A.match(e.g[1][0],/停止中/)});
console.log(n,'個すべて通過');
