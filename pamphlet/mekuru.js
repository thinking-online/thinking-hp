/* めくるパンフレット。スマホもPCも見開き（塾長 2026/12/28）。気になる所は、2本の指・2回たたく・Ctrl＋ホイールで、その場で広げる。
   紙は縦に細く分けて少しずつ回し、しなるように見せる */
(function () {
  'use strict';
  var P = window.PANFU, N = P.n, $ = function (i) { return document.getElementById(i); }, st = $('st'), vw = $('vw'), bk = $('bk'), ht = $('ht'), rg = $('rg');
  // その見開きの中身（はじまりのページ, 名前）
  var T = [[1, '表紙'], [2, '「行きたい」を、しまわないで'], [4, '迷う時間を、なくす'], [6, '楽ではない。でも、迷わない'], [8, '今日やること'], [10, '点が上がるまで'], [12, '1年の進み方'], [14, '学部別の問題集'], [16, '10冊の中身と解説'], [18, '自習室'], [20, 'つまずく瞬間'], [22, '質問と添削'], [24, '1週間のやりきり'], [26, '保護者の方へ'], [28, '合格者10人'], [30, '合格者の話'], [32, '6人の体験'], [34, '親子の話'], [36, '代表から'], [38, '合わない人、合う人'], [40, 'よくある質問'], [42, 'さあ、一緒にがんばろう'], [44, '裏表紙']];
  var LINE = P.links[43][0][0], K = 16, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var pno = 1, W = 0, H = 0, busy = false, leaf = null, done = {};
  var src = function (n) { return 'p/' + (n < 10 ? '0' : '') + n + '.webp?v=' + P.v; }, name = function (n) { var r = ''; T.forEach(function (t) { if (t[0] <= n) r = t[1]; }); return r; };
  $('ln').href = LINE;

  function load(n) { if (n < 1 || n > N || done[n]) return; var i = done[n] = new Image(); i.src = src(n); }
  // 見開きの番号 ⇔ ページ：0=[なし,1] 1=[2,3] … 22=[44,なし]
  function idx() { return pno >> 1; } function last() { return N >> 1; }
  function pages(i) { return [i ? 2 * i : 0, 2 * i + 1 > N ? 0 : 2 * i + 1]; }
  function links(n, box) { (P.links[n] || []).forEach(function (l) { var a = document.createElement('a'); a.href = l[0]; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', /liff/.test(l[0]) ? '公式LINEで相談する' : '動画を見る'); a.draggable = false; a.style.cssText = 'left:' + l[1] + '%;top:' + l[2] + '%;width:' + l[3] + '%;height:' + l[4] + '%'; box.appendChild(a); }); }
  function page(n, right) {
    if (!n) return null; var d = document.createElement('div'); d.className = 'pg'; d.style.cssText = 'left:' + (right ? W : 0) + 'px;width:' + W + 'px;height:' + H + 'px';
    var im = new Image(); im.alt = name(n) + '（' + n + 'ページ）'; im.src = src(n); im.draggable = false; d.appendChild(im);
    if (n > 1 && n < N) { var g = document.createElement('div'); g.className = 'gt'; g.style.background = 'linear-gradient(' + (right ? 90 : 270) + 'deg,#2a0f0c2e,#2a0f0c00 7%)'; d.appendChild(g); }
    var s = document.createElement('div'); s.className = 'sh'; d.appendChild(s); links(n, d); return d;
  }
  // 表紙と裏表紙は1枚だけなので、画面いっぱいまで大きく。開くと見開きの大きさに
  function place(i) { return i === 0 || i === last() ? [(i ? 1 : -1) * W / 2 * C, C] : [0, 1]; }
  function put(a) { bk.style.transform = 'translateX(' + a[0] + 'px) scale(' + a[1] + ')'; }
  function draw() {
    var i = idx(), p = pages(i); bk.textContent = ''; leaf = null; p[0] && bk.appendChild(page(p[0], false)); p[1] && bk.appendChild(page(p[1], true));
    put(place(i)); info(); for (var k = -2; k < 7; k++) load(pno + k);
  }
  function info() {
    var i = idx(), p = pages(i).filter(Boolean); $('nt').textContent = name(p[0]); $('nn').textContent = p.join('〜') + ' / ' + N + 'ページ';
    rg.max = last(); rg.value = i; rg.style.setProperty('--v', i / last() * 100 + '%'); $('pv').disabled = !i; $('nx').disabled = i === last();
    try { history.replaceState(null, '', pno > 1 ? '#p' + pno : location.pathname + location.search); } catch (e) {}
  }
  function size() {
    sw = st.clientWidth; sh = st.clientHeight; var m = sw < 600 ? 8 : 28;
    H = Math.min(sh - 16, (sw - m * 2) / 2 * 297 / 210); W = Math.round(H * 210 / 297); H = Math.round(H); C = Math.max(1, Math.min((sw - m * 4) / W, (sh - 16) / H));
    bk.style.width = 2 * W + 'px'; bk.style.height = H + 'px'; bk.style.left = sw / 2 - W + 'px'; bk.style.top = (sh - H) / 2 + 'px'; ht.style.display = sh - H > 90 ? '' : 'none'; zoom(1, 0, 0); draw();
  }

  /* 広げる：s 倍。x・y は動かした量。紙の外まで行きすぎないように止める */
  var sw = 0, sh = 0, C = 1, Z = { s: 1, x: 0, y: 0 }, MAX = 7, za = 0;
  function zoom(s, x, y) {
    s = Math.min(MAX, Math.max(1, s)); var i = idx(), one = i === 0 || i === last(), w = one ? W * C : 2 * W, h = one ? H * C : H, fit = function (v, len, box) { var b = len * s, lo = (box - len) / 2 * s; return b <= box - 16 ? box / 2 - box / 2 * s : Math.min(8 - lo, Math.max(box - 8 - lo - b, v)); };
    Z = s < 1.02 ? { s: 1, x: 0, y: 0 } : { s: s, x: fit(x, w, sw), y: fit(y, h, sh) };
    vw.style.transform = Z.s === 1 ? '' : 'translate(' + Z.x + 'px,' + Z.y + 'px) scale(' + Z.s + ')'; st.classList.toggle('z', Z.s > 1); $('zo').textContent = Z.s > 1 ? 'もとにもどす' : '大きくする'; if (Z.s > 1) ht.classList.add('of');
  }
  // 画面の (px,py) の所を動かさずに s 倍にする
  function at(s, px, py, z) { z = z || Z; s = Math.min(MAX, Math.max(1, s)); return [s, px - (px - z.x) * s / z.s, py - (py - z.y) * s / z.s]; }
  function glide(to) { cancelAnimationFrame(za); var a = Z, t0 = performance.now(); if (still) return zoom.apply(null, to); (function f(now) { var x = ease(Math.min(1, Math.max(0, now - t0) / 260)); zoom(a.s + (to[0] - a.s) * x, a.x + (to[1] - a.x) * x, a.y + (to[2] - a.y) * x); if (x < 1) za = requestAnimationFrame(f); })(t0); }
  function big() { return Math.min(MAX, Math.max(2, 760 / W)); }

  /* めくる紙を作る。dir=1 次へ、-1 前へ。前へは「次へ」を逆向きに動かす */
  function start(dir) {
    var a = idx(), b = a + dir; if (b < 0 || b > last()) return null; var lo = pages(Math.min(a, b)), hi = pages(Math.max(a, b)), front = lo[1], back = hi[0];
    [lo[0], front, back, hi[1]].forEach(load); bk.textContent = '';
    var under = [lo[0] ? page(lo[0], false) : null, hi[1] ? page(hi[1], true) : null]; under.forEach(function (e) { e && bk.appendChild(e); });
    var L = document.createElement('div'); L.id = 'lf'; L.style.cssText = 'display:block;left:' + W + 'px;width:' + W + 'px;height:' + H + 'px'; var par = L, S = [], q = W / K;
    for (var i = 0; i < K; i++) {
      var s = document.createElement('div'); s.className = 's'; s.style.cssText = 'left:' + (i ? q : 0) + 'px;width:' + q + 'px'; var bg = 'background-size:' + W + 'px ' + H + 'px;background-image:url(';
      s.innerHTML = '<div class="f" style="' + bg + src(front) + ');background-position:' + -i * q + 'px 0"><i></i></div><div class="f b" style="transform-origin:' + q / 2 + 'px 50%;' + bg + src(back) + ');background-position:' + -(W - (i + 1) * q) + 'px 0"><i></i></div>';
      par.appendChild(s); par = s; S.push([s, s.children[0].firstChild, s.children[1].firstChild]);
    }
    bk.appendChild(L); leaf = { dir: dir, to: b, from: a, S: S, u: under, t: dir > 0 ? 0 : 1 }; pose(leaf.t); return leaf;
  }
  var ease = function (x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
  function pose(t) {
    var prev = 0, k = .3, fp = 0, bp = 0, g = function (a, b) { return 'linear-gradient(90deg,rgba(42,15,12,' + a.toFixed(3) + '),rgba(42,15,12,' + b.toFixed(3) + '))'; }; leaf.t = t;
    leaf.S.forEach(function (s, i) { var u = i / (K - 1), a = -180 * ease(t * (1 + k) - k * (1 - u)); s[0].style.transform = 'rotateY(' + (a - prev) + 'deg)'; prev = a; var q = Math.sin(-a * Math.PI / 180); s[1].style.background = g(fp, fp = q * .3); s[2].style.background = g(q * .22, bp); bp = q * .22; });
    var d = Math.sin(t * Math.PI); leaf.u.forEach(function (e, j) { if (!e) return; var s = e.querySelector('.sh'); s.style.background = j ? 'linear-gradient(90deg,#2a0f0c77,#2a0f0c00 75%)' : 'linear-gradient(270deg,#2a0f0c77,#2a0f0c00 75%)'; s.style.opacity = d * .7; });
    var x = place(Math.min(leaf.from, leaf.to)), y = place(Math.max(leaf.from, leaf.to)), e = ease(t); put([x[0] + (y[0] - x[0]) * e, x[1] + (y[1] - x[1]) * e]);
  }
  function finish(ok, ms) {
    var l = leaf, s = l.t, e = (ok ? l.dir > 0 : l.dir < 0) ? 1 : 0, t0 = performance.now(); busy = true; ms = Math.max(180, ms * Math.abs(e - s));
    (function f(now) { var x = Math.min(1, Math.max(0, (now - t0) / ms)); pose(s + (e - s) * (x < 1 ? 1 - Math.pow(1 - x, 2.2) : 1)); if (x < 1) return requestAnimationFrame(f); if (ok) go(l.to); else draw(); busy = false; })(t0);
  }
  function go(i) { pno = Math.max(1, 2 * i); zoom(1, 0, 0); draw(); }
  function flip(dir) { if (busy || leaf) return; if (Z.s > 1) zoom(1, 0, 0); var b = idx() + dir; if (b < 0 || b > last()) return; if (still) return go(b); var im = pages(b).filter(Boolean).map(function (n) { load(n); return done[n].decode ? done[n].decode().catch(function () {}) : 0; }); busy = true; Promise.race([Promise.all(im), new Promise(function (r) { setTimeout(r, 700); })]).then(function () { busy = false; if (!leaf && start(dir)) finish(true, 900); }); }

  /* 指・マウス。1本で引く＝めくる（広げている時は動かす）、2本＝広げる、1回たたく＝めくる、2回たたく＝広げる／もどす */
  var F = {}, D = null, B = null, tap = null, block = -1e4, box = function (e) { var r = st.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function two() { var k = Object.keys(F); if (k.length < 2) return null; var a = F[k[0]], b = F[k[1]]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]) || 1]; }
  st.addEventListener('pointerdown', function (e) {
    if (e.button) return; cancelAnimationFrame(za); F[e.pointerId] = box(e);
    if (Object.keys(F).length === 2) { if (leaf && !busy) finish(false, 200); D = null; clearTimeout(tap && tap.id); tap = null; var c = two(); B = { c: c, z: Z }; return; }
    if (!busy) D = { id: e.pointerId, p: box(e), t: performance.now(), m: false, z: Z };
  });
  addEventListener('pointermove', function (e) {
    if (!F[e.pointerId]) return; F[e.pointerId] = box(e);
    if (B) { var c = two(); if (!c || leaf) return; var s = Math.min(MAX, Math.max(1, B.z.s * c[2] / B.c[2])); zoom(s, c[0] - (B.c[0] - B.z.x) * s / B.z.s, c[1] - (B.c[1] - B.z.y) * s / B.z.s); block = performance.now(); return; }
    if (!D || e.pointerId !== D.id) return; var q = box(e), dx = q[0] - D.p[0], dy = q[1] - D.p[1];
    if (!D.m && Math.hypot(dx, dy) < 8) return;
    if (D.z.s > 1) { D.m = true; zoom(D.z.s, D.z.x + dx, D.z.y + dy); return; }
    if (!D.m) { if (still || Math.abs(dx) < Math.abs(dy)) return; D.m = true; if (!start(dx < 0 ? 1 : -1)) { D = null; return; } }
    if (leaf && !busy) { var v = Math.min(.96, Math.max(0, -dx * leaf.dir / Math.min(W * 1.7, sw * .8))); pose(leaf.dir > 0 ? v : 1 - v); D.q = v; }
  });
  function up(e) {
    if (!F[e.pointerId]) return; delete F[e.pointerId]; if (B) { if (!Object.keys(F).length) B = null; block = performance.now(); return; }
    if (!D || e.pointerId !== D.id) return; var d = D, q = box(e), dx = q[0] - d.p[0], dy = q[1] - d.p[1], no = e.type === 'pointercancel'; D = null;
    if (d.m) { block = performance.now(); if (leaf && !busy) finish(!no && (d.q > .32 || Math.abs(dx) / (performance.now() - d.t) > .45 && Math.abs(dx) > 24 && dx * leaf.dir < 0), 620); return; }
    if (no || Math.hypot(dx, dy) > 8) { if (still && Math.abs(dx) > 40 && Z.s === 1) flip(dx < 0 ? 1 : -1); return; }
    if (e.target.closest && e.target.closest('a')) return;
    if (tap && Math.hypot(tap.p[0] - q[0], tap.p[1] - q[1]) < 36) { clearTimeout(tap.id); tap = null; glide(Z.s > 1 ? [1, 0, 0] : at(big(), q[0], q[1])); return; }
    tap = { p: q, id: setTimeout(function () { tap = null; if (Z.s === 1) flip(q[0] > sw / 2 ? 1 : -1); }, 260) };
  }
  addEventListener('pointerup', up); addEventListener('pointercancel', up); st.addEventListener('click', function (e) { if (performance.now() - block < 350) e.preventDefault(); }, true); st.addEventListener('dragstart', function (e) { e.preventDefault(); });
  // PC：Ctrl＋ホイール（トラックパッドの2本指で広げるのも同じ）で広げる。広げている時は、ホイールで動かす
  st.addEventListener('wheel', function (e) { if (leaf || busy) return; if (e.ctrlKey || e.metaKey) { e.preventDefault(); var p = box(e); zoom.apply(null, at(Z.s * Math.exp(-e.deltaY * .008), p[0], p[1])); } else if (Z.s > 1) { e.preventDefault(); zoom(Z.s, Z.x - e.deltaX, Z.y - e.deltaY); } }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  $('nx').onclick = function () { flip(1); }; $('pv').onclick = function () { flip(-1); };
  $('zo').onclick = function () { if (busy || leaf) return; glide(Z.s > 1 ? [1, 0, 0] : at(big(), idx() === 0 || idx() === last() ? sw / 2 : sw / 2 - W, (sh - H) / 2)); };
  rg.oninput = function () { if (!busy && !leaf) go(+rg.value); };
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && Z.s > 1) return glide([1, 0, 0]); if (e.target === rg) return; if (e.key === 'ArrowRight') flip(1); if (e.key === 'ArrowLeft') flip(-1); });

  if (!matchMedia('(pointer:coarse)').matches) ht.textContent = '気になる所は、ダブルクリックで大きくなります';
  var open = location.hash === '#open';   // トップページから来た時は、表紙がひとりでに開く
  var m = location.hash.match(/^#p(\d+)$/); if (m) pno = Math.min(N, Math.max(1, +m[1])); if (pno > 1) pno -= pno % 2;
  var tm; addEventListener('resize', function () { clearTimeout(tm); tm = setTimeout(function () { if (!leaf && !busy && (st.clientWidth !== sw || st.clientHeight !== sh)) size(); }, 120); }); size(); if (open) setTimeout(function () { if (idx() === 0) flip(1); }, 700);
})();
