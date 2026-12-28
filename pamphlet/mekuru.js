/* めくるパンフレット。横に広い画面は見開き、せまい画面は1ページずつ。紙は縦に細く分けて少しずつ回し、しなるように見せる */
(function () {
  'use strict';
  var P = window.PANFU, N = P.n, $ = function (i) { return document.getElementById(i); }, st = $('st'), bk = $('bk'), rg = $('rg');
  // その見開きの中身（はじまりのページ, 名前）
  var T = [[1, '表紙'], [2, '「行きたい」を、しまわないで'], [4, '迷う時間を、なくす'], [6, '楽ではない。でも、迷わない'], [8, '今日やること'], [10, '点が上がるまで'], [12, '1年の進み方'], [14, '学部別の問題集'], [16, '10冊の中身と解説'], [18, '自習室'], [20, 'つまずく瞬間'], [22, '質問と添削'], [24, '1週間のやりきり'], [26, '保護者の方へ'], [28, '合格者10人'], [30, '合格者の話'], [32, '6人の体験'], [34, '親子の話'], [36, '代表から'], [38, '合わない人、合う人'], [40, 'よくある質問'], [42, 'さあ、一緒にがんばろう'], [44, '裏表紙']];
  var LINE = P.links[43][0][0], K = 16, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var pno = 1, two = false, W = 0, H = 0, busy = false, leaf = null, done = {};
  var src = function (n) { return 'p/' + (n < 10 ? '0' : '') + n + '.webp?v=' + P.v; }, name = function (n) { var r = ''; T.forEach(function (t) { if (t[0] <= n) r = t[1]; }); return r; };
  $('ln').href = LINE;

  function load(n) { if (n < 1 || n > N || done[n]) return; var i = done[n] = new Image(); i.src = src(n); }
  // 見開きの番号 ⇔ ページ：0=[なし,1] 1=[2,3] … 22=[44,なし]
  function idx() { return two ? pno >> 1 : pno - 1; } function last() { return two ? N >> 1 : N - 1; }
  function pages(i) { return two ? [i ? 2 * i : 0, 2 * i + 1 > N ? 0 : 2 * i + 1] : [0, i + 1]; }
  function links(n, box) { (P.links[n] || []).forEach(function (l) { var a = document.createElement('a'); a.href = l[0]; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', /liff/.test(l[0]) ? '公式LINEで相談する' : '動画を見る'); a.draggable = false; a.style.cssText = 'left:' + l[1] + '%;top:' + l[2] + '%;width:' + l[3] + '%;height:' + l[4] + '%'; box.appendChild(a); }); }
  function page(n, right) {
    if (!n) return null; var d = document.createElement('div'); d.className = 'pg'; d.style.cssText = 'left:' + (two && right ? W : 0) + 'px;width:' + W + 'px;height:' + H + 'px';
    var im = new Image(); im.alt = name(n) + '（' + n + 'ページ）'; im.src = src(n); im.draggable = false; d.appendChild(im);
    if (two) { var g = document.createElement('div'); g.className = 'gt'; g.style.background = right ? 'linear-gradient(90deg,#2a0f0c2e,#2a0f0c00 7%)' : 'linear-gradient(270deg,#2a0f0c2e,#2a0f0c00 7%)'; if (n > 1 && n < N) d.appendChild(g); }
    var s = document.createElement('div'); s.className = 'sh'; d.appendChild(s); links(n, d); return d;
  }
  function shift(i) { return !two ? 0 : i === 0 ? -W / 2 : i === last() ? W / 2 : 0; }
  function draw() {
    var i = idx(), p = pages(i); bk.textContent = ''; leaf = null; if (two) p[0] && bk.appendChild(page(p[0], false)); p[1] && bk.appendChild(page(p[1], true));
    bk.style.transform = 'translateX(' + shift(i) + 'px)'; info(); for (var k = -2; k < 7; k++) load(pno + k);
  }
  function info() {
    var i = idx(), p = pages(i).filter(Boolean); $('nt').textContent = name(p[0]); $('nn').textContent = p.join('〜') + ' / ' + N + 'ページ';
    rg.max = last(); rg.value = i; rg.style.setProperty('--v', i / last() * 100 + '%'); $('pv').disabled = !i; $('nx').disabled = i === last();
    try { history.replaceState(null, '', pno > 1 ? '#p' + pno : location.pathname + location.search); } catch (e) {}
  }
  function size() {
    var w = st.clientWidth, h = st.clientHeight, was = two; two = w > h * 1.05; var m = w < 600 ? 12 : 28;
    H = Math.min(h - 16, (w - m * 2) / (two ? 2 : 1) * 297 / 210); W = Math.round(H * 210 / 297); H = Math.round(H);
    if (was !== two && two) pno = pno > 1 ? pno - pno % 2 : 1;
    bk.style.width = (two ? 2 * W : W) + 'px'; bk.style.height = H + 'px'; bk.style.left = (w - (two ? 2 * W : W)) / 2 + 'px'; bk.style.top = (h - H) / 2 + 'px'; bk.style.perspectiveOrigin = '50% 50%'; draw();
  }

  /* めくる紙を作る。dir=1 次へ、-1 前へ。前へは「次へ」を逆向きに動かす */
  function start(dir) {
    var a = idx(), b = a + dir; if (b < 0 || b > last()) return null; var lo = pages(Math.min(a, b)), hi = pages(Math.max(a, b)), front = lo[1], back = two ? hi[0] : 0;
    [lo[0], lo[1], hi[0], hi[1]].forEach(load); bk.textContent = '';
    var under = [two && lo[0] ? page(lo[0], false) : null, hi[1] ? page(hi[1], true) : null]; under.forEach(function (e) { e && bk.appendChild(e); });
    var L = document.createElement('div'); L.id = 'lf'; L.style.cssText = 'display:block;left:' + (two ? W : 0) + 'px;width:' + W + 'px;height:' + H + 'px'; var par = L, S = [], sw = W / K;
    for (var i = 0; i < K; i++) {
      var s = document.createElement('div'); s.className = 's'; s.style.cssText = 'left:' + (i ? sw : 0) + 'px;width:' + sw + 'px'; var bg = 'background-size:' + W + 'px ' + H + 'px;';
      s.innerHTML = '<div class="f" style="' + bg + 'background-image:url(' + src(front) + ');background-position:' + -i * sw + 'px 0"><i></i></div><div class="f b" style="transform-origin:' + sw / 2 + 'px 50%;' + (back ? bg + 'background-image:url(' + src(back) + ');background-position:' + -(W - (i + 1) * sw) + 'px 0' : 'background-color:#f3ece2') + '"><i></i></div>';
      par.appendChild(s); par = s; S.push([s, s.children[0].firstChild, s.children[1].firstChild]);
    }
    bk.appendChild(L); leaf = { dir: dir, to: b, from: a, S: S, u: under, t: dir > 0 ? 0 : 1 }; pose(leaf.t); return leaf;
  }
  var ease = function (x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
  function pose(t) {
    var prev = 0, k = .3, fp = 0, bp = 0, g = function (a, b) { return 'linear-gradient(90deg,rgba(42,15,12,' + a.toFixed(3) + '),rgba(42,15,12,' + b.toFixed(3) + '))'; }; leaf.t = t;
    leaf.S.forEach(function (s, i) { var u = i / (K - 1), a = -180 * ease(t * (1 + k) - k * (1 - u)); s[0].style.transform = 'rotateY(' + (a - prev) + 'deg)'; prev = a; var q = Math.sin(-a * Math.PI / 180); s[1].style.background = g(fp, fp = q * .3); s[2].style.background = g(q * .22, bp); bp = q * .22; });
    var d = Math.sin(t * Math.PI); leaf.u.forEach(function (e, j) { if (!e) return; var s = e.querySelector('.sh'); s.style.background = j ? 'linear-gradient(90deg,#2a0f0c77,#2a0f0c00 75%)' : 'linear-gradient(270deg,#2a0f0c77,#2a0f0c00 75%)'; s.style.opacity = d * .7; });
    var x = shift(Math.min(leaf.from, leaf.to)), y = shift(Math.max(leaf.from, leaf.to)); bk.style.transition = 'none'; bk.style.transform = 'translateX(' + (x + (y - x) * ease(t)) + 'px)';
  }
  function finish(ok, ms) {
    var l = leaf, s = l.t, e = (ok ? l.dir > 0 : l.dir < 0) ? 1 : 0, t0 = performance.now(); busy = true; ms = Math.max(180, ms * Math.abs(e - s));
    (function f(now) { var x = Math.min(1, Math.max(0, (now - t0) / ms)); pose(s + (e - s) * (x < 1 ? 1 - Math.pow(1 - x, 2.2) : 1)); if (x < 1) return requestAnimationFrame(f); if (ok) go(l.to); else draw(); busy = false; })(t0);
  }
  function go(i) { pno = two ? Math.max(1, 2 * i) : i + 1; draw(); }
  function flip(dir) { if (busy || leaf) return; var b = idx() + dir; if (b < 0 || b > last()) return; if (still) return go(b); var im = pages(b).filter(Boolean).map(function (n) { load(n); return done[n].decode ? done[n].decode().catch(function () {}) : 0; }); busy = true; Promise.race([Promise.all(im), new Promise(function (r) { setTimeout(r, 700); })]).then(function () { busy = false; if (!leaf && start(dir)) finish(true, 900); }); }

  /* 指・マウスで引くと、紙がついてくる */
  var D = null, zoomed = function () { return window.visualViewport && visualViewport.scale > 1.05; };
  st.addEventListener('pointerdown', function (e) { if (D && e.pointerId !== D.id) { if (leaf && !busy) finish(false, 300); D = null; return; } if (busy || zoomed() || e.button) return; D = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), m: false }; });
  addEventListener('pointermove', function (e) {
    if (!D || e.pointerId !== D.id) return; var dx = e.clientX - D.x;
    if (!D.m) { if (Math.abs(dx) < 8 || still) return; if (Math.abs(dx) < Math.abs(e.clientY - D.y)) return; D.m = true; if (!start(dx < 0 ? 1 : -1)) { D = null; return; } }
    if (leaf && !busy) { var q = Math.min(.96, Math.max(0, -dx * (leaf.dir > 0 ? 1 : -1) / (W * (two ? 1.7 : 1.05)))); pose(leaf.dir > 0 ? q : 1 - q); D.q = q; }
  });
  function up(e) {
    if (!D || e.pointerId !== D.id) return; var d = D, dx = e.clientX - d.x; D = null;
    if (d.m) { block = performance.now(); if (leaf && !busy) finish(e.type !== 'pointercancel' && (d.q > .32 || Math.abs(dx) / (performance.now() - d.t) > .45 && Math.abs(dx) > 24 && dx * leaf.dir < 0), 620); return; }
    if (e.type === 'pointercancel' || Math.abs(dx) > 8 || Math.abs(e.clientY - d.y) > 8) { if (still && Math.abs(dx) > 40) flip(dx < 0 ? 1 : -1); return; }
    if (e.target.closest && e.target.closest('a')) return; var r = st.getBoundingClientRect(); flip(e.clientX > r.left + r.width / 2 ? 1 : -1);
  }
  var block = -1e4; addEventListener('pointerup', up); addEventListener('pointercancel', up); st.addEventListener('click', function (e) { if (performance.now() - block < 350) e.preventDefault(); }, true); st.addEventListener('dragstart', function (e) { e.preventDefault(); });
  if (window.visualViewport) visualViewport.addEventListener('resize', function () { st.classList.toggle('z', zoomed()); });

  $('nx').onclick = function () { flip(1); }; $('pv').onclick = function () { flip(-1); };
  rg.oninput = function () { if (!busy && !leaf) go(+rg.value); };
  addEventListener('keydown', function (e) { if (zm.classList.contains('on')) { if (e.key === 'Escape') shut(); return; } if (e.target === rg) return; if (e.key === 'ArrowRight') flip(1); if (e.key === 'ArrowLeft') flip(-1); });

  /* 大きくして読む：今のページを、指やホイールで動かして読む */
  var zm = $('zm'); function shut() { zm.classList.remove('on'); zm.textContent = ''; $('zo').focus(); }
  $('zo').onclick = function () { if (busy || leaf) return; var p = pages(idx()).filter(Boolean), one = Math.max(860, Math.min(1400, innerWidth / p.length)), d = document.createElement('div'); d.style.cssText = 'width:' + one * p.length + 'px;display:flex'; p.forEach(function (n) { var b = document.createElement('div'); b.style.cssText = 'width:' + one + 'px;flex:none'; var i = new Image(); i.src = src(n); i.alt = name(n) + '（' + n + 'ページ）'; b.appendChild(i); links(n, b); d.appendChild(b); }); zm.textContent = ''; zm.appendChild(d); zm.classList.add('on'); zm.scrollTo(0, 0); $('zx').focus({ preventScroll: true }); };
  $('zx').onclick = shut;

  var m = location.hash.match(/^#p(\d+)$/); if (m) pno = Math.min(N, Math.max(1, +m[1])); two = innerWidth > innerHeight * 1.05; if (two && pno > 1) pno -= pno % 2;
  var tm; addEventListener('resize', function () { if (zoomed()) return; clearTimeout(tm); tm = setTimeout(function () { if (!leaf && !busy) size(); }, 120); }); size();
})();
