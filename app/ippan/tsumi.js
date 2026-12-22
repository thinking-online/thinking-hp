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
  var KING = '/app/img/0c0cc18e59.webp', COL = ['--yellow', '--s-en', '--wood', '--s-ma', '--s-ja', '--s-sc'], MAXH = 250, seen = {};
  function rm() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function md(ms) { var d = new Date(ms + 9 * 3600e3); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate(); }
  function tm(m) { var h = Math.floor(m / 60), r = m % 60; return (h ? h + '時間' : '') + (r || !h ? r + '分' : ''); }
  function comma(n) { return Math.round(n).toLocaleString('ja-JP'); }

  function books(d) {
    var L = [], st = Date.parse(d.start), mins = d.mins || [], n = mins.filter(function (m) { return m > 0; }).length, g = Math.max(1, Math.ceil(n / 18)), cur = null;
    mins.forEach(function (m, i) {
      if (!m) return; var t = st + i * 864e5;
      if (!cur || cur.k >= g) { cur = { a: t, b: t, m: 0, k: 0 }; L.push(cur); }
      cur.b = t; cur.m += m; cur.k++;
    });
    var sum = L.reduce(function (s, x) { return s + x.m; }, 0), best = Math.max.apply(null, L.map(function (x) { return x.m; }).concat([0])), sc = Math.min(.2, (MAXH - L.length * 9) / Math.max(sum, 1));
    L.forEach(function (x, i) { x.h = Math.round(9 + x.m * sc); x.w = 70 + (i * 37 % 19); x.dx = [0, -4, 3, -1, 5, -5, 2, -3, 4][i % 9]; x.c = COL[i % COL.length]; x.best = L.length > 2 && x.m === best; x.d = x.a === x.b ? md(x.a) : md(x.a) + '〜' + md(x.b); });
    return L;
  }
  function html(d) {
    var L = books(d); if (!L.length) return '';
    var H = L.reduce(function (s, x) { return s + x.h + 2; }, 0), bottom = 0, best = L.filter(function (x) { return x.best; })[0];
    return '<div class="ts" data-ts role="img" aria-label="勉強した日を1冊の本にして積んだ山。' + L.length + '冊"><div class="ts-stage" style="height:' + (H + 116) + 'px"><img class="ts-king" src="' + KING + '" alt="" width="104" height="104" style="bottom:' + H + 'px">' +
      L.map(function (x) {
        var s = '<span class="ts-b' + (x.best ? ' best' : '') + '" data-m="' + x.m + '" data-top="' + (bottom + x.h + 2) + '" style="bottom:' + bottom + 'px;height:' + x.h + 'px;width:' + x.w + '%;margin-left:' + (x.dx - x.w / 2).toFixed(1) + '%;--c:var(' + x.c + ')">' + (x.h >= 17 ? '<i>' + x.d + '</i><em>' + tm(x.m) + '</em>' : '') + '</span>';
        bottom += x.h + 2; return s;
      }).join('') + '</div><p class="ts-n1">本1冊が、あなたの勉強した' + (L[0].a === L[0].b && L.length === (d.mins || []).filter(Boolean).length ? '1日' : '何日か') + '。<b>厚い本ほど、長く勉強した日</b>です' + (best ? '（いちばんは ' + best.d + ' の ' + tm(best.m) + '）' : '') + '</p>' +
      '<button class="ts-re" type="button" data-tsre>もう一度 積み上げる</button></div>';
  }

  function count(el, to, ms) {
    var t0 = 0, fmt = el.dataset.f === 'pad' ? function (n) { return String(Math.round(n)); } : comma;
    (function tick(now) { if (now) { if (!t0) t0 = now; var x = Math.min(1, (now - t0) / ms); el.textContent = fmt(to * (1 - Math.pow(1 - x, 3))); if (x >= 1) return; } else el.textContent = '0'; requestAnimationFrame(tick); })();
  }
  /* 山を積む。total … 合計の時間を出している所（.ts-t の中の [data-h]・[data-mi]） */
  function stack(ts, total) {
    var B = [].slice.call(ts.querySelectorAll('.ts-b')), king = ts.querySelector('.ts-king'), st = ts.querySelector('.ts-stage'), sum = 0, at = 350, id = (ts._id = (ts._id || 0) + 1);
    var set = function (m) { if (!total) return; var h = total.querySelector('[data-h]'), i = total.querySelector('[data-mi]'); if (h) h.textContent = comma(Math.floor(m / 60)); if (i) i.textContent = m % 60; };
    ts.classList.add('go'); B.forEach(function (b) { b.classList.remove('in'); }); king.style.bottom = '0px'; set(0);
    var all = B.reduce(function (s, b) { return s + +b.dataset.m; }, 0), real = total ? +total.dataset.min || all : all;
    B.forEach(function (b, i) {
      setTimeout(function () {
        if (ts._id !== id) return; b.classList.add('in');
        setTimeout(function () {   // 着地：王様がぽんと上がり、山がひとゆれ
          if (ts._id !== id) return; var last = i === B.length - 1; sum += +b.dataset.m; king.style.bottom = b.dataset.top + 'px'; set(last ? real : sum);
          st.classList.remove('hit', 'big'); void st.offsetWidth; st.classList.add('hit'); if (last || b.classList.contains('best')) st.classList.add('big');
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
