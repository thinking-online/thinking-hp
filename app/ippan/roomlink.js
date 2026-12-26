/* 自分専用の自習室リンク（塾長 2026/12/25：マイページからコピーできるように）。https://thinking-online.com/room/<鍵>（netlify/functions/room.mjs）
   ずっと変わらないリンク。パソコン・タブレットで開きたい時や、ホーム画面に置きたい時に使う。押すとコピーし、だめな時はリンクの文字を出す。
     「自習室に入る」（data-room の付いた物）は、LINE の中では外のブラウザで開く（LINE の中の画面では Zoom のアプリが立ち上がらない事がある。塾生ポータルと同じ開き方。塾長 2026/12/26）
     RoomLink.tasuke(me) … 「入れない時は」のボタン（入ろうとして入れていない人 me.stuck には、大きく出す）。押すとシートが開く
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
  /* ---------- 入る・入れない時は ---------- */
  var IOS = 'https://apps.apple.com/jp/app/id546505307', AND = 'https://play.google.com/store/apps/details?id=us.zoom.videomeetings', scrim = null, sheet = null, from = null, ME = null;
  function B() { return window.IPB || {}; }
  function inLine() { try { return !!(window.liff && liff.isInClient && liff.isInClient()); } catch (e) { return false; } }
  function soto(url) { if (inLine()) { try { liff.openWindow({ url: url, external: true }); return true; } catch (e) {} } return false; }
  function mark(kind) { if (B().api && !B().PV) B().api('room_try', { kind: kind }).catch(function () {}); }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-room]'); if (!a) return;
    mark('push'); if (soto(a.href)) e.preventDefault();
  });
  function shut() { if (!sheet) return; sheet.classList.remove('on'); scrim.classList.remove('on'); var s = sheet, c = scrim, f = from; sheet = scrim = from = null; document.removeEventListener('keydown', key); setTimeout(function () { s.remove(); c.remove(); }, 250); if (f && f.focus) f.focus(); }
  function key(e) { if (e.key === 'Escape') shut(); }
  function item(t, h, open) { return '<details class="rt-i"' + (open ? ' open' : '') + '><summary>' + t + '</summary><div>' + h + '</div></details>'; }
  function open(btn) {
    if (sheet) return; from = btn; mark('help');
    var ua = navigator.userAgent, ap = /Android/.test(ua), os = ap ? 'Android' : /iPhone/.test(ua) ? 'iPhone' : /iPad|Macintosh/.test(ua) ? 'iPad・Mac' : 'パソコン', br = ap ? 'Chrome' : 'Safari';
    var msg = '自習室に入れません。\n番号：' + (ME.code || '') + '\n使っている物：' + os + '\n出た文字：\n（画面の写真もあると、早くわかります）';
    scrim = document.createElement('div'); scrim.className = 't-scrim'; scrim.onclick = shut;
    sheet = document.createElement('section'); sheet.className = 't-sheet rt-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'rtH'); sheet.tabIndex = -1;
    sheet.innerHTML = '<div class="t-grab"></div><h3 id="rtH">自習室に入れない時は</h3>' +
      '<ol class="rt-s"><li><b>Zoomのアプリを入れる</b><p>もう入っている人は、新しくしておきます。</p><a class="t-btn ghost" href="' + (ap ? AND : IOS) + '" data-rtsoto target="_blank" rel="noopener">Zoomのアプリを開く</a></li>' +
      '<li><b>新しいリンクで入る</b><p>あなた専用のリンクを作り直します。できたら、もう一度押してください。</p><button class="t-btn" type="button" data-rtnew>新しいリンクで入る</button><p class="rt-r" role="status" hidden></p></li>' +
      '<li><b>まだ入れない時は</b><p>LINEで知らせてください。番号は、もう書いてあります。</p><a class="t-btn ghost" href="https://line.me/R/oaMessage/@499yrupi/?' + encodeURIComponent(msg) + '">LINEで知らせる</a></li></ol>' +
      item('「ページが見つかりません」と出る', '<p>Zoomに番号を打ちこんだり、だれかのリンクを開いたりすると出ることがあります。自習室は、<b>あなた専用のリンクからだけ</b>入れます。上の「新しいリンクで入る」を押してください。</p>') +
      item('押しても、何も起きない', '<p>下のボタンでリンクをコピーして、' + br + 'のいちばん上の欄にはりつけて開いてください。</p>' + (ME.go ? btnOf(ME.go) : '')) +
      item('アプリを入れられない', '<p>パソコンなら、アプリなしで入れます。リンクをコピーしてパソコンに送り、開いた画面で「ブラウザから参加」を押します。おうちの人のスマホを借りても大丈夫です。</p>' + (ME.go ? btnOf(ME.go) : '')) +
      '<button class="t-btn ghost rt-x" type="button" data-rtx>とじる</button>';
    document.body.append(scrim, sheet); void sheet.offsetWidth; scrim.classList.add('on'); sheet.classList.add('on'); sheet.focus({ preventScroll: true }); document.addEventListener('keydown', key);
    sheet.querySelector('[data-rtx]').onclick = shut;
    sheet.querySelector('[data-rtsoto]').onclick = function (e) { if (soto(this.href)) e.preventDefault(); };
    var nw = sheet.querySelector('[data-rtnew]'), r = sheet.querySelector('.rt-r');
    nw.onclick = function () {
      if (nw.dataset.link) { mark('push'); if (!soto(nw.dataset.link)) window.open(nw.dataset.link, '_blank', 'noopener'); return; }
      nw.disabled = true; nw.textContent = '作っています…';
      (B().PV ? Promise.resolve({ link: 'https://zoom.us/' }) : B().api('room_new')).then(function (d) {
        nw.disabled = false; nw.dataset.link = d.link; ME.link = d.link; document.querySelectorAll('a[data-room]').forEach(function (a) { a.href = d.link; });
        nw.textContent = '新しいリンクで自習室に入る'; r.hidden = false; r.textContent = '新しいリンクができました。もう一度、上のボタンを押してください';
      }, function (e) { nw.disabled = false; nw.textContent = '新しいリンクで入る'; r.hidden = false; r.textContent = e.message === 'too_many' ? 'さっき作り直したばかりです。10分ほど待つか、下のボタンから知らせてください' : 'うまく作れませんでした。下のボタンから知らせてください'; });
    };
  }
  function btnOf(go) { return btn(go); }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-rthelp]'); if (b) open(b); });
  window.RoomLink = {
    tasuke: function (me) {
      ME = me; if (!me || !(me.link || me.go)) return '';
      return me.stuck ? '<div class="rt-c"><b>まだ、自習室に入れていないみたい</b><p>入れない時の直し方があります。新しいリンクも、すぐ作れます。</p><button class="t-btn ghost" type="button" data-rthelp aria-haspopup="dialog">直し方を見る</button></div>'
        : '<button class="rt-q" type="button" data-rthelp aria-haspopup="dialog">自習室に入れない時は</button>';
    },
    copy: function (go) { return go ? btn(go) : ''; },
    me: function (el, camp) {
      if (!el) return; var go = camp && camp.go;
      el.innerHTML = go ? '<h2 class="t-sec">自習室</h2><div class="t-card rl-me"><h3>あなた専用の入口</h3><p>どの端末からでも、このリンクで自習室に入れます。ずっと同じリンクです。</p><div class="rl-g"><a class="t-btn" data-room href="' + esc(go) + '" target="_blank" rel="noopener">自習室に入る</a>' + btn(go) + '</div><p class="rl-n">入った時間があなたの記録になるので、ほかの人には送らないでください。</p></div>' : '';
    }
  };
})();
