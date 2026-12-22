/*
 * 積み上げた本の山（塾長 2026/12/22：「ここまで頑張ったんだな」が目で見てわかるように、どん、どどんと積み上がる）
 *   勉強した日が1冊の本。長く勉強した日ほど厚い本が、最初の日から順に上から落ちて積み重なり、王様がてっぺんに持ち上がる。合計の時間も、1冊ごとに増える。
 * - 使う所：本入部の管理・解約の「家勉部で積み上げたもの」（honbu.js）と、合宿が終わった後の自習室（camp-shell.js）。
 * - 入れる物：{ mins: [1日ごとの分], start: 最初の日 }。18冊をこえる時は、何日かをまとめて1冊にする。
 * - 動きは全部止まる（3秒くらい）。見える所まで来たら1回だけ。「もう一度」で何度でも。動きを減らす設定では、積み終わった絵を最初から出す。
 * - .ts-n（数字）・.ts-pop（箱）・.ts-w（帯）・.ts-h（棒）を付けた物も、見えた時に順に増える（data-n は最後の数字）。
 */
(function () {
  'use strict';
  var KING = '/app/img/0c0cc18e59.webp', MAXH = 300, seen = {};
  function rm() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function md(ms) { var d = new Date(ms + 9 * 3600e3); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate(); }
  function tm(m) { var h = Math.floor(m / 60), r = m % 60; return (h ? h + '時間' : '') + (r || !h ? r + '分' : ''); }
  function comma(n) { return Math.round(n).toLocaleString('ja-JP'); }

  /* 本の形（ななめ上から見た箱）：前＝背表紙・右＝紙の束・上＝表紙。光は左上から。色は4つだけで、いちばんの日だけ金 */
  var VW = 340, DX = 30, DY = 15;
  function books(d) {
    var L = [], st = Date.parse(d.start), mins = d.mins || [], n = mins.filter(function (m) { return m > 0; }).length, g = Math.max(1, Math.ceil(n / 18)), cur = null;
    mins.forEach(function (m, i) {
      if (!m) return; var t = st + i * 864e5;
      if (!cur || cur.k >= g) { cur = { a: t, b: t, m: 0, k: 0 }; L.push(cur); }
      cur.b = t; cur.m += m; cur.k++;
    });
    var sum = L.reduce(function (s, x) { return s + x.m; }, 0), best = Math.max.apply(null, L.map(function (x) { return x.m; }).concat([0])), sc = Math.min(.17, (MAXH - L.length * 11) / Math.max(sum, 1));
    L.forEach(function (x, i) {
      x.h = Math.round(11 + x.m * sc); x.w = 216 + (i * 29 % 5) * 9; x.x = Math.round((VW - DX - x.w) / 2 + [0, -9, 7, -3, 11, -12, 4, -6, 9][i % 9]);
      x.best = L.length > 2 && x.m === best; x.c = x.best ? 'g' : ['k', 'n', 'l', 'n', 'k', 'l', 'n'][i % 7]; x.d = x.a === x.b ? md(x.a) : md(x.a) + '–' + md(x.b);
    });
    return L;
  }
  function pts(a) { return a.map(function (p) { return p.join(','); }).join(' '); }
  function book(x, y, no) {   // y … 前の面の上のはし
    var X = x.x, w = x.w, h = x.h, r = X + w, b = y + h, T = 2.4, s = '';
    s += '<polygon class="top" points="' + pts([[X, y], [X + DX, y - DY], [r + DX, y - DY], [r, y]]) + '"/>';
    // 右：紙の束（上下に表紙の板）
    s += '<polygon class="bd" points="' + pts([[r, y], [r + DX, y - DY], [r + DX, b - DY], [r, b]]) + '"/>';
    s += '<polygon class="pg" points="' + pts([[r, y + T], [r + DX - 2.5, y + T - DY + 1.2], [r + DX - 2.5, b - T - DY + 1.2], [r, b - T]]) + '"/>';
    for (var k = 1, n = Math.max(2, Math.floor((h - 2 * T) / 3)); k < n; k++) { var q = y + T + (h - 2 * T) * k / n; s += '<path class="pl" d="M' + r + ' ' + q.toFixed(1) + 'L' + (r + DX - 2.5) + ' ' + (q - DY + 1.2).toFixed(1) + '"/>'; }
    s += '<polygon class="ps" points="' + pts([[r, y], [r + DX, y - DY], [r + DX, b - DY], [r, b]]) + '"/>';
    // 前：背表紙（布の色・上の光・下の影・箔の線）
    s += '<rect class="sp" x="' + X + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1.6"/><rect class="sh" x="' + X + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1.6"/>';
    [X + 12, X + 15.5, r - 15.5, r - 12].forEach(function (v) { s += '<path class="fo" d="M' + v + ' ' + (y + 1.5) + 'V' + (b - 1.5) + '"/>'; });
    if (h >= 18) { var c = y + h / 2 + 4, z = Math.min(12.5, h * .52); s += '<text class="tx" x="' + (X + 25) + '" y="' + c.toFixed(1) + '" font-size="' + z.toFixed(1) + '">' + x.d + '</text><text class="tx e" x="' + (r - 25) + '" y="' + c.toFixed(1) + '" font-size="' + z.toFixed(1) + '">' + tm(x.m) + '</text>'; }
    return s;
  }
  function html(d) {
    var L = books(d); if (!L.length) return '';
    var H = L.reduce(function (s, x) { return s + x.h; }, 0), K = 100, vh = H + K + DY + 14, base = vh - 10, y = base, best = L.filter(function (x) { return x.best; })[0], one = L[0].a === L[0].b && L.length === (d.mins || []).filter(Boolean).length, body = '';
    L.forEach(function (x, i) { y -= x.h; body += '<g class="ts-b ' + x.c + '" data-m="' + x.m + '" data-top="' + (base - y) + '" data-best="' + (x.best ? 1 : '') + '">' + book(x, y, i) + '</g>'; });
    var t = L[L.length - 1], cx = VW / 2;
    return '<div class="ts" data-ts><svg class="ts-stage" viewBox="0 0 ' + VW + ' ' + vh + '" role="img" aria-label="勉強した日を1冊の本にして積んだ山。' + L.length + '冊"><defs><linearGradient id="tsSh" x1="0" y1="0" x2="0" y2="1"><stop class="a" offset="0"/><stop class="b" offset=".28"/><stop class="c" offset="1"/></linearGradient><radialGradient id="tsGd"><stop class="d" offset="0"/><stop class="e" offset="1"/></radialGradient></defs>' +
      '<ellipse class="gd" cx="' + (cx + 8) + '" cy="' + (base + 1) + '" rx="160" ry="9"/><g class="ts-pile">' + body + '</g>' +
      '<g class="ts-king" style="transform:translateY(-' + (base - y) + 'px)"><ellipse class="ks" cx="' + (cx + 2) + '" cy="' + (base - DY / 2 + 1) + '" rx="30" ry="4.5"/><image href="' + KING + '" x="' + (cx - 48) + '" y="' + (base - DY / 2 - 94) + '" width="96" height="96"/></g></svg>' +
      '<p class="ts-n1">1冊が、勉強した' + (one ? '1日' : '何日か') + '。厚い本ほど、長く勉強した日です' + (best ? '<br><b>金の本は、いちばん勉強した ' + best.d + '（' + tm(best.m) + '）</b>' : '') + '</p>' +
      '<button class="ts-re" type="button" data-tsre>もう一度 積み上げる</button></div>';
  }

  function count(el, to, ms) {
    var t0 = 0, fmt = el.dataset.f === 'pad' ? function (n) { return String(Math.round(n)); } : comma;
    (function tick(now) { if (now) { if (!t0) t0 = now; var x = Math.min(1, (now - t0) / ms); el.textContent = fmt(to * (1 - Math.pow(1 - x, 3))); if (x >= 1) return; } else el.textContent = '0'; requestAnimationFrame(tick); })();
  }
  /* 山を積む。total … 合計の時間を出している所（.ts-t の中の [data-h]・[data-mi]） */
  function stack(ts, total) {
    var B = [].slice.call(ts.querySelectorAll('.ts-b')), king = ts.querySelector('.ts-king'), st = ts.querySelector('.ts-pile'), sum = 0, at = 350, id = (ts._id = (ts._id || 0) + 1);
    var set = function (m) { if (!total) return; var h = total.querySelector('[data-h]'), i = total.querySelector('[data-mi]'); if (h) h.textContent = comma(Math.floor(m / 60)); if (i) i.textContent = m % 60; };
    ts.classList.add('go'); B.forEach(function (b) { b.classList.remove('in'); }); king.style.transform = 'translateY(0)'; set(0);
    var all = B.reduce(function (s, b) { return s + +b.dataset.m; }, 0), real = total ? +total.dataset.min || all : all;
    B.forEach(function (b, i) {
      setTimeout(function () {
        if (ts._id !== id) return; b.classList.add('in');
        setTimeout(function () {   // 着地：王様がぽんと上がり、山がひとゆれ
          if (ts._id !== id) return; var last = i === B.length - 1; sum += +b.dataset.m; king.style.transform = 'translateY(-' + b.dataset.top + 'px)'; set(last ? real : sum);
          st.classList.remove('hit', 'big'); void st.offsetWidth; st.classList.add('hit'); if (last || b.dataset.best) st.classList.add('big');
          if (total) { total.classList.remove('hit'); void total.offsetWidth; total.classList.add('hit'); }
          if (last && navigator.vibrate) try { navigator.vibrate(25); } catch (e) {}
        }, 210);
      }, at);
      at += Math.max(95, 330 - i * 30);   // どん… どん… どどどん
      if (i === B.length - 2) at += 260;  // 最後の1冊の前に、ひと呼吸
    });
  }
  /* root の中の山と数字を、見えた時に動かす。key … 同じ画面をかき直しても、動くのは1回だけ */
  function play(root, key) {
    if (!root) return; var ts = root.querySelector('[data-ts]'), total = root.querySelector('.ts-t'), re = root.querySelector('[data-tsre]');
    if (re) re.onclick = function () { stack(ts, total); };
    if (rm() || !window.IntersectionObserver || (key && seen[key])) return; if (key) seen[key] = 1;
    var L = [].slice.call(root.querySelectorAll('[data-ts], .ts-pop, .ts-w, .ts-h')); if (ts) { ts.classList.add('go'); }
    L.forEach(function (e) { if (e !== ts) e.classList.add('ts-wait'); });
    var n = 0, io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; io.unobserve(e.target); var x = e.target; if (x === ts) return stack(ts, total);
        setTimeout(function () { x.classList.remove('ts-wait'); x.classList.add('ts-in'); x.querySelectorAll('.ts-n').forEach(function (b) { count(b, +b.dataset.n, 700); }); n = Math.max(0, n - 1); }, (n++) * 110);
      });
    }, { threshold: .25 });
    L.forEach(function (e) { io.observe(e); });
  }
  window.Tsumi = { html: html, play: play };
})();
