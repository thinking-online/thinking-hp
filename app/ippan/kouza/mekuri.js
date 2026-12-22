/*
 * 紙の冊子のように、ページをめくって読む部品（塾長 2026/12/22：電子パンフレットを、ページを実際にめくる感じに）
 *   Mekuri.open({ name, n, page(i) → 要素, ratio, toc: [[ページ, 名前], …], start, chip: [ページ, 言葉], list, onClose,
 *                 range（下のつまみ。ページの多い本）, keep（絵の本：前後 keep ページより遠い紙は捨てる）, onPage(i) })
 *   返る物：{ close, go(ページ), turn(1|-1), msg(文, 押した時) … 紙の上に知らせを出す, papers() … いま用意してある紙 }
 * - 中身の取り方（page）は呼ぶ側が決める。文字の紙面（パンフレット）でも、絵のページ（テキスト）でも使える。
 *   ページの要素には --u（紙の幅 ÷ 84）が入るので、文字の紙面は calc(var(--u) * 数) で大きさを決める
 * - めくり方：紙の角（C）と指（F）を結ぶ線の、まん中で直角に折る。折り目より外は、裏面を折り返して重ねる。
 *   切り取りは overflow の箱を回すだけ（clip-path を毎コマ描き直さない）ので、古めのスマホでも軽い
 * - スマホの縦は1ページ、横と広い画面は見開き。表紙と裏表紙は1枚
 * - 動きを減らす設定の人には、めくる動きを出さずに切りかえる。色は var(--名前) だけ（mekuri.css）
 */
