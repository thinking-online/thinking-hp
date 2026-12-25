// 保存の共通部分。画面からは KK.changed(S) だけを呼ぶ。変わった行だけを backend に送る。
// 送れなかった分は、この端末に控えを残し、通信が戻ったら送り直す。
// backend が持つ関数: me / loadData / loadStudent / loadAll / saveProfile / upsert / remove / saveSettings（store.supabase.js を参照）
const KK=(()=>{
  let B=null,me=null,S=null,base=null,timer=0,busy=null,again=false,retry=0;const J=JSON.stringify;
  const key=()=>'kakomon-pending:'+me.id;
  const show=(t,k='')=>{const e=document.getElementById('st');if(e){e.textContent=t;e.dataset.k=k}};
  const snap=()=>{const s=me.id,rows={};for(const r of S.recs)if(r.s===s)rows[r.id]=PK.pack(r,'final');for(const d of S.drafts[s]||[])rows[d.did]=PK.pack(d,'draft');
    return{profile:{wishes:S.wish[s]||[],eiken:S.ek[s]||[],templates:S.tpl},rows}};
  const diff=(a,b)=>({profile:J(a.profile)===J(b.profile)?null:b.profile,up:Object.values(b.rows).filter(r=>J(a.rows[r.id])!==J(r)),del:Object.keys(a.rows).filter(i=>!b.rows[i]).map(Number)});
  const none=d=>!d.profile&&!d.up.length&&!d.del.length;
  const keep=d=>{try{none(d)?localStorage.removeItem(key()):localStorage.setItem(key(),J(d))}catch(e){}};
  const left=()=>{try{return JSON.parse(localStorage.getItem(key()))}catch(e){return null}};
  const put=p=>{const s=me.id;S.wish[s]=PK.wishes(p.wishes);S.ek[s]=PK.eiken(p.eiken);S.tpl=PK.tpl(p.templates)};
  const addRow=(row,s)=>{const r=PK.unpack(row,s,S.cfg);if(row.status==='draft')(S.drafts[s]??=[]).push(r);else S.recs.push(r)};
  async function run(){
    clearTimeout(timer);if(me?.view)return;if(busy){again=true;return busy}   // view：先生が生徒の画面を見ている時。何も送らず、控えも残さない
    busy=(async()=>{do{again=false;
      if(me.role==='staff'){const c=J(S.cfg);if(c!==base.cfg){await B.saveSettings(S.cfg);base.cfg=c}continue}
      const now=snap(),d=diff(base,now);if(none(d)){keep(d);continue}show('保存しています…');
      // 順番が大事：先に書いてから消す（途中で切れても、入力が消えない）
      if(d.profile){await B.saveProfile(me.id,d.profile);base.profile=JSON.parse(J(d.profile))}
      if(d.up.length){await B.upsert(me.id,d.up);for(const r of d.up)base.rows[r.id]=JSON.parse(J(r))}
      if(d.del.length){await B.remove(me.id,d.del);for(const i of d.del)delete base.rows[i]}
      keep(diff(base,snap()));show('保存しました','ok')}while(again)})();
    try{await busy;retry=0}catch(e){console.error('[過去問カルテ] 保存できませんでした',e);show(me.role==='staff'?'保存できませんでした':'未送信：この端末に控えがあります','ng');clearTimeout(timer);timer=setTimeout(()=>{busy=null;run()},Math.min(60000,3000*2**retry++))}finally{busy=null}}
  return{
    changed(){if(!base||me.view)return;if(me.role!=='staff')keep(diff(base,snap()));clearTimeout(timer);timer=setTimeout(run,700)},
    flush:run,
    // 最初の読み込み。S を埋めて、役割を返す
    async open(backend,state){B=backend;S=state;me=await B.me();if(!me)return null;me.id=String(me.id??'');S.role=me.role;S.who=me.id;
      if(me.role==='staff'){const a=await B.loadAll();S.cfg=PK.cfg(a.settings);for(const p of a.students){const s=String(p.student_id);S.wish[s]=PK.wishes(p.wishes);S.ek[s]=PK.eiken(p.eiken);if(p.name)S.names[s]=PK.str(p.name);if(p.exam)(S.exam??={})[s]=PK.str(p.exam)}for(const r of a.rows){const s=String(r.student_id);S.wish[s]??=[];if(r.status==='final')addRow(r,s)}base={cfg:J(S.cfg)}}
      else{if(!me.id)return null;const a=await B.loadStudent(me.id);S.cfg=PK.cfg(a.settings);if(me.name)S.names[me.id]=PK.str(me.name);S.drafts[me.id]=[];const rows={};for(const r of a.rows)rows[r.id]=r;let prof=a.profile||{};
        // 画面の土台はサーバーの内容。前回送れなかった分があれば、その上に重ねる
        put(prof);for(const r of Object.values(rows))addRow(r,me.id);base=JSON.parse(J(snap()));
        const q=me.view?null:left();if(q&&Array.isArray(q.up)){for(const i of q.del||[])delete rows[i];for(const r of q.up)rows[r.id]=r;S.recs=[];S.drafts[me.id]=[];if(q.profile)prof=q.profile;put(prof);for(const r of Object.values(rows))addRow(r,me.id)}
      }
      addEventListener('online',()=>run());addEventListener('pagehide',()=>run());document.addEventListener('visibilitychange',()=>{if(document.hidden)run()});
      return me}
  }})();
