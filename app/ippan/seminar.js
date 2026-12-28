/*
 * 合宿の画面に出す、セミナーのお知らせ（塾長 2026/12/28）。camp-shell.js が、画面を描いた後とタブが変わった時に Seminar.draw(X, 今のタブ) を呼ぶ。
 *   中身は受け口が st.camp.semi に入れる（その人の学年に合う1件だけ。元は settings の camp.semi。netlify/lib/seminar.mjs）。無ければ何もしない。
 *   1. 自習室を開いた時に1回だけ、下から出る画面（端末に印を残す。ip_semi に id）。ほかの画面が重なっている間は出さず、閉じてから出す。
 *      開いたままの人に後から届いた時は、いきなり重ねず、帯だけ。
 *   2. 閉じた後は、下のタブの上に細い帯。始まる30分前から「参加する」（入口の URL が届いた時だけ）。終わったら全部消える。
 * 時刻は受け口の時計に合わせる（端末の時計がずれていても同じ）。見本：?pv=camp&day=5&semi=19（中1〜高2）・&semi=21（高3・既卒）＋ &semit=before|soon|live|end・&semiurl=0（入口がまだ無い時）
 */
(function () {
  'use strict';
  var KEY = 'ip_semi', MAE = 30 * 60e3, X = null, cur = '', S = null, gap = 0, first = true, want = false, shown = '', bar = null, sheet = null, scrim = null, from = null, asked = 0, ready = 0;
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n2(n) { return ('0' + n).slice(-2); }
  function jst(t) { var d = new Date(t + 9 * 3600e3); return { day: (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '（' + '日月火水木金土'[d.getUTCDay()] + '）', t: d.getUTCHours() + ':' + n2(d.getUTCMinutes()), k: d.toISOString().slice(0, 10) }; }
  function now() { return Date.now() + gap; }
  function seen() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function mark(id) { try { var a = seen(); if (a.indexOf(id) < 0) localStorage.setItem(KEY, JSON.stringify(a.concat(id).slice(-20))); } catch (e) {} }
  function when() { var t = now(), a = Date.parse(S.start), z = Date.parse(S.end); return !(t < z) ? 'end' : t >= a ? 'live' : t >= a - MAE ? 'soon' : 'before'; }
  function lines(s) { return esc(s).replace(/、(?!\n)/g, '、\n').split('\n').map(function (x) { return '<span>' + x + '</span>'; }).join(''); }   // 「、」の後ろで折る
  function busy() {   // ほかの画面が重なっている間
    return document.hidden || document.documentElement.classList.contains('kn-lock') || !!(window.Juku && Juku.asleep) || !!document.querySelector('.kn, .jo, .gu, .ym, .pl-pv, .t-sheet.on, .t-scrim.on, .tg-quiz:not([hidden])') || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
  }
  function go(cls, t) { return '<a class="' + cls + '" data-semigo href="' + esc(S.url) + '" target="_blank" rel="noopener">' + t + '</a>'; }

  /* ---------- 下から出る画面 ---------- */
  function body(w) {
    var a = jst(Date.parse(S.start)), m = jst(Date.parse(S.start) - MAE), join = w !== 'before' && S.url;
    return '<button class="sm-x" type="button" data-semix aria-label="とじる"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<p class="sm-k">' + (w === 'live' ? 'いま開催中' : w === 'soon' ? 'まもなく始まります' : 'オンラインセミナー') + '</p>' +
      '<div class="sm-w"><span class="sm-d">' + a.day + '</span><span class="sm-t"><b>' + a.t + '</b><small>から</small></span></div>' +
      '<h3 id="smH">' + lines(S.title) + '</h3>' + (S.lead ? '<p class="sm-l">' + esc(S.lead) + '</p>' : '') +
      '<p class="sm-n"><b>無料。</b><span>最後に講座のご案内があります。</span></p>' +
      (join ? go('t-btn go', '参加する') : '<p class="sm-h">' + (w === 'before' ? '<b>' + m.t + '</b>から、ここから入れます' : 'いま、入口を準備しています') + '</p><button class="t-btn go" type="button" data-semix>わかった</button>');
  }
  function fill(w) { sheet.dataset.w = w + !!S.url; sheet.innerHTML = body(w); sheet.querySelectorAll('[data-semix]').forEach(function (b) { b.onclick = shut; }); }
  function open(w) {
    if (sheet) return;
    from = document.activeElement;
    scrim = document.createElement('div'); scrim.className = 't-scrim'; scrim.onclick = shut;
    sheet = document.createElement('section'); sheet.className = 't-sheet sm-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'smH'); sheet.tabIndex = -1;
    fill(w); document.body.appendChild(scrim); document.body.appendChild(sheet);
    void sheet.offsetWidth; scrim.classList.add('on'); sheet.classList.add('on'); document.addEventListener('keydown', key);
    try { sheet.focus({ preventScroll: true }); } catch (e) {}
    mark(S.id); want = false;
  }
  function shut() {
    if (!sheet) return; var s = sheet, c = scrim, f = from; sheet = scrim = from = null; document.removeEventListener('keydown', key);
    s.classList.remove('on'); c.classList.remove('on'); setTimeout(function () { s.remove(); c.remove(); }, 250);
    try { if (f && f.focus) f.focus({ preventScroll: true }); } catch (e) {}
    if (S) strip(when());
  }
  function key(e) { if (e.key === 'Escape') shut(); }

  /* ---------- 細い帯（下のタブの上） ---------- */
  function strip(w) {
    var tab = document.getElementById('campbar'); if (!tab) return;
    if (!bar) { bar = document.createElement('div'); bar.className = 'sm-bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'セミナーのお知らせ'); }
    if (bar.parentNode !== tab.parentNode) tab.parentNode.insertBefore(bar, tab);
    document.body.classList.add('sm-on');
    var a = jst(Date.parse(S.start)), k = [S.id, S.title, S.start, w, S.url || '', jst(now()).k].join('|'); if (bar.dataset.k === k) return;
    bar.dataset.k = k;
    var h = w === 'live' ? 'いま開催中' : w === 'soon' ? 'まもなく始まります' : (a.k === jst(now()).k ? '今日 ' : a.day + ' ') + a.t + 'から';
    bar.innerHTML = '<button type="button" class="sm-b" aria-haspopup="dialog"><b>' + h + '</b><span>' + esc(S.title.replace(/\n/g, '')) + '</span></button>' + (w !== 'before' && S.url ? go('sm-go', '参加する') : '<button type="button" class="sm-go sub">くわしく</button>');
    bar.querySelectorAll('button').forEach(function (b) { b.onclick = function () { if (S) open(when()); }; });
  }
  function gone() { S = null; want = false; if (sheet) shut(); if (bar) { bar.remove(); bar.dataset.k = ''; } document.body.classList.remove('sm-on'); }

  function step() {
    if (!S) return;
    var w = when(); if (w === 'end') return gone();
    if (sheet && sheet.dataset.w !== w + !!S.url) fill(w);
    if (cur && !sheet && !(want && cur === 'room')) strip(w);
    if (want && !sheet && cur === 'room' && Date.now() >= ready && !busy()) open(w);
    // 入口がまだ届いていない時：自習室・ランキングは画面の読み直し（1分ごと）で届く。ほかのタブの間だけ、ここで取りに行く
    if (w !== 'before' && !S.url && cur && !X.PV && !document.hidden && !(window.Juku && Juku.asleep) && !(window.CampShell && CampShell.live()) && Date.now() > asked) {
      asked = Date.now() + (75 + Math.random() * 45) * 1000;
      X.load().then(function () { Seminar.draw(X, cur); }).catch(function () {});
    }
  }
  setInterval(function () { try { step(); } catch (e) {} }, 2000);
  document.addEventListener('visibilitychange', function () { try { if (!document.hidden) step(); } catch (e) {} });
  document.addEventListener('click', function (e) {   // 「参加する」：LINE の中では外のブラウザで開く（自習室と同じ。roomlink.js）。塾生ポータルの中は juku.js が外で開く
    var a = e.target.closest && e.target.closest('[data-semigo]'); if (!a) return;
    if (!(window.Juku && Juku.on)) try { if (window.liff && liff.isInClient && liff.isInClient()) { liff.openWindow({ url: a.href, external: true }); e.preventDefault(); } } catch (x) {}
    if (sheet) setTimeout(shut, 300);
  });

  /* ---------- 見本 ---------- */
  function sample(q) {
    var hs = q.get('semi') === '21', a = Date.parse('2026-12-28T' + (hs ? '21' : '19') + ':00:00+09:00'), z = a + 3600e3, w = q.get('semit') || 'before';
    var t = { before: a - 3 * 3600e3, soon: a - 10 * 60e3, live: a + 10 * 60e3, end: z }[w] || a - 3 * 3600e3;
    return { id: 'pv' + (hs ? 21 : 19), title: hs ? '残りの日は、志望学部で使い方が変わる' : 'この冬、「この単元だけはできた」を作る',
      lead: hs ? '残りの日数を志望学部別にどう分けるか、過去問1年分を次の点につなげる直し方を話します。' : '最初にやり切る1単元の選び方と、冬休みの残りの日の使い方を話します。',
      start: new Date(a).toISOString(), end: new Date(z).toISOString(), now: t, url: w !== 'before' && q.get('semiurl') !== '0' ? 'https://zoom.us/' : undefined };
  }
  var pv = null;

  window.Seminar = {
    draw: function (x, tab) {
      X = x; cur = tab || ''; var c = X.st.camp; if (!c || !c.me) return;
      var d = c.semi;
      if (X.PV) { if (!X.params.get('semi')) return; d = pv = pv || sample(X.params); }
      if (!d || !d.id || !d.title || !(Date.parse(d.start) < Date.parse(d.end))) { first = false; if (S) gone(); return; }
      if (d !== shown) { shown = d; if (isFinite(d.now)) gap = d.now - Date.now(); }   // 新しく届いた時だけ、時計を合わせる
      S = d;
      if (first) { want = seen().indexOf(d.id) < 0; ready = Date.now() + 500; setTimeout(function () { try { step(); } catch (e) {} }, 520); }   // 開いた時に、もう届いていた人だけ。画面が落ち着いてから（さっきのタブへ移る途中で出さない）
      first = false;
      step();
    }
  };
})();
