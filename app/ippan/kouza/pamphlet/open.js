/*
 * 電子パンフレットの入口。data-pamphlet="講座の id" の付いたボタン・リンクを押すと、そのページの上に重ねて開く（とじると元の場所）。
 *   <script src="/app/ippan/kouza/pamphlet/open.js" defer></script>
 *   <a href="/app/ippan/kouza/pamphlet/" data-pamphlet="sugaku1a" rel="noreferrer">パンフレットをひらく</a>
 * - 押した時に、足りない物だけ読みこむ。読めない時は、ふつうのリンクとして開く
 * - 開いているページのアドレス（# の後ろの鍵なども）は、読まない・変えない・送らない
 */
(function () {
  'use strict';
  // DASU … 本番でも、めくる形で開くか。塾長が確認用のページで見て「出して」と言ったら true にする（それまで本番では、縦の一覧がふつうのリンクで開く）
  var DASU = true;   // 2026/12/23 塾長「出して」
  window.PamphletMekuru = DASU || !/(^|\.)thinking-online\.com$/.test(location.hostname) || /[?&]mekuri=1/.test(location.search);
  var D = '/app/ippan/kouza/', ready = null;
  if (!window.PamphletMekuru) return;
  function css(u) { return new Promise(function (ok, ng) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = u; l.referrerPolicy = 'no-referrer'; l.onload = ok; l.onerror = ng; document.head.appendChild(l); }); }
  function js(u) { return new Promise(function (ok, ng) { var s = document.createElement('script'); s.src = u; s.referrerPolicy = 'no-referrer'; s.onload = ok; s.onerror = ng; document.head.appendChild(s); }); }
  function load() {
    if (ready) return ready;
    css('https://fonts.googleapis.com/css2?family=Inter:wght@700;800&family=Zen+Kaku+Gothic+New:wght@500;700&family=Zen+Old+Mincho:wght@700;900&display=swap').catch(function () {});   // 字は、間に合わなくても開く
    ready = Promise.all([css(D + 'mekuri.css'), css(D + 'pamphlet/pamphlet.css'), js(D + 'mekuri.js'), window.KouzaLP ? 0 : js(D + '../kouza-lp.js')]).then(function () { return window.Kouza ? 0 : js(D + '../kouza.js'); }).then(function () { return js(D + 'pamphlet/pamphlet.js'); });
    ready.catch(function () { ready = null; }); return ready;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-pamphlet]'); if (!a || !window.PointerEvent || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); if (a.getAttribute('aria-busy')) return; a.setAttribute('aria-busy', 'true');
    load().then(function () { a.removeAttribute('aria-busy'); Pamphlet.open(a.getAttribute('data-pamphlet')); }, function () { a.removeAttribute('aria-busy'); location.href = D + 'pamphlet/'; });
  });
  document.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('[data-pamphlet]')) load(); }, { passive: true });   // さわった時に、先に読み始める
})();
