// 記録の保存形式。「正答数（answers）」と「問題数・配点（layout）」を分ける。
// 大学データに登録のある問題数・配点は、読み込むたびに data.js の今の値を使う（data.js を直すと過去の記録にも反映される）。
// 科目の入れ方 m: q=大問ごとの正答数 / s=大問ごとの得点 / p=合計点（前の記録と、英検の換算点） / e=英検
// 生徒が自分で直した問題数・配点だけは、layout に残した値を使う。
const ptOf=(u,f)=>{const e=EX(u,f),r=e?.pt?.find(x=>sq(u).includes(x[0]));return r?r[1].split(' ').map(x=>{const m=x.match(/^(.*?)(\d+)$/);return[m[1],+m[2]]}):null};
const PK=(()=>{
  const num=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
  const str=v=>String(v??'').replace(/[<>&"'`\\]/g,'').slice(0,200);   // 画面に出す文字列。他人の画面で動くタグを入れさせない
  const day=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'2000-01-01';
  const arr=v=>Array.isArray(v)?v:[],obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
  const clean=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined));
  const defP=(u,f,n)=>{const P=ptOf(u,f);if(!P)return null;return(P.find(x=>x[0]===n)||P.find(x=>x[0]==='*'))?.[1]??null};
  const rowsL=x=>arr(x.rows).map(q=>q.o?[q.n??null,q.w??null,q.t||'k',q.o]:[q.n??null,q.w??null,q.t||'k'])   // 4つ目は、選択問題から解く題数（共通テスト）;
  const meta=x=>clean({tp:x.tp||undefined,one:x.one?1:undefined,ekm:x.ekm?1:undefined,chk:x.chk?1:undefined,nw:x.nw||undefined});
  const cnt=x=>({c:arr(x.rows).map(q=>q.c??null),cw:arr(x.rows).some(q=>q.cw!=null)?x.rows.map(q=>q.cw??null):undefined});
  // 登録のある大問は今のデータの問題数、ないものは保存した問題数。大問の数が変わっていたら、保存した方を使い「要確認」を付ける
  const rowsU=(u,f,y,n,a,l)=>{const c=arr(a.c),cw=arr(a.cw),e=l.tp===1?pre(u,f,y,n):null,fill=(q,i)=>{const z={...q,c:num(c[i])};if(cw.length)z.cw=num(cw[i]);return z};
    if(e&&e.rows.length===c.length)return{rows:e.rows.map(fill),chk:e.chk,nw:e.nw,one:e.one,tp:1};
    return{rows:arr(l.rows).map((q,i)=>fill({n:num(q[0]),w:num(q[1]),t:['k','r','w','e'].includes(q[2])?q[2]:'k',...([1,2,3].includes(q[3])?{o:q[3]}:{})},i)),chk:l.tp===1?1:l.chk?1:0,nw:num(l.nw)||0,one:!!l.one,tp:[0,1,2].includes(l.tp)?l.tp:0}};
  const nums=o=>Object.fromEntries(Object.entries(obj(o)).map(([k,v])=>[str(k),num(v)]).filter(x=>x[1]!=null));
  return{
    num,str,
    pack(r,status){
      const answers=clean({ch:r.ch,q:r.q,v:r.v,bx:r.bx&&Object.keys(r.bx).length?r.bx:undefined,rec:status==='draft'?r.id:undefined,og:r.og,mv:r.mv}),layout={};
      if(r.sub){answers.sub=r.sub.map(x=>clean({n:x.n,m:x.m,got:x.got??undefined,...(x.rows?.length?cnt(x):{})}));
        layout.sub=r.sub.map(x=>clean({p:x.p,pf:x.p!==defP(r.u,r.f,x.n)?1:undefined,rows:x.rows?.length?rowsL(x):undefined,...meta(x)}))}
      if(r.vr){answers.vr={};layout.vr={};for(const k in r.vr){const e=r.vr[k];if(!e){answers.vr[k]=null;continue}answers.vr[k]=clean({m:e.m,pv:e.pv??undefined,...cnt(e)});layout.vr[k]={rows:rowsL(e),...meta(e)}}}
      return{id:status==='draft'?r.did:r.id,status,univ:r.u,form:r.f||'',year:+r.y,solved_on:r.d,answers,layout}},
    unpack(row,s,cfg=CFG0){
      const a=obj(row.answers),l=obj(row.layout),u=str(row.univ),f=str(row.form),y=+row.year||2026,r={s,u,f,y,d:day(row.solved_on)};
      if(row.status==='draft'){r.did=+row.id;if(num(a.rec)!=null)r.id=a.rec}else r.id=+row.id;
      if(a.ch)r.ch=str(a.ch);if(a.og)r.og=str(a.og);if(a.mv)r.mv=1;if(a.q)r.q=nums(a.q);if(a.v)r.v=nums(a.v);if(a.bx)r.bx=nums(a.bx);
      if(a.sub){const L=arr(l.sub);r.sub=arr(a.sub).map((x,i)=>{const k=obj(L[i]),n=str(x.n),dp=defP(u,f,n),z={n,p:k.pf||dp==null?num(k.p):dp,m:['p','q','e','s'].includes(x.m)?x.m:'p',got:num(x.got)};if(k.ekm)z.ekm=1;
        if(z.m==='e'||!x.c)return{...z,rows:[],...(k.tp!=null?{tp:[0,1,2].includes(k.tp)?k.tp:0}:{})};return{...z,...rowsU(u,f,y,n,x,k)}})}
      if(a.vr&&isD(u,f,y)){r.vr={};for(const t of spec(u,f,y).s){const x=a.vr[t.k];if(x===undefined)continue;if(!x){r.vr[t.k]=null;continue}const n=t.o?r.ch:t.n;r.vr[t.k]={...rowsU(u,f,y,n,x,obj(obj(l.vr)[t.k])),p:t.p,m:['q','s'].includes(x.m)?x.m:'p',n,got:null};if(num(x.pv)!=null)r.vr[t.k].pv=x.pv}
        // 大問ごとに入れた科目の点は、今の問題数で計算し直す
        for(const t of spec(u,f,y).s){const e=r.vr[t.k];if(e&&e.m!=='p'){const z=subS(e,cfg);r.v??={};r.v[t.k]=z.ok?r1(z.rate*e.p):null}}}
      return r},
    eiken:v=>arr(v).filter(x=>x&&Object.hasOwn(LV,x.lv)).map(x=>({id:num(x.id)??0,lv:x.lv,ok:!!x.ok,c:num(x.c),r:num(x.r),l:num(x.l),w:num(x.w),s:num(x.s)})),
    wishes:v=>arr(v).slice(0,5).map(str),
    tpl:v=>Object.fromEntries(Object.entries(obj(v)).slice(-300).map(([k,t])=>[str(k),{p:num(t?.p),...(t?.m==='s'?{m:'s'}:{}),rows:arr(t?.rows).map(q=>({n:num(q.n),t:['k','r','w'].includes(q.t)?q.t:'k',w:num(q.w)}))}])),
    cfg(v){const o=obj(v),w=obj(o.w),c=JSON.parse(JSON.stringify(CFG0));for(const k in c.w)if(w[k]>=.5&&w[k]<=10)c.w[k]=+w[k];const t={...c};for(const k of['lo','hi','coef','bd'])if(num(o[k])!=null)t[k]=o[k];return t.lo<t.hi&&t.coef>0&&t.bd>0&&t.bd<100?t:c}
  }})();
