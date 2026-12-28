/*
  学部ごとの、推測できないアドレス（/uni-番号）。2026/12/28（塾長）。サーバーは netlify/lib/uni.mjs
  ・/uni-番号 → /app/ippan/?u=番号 → ログイン（スタッフ用のリンクを開いた端末は、そのまま）→ 見られる人だけ、学部のホーム（gakubu.js）へ。アドレス欄は /uni-番号 のまま
  ・家勉部のホームから学部を開いた時も、アドレス欄を番号にする（at）。学部を出たら元にもどす（off）
  ・スタッフの一覧：/app/ippan/?uni=staff（番号・学部・できあがり具合・アドレスのコピー）。見本 ?pv=unik
  ★ 番号と学部の対応を、このファイルや見本に書かない
*/
(function () {
  'use strict';
  var map = null, now = '';
  function X() { return window.IPB; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function put(code) { now = code; var set = function () { if (now === code) try { history.replaceState(history.state, '', '/uni-' + code); document.title = 'THINKING'; } catch (e) {} };
    if (X().look || !X().liffReady) return set(); Promise.race([X().liffReady().catch(function () {}), new Promise(function (r) { setTimeout(r, 4000); })]).then(set); }   // LINE の準備は、もとのアドレスのうちに済ませる
  function off() { if (!now) return; now = ''; try { history.replaceState(history.state, '', '/app/ippan/'); } catch (e) {} }
  /* 見られない人：学部の名前は出さない。LINE が家勉部とつながっていない塾生が迷わないよう、塾生ポータルへの入口を出す（この時だけ） */
  function kime() {
    X().fail('このページは開けません', '見られる人が決まっているページです。申し込んだ時の LINE で開いているか、確かめてください');
    var b = document.getElementById('erRetry'); if (!b || document.getElementById('erJuku')) return;
    b.insertAdjacentHTML('beforebegin', '<div id="erJuku" class="ip-errj"><p>塾生の人は、塾生ポータルの<span class="t-nw">「講座」</span>から<span class="t-nw">見られます</span></p><a class="t-btn" href="/app/">塾生ポータルをひらく</a></div>'); b.classList.add('ghost');
  }
  function no(code) { return code === 'not_found' ? X().fail('ページが見つかりません', 'アドレスを、もう一度確かめてください') : code === 'not_paid' ? kime() : X().fail('うまく開けませんでした', '通信を確かめて、もう一度開いてください'); }
  function go(id, code) { if (window.Kouza && Kouza.jukuOpen) Kouza.jukuOpen((X().st && X().st.me || {}).kouza); if (window.KouzaRoom && KouzaRoom.open(id)) put(code); else no('not_paid'); }
  function open(code) { X().api('uni', { code: code }).then(function (r) { go(r.uni.id, code); }, function (e) { no(e.message); }); }   // ログインした人
  function staff(code) {   // スタッフ用のリンクを開いた端末。合いことばが古い時は、ふつうのログインへ
    X().look('uni', { code: code }).then(function (r) { go(r.uni.id, code); }, function (e) { if (e.message === 'bad_staff_key') location.replace('/app/ippan/?u=' + code + '&nosk=1'); else no(e.message); });
  }
  function at(id) {   // 学部のホームを開いた時：番号が分かれば、アドレス欄を番号に
    if (X().PV && !X().look || now || (window.Juku && Juku.on)) return;   // 塾生ポータルの枠の中では変えない
    (map ? Promise.resolve(map) : (X().look ? X().look('uni_mine') : X().api('uni_mine')).then(function (r) { return (map = r.uni || {}); })).then(function (m) { if (m[id] && document.querySelector('#s-room.on')) put(m[id]); }, function () {});
  }

  /* ---------- スタッフの一覧 ---------- */
  function kanri() {
    var s = document.getElementById('s-unik'); if (!s) { s = document.createElement('div'); s.className = 't-wrap ip-scr nn'; s.id = 's-unik'; document.body.insertBefore(s, document.getElementById('tabbar')); }
    s.innerHTML = '<div class="t-empty" role="status" style="padding-top:35vh"><b>開いています</b></div>'; X().go('unik');
    (X().PV === 'unik' ? Promise.resolve({ list: [{ name: '見本大学 見本学部', code: 'mihonabc', vols: 9, done: 9, rooms: 8, open: 8, kaisetsu: 5 }, { name: '見本大学 とても長い名前のコミュニケーション学部', code: 'mihondef', vols: 8, done: 3, rooms: 3, open: 0, kaisetsu: 5 }, { name: '見本大学 全学部日程（文系）', code: '', vols: 9, done: 0, rooms: 0, open: 0, kaisetsu: 0 }] }) : X().look('uni_list')).then(function (r) {
      var L = r.list, full = L.filter(function (x) { return x.done >= x.vols; }).length;
      s.innerHTML = '<header class="t-band nn-band"><button type="button" class="nn-x" data-x>確認ページへもどる</button><h1>学部のページ</h1><p class="nn-k">全部の巻ができた学部</p><div class="nn-n"><span class="big"><b>' + full + '</b><span>/ ' + L.length + '</span></span><p><span class="t-nw">アドレスは、ほかの人に</span><br><span class="t-nw">見せないでください</span></p></div></header><div style="height:14px"></div>' + L.map(function (x) {
        return '<article class="nn-c ki-k"><div class="nn-h"><h2>' + esc(x.name) + '</h2><span class="t-badge ' + (x.done >= x.vols ? 'good' : x.done ? 'warn' : '') + '">' + (x.done >= x.vols ? '全部できた' : x.done ? 'とちゅう' : 'これから') + '</span></div><dl class="nn-v"><div><dt>できた巻</dt><dd>' + x.done + ' / ' + x.vols + '冊</dd></div><div><dt>開く印の入った部屋</dt><dd>' + x.open + ' / ' + x.rooms + 'つ</dd></div><div><dt>徹底解説</dt><dd>' + x.kaisetsu + '冊</dd></div></dl>' +
          (x.code ? '<div class="nn-b"><a class="t-btn see" href="/uni-' + esc(x.code) + '">学部のページを開く</a><button type="button" class="t-btn ghost see" data-c="' + esc(x.code) + '">アドレスをコピー</button></div>' : '<p class="ki-e">番号がまだありません</p>') + '</article>'; }).join('');
      s.querySelector('[data-x]').onclick = function () { location.href = '/app/ui/kakunin.html'; };
      s.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { navigator.clipboard.writeText('https://thinking-online.com/uni-' + b.dataset.c).then(function () { X().toast('コピーしました'); }, function () { X().toast('コピーできませんでした'); }); }; });
    }, function (e) { s.innerHTML = '<div class="t-empty" style="padding-top:28vh"><b>' + (e.message === 'bad_staff_key' ? '運営だけが見られる画面です' : 'うまく開けませんでした') + '</b><p>スタッフ用のリンクを開いた端末で見られます。</p></div>'; });
  }
  window.Uni = { open: open, staff: staff, at: at, off: off, kanri: kanri };
})();
