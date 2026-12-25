// 起動。ログインの確認 → 大学データの受け取り → 画面の読み込み、の順に進む。
// 大学データは、ログインを確かめた人にだけデータベースから渡す。公開される場所に data.js を置かない。
const KakomonBoot=async(makeBackend,C={},base='')=>{
  const v=(document.currentScript?.src||document.querySelector('script[src*="boot.js"]')?.src||'').split('?')[1],el=document.getElementById('sc');
  const show=(t,p,label,go)=>{el.textContent='';const c=document.createElement('div');c.className='card';const b=document.createElement('b');b.textContent=t;c.append(b);for(const x of[].concat(p)){const e=document.createElement('p');e.className='sub';e.style.marginTop='6px';e.textContent=x;c.append(e)}if(label){const a=document.createElement('button');a.className='btn';a.style.marginTop='12px';a.textContent=label;a.onclick=go;c.append(a)}el.append(c);return c};
  const load=f=>new Promise((o,x)=>{const s=document.createElement('script');s.src=base+f+(v?'?'+v:'');s.onload=o;s.onerror=()=>x(Error('読み込めません '+f));document.head.append(s)});
  el.innerHTML='<p class="msg" role="status">読み込んでいます…</p>';
  try{
    const backend=makeBackend(),me=await backend.me();
    if(!me)return show('ログインが必要です','ポータルにログインしてから、もう一度開いてください。','ログインへ',()=>location.href=C.loginUrl||'/');
    if(me.role==='unlinked'){const c=show('はじめに、本人の確認が必要です',me.code?['LINEと塾の番号が、まだつながっていません。','下の確認コードを、いつものLINEでスタッフに送ってください。つながると、過去問カルテが使えます。']:'LINEと塾の番号が、まだつながっていません。いつものLINEでスタッフに連絡してください。','もう一度開く',()=>location.reload());
      if(me.code){const d=document.createElement('p');d.id='code';d.textContent=me.code;d.style.cssText='font-size:30px;font-weight:700;letter-spacing:.15em;text-align:center;margin:14px 0 2px;user-select:all';c.insertBefore(d,c.lastChild)}return}
    const data=await backend.loadData();if(!data)throw Error('大学データがありません（04_data.sql が未実行）');
    globalThis.DB=data;for(const f of['core.js','pack.js','store.js','karte.js','app.js'])await load(f);
    let once=me;const inner=backend.me;backend.me=async()=>{const m=once;once=null;return m||inner.call(backend)};
    await KakomonStart(backend,C);
  }catch(e){console.error('[過去問カルテ] 読み込めませんでした',e);show('読み込めませんでした','通信を確かめて、もう一度開いてください。','もう一度読み込む',()=>location.reload())}
};
