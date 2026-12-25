/* 自分専用の自習室リンク（塾長 2026/12/25：マイページからコピーできるように）。https://thinking-online.com/room/<鍵>（netlify/functions/room.mjs）
   ずっと変わらないリンク。パソコン・タブレットで開きたい時や、ホーム画面に置きたい時に使う。押すとコピーし、だめな時はリンクの文字を出す。
     RoomLink.copy(go)  … 合宿の画面の「自習室に入る」の下に置くボタン ／ RoomLink.me(el, camp) … マイページの箱 */
(function () {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (x) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]; }); };
  var IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg>';
  function btn(go) { return '<button class="t-btn ghost rl-b" type="button" data-rl="' + esc(go) + '">' + IC + '<span>自分専用のリンクをコピー</span></button>'; }
  function old(t) { var a = document.createElement('textarea'), ok = false; a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(a); a.select(); a.setSelectionRange(0, 999); try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); return ok ? Promise.resolve() : Promise.reject(); }
  function copy(t) { return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).catch(function () { return old(t); }) : old(t); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-rl]'); if (!b) return;
    var s = b.querySelector('span'), t = b.dataset.rl;
    copy(t).then(function () { s.textContent = 'コピーしました'; b.classList.add('ok'); }, function () {
      if (!b.nextElementSibling || !b.nextElementSibling.classList.contains('rl-t')) b.insertAdjacentHTML('afterend', '<input class="t-input rl-t" readonly aria-label="自分専用のリンク" value="' + esc(t) + '">');
      s.textContent = '下のリンクを長押しでコピー';
    }).then(function () { clearTimeout(b._t); b._t = setTimeout(function () { s.textContent = '自分専用のリンクをコピー'; b.classList.remove('ok'); }, 3000); });
  });
  window.RoomLink = {
    copy: function (go) { return go ? btn(go) : ''; },
    me: function (el, camp) {
      if (!el) return; var go = camp && camp.go;
      el.innerHTML = go ? '<h2 class="t-sec">自習室</h2><div class="t-card rl-me"><h3>あなた専用の入口</h3><p>どの端末からでも、このリンクで自習室に入れます。ずっと同じリンクです。</p><div class="rl-g"><a class="t-btn" href="' + esc(go) + '" target="_blank" rel="noopener">自習室に入る</a>' + btn(go) + '</div><p class="rl-n">入った時間があなたの記録になるので、ほかの人には送らないでください。</p></div>' : '';
    }
  };
})();