(function () {
  'use strict';
  var M = null;   // 開いている冊子
  function el(c, tag) { var e = document.createElement(tag || 'div'); if (c) e.className = c; return e; }
  function btn(a, t, l) { return '<button type="button" data-mq="' + a + '"' + (l ? ' aria-label="' + l + '"' : '') + '>' + t + '</button>'; }
  var YA = { prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>' };

  function open(o) {
    if (M) return; var still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    var E = el('mq'), P = {}, W = 0, H = 0, two = false, at = 1, zoom = 0, T = null, raf = 0, back = document.activeElement, sy = window.pageYOffset, dead = false, wide0 = 0;
    E.setAttribute('role', 'dialog'); E.setAttribute('aria-modal', 'true'); E.setAttribute('aria-label', o.name); E.tabIndex = -1;
    E.innerHTML = '<div class="mq-top">' + btn('close', o.closeLabel || 'とじる') + '<b>' + o.name + '</b>' + btn('zoom', '大きく') + '</div>' +
      '<div class="mq-st"><div class="mq-bk"><div class="mq-lay base"></div><div class="mq-sh"><i></i></div><div class="mq-cut"><div class="mq-in"></div></div></div></div>' +
      '<div class="mq-bot' + (o.range ? ' rg' : '') + '">' + (o.range ? '<input type="range" min="1" max="' + o.n + '" value="1" aria-label="ページをえらぶ">' : '') + btn('prev', YA.prev, '前のページ') + '<button type="button" data-mq="toc" class="mq-no" aria-live="polite"></button>' + btn('next', YA.next, '次のページ') + '</div>' +
      (o.chip ? '<button type="button" class="mq-chip" data-go="' + o.chip[0] + '">' + o.chip[1] + '</button>' : '') +
      '<div class="mq-toc" hidden><div role="dialog" aria-label="もくじ"><h2>もくじ</h2><ul>' + o.toc.map(function (t) { return '<li><button type="button" data-go="' + t[0] + '"><span>' + t[1] + '</span><b>' + t[0] + '</b></button></li>'; }).join('') + '</ul>' + (o.list ? '<a href="' + o.list + '" rel="noreferrer">たてに並べて見る</a>' : '') + btn('toc', 'もくじをとじる') + '</div></div><div class="mq-msg" role="status" hidden></div>';
    document.body.appendChild(E);
    function q(s) { return E.querySelector(s); }
    var st = q('.mq-st'), bk = q('.mq-bk'), base = q('.base'), cut = q('.mq-cut'), inn = q('.mq-in'), sh = q('.mq-sh'), shi = sh.firstChild, rg = q('.mq-bot input');

    /* ---- 紙 ---- */
    function pg(i) { if (i < 1 || i > o.n) return null; if (!P[i]) { var e = el('mq-pg' + (i % 2 ? '' : ' l')); e.dataset.i = i; e.appendChild(o.page(i)); P[i] = e; } return P[i]; }
    function left(i) { return i % 2 ? i - 1 : i; }   // 見開きの左のページ（表紙は 0）
    function step(d) { var t = two ? left(at) + 2 * d : at + d; return two ? (t < 0 || t > o.n ? 0 : Math.max(1, t)) : t < 1 || t > o.n ? 0 : t; }
    function can(d) { return two ? (d > 0 ? left(at) + 2 <= o.n : left(at) > 0) : !!step(d); }
    function put(box, e, x) { if (!e) return; e.style.transform = x ? 'translateX(' + x + 'px)' : ''; if (e.parentNode !== box) box.appendChild(e); }
    function want() { var L = left(at); return two ? [L - 2, L - 1, L, L + 1, L + 2, L + 3] : [at - 1, at, at + 1]; }
    // 止まっている時：今のページを出し、前後は見えない所に置いておく（めくり始めに絵を待たせない）
    function rest() {
      var L = left(at), S = two ? [L, L + 1] : [at], K = want();
      Object.keys(P).forEach(function (k) { if (K.indexOf(+k) < 0 && P[k].parentNode) P[k].parentNode.removeChild(P[k]); });
      K.forEach(function (i) { var e = pg(i); if (!e) return; e.classList.toggle('off', S.indexOf(i) < 0); e.classList.remove('un'); if (S.indexOf(i) < 0) e.setAttribute('aria-hidden', 'true'); else e.removeAttribute('aria-hidden'); put(base, e, two && i % 2 === 0 ? -W : 0); });
      [].slice.call(inn.children).forEach(function (e) { if (!e.classList.contains('mq-pg')) inn.removeChild(e); });
      cut.style.display = sh.style.display = 'none'; shift(1);
      var a = two ? [L, L + 1].filter(function (i) { return i >= 1 && i <= o.n; }) : [at];
      q('.mq-no').innerHTML = '<b>' + a.join('–') + '</b><span>／' + o.n + '</span><em>もくじ</em>';
      q('[data-mq="prev"]').disabled = !can(-1); q('[data-mq="next"]').disabled = !can(1);
      E.dataset.at = at; if (rg) rg.value = at; if (o.onPage) o.onPage(at); if (o.keep) Object.keys(P).forEach(function (k) { if (Math.abs(k - at) > o.keep && !P[k].parentNode) delete P[k]; }); var c = q('.mq-chip'); if (c) c.hidden = at !== 1 || !!zoom;
    }
    // 表紙・裏表紙の時は、1枚をまん中に寄せる
    function shift(an) { var L = left(at), x = !two ? 0 : L < 1 ? -W / 2 : L >= o.n ? W / 2 : 0; bk.style.transition = an && !still && wide0 ? 'transform .5s cubic-bezier(.3, 0, .2, 1)' : 'none'; bk.style.transform = 'translateX(' + x + 'px)'; wide0 = 1; }
    function size() {
      var w = E.clientWidth, h = E.clientHeight, th = q('.mq-top').offsetHeight, bh = q('.mq-bot').offsetHeight, ih = h - th - bh, r = o.ratio;
      two = w > h * 1.05 || w >= 900;
      var hh = Math.min(ih - (h < 460 ? 12 : 30), (two ? (w - 40) / 2 : w - 24) * r); if (zoom) hh = Math.max(hh * 1.9, (two ? 520 : w * 1.7) * r);
      W = Math.floor(hh / r); H = Math.round(W * r);
      E.style.setProperty('--u', W / 84 + 'px'); bk.style.height = H + 'px'; bk.style.width = (two ? 2 * W : W) + 'px'; E.style.setProperty('--w', W + 'px'); E.style.setProperty('--h', H + 'px'); E.style.setProperty('--x', (two ? W : 0) + 'px');
      E.classList.toggle('two', two); E.classList.toggle('big', !!zoom); wide0 = 0; stop(); rest();
      if (zoom) { st.scrollLeft = 0; st.scrollTop = 0; }
    }

    /* ---- めくる ----  T … { d: 1 次・-1 前, m: 左右を反対に計算, cy: つまんだ角, x,y: 今の角の位置, tx,ty: 指 } */
    function start(d, top, to) {   // to … とぶ先のページ（無ければ、となり）
      if (T || (!to && !can(d)) || zoom) return false;
      var L = left(at), N, front, bak, under, m = two && d < 0;
      if (two) { N = to ? left(to) : L + 2 * d; front = d > 0 ? L + 1 : L; bak = d > 0 ? N : N + 1; under = d > 0 ? N + 1 : N; } else { N = to || at + d; front = d > 0 ? at : N; bak = 0; under = d > 0 ? N : at; }
      T = { d: d, m: m, cy: top ? 0 : H, x: !two && d < 0 ? -W : W, y: top ? 0 : H, to: Math.max(1, N) };
      T.tx = T.x; T.ty = T.y;
      var u = pg(under); if (u) { u.classList.remove('off'); u.classList.add('un'); put(base, u, two && under % 2 === 0 ? -W : 0); base.insertBefore(u, base.firstChild); }
      T.f = pg(front); T.f.classList.remove('off'); put(inn, T.f, m ? -W : 0);
      T.b = bak ? pg(bak) : null; T.w = el('mq-ura'); if (T.b) { T.b.classList.remove('off'); T.b.style.transform = ''; T.w.appendChild(T.b); } T.s = el('mq-ks', 'i'); T.w.appendChild(T.s); inn.appendChild(T.w);
      cut.style.display = 'block'; sh.style.display = 'block'; sh.classList.toggle('m', m); T.none = !u; sh.style.visibility = u ? '' : 'hidden';
      draw(); return true;
    }
    function draw() {
      var cx = W, cy = T.cy, x = T.x, y = T.y, k, r;
      // 紙は、とじ目から離れない
      x = Math.min(x, W - .6); r = Math.sqrt(x * x + (y - cy) * (y - cy)); if (r > W) { x *= W / r; y = cy + (y - cy) * W / r; }
      var oy = H - cy, R = Math.sqrt(W * W + H * H); r = Math.sqrt(x * x + (y - oy) * (y - oy)); if (r > R) { x *= R / r; y = oy + (y - oy) * R / r; }
      var dx = cx - x, dy = cy - y, D = Math.sqrt(dx * dx + dy * dy) || 1, nx = dx / D, ny = dy / D, mx = (cx + x) / 2, my = (cy + y) / 2, L = W * 2 + H, s = T.m ? -1 : 1, f = function (v) { return v.toFixed(3); };
      var th = Math.atan2(ny, s * nx) * 180 / Math.PI, MX = s * mx;
      cut.style.width = L + 'px'; cut.style.height = 2 * L + 'px';
      cut.style.transform = 'translate(' + f(MX) + 'px,' + f(my) + 'px) rotate(' + f(th) + 'deg) translate(' + -L + 'px,' + -L + 'px)';
      inn.style.transform = 'translate(' + L + 'px,' + L + 'px) rotate(' + f(-th) + 'deg) translate(' + f(-MX) + 'px,' + f(-my) + 'px)';
      // 折り返した裏面：紙の点 p を、折り目で折り返す
      var a11 = 1 - 2 * nx * nx, a12 = -2 * nx * ny, a22 = 1 - 2 * ny * ny, c = 2 * (mx * nx + my * ny), t1 = c * nx, t2 = c * ny;
      T.w.style.transform = T.m ? 'matrix(' + [-a11, a12, -a12, a22, -t1, t2].map(f).join(',') + ')' : 'matrix(' + [-a11, -a12, a12, a22, a11 * W + t1, a12 * W + t2].map(f).join(',') + ')';
      // 折り目の丸み（裏面の影）と、下のページに落ちる影
      var w = Math.min(W * .34, D * .5) + 2, uu = T.m ? mx : W - mx;
      T.s.style.cssText = 'width:' + f(w) + 'px;height:' + 2 * L + 'px;transform:translate(' + f(uu) + 'px,' + f(my) + 'px) rotate(' + f(Math.atan2(ny, T.m ? nx : -nx) * 180 / Math.PI) + 'deg) translate(' + f(-w) + 'px,' + -L + 'px)';
      k = Math.min(1, D / (W * .5)) * Math.min(1, (2 * W - D) / (W * .5) + .15); r = Math.min(W * .3, D * .35) + 4;
      shi.style.cssText = 'width:' + f(r) + 'px;height:' + 2 * L + 'px;opacity:' + f(k) + ';transform:translate(' + f(T.m ? W - mx : mx) + 'px,' + f(my) + 'px) rotate(' + f(th) + 'deg) translate(0,' + -L + 'px)';
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; if (!T) return; var t = T; T = null; if (t.b) base.appendChild(t.b); base.appendChild(t.f); if (t.w.parentNode) inn.removeChild(t.w); }
    function follow() { if (!T || !T.drag) return; T.x += (T.tx - T.x) * .42; T.y += (T.ty - T.y) * .42; draw(); raf = Math.abs(T.tx - T.x) + Math.abs(T.ty - T.y) > .3 ? requestAnimationFrame(follow) : 0; }
    function run(yes, ms, lift, done) {   // はなした後・ボタン：最後までめくる（yes）か、元に戻す
      var x0 = T.x, y0 = T.y, x1 = yes === (T.d > 0 || T.m) ? -W : W, t0 = 0; T.drag = false; cancelAnimationFrame(raf);
      (function g(t) {
        if (!T) return; if (!t0 && t) t0 = t; var p = t ? Math.min(1, (t - t0) / ms) : 0, e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; if (!lift) e = 1 - Math.pow(1 - p, 3);
        T.x = x0 + (x1 - x0) * e; T.y = y0 + (T.cy - y0) * e + (T.cy ? -1 : 1) * Math.sin(Math.PI * p) * (lift || 0); draw();
        if (p < 1) { raf = requestAnimationFrame(g); return; }
        var to = T.to; stop(); if (yes) { at = to; } rest(); if (done) done();
      })(0);
    }
    function calm() { hint = 0; if (T && T.hint) { stop(); rest(); } }   // はじめの合図の途中でも、押したらすぐ動く
    function turn(d) { calm(); if (T || !can(d)) return; hint = 0; if (still || zoom) { at = two ? (d > 0 ? left(at) + 2 : Math.max(1, left(at) - 2)) : at + d; rest(); if (zoom) { st.scrollTop = 0; } return; } if (start(d)) run(true, two ? 760 : 620, H * .1); }
    function go(i) {   // もくじ：1枚めくって、そのページへ
      calm(); i = Math.max(1, Math.min(o.n, i)); if (T) return; var to = two ? Math.max(1, left(i)) : i, d = to > at ? 1 : -1; if (to === (two ? Math.max(1, left(at)) : at)) return;
      if (still || zoom) { at = to; rest(); return; }
      hint = 0; if (start(d, false, to)) run(true, two ? 760 : 620, H * .1);
    }

    /* ---- 指 ---- */
    var D0 = null, hint = 1;
    function pt(e) { var r = bk.getBoundingClientRect(); return { x: e.clientX - r.left - (two ? W : 0), y: e.clientY - r.top, t: e.timeStamp }; }
    function pinched() { return window.visualViewport && visualViewport.scale > 1.02; }
    st.addEventListener('pointerdown', function (e) { if (D0 || zoom || pinched() || (e.button || 0) > 0 || (T && !T.hint)) return; if (T && T.hint) { stop(); rest(); } hint = 0; var p = pt(e); D0 = { id: e.pointerId, p: p, last: [p], a: e.target.closest && e.target.closest('a, [data-go]') }; });
    st.addEventListener('pointermove', function (e) {
      if (!D0 || e.pointerId !== D0.id) return; var p = pt(e), dx = p.x - D0.p.x, dy = p.y - D0.p.y;
      if (!D0.on) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * .8) return; D0.mv = 1;
        if (still) { D0.on = 1; D0.d = dx < 0 ? 1 : -1; return; }
        var d = dx < 0 ? 1 : -1; if (!start(d, D0.p.y < H * .4)) { D0 = null; return; } D0.on = 1; D0.d = d; T.drag = true; try { st.setPointerCapture(e.pointerId); } catch (x) {}
      }
      if (!T) return; D0.max = Math.max(D0.max || 0, -dx * D0.d); D0.last.push(p); if (D0.last.length > 5) D0.last.shift();
      // 角は、つまんだ所からの動きに合わせて指へ。1ページで戻す時は、折り目が指についてくる
      T.tx = T.m ? -p.x : !two && T.d < 0 ? 2 * p.x - W : p.x; T.ty = T.cy + dy; if (!raf) raf = requestAnimationFrame(follow);
    });
    function up(e) {
      if (!D0 || e.pointerId !== D0.id) return; var g = D0; D0 = null; if (e.type === 'pointercancel') { if (T && T.drag) run(false, 320); return; }
      if (still && g.on) return turn(g.d);
      if (T && T.drag) {   // めくる：軽くはらった（40px から）か、幅の3割まで引いた時。戻す：途中で引き返した時か、少しだけ動かした時
        var b = g.last[g.last.length - 1], far = (g.p.x - b.x) * g.d, back = g.max - far, fast = far / Math.max(16, b.t - g.p.t) > .13, yes = back < Math.max(24, g.max * .25) && far >= (fast ? 40 : W * .3);
        T.x = T.x * .4 + T.tx * .6; T.y = T.y * .4 + T.ty * .6; return run(yes, yes ? 420 : 320); }
      if (g.mv || g.a) return; var w = E.clientWidth; if (e.clientX > w * .62) turn(1); else if (e.clientX < w * .38) turn(-1);
    }
    st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    st.addEventListener('dragstart', function (e) { e.preventDefault(); });
    E.addEventListener('touchmove', function (e) { if (!zoom && e.touches.length < 2 && !pinched() && !(e.target.closest && e.target.closest('.mq-toc'))) e.preventDefault(); }, { passive: false });

    /* ---- ボタンなど ---- */
    function toc(v) { var t = q('.mq-toc'); t.hidden = v === undefined ? !t.hidden : !v; if (!t.hidden) t.querySelector('button').focus(); }
    E.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mq]'), g = e.target.closest('[data-go]'), a = e.target.closest('a[href^="#p"]');
      if (g) { toc(false); return +g.dataset.go ? go(+g.dataset.go) : close(); }
      if (a) { e.preventDefault(); return go(+a.getAttribute('href').slice(2)); }
      if (b) { var k = b.dataset.mq; if (k === 'close') close(); else if (k === 'toc') toc(); else if (k === 'zoom') { calm(); zoom = zoom ? 0 : 1; b.textContent = zoom ? 'もとの大きさ' : '大きく'; b.setAttribute('aria-pressed', !!zoom); size(); } else turn(k === 'next' ? 1 : -1); return; }
      if (e.target.classList.contains('mq-toc')) toc(false);
    });
    function key(e) {
      if (e.key === 'Escape') return q('.mq-toc').hidden ? close() : toc(false);
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); turn(1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turn(-1); }
      else if (e.key === 'Tab') { var L = [].slice.call(E.querySelectorAll((q('.mq-toc').hidden ? '' : '.mq-toc ') + 'button, ' + (q('.mq-toc').hidden ? '' : '.mq-toc ') + 'a')).filter(function (x) { return x.getClientRects().length && !x.disabled && !x.closest('.off'); }), i = L.indexOf(document.activeElement); if (!L.length) return; if (e.shiftKey ? i <= 0 : i === L.length - 1) { e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0].focus(); } }
    }
    if (rg) { rg.oninput = function () { q('.mq-no').innerHTML = '<b>' + rg.value + '</b><span>／' + o.n + '</span><em>もくじ</em>'; }; rg.onchange = function () { var v = +rg.value; go(v); if (!T) rest(); }; }
    E.addEventListener('contextmenu', function (e) { if (e.target.tagName === 'IMG') e.preventDefault(); });   // 長押しの「画像を保存」を出さない
    function msg(t, f) { var m = q('.mq-msg'); m.hidden = !t; m.innerHTML = t ? '<p>' + t + '</p>' + (f ? '<button type="button">もう一度</button>' : '') : ''; if (f && t) m.lastChild.onclick = f; }
    var tm = 0; function re() { clearTimeout(tm); tm = setTimeout(function () { if (!dead && !pinched()) size(); }, 120); }
    function pop() { close(true); }
    function close(fromPop) {
      if (dead) return; dead = true; stop(); removeEventListener('resize', re); removeEventListener('popstate', pop); document.removeEventListener('keydown', key);
      if (o.stay) { o.onClose && o.onClose(); M = null; E.remove(); return; }
      document.documentElement.classList.remove('mq-lock'); E.classList.add('bye'); setTimeout(function () { E.remove(); }, still ? 0 : 260); M = null; window.scrollTo(0, sy); if (back && back.focus) back.focus({ preventScroll: true });
      if (fromPop !== true && history.state && history.state.mekuri) history.back(); o.onClose && o.onClose();
    }
    document.addEventListener('keydown', key); addEventListener('resize', re);
    if (!o.stay) { try { history.pushState({ mekuri: 1 }, ''); } catch (e) {} addEventListener('popstate', pop); }   // アドレスは変えない（戻る で、とじる）
    document.documentElement.classList.add('mq-lock');
    at = Math.max(1, Math.min(o.n, o.start || 1)); M = { close: close, go: go, turn: turn, el: E, msg: msg, papers: function () { return P; } }; size(); E.focus({ preventScroll: true });
    // はじめの合図：角が1回だけ、少しめくれる
    if (!still && at < o.n) setTimeout(function () {
      if (dead || !hint || T || zoom || D0 || !start(1)) return; T.hint = 1; var t0 = 0, X = W * .3, Y = H * .13;
      (function g(t) { if (!T || !T.hint) return; if (!t0 && t) t0 = t; var p = t ? Math.min(1, (t - t0) / 1500) : 0, e = Math.pow(Math.sin(Math.PI * p), 1.3); T.x = W - X * e; T.y = H - Y * e; draw(); if (p < 1) raf = requestAnimationFrame(g); else { stop(); rest(); } })(0);
    }, 1100);
    return M;
  }
  window.Mekuri = { open: open, get now() { return M; } };
})();
