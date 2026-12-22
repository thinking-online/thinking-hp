/*
 * ポータルの中だけで読む本（冬休みテキスト。塾長 2026/12/22：リンクが広まらないように、ポータルでしか見られない形に）
 * - 開き方：data-yomu="本の名前" の付いたボタンを押す（待ち画面の machi.js・本棚の bookCard）。Yomu.open(本, ページ) でも開く
 * - ページは絵。受け口（op yomu）が、合宿に申し込んだ人にだけ30分のリンクを渡す。切れたら、ここで取り直す
 * - めくる：横に送る・両はしを押す・下のつまみ。字を大きくする時は、右上の「大きく」
 * - 紙をめくる形（塾長 2026/12/23）：めくる部品は kouza/mekuri.js（電子パンフレットと同じ物）。押した時に読みこみ、読めない時は前の「横に送る形」で開く。本番で出すかは MEKURU
 * - 前に読んだ所は、その端末に残す（ip_yomu）
 */
(function () {
  'use strict';
  // MEKURU … 本番でも、紙をめくる形で開くか。塾長が見て「出して」と言ったら true にする（それまで本番では ?mekuri=1 の時だけ）
  var MEKURU = false, D = '/app/ippan/kouza/mekuri';
  function mekuru() { var q = /[?&]mekuri=([01])/.exec(location.search); return !!window.PointerEvent && (q ? q[1] === '1' : MEKURU || !/(^|\.)thinking-online\.com$/.test(location.hostname)); }
  var KEY = 'ip_yomu', B = { 'fuyu-text-2026': { name: '冬休みテキスト2026', n: 112, toc: 12,
    ch: [[1, '表紙'], [3, 'はじめに'], [11, 'この冬の自分に、宣言する'], [14, '第一章　冬休みの、鬼の鉄則7'], [34, '第二章　長時間勉強する方法'], [52, '第三章　冬にやるべき勉強法5'], [72, '第四章　全国対抗！ 追い込み合宿'], [86, '第五章　15日間の記録'], [105, 'おわりに']],
    // ページの中の押せる所：[ページ, 上%, 高さ%, 行き先のページ（0 は閉じてポータルへ）]
    hot: [[12, 5.2, 18, 14], [12, 23.2, 18, 34], [12, 41.2, 18, 52], [12, 59.2, 18, 72], [12, 77.2, 18, 86], [85, 72, 9, 0], [111, 83, 8, 0]] } };
  var el = null, bk = null, id = '', url = [], at = 1, big = false, back = null, busy = null, tried = 0, y0 = 0;
  function q(s) { return el.querySelector(s); }
  function mem(v) { try { var m = JSON.parse(localStorage.getItem(KEY)) || {}; if (v) { m[id] = v; localStorage.setItem(KEY, JSON.stringify(m)); } return m[id] || 1; } catch (e) { return 1; } }
  function fresh() { if (!busy) busy = Yomu.api(id).then(function (d) { url = d.pages; busy = null; }, function (e) { busy = null; throw e; }); return busy; }
  function build() {
    var h = '';
    for (var i = 1; i <= bk.n; i++) h += '<li data-p="' + i + '"><div class="ym-pg"><img alt="' + i + 'ページ" draggable="false">' + bk.hot.filter(function (x) { return x[0] === i; }).map(function (x) { return '<button type="button" class="ym-hot" data-go="' + x[3] + '" style="top:' + x[1] + '%;height:' + x[2] + '%" aria-label="' + (x[3] ? x[3] + 'ページへ' : '家勉部にもどる') + '"></button>'; }).join('') + '</div></li>';
    el = document.createElement('div'); el.className = 'ym'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', bk.name);
    el.innerHTML = '<div class="ym-top"><button type="button" data-ym="close">とじる</button><b>' + bk.name + '</b><button type="button" data-ym="big" aria-pressed="false">大きく</button></div>' +
      '<ol class="ym-ls" tabindex="0">' + h + '</ol>' +
      '<div class="ym-bot"><button type="button" data-ym="toc">もくじ</button><input type="range" min="1" max="' + bk.n + '" value="1" aria-label="ページ"><p><b>1</b><span>／' + bk.n + 'ページ</span></p></div>' +
      '<div class="ym-toc" hidden><div><h2>もくじ</h2><ul>' + bk.ch.map(function (c) { return '<li><button type="button" data-go="' + c[0] + '"><span>' + c[1] + '</span><b>' + c[0] + '</b></button></li>'; }).join('') + '</ul><button type="button" class="t-btn ghost" data-ym="toc">とじる</button></div></div>' +
      '<div class="ym-msg" role="status">開いています…</div>';
    document.body.appendChild(el);
  }
  // 今のページと前後だけ絵を入れる（通信を減らす。遠いページは外す）
  function fill() {
    el.querySelectorAll('.ym-ls > li').forEach(function (li) {
      var p = +li.dataset.p, im = li.querySelector('img'), on = Math.abs(p - at) <= 2;
      if (on && url[p - 1] && !im.getAttribute('src')) { im.onerror = function () { im.removeAttribute('src'); li.classList.remove('ok'); lost(); }; im.onload = function () { li.classList.add('ok'); if (p === at) tried = 0; }; im.src = url[p - 1]; }
      else if (Math.abs(p - at) > 8 && im.getAttribute('src')) { im.onerror = null; im.removeAttribute('src'); li.classList.remove('ok'); }
    });
  }
  function msg(t, re) { var m = q('.ym-msg'); m.hidden = !t; m.innerHTML = t ? '<p>' + t + '</p>' + (re ? '<button type="button" class="t-btn" data-ym="re">もう一度</button>' : '') : ''; }
  function fail(e) { if (!el) return; msg(e && e.message === 'relogin' ? 'ログインの期限が切れました。とじて、もう一度開いてください' : e && e.message === 'not_open' ? '合宿に申し込むと、読めます' : 'ページを開けませんでした。電波のよい所で、もう一度押してください', !(e && /relogin|not_open/.test(e.message))); }
  function lost() { if (tried > 2) return fail(); if (busy) return; tried++; fresh().then(function () { if (el) fill(); }, fail); }   // リンクの期限が切れた時は、取り直す
  function show(p, how) {
    var ls = q('.ym-ls'); p = Math.max(1, Math.min(bk.n, p));
    if (how === 'soft' && p !== at && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return ls.scrollTo({ left: (p - 1) * ls.clientWidth, behavior: 'smooth' });   // 今のページの印は、送り終わる途中で scroll が直す
    if (how) ls.scrollLeft = (p - 1) * ls.clientWidth;
    if (p !== at || how) { at = p; if (big) q('.ym-ls').children[p - 1].scrollTo(0, 0); q('.ym-bot input').value = p; q('.ym-bot p b').textContent = p; mem(p); fill(); }
  }
  function zoom(on) { big = on; el.classList.toggle('big', on); var b = q('[data-ym="big"]'); b.setAttribute('aria-pressed', on); b.textContent = on ? 'もどす' : '大きく'; show(at, 'jump'); if (on) { var li = q('.ym-ls').children[at - 1]; li.scrollLeft = 0; } }
  function shut(pop) {
    if (!el) return; document.removeEventListener('keydown', key); removeEventListener('resize', size); removeEventListener('popstate', onpop);
    el.remove(); el = null; url = []; document.documentElement.classList.remove('ym-lock'); scrollTo(0, y0); if (back) back.focus({ preventScroll: true });
    if (!pop && history.state && history.state.yomu) history.back();
  }
  function onpop() { shut(true); }
  function size() { if (el) show(at, 'jump'); }
  function key(e) { if (e.key === 'Escape') { if (!q('.ym-toc').hidden) q('.ym-toc').hidden = true; else shut(); } else if (e.key === 'ArrowRight') show(at + 1, 'soft'); else if (e.key === 'ArrowLeft') show(at - 1, 'soft'); }
  /* 紙をめくる形 */
  var par = null, M = null;
  function parts() {
    if (!par) { par = Promise.all([new Promise(function (ok, ng) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = D + '.css'; l.onload = ok; l.onerror = ng; document.head.appendChild(l); }), window.Mekuri ? 0 : new Promise(function (ok, ng) { var s = document.createElement('script'); s.src = D + '.js'; s.onload = ok; s.onerror = ng; document.head.appendChild(s); })]); par.catch(function () { par = null; }); }
    return par;
  }
  function open(b, p) { if (el || M || !B[b]) return; if (!mekuru()) return open1(b, p); parts().then(function () { open2(b, p); }, function () { open1(b, p); }); }
  function open2(b, p) {
    if (M || el) return; id = b; bk = B[b]; url = []; tried = 0;
    function paint(e) { var im = e.firstChild, i = +e.dataset.p; if (!url[i - 1] || im.getAttribute('src')) return; im.onload = function () { e.classList.add('ok'); tried = 0; }; im.onerror = function () { im.removeAttribute('src'); again(); }; im.src = url[i - 1]; }
    function all() { if (!M) return; var P = M.papers(); for (var k in P) paint(P[k].firstChild); }
    function bad(e) { if (!M) return; var m = e && e.message; M.msg(m === 'relogin' ? 'ログインの期限が切れました。とじて、もう一度開いてください' : m === 'not_open' ? '合宿に申し込むと、読めます' : 'ページを開けませんでした。電波のよい所で、もう一度押してください', /relogin|not_open/.test(m) ? null : function () { tried = 0; get(); }); }
    function get() { fresh().then(function () { if (!M) return; M.msg(''); all(); }, bad); }
    function again() { if (!M || busy) return; if (++tried > 3) return bad(); get(); }   // リンクの期限が切れた時は、取り直す
    M = Mekuri.open({ name: bk.name, n: bk.n, ratio: 1000 / 640, toc: bk.ch, start: p || mem(), range: true, keep: 8, onPage: mem, onClose: function () { M = null; url = []; },
      page: function (i) { var e = document.createElement('div'); e.className = 'im'; e.dataset.p = i; e.innerHTML = '<img alt="' + i + 'ページ" draggable="false">' + bk.hot.filter(function (x) { return x[0] === i; }).map(function (x) { return '<button type="button" data-go="' + x[3] + '" style="top:' + x[1] + '%;height:' + x[2] + '%" aria-label="' + (x[3] ? x[3] + 'ページへ' : '家勉部にもどる') + '"></button>'; }).join(''); paint(e); return e; } });
    M.msg('開いています…'); get();
  }
  function open1(b, p) {   // 前の形（横に送る）
    if (el || !B[b]) return; id = b; bk = B[b]; back = document.activeElement; big = false; tried = 0; y0 = scrollY; at = 0; build();
    document.documentElement.classList.add('ym-lock');
    history.pushState({ yomu: 1 }, ''); addEventListener('popstate', onpop); addEventListener('resize', size); document.addEventListener('keydown', key);
    var ls = q('.ym-ls'), t = 0;
    ls.addEventListener('scroll', function () { if (t) return; t = requestAnimationFrame(function () { t = 0; if (el) show(Math.round(ls.scrollLeft / Math.max(1, ls.clientWidth)) + 1); }); }, { passive: true });
    el.addEventListener('contextmenu', function (e) { if (e.target.tagName === 'IMG') e.preventDefault(); });   // 長押しの「画像を保存」を出さない
    q('.ym-bot input').addEventListener('input', function () { show(+this.value, 'jump'); });
    el.addEventListener('click', function (e) {
      var g = e.target.closest('[data-go]'), a = e.target.closest('[data-ym]'); a = a && a.dataset.ym;
      if (g) { q('.ym-toc').hidden = true; return +g.dataset.go ? show(+g.dataset.go, 'jump') : shut(); }
      if (a === 'close') shut(); else if (a === 'big') zoom(!big);
      else if (a === 'toc') q('.ym-toc').hidden = !q('.ym-toc').hidden; else if (a === 're') { tried = 0; go(); } else if (e.target.classList.contains('ym-toc')) q('.ym-toc').hidden = true;
      else if (!big && e.target.closest('.ym-ls')) { var x = e.clientX / innerWidth; if (x < .22) show(at - 1, 'soft'); else if (x > .78) show(at + 1, 'soft'); }   // 両はしを押すと、めくる
    });
    function go() { msg('開いています…'); fresh().then(function () { if (!el) return; msg(''); fill(); }, fail); }
    show(p || mem(), 'jump'); q('[data-ym="close"]').focus({ preventScroll: true }); go();
  }
  // 見本（?pv=matu&text=1&yomu=1）：表紙のほかは、ページの番号だけの紙（本物のページは、このリポジトリに入れない）
  function sample() {
    var a = ['/app/img/338998812d.webp'], L = ''; for (var y = 260; y < 860; y += 46) L += '<path d="M84 ' + y + 'H' + (y % 4 ? 556 : 430) + '"/>';
    for (var i = 2; i <= 112; i++) a.push('data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 1000"><rect width="640" height="1000" fill="ivory"/><g stroke="lightgray" stroke-width="10" stroke-linecap="round">' + L + '</g><text x="84" y="180" font-size="92" font-weight="700" font-family="sans-serif" fill="midnightblue">' + i + '</text><text x="320" y="950" font-size="24" text-anchor="middle" font-family="sans-serif" fill="gray">見本のページです</text></svg>'));
    return { pages: a, secs: 1800 };
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-yomu]'); if (b) open(b.dataset.yomu); });
  var Yomu = window.Yomu = { open: open, api: null, sample: sample };
})();
