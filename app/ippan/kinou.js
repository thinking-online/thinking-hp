/*
 * きのうのがんばり（塾長 2026/12/22）：合宿生が、その日の最初に自習室を開いた時に1回だけ出る、動きのある画面。
 *   きのう勉強した時間が数え上がり、貯めた王冠が上から降って積もる → スタンプ → 次のメダルまでの線が伸びる → 「今日もはじめる」。
 * - camp-shell.js の自習室（paint）が Kinou.maybe(X) を呼ぶ。出した日は、この端末に残す（ip_kinou）。はじめての日（12/23）は出ない。
 * - 数字は、合宿の画面と同じ中身（st.camp.me）から。王冠は「勉強した時間の分」だけ（ミッションの分は入れない）。
 * - きのう勉強していない人は責めない。別の言葉で、今日の30分にさそう。
 * - 動きは全部止まる（4秒くらい）。どこかを押すと最後まで進む。ボタンは最初から押せる。動きを減らす設定では、積もった絵を最初から出す。
 * 見本：?pv=camp&day=3&kinou=1（がんばった日）・&day=4&kinou=1（お休みの日）・&day=5&kinou=1（少しの日）
 */
(function () {
  'use strict';
  var KEY = 'ip_kinou', HOURS = [15, 30, 50, 100, 150, 200], shown = false, el = null;
  var KING = { great: '/app/img/0c0cc18e59.webp', good: '/app/img/0ec1a7d67f.webp', rest: '/app/img/8b62c44ecf.webp' };
  var CROWN = 'M2.5 8.2l5 4.3L12 4.5l4.5 8 5-4.3-1.9 10.3H4.4z', BASE = 'M5.4 19.6h13.2a1 1 0 0 1 0 2H5.4a1 1 0 0 1 0-2z';
  function svg(c) { return '<svg class="' + c + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + CROWN + '"/><path d="' + BASE + '"/></svg>'; }
  function rm() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function hm(m) { m = Math.round(m); return Math.floor(m / 60) + ':' + ('0' + m % 60).slice(-2); }
  function hrs(m) { return (Math.floor(m / 6) / 10).toString(); }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sum(a, n) { var s = 0; for (var i = 0; i < n; i++) s += a[i] || 0; return s; }

  /* きのうの数字をまとめる（y … きのうが何日目か。0 が 12/23） */
  function calc(c) {
    var me = c.me, y = c.today - 1, min = me.mins[y] || 0, before = sum(me.mins, y), after = before + min, per = c.rules.minPerCrown;
    var got = HOURS.filter(function (h) { return before < h * 60 && after >= h * 60; }).pop() || 0;
    var next = HOURS.filter(function (h) { return after < h * 60; })[0] || 0, from = got || HOURS.filter(function (h) { return after >= h * 60; }).pop() || 0;
    var most = y > 0 && min > Math.max.apply(null, me.mins.slice(0, y).map(function (m) { return m || 0; }));
    var st = 0; for (var i = y; i >= 0 && (me.mins[i] || 0) >= c.rules.stampMin; i--) st++;
    return { y: y, min: min, before: before, after: after, crowns: Math.floor(after / per) - Math.floor(before / per), all: me.crowns, got: got, next: next, from: from, most: most, streak: st, last: c.today >= c.days };
  }
  function words(d, c) {
    if (!d.min) return d.after ? ['また今日から、積み上げよう', '貯めた王冠は、そのまま残っています'] : ['今日が、あなたのスタート', '自習室に' + c.rules.stampMin + '分で、最初のスタンプがもらえます'];
    if (d.got) return [d.got + '時間のメダルを取りました', '15日間の積み上げが、形になりました'];
    if (d.most) return ['合宿でいちばん勉強した日', '自分の記録を、ぬりかえました'];
    if (d.min >= 180) return ['すごい集中力でした', 'この調子で、今日も積み上げよう'];
    if (d.min >= c.rules.stampMin) return ['きのうの自分に、ありがとう', '今日の分も、ここに積み上げよう'];
    return ['始めたことが、いちばんえらい', '今日は' + c.rules.stampMin + '分で、スタンプがもらえます'];
  }

  /* 王冠が降って積もる（丸どうしのぶつかりを、かんたんに計算する。止まったら描くのをやめる） */
  function pile(cv, n, king) {
    var W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1), g = cv.getContext('2d'), P = [], cs = getComputedStyle(cv);
    var gold = cs.getPropertyValue('--yellow').trim(), dark = cs.getPropertyValue('--wood').trim(), R = Math.max(11, Math.min(17, Math.sqrt(W * H * .34 / Math.max(n, 12) / 3.4)));
    var body = new Path2D(CROWN), base = new Path2D(BASE), t = 0, raf = 0, done = false, kx = W / 2, kw = king ? Math.min(H * .62, 190) * .36 : 0;
    cv.width = W * dpr; cv.height = H * dpr;
    for (var i = 0; i < n; i++) { var s = ((i * 0.618034) % 1); P.push({ x: R + s * (W - 2 * R), y: -R - 10, px: 0, py: 0, a: (s - .5) * 1.6, at: Math.floor(i * Math.min(3.4, 96 / n)), on: false }); }
    function step() {
      t++;
      P.forEach(function (p, i) {
        if (!p.on) { if (t < p.at) return; p.on = true; p.px = p.x - ((i * 7) % 5 - 2) * .35; p.py = p.y - 4; }
        var vx = (p.x - p.px) * .985, vy = (p.y - p.py) * .985 + .42; p.px = p.x; p.py = p.y; p.x += vx; p.y += Math.min(vy, 15); p.a += vx * .035;
      });
      for (var k = 0; k < 5; k++) {
        for (var a = 0; a < P.length; a++) { var p = P[a]; if (!p.on) continue;
          for (var b = a + 1; b < P.length; b++) { var q = P[b]; if (!q.on) continue;
            var dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy, m = R * 1.86; if (d2 >= m * m || !d2) continue;
            var d = Math.sqrt(d2), f = (m - d) / d * .5; dx *= f; dy *= f; p.x -= dx; p.y -= dy; q.x += dx; q.y += dy; }
          if (kw && p.y > H - kw * 1.9 && Math.abs(p.x - kx) < kw + R * .3) p.x += p.x < kx ? -1.6 : 1.6;   // 王様の足もとはよける
          if (p.x < R) p.x = R; if (p.x > W - R) p.x = W - R;
          if (p.y > H - R) { p.y = H - R; p.px += (p.x - p.px) * .22; }
        }
      }
    }
    function draw() {
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); var k = R * 2 / 21;
      P.forEach(function (p) { if (!p.on) return; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(k, k); g.translate(-12, -13);
        g.lineWidth = 1.6; g.lineJoin = 'round'; g.strokeStyle = dark; g.stroke(body); g.stroke(base); g.fillStyle = gold; g.fill(body); g.fill(base); g.restore(); });
    }
    function moving() { return t < 130 || P.some(function (p) { return !p.on || Math.abs(p.x - p.px) + Math.abs(p.y - p.py) > .5; }); }
    var acc = 0, prev = 0;
    function loop(now) {   // 端末の速さがちがっても同じ速さで（1秒60コマの計算）
      if (done) return; if (!prev) prev = now; acc = Math.min(acc + now - prev, 100); prev = now;
      while (acc >= 16.6) { step(); acc -= 16.6; }
      draw(); if (t < 420 && moving()) raf = requestAnimationFrame(loop); else done = true;
    }
    return { play: function () { raf = requestAnimationFrame(loop); }, end: function () { if (done) return; done = true; cancelAnimationFrame(raf); for (var i = t; i < 420; i++) step(); draw(); }, stop: function () { done = true; cancelAnimationFrame(raf); } };
  }

  function show(X, c, pv) {
    var d = calc(c), w = words(d, c), rest = !d.min, pg = window.IPPlan && IPPlan.goal(c), T = [], ended = false, pl = null, R = 0;
    var date = X.md(Date.parse(c.start) + d.y * 86400e3), king = rest || d.min < c.rules.stampMin ? KING.rest : d.min >= 180 || d.got || d.most ? KING.great : KING.good;
    var span = d.next ? (d.next - d.from) * 60 : 0, p0 = span ? Math.max(0, d.before - d.from * 60) / span * 100 : 100, p1 = span ? (d.after - d.from * 60) / span * 100 : 100;
    el = document.createElement('div'); el.className = 'kn' + (rest ? ' rest' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'きのうのがんばり');
    el.innerHTML = '<div class="kn-in"><header class="kn-h"><p class="kn-d"><b>きのう</b>' + esc(date) + '</p><h2>' + esc(w[0]) + '</h2><p class="kn-s">' + esc(w[1]) + '</p></header>' +
      (rest ? '' : '<div class="kn-n"><div class="kn-t"><small>勉強した時間</small><b data-n="t">' + hm(0) + '</b></div><div class="kn-c"><small>貯めた' + esc(X.unit) + '</small><b>' + svg('kn-ic') + '<span data-n="c">0</span><em>個</em></b></div></div>') +
      '<div class="kn-stage"><canvas aria-hidden="true"></canvas><img class="kn-king" src="' + king + '" alt="" width="190" height="190"></div>' +
      '<div class="kn-f">' + (rest ? (d.after ? '<dl class="kn-k"><div><dt>これまでの合計</dt><dd>' + hrs(d.after) + '<small>時間</small></dd></div><div><dt>' + esc(X.unit) + '</dt><dd>' + X.comma(d.all) + '<small>個</small></dd></div></dl>' : '')
        : '<div class="kn-row">' + (d.streak ? '<span class="kn-st"><small>スタンプ</small><b>' + d.streak + '</b><small>' + (d.streak > 1 ? '日連続' : '日目') + '</small></span>' : '') +
          '<div class="kn-bar"><p><span>合計 <b>' + hrs(d.after) + '</b>時間</span><span>' + (d.next ? d.next + '時間のメダルまで <b>あと' + (Math.ceil((d.next * 60 - d.after) / 6) / 10) + '</b>時間' : '時間のメダルは、全部取りました') + '</span></p><div class="kn-line"><i style="width:' + p0.toFixed(1) + '%"></i><u style="left:' + p0.toFixed(1) + '%"></u></div></div></div>') +
      '<button class="t-btn go kn-go" type="button">' + (d.last ? '15日間の記録を見る' : rest ? '今日からはじめる' : '今日もはじめる') + '</button>' +
      '<p class="kn-p">' + (!d.last && pg && pg.min ? '今日の計画は <b>' + (Math.round(pg.min / 6) / 10) + '時間</b>' : '&nbsp;') + '</p></div></div>';
    document.body.appendChild(el); document.documentElement.classList.add('kn-lock');
    var q = function (s) { return el.querySelector(s); }, go = q('.kn-go'), me = el;
    function at(ms, f) { T.push(setTimeout(f, ms)); }
    function set(k) { if (rest) return; q('[data-n="t"]').textContent = hm(d.min * k.t); q('[data-n="c"]').textContent = X.comma(Math.round(d.crowns * k.c)); }
    function line() { var u = q('.kn-line u'); if (u) u.style.width = (p1 - p0).toFixed(1) + '%'; }
    function finish() { if (ended) return; ended = true; T.forEach(clearTimeout); cancelAnimationFrame(R); set({ t: 1, c: 1 }); if (pl) pl.end(); me.classList.add('k1', 'k2', 'k3', 'fast'); line(); }
    function close() { T.forEach(clearTimeout); cancelAnimationFrame(R); if (pl) pl.stop(); document.removeEventListener('keydown', key); document.documentElement.classList.remove('kn-lock'); me.classList.add('bye'); setTimeout(function () { me.remove(); }, rm() ? 0 : 260); el = null; }
    function key(e) { if (e.key === 'Escape') close(); }
    go.onclick = function (e) { e.stopPropagation(); close(); }; el.onclick = finish; document.addEventListener('keydown', key);
    if (rest && d.all) { pl = pile(q('canvas'), Math.min(d.all, 60), true); pl.end(); }   // お休みの日：今まで貯めた王冠が、積もったまま残っている
    else if (d.crowns) pl = pile(q('canvas'), Math.min(d.crowns, 60), true);   // 絵の数は60個まで（数字は本当の数）
    try { go.focus({ preventScroll: true }); } catch (e) {}
    if (rm() || pv === '2') return finish();
    void el.offsetWidth; el.classList.add('k1');
    if (rest) { at(500, function () { el && me.classList.add('k2', 'k3'); ended = true; }); return; }
    var t0 = 0, D1 = 1500, S2 = 700, D2 = 1900, out = function (x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); };
    (function tick(now) { if (ended) return; if (now) { if (!t0) t0 = now; var x = now - t0; set({ t: out((x - 250) / D1), c: out((x - S2) / D2) }); if (x > S2 + D2) return; } R = requestAnimationFrame(tick); })();
    at(S2 - 200, function () { if (pl) pl.play(); });
    at(2300, function () { me.classList.add('k2'); if (d.streak && navigator.vibrate) try { navigator.vibrate(18); } catch (e) {} });
    at(2700, function () { me.classList.add('k3'); line(); });
    at(4200, function () { ended = true; });
  }

  window.Kinou = {
    maybe: function (X) {   // 自習室を描いた後に呼ばれる
      if (el) return; var c = X.st.camp, q = new URLSearchParams(location.search);
      if (!c || !c.me || c.today < 1 || c.today > c.days) return;
      if (X.PV) { if (q.get('kinou') && !shown) { shown = true; show(X, c, q.get('kinou')); } return; }
      var day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), v = day + ' ' + c.me.code;
      if (shown === v || c.today !== Math.floor((Date.now() - Date.parse(c.start)) / 86400e3)) return;   // 日づけが変わる前に読んだ中身では出さない
      try { if (localStorage.getItem(KEY) === v) return; localStorage.setItem(KEY, v); } catch (e) {}
      shown = v; show(X, c);
    }
  };
})();
