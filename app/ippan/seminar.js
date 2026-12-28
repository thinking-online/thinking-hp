/*
 * 合宿の画面に出す、セミナーのお知らせ（塾長 2026/12/28）。camp-shell.js が、画面を描いた後とタブが変わった時に Seminar.draw(X, 今のタブ) を呼ぶ。
 *   中身は受け口が st.camp.semi に入れる（その人の学年に合う1件だけ。元は settings の camp.semi。netlify/lib/seminar.mjs）。無ければ何もしない。
 *   1. 自習室を開いた時に1回だけ、下から出る画面（端末に印を残す。ip_semi に id）。ほかの画面が重なっている間は出さず、閉じてから出す。
 *      開いたままの人に後から届いた時は、いきなり重ねず、帯だけ。
 *      「今夜 参加する」（30分前より前）を押すと「参加の予定にしました」に変わる。押した人には、30分前から大きい画面をもう1回だけ出す（ip_semi_yotei。端末だけ）。
 *   2. 閉じた後は、下のタブの上に細い帯。始まる30分前から「参加する」（入口の URL が届いた時だけ）。終わったら全部消える。
 * 画像（img・icon。塾長 2026/12/28：LINE と同じサムネ）がある時は、いちばん上に大きく出し、題名と日時は画像の代わりの文（読み上げ用）だけにする。無い時・読めない時は、文字の形。
 * 時刻は受け口の時計に合わせる（端末の時計がずれていても同じ）。見本：?pv=camp&day=5&semi=19（中1〜高2）・&semi=21（高3・既卒）＋ &semit=before|soon|live|end・&semiurl=0（入口がまだ無い時）・&semilv=7|10|12|13（学年ごとの文）・&semiimg=0（画像なしの形）
 */
