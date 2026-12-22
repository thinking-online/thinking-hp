/*
  数学の問題（文字と数式）を、講座の部屋の中で見せる・解く。2026/12/22 作。
  kouza-room.js から呼ばれるだけ（単元を開く時に load()、1問を開く時に play()）。形は kouza-math.css の .km-・図は .kf-
  数式は KaTeX（/app/vendor/katex-0.16.22/ に置いた物。外の CDN は使わない。版を変える時は、フォルダごと足して HERE を直し、check-math.mjs を流す）
  中身の形（unit.json の1問の m）：q 問題・r 答える所・h ヒント・w ことばの意味 [言葉, 意味]・see まず何を見る・sol 解き方・ans 答え・miss [まちがい, なぜ]・key 覚える
    文は「折ってよい所」に U+200B が入っている（scripts/kouza-room/math/math_build.py が文節で入れる）。その間は折らない。$…$ が数式、U+0001〜U+0002 が太字
  答え：b の v と同じか。n … 数の箱（d が付くと小数も打てる。2.0 と 2 は同じ数として正解にし、有効数字の書き方を見せる）・o … 不等号の箱・c … 選ぶ（b の並びと、r の [[番号]]・i が対応する）
  ★このファイル（公開）に問題の中身を書かない
*/
(function () {
  'use strict';
  var HERE = '/app/vendor/katex-0.16.22/', loading = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* KaTeX を読む（数学の単元を開いた時だけ）。読めない時は失敗を返し、部屋が「もう一度開く」を出す。式の字がそろうまで待つ（あとから字が動かないように） */
  function load() {
    if (loading) return loading;
    loading = new Promise(function (ok, ng) {
      if (!document.querySelector('link[data-km]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = HERE + 'katex.min.css'; l.setAttribute('data-km', ''); document.head.appendChild(l); l.onload = go; l.onerror = ng; } else go();
      function go() { if (window.katex) return ok(); var s = document.createElement('script'); s.src = HERE + 'katex.min.js'; s.onload = ok; s.onerror = ng; document.head.appendChild(s); }
    }).then(function () {
      if (!document.fonts || !document.fonts.load) return;
      var F = Promise.all(['16px KaTeX_Main', 'italic 16px KaTeX_Math', '16px KaTeX_AMS', '16px KaTeX_Size1', '16px KaTeX_Size2'].map(function (f) { return document.fonts.load(f, 'x=≦(√'); }));
      return Promise.race([F, new Promise(function (r) { setTimeout(r, 4000); })]).catch(function () {});
    });
    loading.catch(function () { loading = null; var l = document.querySelector('link[data-km]'); if (l) l.remove(); });
    return loading;
  }

  /* ---------- 文字と数式 ---------- */
  function supFrac(m) { return m.replace(/\\frac(\{[^{}]*\}\{[^{}]*\})/g, '{\\textstyle\\frac$1}'); }   // 指数の中の分数は、そのままだと2段階小さくなって読めない（320pxで約8px）→ 1段階だけ小さく
  function tex(t, big) {
    try { return '<span class="km-m' + (/frac/.test(t) && !big ? ' tall' + (/\^\{[^{}]*\\frac/.test(t) ? ' sup' : '') : '') + '" role="img" aria-label="' + esc(t.replace(/\\html(Class|Data)\{[^}]*\}/g, '')) + '">' + window.katex.renderToString(t.replace(/\^\{(?:[^{}]|\{[^{}]*\})*\}/g, supFrac), { displayMode: !!big, output: 'html', strict: 'ignore', trust: function (c) { return c.command === '\\htmlClass' || c.command === '\\htmlData'; } }) + '</span>'; }
    catch (e) { return '<span class="km-err">' + esc(t) + '</span>'; }
  }
  function txt(s) {   // 折ってよい所（U+200B）ごとに、折れない固まりにする
    return String(s).split('\u200b').map(function (g) {
      return '<span class="km-w">' + g.split('$').map(function (p, i) { return i % 2 ? tex(p) : esc(p).replace(/\u0001/g, '<b>').replace(/\u0002/g, '</b>'); }).join('') + '</span>';
    }).join('<wbr>');
  }
  var N = '①②③④⑤⑥';
  function block(b) {
    if (b.k === 'p') return '<p>' + txt(b.t) + '</p>';
    if (b.k === 'h') return '<h3 class="km-h">' + txt(b.t) + '</h3>';
    if (b.k === 'm') return '<div class="km-d">' + b.x.map(function (x) { return tex(x, false); }).join('') + '</div>';
    if (b.k === 'sys') return '<div class="km-d">' + tex('\\begin{cases}' + b.l.join('\\\\[3pt]') + '\\end{cases}') + '</div>';
    if (b.k === 'opt') return '<ol class="km-opt">' + b.o.map(function (o, i) { return '<li><i>' + N[i] + '</i><span>' + txt(o) + '</span></li>'; }).join('') + '</ol>';
    if (b.k === 'tb') return '<dl class="km-tb">' + b.r.map(function (r) { return '<div><dt>' + txt(r[0]) + '</dt><dd>' + txt(r[1]) + '</dd></div>'; }).join('') + '</dl>';
    if (b.k === 'tab') return '<table class="km-tab">' + b.r.map(function (r, i) { return '<tr>' + r.map(function (x, j) { var t = b.h && !i || !j ? 'th' : 'td'; return '<' + t + '>' + txt(x) + '</' + t + '>'; }).join('') + '</tr>'; }).join('') + '</table>';
    if (b.k === 'fig') return '<figure class="km-fig">' + b.v + (b.c ? '<figcaption>' + txt(b.c) + '</figcaption>' : '') + '</figure>';
    if (b.k === 'st') return '<figure class="km-fig km-st" data-reg="' + reg(b) + '"><div class="km-fr">' + b.f[0].v + '</div><div class="km-stb"><button type="button" data-go="-1" aria-label="前の図" disabled><i></i></button><span class="t-num">1 / ' + b.f.length + '</span><button type="button" class="nx" data-go="1" aria-label="次の図"><i></i></button></div><figcaption aria-live="polite">' + txt(b.f[0].c || '') + '</figcaption></figure>';
    if (b.k === 'mv') return (b.l ? '<p>' + txt(b.l) + '</p>' : '') + '<figure class="km-fig km-mv" data-reg="' + reg(b) + '"><p class="km-mvh"><b>動かして見る</b><span class="km-mvv"></span></p><div class="km-fr"></div><div class="km-mvb"><button type="button" data-d="-1" aria-label="小さくする">−</button><input type="range" min="0" max="' + (b.v.length - 1) + '" step="1" value="' + b.i + '" aria-label="' + esc(b.n) + ' の値"><button type="button" data-d="1" aria-label="大きくする">＋</button></div><figcaption aria-live="polite"></figcaption></figure>';
    if (b.k === 'eq') return '<div class="km-eq' + (b.w ? ' wide' : '') + '">' + b.l.map(function (l) { return l.n ? '<p class="km-n"><i aria-hidden="true">↓</i><span>' + txt(l.n) + '</span></p>' : '<span class="km-l">' + (l.a ? tex('\\displaystyle ' + l.a) : '') + '</span><span class="km-r">' + tex('\\displaystyle{}' + l.r) + '</span><span class="km-g">' + (l.g || '') + '</span>'; }).join('') + '</div>';
    return '';
  }
  /* ことばの意味：その問題に出る用語。初めはたたんでおく */
  function words(w) { return '<details class="km km-wd"><summary><span>ことばの意味</span><small>' + w.map(function (x) { return txt(x[0]); }).join('・<wbr>') + '</small></summary><dl>' + w.map(function (x) { return '<div><dt>' + txt(x[0]) + '</dt><dd>' + txt(x[1]) + '</dd></div>'; }).join('') + '</dl></details>'; }
  /* 手順ごとに変わる図（st）と、指で動かす図（mv）。コマは全部できあがった物が入っている（ここでは計算しない）。ひとりでには動かない */
  var REG = [];
  function reg(b) { REG.push(b); return REG.length - 1; }
  function frac(v) { var m = /^(-?)(\d+)\/(\d+)$/.exec(v); return m ? m[1] + String(+m[2] / +m[3]) : v; }
  function wire(root) {
    root.querySelectorAll('.km-st').forEach(function (f) {
      var b = REG[+f.dataset.reg], i = 0, B = f.querySelectorAll('.km-stb button');
      function go(n) { i = Math.max(0, Math.min(b.f.length - 1, n)); f.querySelector('.km-fr').innerHTML = b.f[i].v; f.querySelector('figcaption').innerHTML = txt(b.f[i].c || ''); f.querySelector('.km-stb span').textContent = (i + 1) + ' / ' + b.f.length; B[0].disabled = !i; B[1].disabled = i === b.f.length - 1; }
      B.forEach(function (x) { x.onclick = function () { go(i + +x.dataset.go); }; });
    });
    root.querySelectorAll('.km-mv').forEach(function (f) {
      var b = REG[+f.dataset.reg], r = f.querySelector('input'), B = f.querySelectorAll('.km-mvb button');
      function go(n) { n = Math.max(0, Math.min(b.v.length - 1, n)); r.value = n; r.setAttribute('aria-valuetext', b.n.replace(/\\ /g, ' ') + ' = ' + frac(b.v[n]).replace(/\\ /g, ' ')); f.querySelector('.km-fr').innerHTML = b.f[n]; f.querySelector('.km-mvv').innerHTML = tex(b.n + '=' + frac(b.v[n])); f.querySelector('figcaption').innerHTML = txt(b.m[n]); B[0].disabled = !n; B[1].disabled = n === b.v.length - 1; }
      r.oninput = function () { go(+r.value); }; B.forEach(function (x) { x.onclick = function () { go(+r.value + +x.dataset.d); }; }); go(b.i);
    });
  }
  function blocks(L) { return L.map(block).join(''); }
  /* 答える所の1行。val … 箱ごとの中身、cls … 箱ごとの見え方 */
  function line(r, val, cls) {
    return '<div class="km-t">' + r.x.map(function (x) {
      return tex('\\displaystyle ' + x.replace(/\[\[(\d+)\]\]/g, function (_, i) {
        var v = val(+i), t = v === '' || v == null ? '\\hspace{1.3em}' : '\\hspace{.18em}{' + ({ '<=': '\\leqq', '>=': '\\geqq' }[v] || v) + '}\\hspace{.18em}';
        return '\\htmlData{box=' + i + '}{\\htmlClass{km-box' + (cls ? cls(+i) : '') + '}{\\boxed{\\rule[-.3em]{0pt}{1.25em}' + t + '}}}';
      }));
    }).join('') + '</div>';
  }
  var MINUS = '<p class="km-mn">□の前に「−」がある所は、「−」のあとの数だけを入れます</p>';
  function minus(r) { return r.x && /-(\\d?frac\{)?\[\[/.test(r.x.join('')); }
  var SEC = [['see', 'まず何を見る？'], ['sol', '解き方'], ['ans', '答え'], ['miss', 'よくあるまちがい'], ['key', 'ここを覚える']];
  function explain(m) {
    return SEC.map(function (s) {
      var k = s[0], v = m[k], h = k === 'miss' ? v.map(function (x) { return '<div class="km-ms"><p class="km-ng"><i aria-label="まちがい">×</i><span>' + txt(x[0]) + '</span></p><p>' + txt(x[1]) + '</p></div>'; }).join('') : k === 'key' ? '<ul class="km-k">' + v.map(function (x) { return '<li><span>' + txt(x) + '</span></li>'; }).join('') + '</ul>' : blocks(v);
      return '<section class="km-s km-' + k + '"><h2>' + s[1] + (k === 'miss' ? '<img class="t-ou" src="/app/img/168490b432.webp" width="60" height="60" alt="">' : '') + '</h2>' + h + '</section>';
    }).join('');
  }

  /* ---------- 1問解く ----------
     c … kouza-room.js の play() から：it u q name rev was pos all・quit() next() mark(ok)・show on ic I LV day */
  function play(c) {
    var it = c.it, m = it.m, bs = it.b, ans = bs.map(function () { return ''; }), at = -1, done = false, hint = 0;
    var h = '<div class="rm-ptop"><button type="button" class="rm-x" data-quit aria-label="やめて単元にもどる">' + c.ic(c.I.x) + '</button><span class="rm-pbar"><i style="width:' + (c.pos / c.all * 100) + '%"></i></span><span class="rm-pn t-num">' + c.pos + ' / ' + c.all + '</span></div>' +
      '<div class="rm-qh"><h1><b>' + (c.rev ? esc(c.name) + ' ' : '問題 ') + '<span class="t-num">' + c.q + '</span></b><span>' + esc(it.t) + '</span></h1>' + (c.trial ? '<span class="t-badge gold">お試し</span>' : c.rev ? '<span class="t-badge gold">復習</span>' : '<span class="t-badge">' + esc(it.lv) + '</span>') + '</div>' +
      '<div class="km km-s km-q">' + blocks(m.q) + '</div>' +
      (m.w && m.w.length ? words(m.w) : '') +
      '<section class="km km-hs" aria-label="ヒント"><div id="kmHs" aria-live="polite"></div><div class="km-hg"><img class="t-ou" src="/app/img/8b62c44ecf.webp" width="60" height="60" alt=""><button type="button" class="km-hb" id="kmHb"></button></div></section>' +
      '<section class="km km-a" id="kmA" aria-label="答えを入れる"></section><div class="km" id="rmRes" aria-live="polite"></div>' +
      '<div class="rm-foot"><div class="km-pad" id="kmPad" hidden></div><div class="rm-foot-in" id="rmFoot"></div></div>';
    var s = c.show(h, 'rm-play'), A = s.querySelector('#kmA'), pad = s.querySelector('#kmPad'), foot = s.querySelector('#rmFoot'), res = s.querySelector('#rmRes'), hb = s.querySelector('#kmHb');
    s.querySelector('[data-quit]').onclick = c.quit;

    var gate = m.r.map(function (r) { return r.g ? r.i : -1; });   // 先に選ぶ所（g）：選ぶまで、それより下の答えの欄は出さない。選んだら変えられない
    function rows() { var z = gate.findIndex(function (i) { return i >= 0 && ans[i] === ''; }); return done || z < 0 ? m.r : m.r.slice(0, z + 1); }
    function good(k) { var b = bs[k]; return ans[k] !== '' && (b.n ? +ans[k] === +b.v : ans[k] === b.v); }
    function rough(k) { return bs[k].d && good(k) && ans[k] !== bs[k].v; }   // 数は合っているが、有効数字の書き方がちがう（2 と 2.0）
    function drawHint() { hb.parentNode.hidden = done; hb.disabled = hint >= m.h.length; if (hint >= m.h.length) { hb.innerHTML = '<span>ヒントは、ここまでです</span>'; return; }  hb.innerHTML = '<span>ヒントを見る</span><small class="t-num">' + (hint + 1) + ' / ' + m.h.length + '</small>'; }
    hb.onclick = function () { var d = document.createElement('div'); d.className = 'km-hc'; d.innerHTML = '<b>ヒント' + (hint + 1) + '</b>' + block(m.h[hint]); s.querySelector('#kmHs').appendChild(d); hint++; drawHint(); };

    function drawAns() {
      A.innerHTML = rows().map(function (r) {
        var t = '<div class="km-row' + (r.l ? '' : ' nl') + '">' + (r.l ? '<p class="km-lb">' + txt(r.l) + '</p>' : ''), ks, ng;
        if (r.x) {
          ks = (r.x.join('').match(/\[\[\d+\]\]/g) || []).map(function (x) { return +x.slice(2, -2); }); ng = done && done !== 'gave' && ks.some(function (k) { return !good(k); });
          t += line(r, function (k) { return done === 'gave' ? bs[k].v : ans[k]; }, function (k) { return done ? (done === 'gave' ? ' on' : good(k) ? ' ok' : ' ng') : k === at ? ' at' : ans[k] ? ' on' : ''; });
          var rf = done && !ng && done !== 'gave' && ks.some(rough);
          if (ng || rf) t += '<div class="km-right"><small>' + (rf ? '正解です。有効数字に合わせて書くと' : '正解') + '</small>' + line(r, function (k) { return bs[k].v; }, function () { return ' ok'; }) + '</div>';
        } else t += '<div class="km-cs' + (r.w ? ' w' : r.o.length === 4 ? r.o[0].length > 2 ? ' two' : ' four' : '') + '">' + r.o.map(function (o, z) {
          var v = String(z + 1), p = ans[r.i] === v, R = bs[r.i].v === v, fin = done || r.g && ans[r.i] !== '';
          return '<button type="button" class="km-c' + (fin ? (R ? ' ok' : p ? ' ng' : '') : '') + '" data-c="' + r.i + '" data-v="' + v + '" aria-pressed="' + p + '"' + (fin ? ' disabled' : '') + '>' + (fin && R ? c.ic(c.I.check) : fin && p ? c.ic(c.I.x) : '') + '<span>' + txt(o) + '</span></button>'; }).join('') + '</div>' + (r.g && !done && ans[r.i] === '' ? '<p class="km-gt">選ぶと、答えを入れる所が出ます</p>' : '');
        return t + '</div>';
      }).join('') + (!done && rows().some(minus) ? MINUS : '');
      if (done) return;
      A.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { ans[b.dataset.c] = b.dataset.v; at = -1; draw(); }; });
      A.querySelectorAll('[data-box]').forEach(function (b) { b.tabIndex = 0; b.setAttribute('role', 'button'); b.setAttribute('aria-label', '答えの箱 ' + (+b.dataset.box + 1) + (ans[b.dataset.box] ? '（' + ans[b.dataset.box] + '）' : '（まだ）')); b.onclick = function (e) { e.stopPropagation(); pick(+b.dataset.box); }; });
      A.querySelectorAll('.km-t').forEach(function (t) { t.onclick = function (e) {   // 押した所にいちばん近い箱へ（KaTeX の中は見えない当たりが広いので、CSS で押せなくして、ここで場所からさがす）
        var b = null, d = 1e9; t.querySelectorAll('[data-box]').forEach(function (x) { var r = x.querySelector('.fbox').getBoundingClientRect(), w = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (w < d) { d = w; b = x; } });
        if (b) pick(+b.dataset.box); }; });
    }
    function left() { for (var i = 0; i < bs.length; i++) { var k = (Math.max(at, -1) + 1 + i) % bs.length; if (/^-?$/.test(ans[k])) return k; } return -1; }
    function pick(k) {
      if (done) return; at = bs[k].c ? -1 : k; draw();
      var e = A.querySelector(bs[k].c ? '[data-c="' + k + '"]' : '[data-box="' + k + '"]'), y = e && e.getBoundingClientRect(), lim = s.querySelector('.rm-foot').getBoundingClientRect().top;
      if (!e) return;
      if (y && (y.bottom > lim - 12 || y.top < 64)) window.scrollBy({ top: y.bottom > lim - 12 ? y.bottom - lim + 40 : y.top - 90, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      if (at < 0 && e) e.focus({ preventScroll: true });
    }
    function key(v) {
      if (done || at < 0) return; var a = ans[at];
      if (bs[at].o) a = v === 'del' ? '' : v;
      else if (v === 'del') a = a.slice(0, -1); else if (v === '-') a = a[0] === '-' ? a.slice(1) : '-' + a; else if (v === '.') a = a.indexOf('.') >= 0 ? a : a === '' || a === '-' ? a + '0.' : a + '.'; else if (a.replace(/[-.]/g, '').length < (point() ? 6 : 5)) a = a === '0' ? v : a === '-0' ? '-' + v : a + v;
      ans[at] = a; draw();
    }
    function point() { return bs[at].d || bs.some(function (b) { return b.n && /\./.test(b.v); }); }   // 「.」を出すか：単位つきの数（d）と、答えに小数がある問題だけ
    function drawPad() {
      var o = at >= 0 && bs[at].o; pad.hidden = done || at < 0; s.classList.toggle('km-open', !pad.hidden); if (pad.hidden) return;
      var K = o ? [['<', '＜'], ['<=', '≦'], ['>', '＞'], ['>=', '≧']] : (point() ? ['1', '2', '3', '4', '5', '.', 'del', '6', '7', '8', '9', '0', '-'] : ['1', '2', '3', '4', '5', 'del', '6', '7', '8', '9', '0', '-']).map(function (k) { return [k, k === '-' ? '−' : k]; });
      pad.className = 'km-pad' + (o ? ' op' : point() ? ' dec' : '');
      pad.innerHTML = K.map(function (k) { return '<button type="button" data-k="' + k[0] + '"' + (k[0] === 'del' ? ' aria-label="1文字消す"' : k[0] === '-' ? ' aria-label="マイナス"' : k[0] === '.' ? ' aria-label="小数点"' : '') + '>' + (k[0] === '.' ? '．' : k[0] === 'del' ? c.ic('<path d="M9 5h11v14H9l-6-7z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>') : k[1]) + '</button>'; }).join('');
      pad.querySelectorAll('button').forEach(function (b) { b.onclick = function () { key(b.dataset.k); }; });
    }
    function drawFoot() {
      var l = left();
      foot.innerHTML = '<button type="button" class="t-btn ghost rm-see" data-see>わからない</button><button type="button" class="t-btn" data-go>' + (l < 0 ? '答え合わせ' : at >= 0 || ans.some(Boolean) ? 'つぎの答えへ' : '答えを入れる') + '</button>';
      foot.querySelector('[data-see]').onclick = function () { check('gave'); };
      foot.querySelector('[data-go]').onclick = function () { if (l < 0) check('yes'); else pick(l); };
    }
    function draw() { drawAns(); drawPad(); drawFoot(); }
    function onkey(e) {   // パソコンのキーボードでも入れられる
      if (!document.body.contains(A) || !s.classList.contains('on') || s.querySelector('#kmA') !== A) return document.removeEventListener('keydown', onkey);
      if (done || e.ctrlKey || e.metaKey || e.altKey) return;
      var b = e.target && e.target.closest ? e.target.closest('[data-box]') : null;
      if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return pick(+b.dataset.box); }
      if (at < 0) return;
      if (/^[0-9]$/.test(e.key) && bs[at].n || e.key === '.' && bs[at].n && point() || e.key === '-' && bs[at].n || (e.key === '<' || e.key === '>') && bs[at].o) { e.preventDefault(); key(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); key('del'); }
      else if (e.key === 'Enter' && !(e.target && e.target.closest && e.target.closest('button'))) { e.preventDefault(); var l = left(); if (l < 0) check('yes'); else pick(l); }
    }
    document.addEventListener('keydown', onkey);

    function check(how) {
      if (done) return; done = how; at = -1;
      var ok = how !== 'gave' && bs.every(function (_, k) { return good(k); }), was = c.was, up = was && was[2] && was[2] < 4 && was[3] && was[3] <= c.day();
      drawAns(); drawPad(); drawHint();
      res.innerHTML = (how === 'gave' ? '' : '<div class="rm-judge ' + (ok ? 'o' : 'x') + '">' + c.ic(ok ? c.I.o : c.I.x) + '<div><b>' + (ok ? '正解' : 'おしい') + '</b><span>' + (ok ? (was && !was[2] ? 'できるようになりました' : up ? '「' + c.LV[was[2] + 1] + '」に上がりました' : '考え方も、解説で確かめましょう') : '解説を読んで、あとでもう一度解きます') + '</span></div></div>') + explain(m);
      foot.innerHTML = '<button type="button" class="t-btn" data-nx>' + (c.pos < c.all ? '次の問題へ' : '結果を見る') + '</button>'; foot.querySelector('[data-nx]').onclick = c.next;
      wire(res); c.mark(ok); if (c.naoshi) c.naoshi(res, ans.join(' , '));
      var y = (how === 'gave' ? A : res).getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top: Math.max(0, y), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    draw(); drawHint();
  }

  /* ---------- 印刷用（scripts/kouza-room/math/math_pdf.mjs が使う）と、確かめ用 ---------- */
  function flat(m) { var o = {}; for (var k in m) o[k] = m[k]; ['see', 'sol'].forEach(function (k) { o[k] = m[k].filter(function (b, i, L) { var n = L[i + 1]; return b.k === 'h' && n && n.k === 'mv' ? n.pr != null : b.k !== 'mv' || b.pr != null; }).reduce(function (L, b) { return L.concat(b.k === 'st' && b.al ? b.f.map(function (x) { return { k: 'fig', v: x.v, c: x.c }; }) : [b]); }, []).map(function (b) { return b.k === 'st' ? b.f[b.f.length - 1] : b.k === 'mv' ? { k: 'fig', v: b.f[b.pr], c: b.m[b.pr] } : b; }); }); return o; }   // 紙：動かす図は出さず、手順の図は最後の1枚（al … 全部のコマ。理科）。動かす図だけの見出しも出さない
  function print(it, n, a) {
    var m = it.m, b = it.b;
    var gt = a ? -1 : m.r.findIndex(function (r) { return r.g; });   // 問題のプリント：先に選ぶ所より下の欄は、形で答えがわかるので出さない
    var box = (gt < 0 ? m.r : m.r.filter(function (r) { return r.g; })).map(function (r) { return '<div class="km-row' + (r.g ? ' g' : '') + '">' + (r.l ? '<p class="km-lb">' + txt(r.l) + '</p>' : '') + (r.x ? line(r, function (k) { return a ? b[k].v : ''; }) : '<div class="km-pc">' + r.o.map(function (o, z) { return '<span' + (a && b[r.i].v === String(z + 1) ? ' class="ok"' : '') + '>' + txt(o) + '</span>'; }).join('') + '</div>') + '</div>'; }).join('');
    return '<article class="km"><header><b>' + n + '</b><span>' + esc(it.t) + '</span><small>' + esc(it.lv) + '</small></header><div class="km-q">' + blocks(m.q) + '</div><div class="km-a">' + box + (gt >= 0 ? '<p class="km-gt">選んだら、下の空いた所に答えを書きます</p>' : !a && m.r.some(minus) ? MINUS : '') + '</div>' + (a ? explain(flat(m)) : '') + '</article>';
  }
  /* 問題のプリントの最後に付ける「ことばの意味」（単元の中で同じ言葉は1回） */
  function glossary(Q) {
    var seen = {}, L = []; Q.forEach(function (it) { ((it.m && it.m.w) || []).forEach(function (x) { if (!seen[x[0]]) { seen[x[0]] = 1; L.push(x); } }); });
    return L.length ? '<section class="km km-gl"><h2>ことばの意味</h2><dl>' + L.map(function (x) { return '<div><dt>' + txt(x[0]) + '</dt><dd>' + txt(x[1]) + '</dd></div>'; }).join('') + '</dl></section>' : '';
  }
  /* 見本（?pv=room&c=sugaku1a&step=play）：この画面のために作った問題。講座の中身ではない */
  function sample(n) {
    var Z = '\u200b', L = [], svg = '<svg class="kf" viewBox="0 0 250 120" width="250" height="120" role="img" aria-label="見本のグラフ"><path class="kf-ax" d="M4 90H246"/><path class="kf-ax" d="M80 116V4"/><path class="kf-c main" d="M50 110L170 10"/><g class="kf-t"><text x="176" y="24"><tspan class="m">y</tspan><tspan class="r">=2</tspan><tspan class="m">x</tspan><tspan class="r">+1</tspan></text></g></svg>';
    for (var i = 0; i < n; i++) L.push({ t: ['見本の題', '見本の題2', '見本の題3'][Math.floor(i / 5) % 3], lv: ['やさしい', '標準', '入試の入口'][i % 3], alt: '',
      b: [{ k: '', v: '7', n: 1 }, { k: '', v: '-1', n: 1 }, { k: '', v: '<', o: 1 }, { k: '', v: '3', n: 1 }, { k: '', v: '1', c: 2 }],
      m: { q: [{ k: 'p', t: '見本の' + Z + '一次関数 $y=2x+1$ に' + Z + 'ついて、' + Z + '答えなさい。' }, { k: 'm', x: ['y=2x+1', '(-1\\leqq x\\leqq 3)'] }],
        r: [{ l: '$x=3$ のとき', x: ['y=[[0]]'] }, { l: '', x: ['y=\\dfrac{[[1]]}{2}\\ のとき'] }, { l: '範囲', x: ['x\\ [[2]]\\ [[3]]'] }, { l: 'グラフの形', i: 4, o: ['右上がり', '右下がり'], w: 0 }],
        h: [{ k: 'p', t: '見本の' + Z + 'ヒントです。' + Z + '$x$ に' + Z + '数を入れます。' }, { k: 'p', t: '2つ目の' + Z + '見本のヒントです。' }],
        see: [{ k: 'p', t: '見本の説明です。' + Z + '\u0001$x$ の所に' + Z + '数を入れる\u0002' + Z + 'だけです。' }],
        sol: [{ k: 'eq', l: [{ a: 'y', r: '=2\\times 3+1' }, { n: 'かけ算を' + Z + '先に計算する' }, { a: '', r: '=7', g: '①' }] }, { k: 'fig', v: svg, c: '見本の図' }],
        ans: [{ k: 'p', t: '$y=7$' }], w: [['見本のことば', '見本の意味です。']], miss: [['見本のまちがい', 'その理由の' + Z + '見本です。']], key: ['見本の' + Z + '\u0001覚える所\u0002です。'] } });
    return L;
  }
  window.KouzaMath = { load: load, play: play, print: print, glossary: glossary, sample: sample };
})();