(function () {
  'use strict';
  var KEY = 'ip_semi', MAE = 30 * 60e3, X = null, cur = '', S = null, gap = 0, first = true, want = false, shown = '', bar = null, sheet = null, scrim = null, from = null, asked = 0, ready = 0, ngImg = {};
  var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n2(n) { return ('0' + n).slice(-2); }
  function jst(t) { var d = new Date(t + 9 * 3600e3); return { day: (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '（' + '日月火水木金土'[d.getUTCDay()] + '）', t: d.getUTCHours() + ':' + n2(d.getUTCMinutes()), k: d.toISOString().slice(0, 10) }; }
  function now() { return Date.now() + gap; }
  function seen() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function mark(id) { try { var a = seen(); if (a.indexOf(id) < 0) localStorage.setItem(KEY, JSON.stringify(a.concat(id).slice(-20))); } catch (e) {} }
  /* 「今夜 参加する」を押した印（go）と、押した人に30分前から1回だけ出す大きい画面の印（again）。端末にだけ残す。見本では残さない */
  var YK = 'ip_semi_yotei', mem = {};
  function yget(k) { k = S.id + ':' + k; if (X && X.PV) return !!mem[k]; try { var a = JSON.parse(localStorage.getItem(YK) || '[]'); return mem[k] || Array.isArray(a) && a.indexOf(k) >= 0; } catch (e) { return !!mem[k]; } }
  function yset(k) { k = S.id + ':' + k; mem[k] = 1; if (X && X.PV) return; try { var a = JSON.parse(localStorage.getItem(YK) || '[]'); a = Array.isArray(a) ? a : []; if (a.indexOf(k) < 0) localStorage.setItem(YK, JSON.stringify(a.concat(k).slice(-20))); } catch (e) {} }
  function when() { var t = now(), a = Date.parse(S.start), z = Date.parse(S.end); return !(t < z) ? 'end' : t >= a ? 'live' : t >= a - MAE ? 'soon' : 'before'; }
  function lines(s) { return esc(s).replace(/、(?!\n)/g, '、\n').split('\n').map(function (x) { return '<span>' + x + '</span>'; }).join(''); }   // 「、」の後ろで折る
  function busy() {   // ほかの画面が重なっている間
    return document.hidden || document.documentElement.classList.contains('kn-lock') || !!(window.Juku && Juku.asleep) || !!document.querySelector('.kn, .jo, .gu, .ym, .pl-pv, .t-sheet.on, .t-scrim.on, .tg-quiz:not([hidden])') || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
  }
  function go(cls, t) { return '<a class="' + cls + '" data-semigo href="' + esc(S.url) + '" target="_blank" rel="noopener">' + t + '</a>'; }

  /* ---------- 下から出る画面 ---------- */
  function big() { return typeof S.img === 'string' && /^\/app\/img\/[\w-]+\.webp$/.test(S.img) && !ngImg[S.img] ? S.img : ''; }
  function eve(a) { return a.k !== jst(now()).k ? a.day : +a.t.split(':')[0] >= 17 ? '今夜' : '今日'; }
  function left() {   // 始まるまで（1分ごと）
    var n = Math.max(1, Math.ceil((Date.parse(S.start) - now()) / 60e3)), d = Math.floor(n / 1440), h = Math.floor(n % 1440 / 60), u = function (v, t) { return '<b>' + v + '</b>' + t; };
    return '開始まで あと ' + (d ? u(d, '日') : '') + (h ? u(h, '時間') : '') + (d || h && !(n % 60) ? '' : u(n % 60, '分'));
  }
  function face(w, a, m, join) {   // 画像つきの形。stamp がある時は「緊急開催決定！」の帯・呼びかけ・残り時間の形（塾長が 2026/12/28 に決めた見た目）
    var im = '<img class="sm-img" src="' + big() + '" width="800" height="1000" alt="' + esc(S.title.replace(/\n/g, '') + '（' + a.day + a.t + 'から）') + '">', x = '<button class="sm-x on-img" type="button" data-semix aria-label="とじる">' + X_SVG + '</button>';
    var ima = !join ? 'いま、入口を準備しています' : w === 'live' ? 'いま開催中' : 'まもなく始まります';
    var yes = w === 'before' && S.stamp && yget('go');   // 「今夜 参加する」を押した後
    if (yes) return '<p class="sm-st"><b>' + esc(S.stamp) + '</b></p>' + x + im + '<div class="sm-un"><p class="sm-yes" role="status"><b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>参加の予定にしました</b><span><strong>' + m.t + '</strong>になったら、</span><span>この自習室の画面から入れます</span></p><button class="t-btn go" type="button" data-semix>わかった</button></div>';
    if (S.stamp) return '<p class="sm-st"><b>' + esc(S.stamp) + '</b></p>' + x + im + '<div class="sm-un"><p class="sm-call">' + (S.sub ? '<span>' + esc(S.sub) + '</span>' : '') + (S.call ? '<b>' + esc(S.call) + '</b>' : '') + '</p>' +
      '<p class="sm-c' + (w === 'before' ? '" data-semileft>' + left() : join ? ' now">' + ima : ' jun">' + ima) + '</p>' +
      (join ? go('t-btn go', 'いますぐ入る') : (w === 'before' ? '<button class="t-btn go" type="button" data-semiyes>' + eve(a) + ' 参加する</button>' : '<button class="t-btn go" type="button" data-semix>わかった</button>')) + '</div>';
    return x + im + (S.lead ? '<p class="sm-l">' + esc(S.lead) + '</p>' : '') + '<p class="sm-h">' + (w === 'before' ? '<b>' + m.t + '</b>から、ここから入れます' : ima) + '</p>' +
      (join ? go('t-btn go', '参加する') : '<button class="t-btn go" type="button" data-semix>わかった</button>');
  }
  function body(w) {
    var a = jst(Date.parse(S.start)), m = jst(Date.parse(S.start) - MAE), join = w !== 'before' && S.url;
    if (big()) return face(w, a, m, join);
    return '<button class="sm-x" type="button" data-semix aria-label="とじる">' + X_SVG + '</button>' +
      '<p class="sm-k">' + (w === 'live' ? 'いま開催中' : w === 'soon' ? 'まもなく始まります' : 'オンラインセミナー') + '</p>' +
      '<div class="sm-w"><span class="sm-d">' + a.day + '</span><span class="sm-t"><b>' + a.t + '</b><small>から</small></span></div>' +
      '<h3 id="smH">' + lines(S.title) + '</h3>' + (S.lead ? '<p class="sm-l">' + esc(S.lead) + '</p>' : '') +
      '<p class="sm-n"><b>無料</b></p>' +
      (join ? go('t-btn go', '参加する') : '<p class="sm-h">' + (w === 'before' ? '<b>' + m.t + '</b>から、ここから入れます' : 'いま、入口を準備しています') + '</p><button class="t-btn go" type="button" data-semix>わかった</button>');
  }
  function fill(w) { sheet.dataset.w = w + !!S.url; sheet.innerHTML = body(w); sheet.classList.toggle('pic', !!big()); sheet.classList.toggle('st', !!(big() && S.stamp)); sheet.classList.toggle('yes', !!sheet.querySelector('.sm-yes'));
    if (big()) {
      var u = S.img; sheet.removeAttribute('aria-labelledby'); sheet.setAttribute('aria-label', S.title.replace(/\n/g, ''));
      sheet.querySelector('.sm-img').onerror = function () { ngImg[u] = 1; if (sheet && S) fill(when()); };   // 画像が読めない時は、文字の形に
    } else { sheet.removeAttribute('aria-label'); sheet.setAttribute('aria-labelledby', 'smH'); }
    var yb = sheet.querySelector('[data-semiyes]');   // 押した印を残して、同じ場所で切りかえる（サーバーには何も送らない）
    if (yb) yb.onclick = function () { if (!S) return; yset('go'); sheet.classList.remove('go-in'); fill(when()); try { sheet.querySelector('.t-btn').focus({ preventScroll: true }); } catch (e) {} };
    if (w !== 'before' && S.url) yset('again');
    sheet.querySelectorAll('[data-semix]').forEach(function (b) { b.onclick = shut; }); }
  function open(w) {
    if (sheet) return;
    from = document.activeElement;
    scrim = document.createElement('div'); scrim.className = 't-scrim'; scrim.onclick = shut;
    sheet = document.createElement('section'); sheet.className = 't-sheet sm-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.tabIndex = -1;
    fill(w); document.body.appendChild(scrim); document.body.appendChild(sheet);
    void sheet.offsetWidth; if (big() && S.stamp) { sheet.classList.add('go-in'); scrim.classList.add('sm-dark'); setTimeout(function (s) { s.classList.remove('go-in'); }, 1300, sheet); }   // 出方（1.2秒まで）
    scrim.classList.add('on'); sheet.classList.add('on'); document.addEventListener('keydown', key);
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
    var a = jst(Date.parse(S.start)), ic = big() && typeof S.icon === 'string' && /^\/app\/img\/[\w-]+\.webp$/.test(S.icon) ? S.icon : '', k = [S.id, S.title, S.start, S.stamp, yget('go'), ic, w, S.url || '', jst(now()).k].join('|'); if (bar.dataset.k === k) return;
    bar.dataset.k = k;
    var h = w === 'live' ? 'いま開催中' : w === 'soon' ? 'まもなく始まります' : S.stamp ? (yget('go') ? a.t + 'から 参加予定' : eve(a) + a.t) : (a.k === jst(now()).k ? '今日 ' : a.day + ' ') + a.t + 'から';
    bar.innerHTML = '<button type="button" class="sm-b" aria-haspopup="dialog">' + (ic ? '<img src="' + ic + '" width="44" height="44" alt="">' : '') + '<span class="sm-bt"><b>' + h + '</b><span>' + (S.stamp ? '<i class="sm-tag">' + esc(S.stamp.replace(/決定.*$/, '')) + '</i>' : '') + esc(S.title.replace(/\n/g, '')) + '</span></span></button>' + (w !== 'before' && S.url ? go('sm-go', S.stamp ? 'いますぐ入る' : '参加する') : '<button type="button" class="sm-go sub">くわしく</button>');
    bar.querySelectorAll('button').forEach(function (b) { b.onclick = function () { if (S) open(when()); }; });
  }
  function gone() { S = null; want = false; if (sheet) shut(); if (bar) { bar.remove(); bar.dataset.k = ''; } document.body.classList.remove('sm-on'); }

  function step() {
    if (!S) return;
    var w = when(); if (w === 'end') return gone();
    if (sheet && sheet.dataset.w !== w + !!S.url) fill(w);
    var lf = sheet && sheet.querySelector('[data-semileft]'); if (lf) { var tx = left(); if (lf.innerHTML !== tx) lf.innerHTML = tx; }
    if (cur && !sheet && !(want && cur === 'room')) strip(w);
    if (want && !sheet && cur === 'room' && Date.now() >= ready && !busy()) open(w);
    if (!sheet && w !== 'before' && S.url && S.stamp && cur === 'room' && yget('go') && !yget('again') && !busy()) open(w);   // 参加の予定の人にだけ、30分前からもう1回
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
    if (S) yset('again');
    if (sheet) setTimeout(shut, 300);
  });

  /* ---------- 見本 ---------- */
  function sample(q) {
    var hs = q.get('semi') === '21', a = Date.parse('2026-12-28T' + (hs ? '21' : '19') + ':00:00+09:00'), z = a + 3600e3, w = q.get('semit') || 'before';
    var t = { before: a - 3 * 3600e3, soon: a - 10 * 60e3, live: a + 10 * 60e3, end: z }[w] || a - 3 * 3600e3;
    var lv = +q.get('semilv') || (hs ? 12 : 10), pic = q.get('semiimg') !== '0';
    var LEAD = lv < 10 ? '中学生も参加できます。冬休みにやり切る1単元の選び方を話します。' : lv < 12 ? '最初にやり切る1単元の選び方と、冬休みの残りの日の使い方を話します。' : lv < 13 ? '残りの日数を志望学部別にどう分けるかと、今夜から3日間の予定の立て方を話します。' : '残りの日数を志望学部別にどう分けるか、過去問1年分を次の点につなげる直し方を話します。';
    return { id: 'pv' + (hs ? 21 : 19), stamp: pic ? '緊急開催決定！' : undefined, sub: '今夜、ゲリラ企画', call: lv < 10 ? '中学生も参加OK' : lv < 12 ? '高1・高2のきみへ' : '高3・既卒のきみへ', img: pic ? (hs ? '/app/img/semi-live21.webp' : '/app/img/semi-live19.webp') : undefined, icon: pic ? (hs ? '/app/img/6948d1e1ee.webp' : '/app/img/494184c9fb.webp') : undefined, title: hs ? '私大も、国公立二次も、志望学部別に攻める｜50分の学部別 作戦LIVE' : 'まず1単元を、3日で「できた」にする｜45分の勉強法LIVE',
      lead: LEAD,
      start: new Date(a).toISOString(), end: new Date(z).toISOString(), now: t, url: q.get('semiurl') !== '0' ? 'https://zoom.us/' : undefined };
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
