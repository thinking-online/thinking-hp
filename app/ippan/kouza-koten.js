/*
  古文法・漢文の問題（一から書いた物）を、講座の部屋の中で見せる・解く。2026/12/22 作。
  kouza-room.js から呼ばれるだけ：単元を開く時に load()、単元のはじめの「ここだけ見る」に intro()、1問に play()。形は kouza-koten.css の .kt-（箱・見出し・ヒントは kouza-math.css の .km- をそのまま使う）
  古文も漢文も、絵ではなく本物の文字で縦に組む：
    1つの文は「列」に分けてある（どこで列を変えるかは原稿が決める。端末まかせにしない）。漢文は1字を1つの箱にして、読みがな・送り仮名（右）・返り点（左下）・再読文字の2度目の読み（左）・句読点を、その字の箱の中に入れる。
    だから、返り点や句読点だけが次の行の頭に落ちることも、となりの字に付くことも無い
  中身の形（unit.json の1問の m。m.koten が 1）：q 問題・r 答える所・h ヒント・w ことばの意味・see まず何を見る・sol 考え方・ans 答え・miss [まちがい, なぜ]・key 覚える
    文は「折ってよい所」に U+200B が入っている（scripts/kouza-room/koten/koten_build.py が文節で入れる）。$…$ が古文・漢文の字（明朝。漢字《よみ》で読みがな）、U+0001〜U+0002 が太字
  答える所：C … 選ぶ・O … 漢文の字を、読む順に押す（答えは「0.2.1.0」のような、押した字の番号の並び。再読文字は2回押す）
  ★このファイル（公開）に問題の中身を書かない
*/
(function () {
  'use strict';
  var FONT = 'https://fonts.googleapis.com/css2?family=Zen+Old+Mincho:wght@500;700&display=swap', loading = null, OU = '/app/img/aad78bcbbc.webp';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function still() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }

  /* 明朝の字を読む（この講座を開いた時だけ）。読めなくても、端末の明朝で出す（止めない） */
  function load() {
    if (loading) return loading;
    loading = new Promise(function (ok) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONT; l.onload = l.onerror = ok; document.head.appendChild(l); setTimeout(ok, 4000);
    });
    return loading;
  }

  /* ---------- 文 ---------- */
  function ruby(s) { return esc(s).replace(/([一-龠々〆ヶ]+)《([^》]+)》/g, '<ruby>$1<rt>$2</rt></ruby>'); }
  function txt(s) {
    return String(s).split('\u200b').map(function (g) {
      return '<span class="km-w">' + g.split('$').map(function (p, i) { return i % 2 && p[0] === '\u0004' ? ruby(p.slice(1)) : i % 2 ? '<span class="kt-i">' + ruby(p) + '</span>' : ruby(p).replace(/\u0001/g, '<b>').replace(/\u0002/g, '</b>'); }).join('') + '</span>';
    }).join('<wbr>');
  }
  var N = '①②③④⑤⑥⑦⑧';

  /* 古文の1文（縦書き）。c … 列ごとの [文字, 読みがな, 印]。印 1 … 傍線、ア・イ … 傍線と記号 */
  function kobun(b) {
    return '<figure class="kt-v"><div class="kt-ko">' + b.c.map(function (c) {
      return '<p>' + c.map(function (x) { var t = x[1] ? '<ruby>' + esc(x[0]) + '<rt>' + esc(x[1]) + '</rt></ruby>' : esc(x[0]); return x[2] ? '<span class="kt-mk">' + (x[2] === 1 ? '' : '<i>' + esc(x[2]) + '</i>') + t + '</span>' : t; }).join('') + '</p>';
    }).join('') + '</div>' + src(b) + '</figure>';
  }
  function src(b) { return b.s ? '<figcaption>' + esc(b.s) + '</figcaption>' : ''; }

  /* 漢文の1字。t 字・f 読みがな・o 送り仮名・l 2度目の読み（左）・r 返り点・p 句読点・n 読む順・m 傍線の記号 */
  function cell(x, i, o) {
    var up = x.f && x.f.length > 2 ? (x.f.length * .45 - 1) / 2 : 0;   // 読みがなが長い字は、字を読みがなの真ん中に
    var h = '<span class="kt-k">' + esc(x.t) + '</span>' +
      '<span class="kt-r">' + (x.f ? '<i class="f">' + esc(x.f) + '</i>' : '') + (x.o ? '<i class="o">' + esc(x.o) + '</i>' : '') + '</span>' +
      '<span class="kt-l">' + (x.l ? '<i class="f">' + esc(x.l) + '</i>' : '') + (x.r ? '<i class="r' + (x.r.length > 1 ? ' two' : '') + '">' + x.r.split('').map(function (c) { return '<u>' + esc(c) + '</u>'; }).join('') + '</i>' : '') + '</span>' +
      (x.p ? '<span class="kt-p">' + esc(x.p) + '</span>' : '') +
      (o.num ? '<span class="kt-n">' + (o.num[i] || []).map(function (n) { return '<b class="t-num">' + n + '</b>'; }).join('') + '</span>' : '');
    var cls = 'kt-u' + (x.l ? ' sai' : '') + (x.m ? ' mk' : '') + (o.cls ? o.cls(i) : ''), st = up ? ' style="--up:' + up.toFixed(2) + 'em"' : '';
    if (o.tap) return '<button type="button" class="' + cls + '" data-t="' + i + '"' + st + (o.off ? ' disabled' : '') + ' aria-label="' + esc(x.t) + (o.num && o.num[i] && o.num[i].length ? '（' + o.num[i].join('番目・') + '番目）' : '') + '">' + h + '</button>';
    return '<span class="' + cls + '" data-t="' + i + '"' + st + '>' + h + '</span>';
  }
  function kanbun(b, o) {
    var i = 0; o = o || {};
    return '<div class="kt-kan' + (o.num ? ' num' : '') + (o.tap ? ' tap' : '') + '"' + (o.tap ? '' : ' role="group" aria-label="' + esc(b.a || '漢文') + '"') + '>' + b.c.map(function (c) { return '<div class="kt-c">' + c.map(function (x) { return cell(x, i++, o); }).join('') + '</div>'; }).join('') + '</div>';
  }
  function nums(b) { var n = []; (b.d || []).forEach(function (i, k) { (n[i] = n[i] || []).push(k + 1); }); return n; }
  /* 漢文の図：b.n … 読む順の数字と「読む順を光らせる」 */
  function kanfig(b) {
    return '<figure class="kt-v kt-kf"' + (b.n ? ' data-order="' + b.d.join('.') + '"' : '') + '>' + kanbun(b, b.n ? { num: nums(b) } : {}) + src(b) + (b.n ? '<button type="button" class="km-hb kt-go" data-play>読む順に光らせる</button>' : '') + '</figure>';
  }
  /* 1字ずつ、1回だけ光る。終わったら止まる */
  function wire(root) {
    root.querySelectorAll('.kt-kf[data-order]').forEach(function (f) {
      var b = f.querySelector('[data-play]'), tm = 0; if (!b || b.dataset.on) return; b.dataset.on = '1';
      b.onclick = function () {
        clearTimeout(tm); var d = f.dataset.order.split('.'), k = 0, seen = {}, U = f.querySelectorAll('.kt-u');
        U.forEach(function (u) { u.classList.remove('lit', 'was'); u.querySelectorAll('.kt-n b').forEach(function (n) { n.classList.add('hid'); }); });
        (function step() {
          U.forEach(function (u) { if (u.classList.contains('lit')) { u.classList.remove('lit'); u.classList.add('was'); } });
          if (k >= d.length || !document.body.contains(f)) { U.forEach(function (u) { u.classList.remove('was'); }); f.querySelectorAll('.kt-n b').forEach(function (n) { n.classList.remove('hid'); }); return; }
          var u = f.querySelector('[data-t="' + d[k] + '"]'); seen[d[k]] = (seen[d[k]] || 0) + 1; u.classList.remove('was'); u.classList.add('lit');
          var n = u.querySelectorAll('.kt-n b')[seen[d[k]] - 1]; if (n) n.classList.remove('hid');
          k++; tm = setTimeout(step, still() ? 1100 : 750);
        })();
      };
    });
  }

  /* 図：文の分解・活用表・つながり・見分ける順番・時間の線 */
  function mark(t) { return t[0] === '*' ? [t.slice(1), ' class="hi"'] : [t, '']; }
  function blocks(L) { return L.map(block).join(''); }
  function block(b) {
    if (b.k === 'p') return '<p>' + txt(b.t) + '</p>';
    if (b.k === 'h') return '<h3 class="km-h">' + txt(b.t) + '</h3>';
    if (b.k === 'opt') return '<ol class="km-opt">' + b.o.map(function (o, i) { return '<li><i>' + N[i] + '</i><span>' + txt(o) + '</span></li>'; }).join('') + '</ol>';
    if (b.k === 'tb') return '<dl class="km-tb">' + b.r.map(function (r) { return '<div><dt>' + txt(r[0]) + '</dt><dd>' + txt(r[1]) + '</dd></div>'; }).join('') + '</dl>';
    if (b.k === 'ko') return kobun(b);
    if (b.k === 'kan') return kanfig(b);
    if (b.k === 'yaku') return '<div class="kt-y">' + b.r.map(function (r) { return '<div><small>' + esc(r[0]) + '</small><p>' + txt(r[1]) + '</p></div>'; }).join('') + '</div>';
    if (b.k === 'bk') return '<div class="kt-bk"><p class="kt-cap">文を1語ずつに分けると</p><ol>' + b.r.map(function (r) { return '<li class="' + (r[3] ? 'hi' : '') + (r[0].length > 4 ? ' lg' : '') + '"><b class="kt-i">' + ruby(r[0]) + '</b><div><span>' + txt(r[1]) + '</span>' + (r[2] ? '<em>' + txt(r[2]) + '</em>' : '') + '</div></li>'; }).join('') + '</ol></div>';
    if (b.k === 'cj') return '<div class="kt-cj"><table><thead><tr><th scope="col"><span>形</span></th>' + b.h.map(function (h) { return '<th scope="col"><span class="kt-i">' + esc(h) + '</span></th>'; }).join('') + '</tr></thead><tbody>' + b.r.map(function (r) {
      return '<tr><th scope="row"><span>' + esc(r[0]) + '</span></th>' + r.slice(1).map(function (t) { var m = mark(t), q = /^\[(.+)\]$/.exec(m[0]); return '<td' + m[1] + '>' + (q ? '<i class="kt-bl">' + esc(q[1]) + '</i>' : '<span class="kt-i">' + esc(m[0]) + '</span>') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' + (b.c ? '<p class="kt-cap">' + txt(b.c) + '</p>' : '') + '</div>';
    if (b.k === 'con') return '<div class="kt-con">' + b.g.map(function (g) { return '<div' + (g[3] ? ' class="hi"' : '') + '><span class="v"><small>' + esc(g[0]) + '</small><b class="kt-i">' + esc(g[1]) + '</b></span><i aria-hidden="true">＋</i><span class="j">' + g[2].map(function (j) { return '<b class="kt-i">' + esc(j) + '</b>'; }).join('') + '</span></div>'; }).join('') + (b.c ? '<p class="kt-cap">' + txt(b.c) + '</p>' : '') + '</div>';
    if (b.k === 'fl') return '<ol class="kt-fl">' + b.s.map(function (s) { return '<li' + (s[2] ? ' class="hi"' : '') + '><p>' + txt(s[0]) + '</p><span>' + txt(s[1]) + '</span></li>'; }).join('') + '</ol>';
    if (b.k === 'ky') return '<div class="kt-ky">' + b.r.map(function (r) { return '<div><p class="h"><b class="kt-i">' + ruby(r[0]) + '</b><small>' + esc(r[1]) + '</small></p><p class="a"><span>' + esc(r[2]) + '</span><i role="img" aria-label="から"></i><span class="to">' + esc(r[3]) + '</span></p><p>' + txt(r[4]) + '</p></div>'; }).join('') + (b.c ? '<p class="kt-cap">' + txt(b.c) + '</p>' : '') + '</div>';
    if (b.k === 'tl') return '<div class="kt-tl"><div class="ax" aria-hidden="true"><span>前</span><span>いま</span></div>' + b.r.map(function (r) { return '<div class="ro"><b>' + esc(r[0]) + '</b><span class="ln ' + r[1] + '" aria-hidden="true"><i></i></span><p>' + txt(r[2]) + '</p></div>'; }).join('') + '</div>';
    return '';
  }
  /* ことばの意味 */
  function words(w) { return '<details class="km km-wd"><summary><span>ことばの意味</span><small>' + w.map(function (x) { return '<span class="km-w">' + esc(x[0].replace(/《[^》]*》/g, '')) + '</span>'; }).join('・<wbr>') + '</small></summary><dl>' + w.map(function (x) { return '<div><dt>' + ruby(x[0]) + '</dt><dd>' + txt(x[1]) + '</dd></div>'; }).join('') + '</dl></details>'; }
  function ousama(t) { return '<div class="t-say kt-say"><img class="t-ou" src="' + OU + '" alt=""><div class="t-bubble">' + t + '</div></div>'; }
  var SEC = [['see', 'まず何を見る？'], ['sol', '考え方'], ['ans', '答え'], ['miss', 'よくあるまちがい'], ['key', 'ここを覚える']];
  function explain(m, paper) {
    return SEC.map(function (s) {
      var k = s[0], v = m[k], h;
      if (!v || !v.length) return '';
      if (k === 'miss') h = v.map(function (x) { return '<div class="km-ms"><p class="km-ng"><i aria-label="まちがい">×</i><span>' + txt(x[0]) + '</span></p><p>' + txt(x[1]) + '</p></div>'; }).join('');
      else if (k === 'key') h = '<ul class="km-k">' + v.map(function (x) { return '<li><span>' + txt(x) + '</span></li>'; }).join('') + '</ul>';
      else if (k === 'see' && !paper) h = ousama(blocks(v.slice(0, 1))) + blocks(v.slice(1));   // 王様は1画面に1人：ここだけ
      else h = blocks(v);
      return '<section class="km-s km-' + k + '"><h2>' + s[1] + '</h2>' + h + '</section>';
    }).join('');
  }
  /* 単元のはじめ（index.json の単元の k）。{ s: 王様の一言, b: 図 } */
  function intro(k, fin) { return '<section class="km km-s kt-in"><h2>はじめに、ここだけ見る</h2>' + (k.s && !fin ? ousama('<p>' + txt(k.s) + '</p>') : '') + blocks(k.b) + '</section>'; }

  /* ---------- 1問解く ---------- c … kouza-room.js の play() から（kouza-math.js と同じ） */
  function play(c) {
    var it = c.it, m = it.m, bs = it.b, ans = bs.map(function () { return ''; }), done = false, hint = 0;
    var h = '<div class="rm-ptop"><button type="button" class="rm-x" data-quit aria-label="やめて単元にもどる">' + c.ic(c.I.x) + '</button><span class="rm-pbar"><i style="width:' + (c.pos / c.all * 100) + '%"></i></span><span class="rm-pn t-num">' + c.pos + ' / ' + c.all + '</span></div>' +
      '<div class="rm-qh"><h1><b>' + (c.rev ? esc(c.name) + ' ' : '問題 ') + '<span class="t-num">' + c.q + '</span></b><span>' + esc(it.t) + '</span></h1>' + (c.trial ? '<span class="t-badge gold">お試し</span>' : c.rev ? '<span class="t-badge gold">復習</span>' : '<span class="t-badge">' + esc(it.lv) + '</span>') + '</div>' +
      '<div class="km km-s km-q kt">' + blocks(m.q) + '</div>' + (m.w && m.w.length ? words(m.w) : '') +
      '<section class="km km-hs" aria-label="ヒント"><div id="kmHs" aria-live="polite"></div><button type="button" class="km-hb" id="kmHb"></button></section>' +
      '<section class="km km-a kt" id="kmA" aria-label="答えを入れる"></section><div class="km kt" id="rmRes" aria-live="polite"></div>' +
      '<div class="rm-foot"><div class="rm-foot-in" id="rmFoot"></div></div>';
    var s = c.show(h, 'rm-play'), A = s.querySelector('#kmA'), foot = s.querySelector('#rmFoot'), res = s.querySelector('#rmRes'), hb = s.querySelector('#kmHb');
    s.querySelector('[data-quit]').onclick = c.quit;
    function good(k) { return ans[k] === bs[k].v; }
    function full(k) { return bs[k].d ? ans[k].split('.').length === bs[k].v.split('.').length && ans[k] !== '' : ans[k] !== ''; }
    function drawHint() { hb.hidden = done || hint >= m.h.length; hb.innerHTML = '<span>ヒントを見る</span><small class="t-num">' + (hint + 1) + ' / ' + m.h.length + '</small>'; }
    hb.onclick = function () { var d = document.createElement('div'); d.className = 'km-hc kt'; d.innerHTML = '<b>ヒント' + (hint + 1) + '</b>' + block(m.h[hint]); s.querySelector('#kmHs').appendChild(d); wire(d); hint++; drawHint(); };

    function order(r) {   // 漢文の字を、読む順に押す
      var k = r.i, a = ans[k] ? ans[k].split('.') : [], n = bs[k].v.split('.').length, num = [], ng = done && done !== 'gave' && !good(k);
      (done === 'gave' ? bs[k].v.split('.') : a).forEach(function (x, z) { (num[x] = num[x] || []).push(z + 1); });
      var t = '<div class="kt-tap">' + kanbun(r.kan, { tap: 1, num: num, off: done, cls: function (i) { return done ? (ng ? ' ng' : ' ok') : num[i] ? ' on' : ''; } }) +
        (done ? '' : '<div class="kt-ctl"><p>' + (a.length ? '<b class="t-num">' + a.length + '</b><span class="t-num"> / ' + n + '回</span>' : '<span>全部で</span><b class="t-num">' + n + '</b><span>回 押します</span>') + '</p><button type="button" class="km-hb" data-undo="' + k + '"' + (a.length ? '' : ' disabled') + '>1つもどす</button></div>') + '</div>';
      if (ng) { num = nums({ d: bs[k].v.split('.') }); t += '<div class="km-right"><small>正しい順</small><div class="kt-tap">' + kanbun(r.kan, { num: num, cls: function () { return ' ok'; } }) + '</div></div>'; }
      return t;
    }
    function drawAns() {
      A.innerHTML = m.r.map(function (r) {
        var t = '<div class="km-row">' + (r.l ? '<p class="km-lb">' + txt(r.l) + '</p>' : '');
        if (r.kan) t += order(r);
        else t += '<div class="km-cs' + (r.w ? ' w' : '') + (r.f ? ' kt-f' : '') + '">' + r.o.map(function (o, z) {
          var v = String(z + 1), p = ans[r.i] === v, R = bs[r.i].v === v;
          return '<button type="button" class="km-c' + (done ? (R ? ' ok' : p ? ' ng' : '') : '') + '" data-c="' + r.i + '" data-v="' + v + '" aria-pressed="' + p + '"' + (done ? ' disabled' : '') + '>' + (done && R ? c.ic(c.I.check) : done && p ? c.ic(c.I.x) : '') + '<span>' + txt(o) + '</span></button>'; }).join('') + '</div>';
        return t + '</div>';
      }).join('');
      if (done) return;
      A.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { ans[b.dataset.c] = b.dataset.v; draw(); keep('[data-c="' + b.dataset.c + '"][data-v="' + b.dataset.v + '"]'); }; });
      A.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { var k = m.r.filter(function (r) { return r.kan; })[0].i, a = ans[k] ? ans[k].split('.') : []; if (a.length >= bs[k].v.split('.').length) return; a.push(b.dataset.t); ans[k] = a.join('.'); draw(); keep('[data-t="' + b.dataset.t + '"]'); }; });
      A.querySelectorAll('[data-undo]').forEach(function (b) { b.onclick = function () { var k = b.dataset.undo; ans[k] = ans[k].split('.').slice(0, -1).join('.'); draw(); keep('[data-undo]'); }; });
    }
    function keep(q) { var e = A.querySelector(q); if (e) e.focus({ preventScroll: true }); }
    function left() { for (var i = 0; i < bs.length; i++) if (!full(i)) return i; return -1; }
    function drawFoot() {
      var l = left();
      foot.innerHTML = '<button type="button" class="t-btn ghost rm-see" data-see>わからない</button><button type="button" class="t-btn" data-go' + (l < 0 ? '' : ' disabled') + '>答え合わせ</button>';
      foot.querySelector('[data-see]').onclick = function () { check('gave'); };
      foot.querySelector('[data-go]').onclick = function () { if (left() < 0) check('yes'); };
    }
    function draw() { drawAns(); drawFoot(); }
    function check(how) {
      if (done) return; done = how;
      var ok = how !== 'gave' && bs.every(function (_, k) { return good(k); }), was = c.was, up = was && was[2] && was[2] < 4 && was[3] && was[3] <= c.day();
      drawAns(); drawHint();
      res.innerHTML = (how === 'gave' ? '' : '<div class="rm-judge ' + (ok ? 'o' : 'x') + '">' + c.ic(ok ? c.I.o : c.I.x) + '<div><b>' + (ok ? '正解' : 'おしい') + '</b><span>' + (ok ? (was && !was[2] ? 'できるようになりました' : up ? '「' + c.LV[was[2] + 1] + '」に上がりました' : '考え方も、解説で確かめましょう') : '解説を読んで、あとでもう一度解きます') + '</span></div></div>') + explain(m);
      wire(res);
      foot.innerHTML = '<button type="button" class="t-btn" data-nx>' + (c.pos < c.all ? '次の問題へ' : '結果を見る') + '</button>'; foot.querySelector('[data-nx]').onclick = c.next;
      c.mark(ok); if (c.naoshi) c.naoshi(res, ans.join(' , '));
      window.scrollTo({ top: Math.max(0, (how === 'gave' ? A : res).getBoundingClientRect().top + window.scrollY - 70), behavior: still() ? 'auto' : 'smooth' });
    }
    draw(); drawHint(); wire(s);
  }

  /* ---------- 印刷用（scripts/kouza-room/koten/koten_pdf.mjs が使う） ---------- */
  function print(it, n, a) {
    var m = it.m, b = it.b;
    var box = m.r.map(function (r) { return '<div class="km-row">' + (r.l ? '<p class="km-lb">' + txt(r.l) + '</p>' : '') + (r.kan ? '<div class="kt-tap">' + kanbun(r.kan, { num: a ? nums({ d: b[r.i].v.split('.') }) : r.kan.c.reduce(function (z, c) { return z.concat(c); }, []).map(function (x) { return x.l ? ['　', '　'] : ['　']; }) }) + '</div>' : '<div class="km-pc">' + r.o.map(function (o, z) { return '<span' + (a && b[r.i].v === String(z + 1) ? ' class="ok"' : '') + '>' + txt(o) + '</span>'; }).join('') + '</div>') + '</div>'; }).join('');
    return '<article class="km kt"><header><b>' + n + '</b><span>' + esc(it.t) + '</span><small>' + esc(it.lv) + '</small></header><div class="km-q">' + blocks(m.q) + (m.w && m.w.length ? '<p class="kt-chu"><b>注</b>' + m.w.map(function (x) { return '<span><b>' + ruby(x[0]) + '</b>…' + txt(x[1]) + '</span>'; }).join('') + '</p>' : '') + '</div><div class="km-a">' + box + '</div>' + (a ? explain(m, 1) : '') + '</article>';
  }

  /* 見本（?pv=room&c=kobun）：この画面のために作った物。講座の中身ではない（文字は組み方を見るための数字・記号の言葉） */
  function sample(n) {
    var Z = '\u200b', L = [], K = [[{ t: '一', f: 'いち', o: 'ノ' }, { t: '二', f: 'に', o: 'ヲ', r: 'レ', l: 'ず' }, { t: '三', f: 'さん', o: 'シテ', r: '二' }], [{ t: '四', f: 'し' }, { t: '五', f: 'ご', o: 'ニ', r: '一', p: '。' }]];
    var kan = { k: 'kan', c: K, d: [0, 1, 3, 4, 2, 1], a: '見本の漢文', s: '組み方の見本' }, ko = { k: 'ko', c: [[['見本', 'みほん'], ['の文を、'], ['縦', '', 'ア'], ['に']], [['組んだ', '', 1], ['ところ。']]], s: '組み方の見本' };
    for (var i = 0; i < n; i++) { var o = i % 2;
      L.push({ t: ['見本の題', '見本の題2'][Math.floor(i / 5) % 2], lv: ['やさしい', '標準', '入試の入口'][i % 3], alt: '', b: o ? [{ k: '', v: '0.1.3.4.2.1', d: 1 }] : [{ k: '', v: '2', c: 4 }, { k: '', v: '1', c: 2 }],
        m: { koten: 1, q: o ? [{ k: 'p', t: '見本の漢文を、' + Z + '読む順に押しなさい。' }] : [{ k: 'p', t: '見本の文の' + Z + '$縦《たて》$ について、' + Z + '答えなさい。' }, ko],
          r: o ? [{ l: '', i: 0, kan: { c: K } }] : [{ l: '見本の問い', i: 0, o: ['見本の答え1', '見本の答え2', '見本の答え3', '見本の答え4'], w: 1 }, { l: '見本の問い2', i: 1, o: ['はい', 'いいえ'] }],
          h: [{ k: 'p', t: '見本の' + Z + 'ヒントです。' }, { k: 'con', g: [['見本の形', '見本', ['A', 'B']]] }], w: [['見本のことば', '見本の意味です。']],
          see: [{ k: 'p', t: 'まず、' + Z + '\u0001見本の所\u0002を' + Z + '見ます。' }], sol: o ? [Object.assign({ n: 1 }, kan)] : [{ k: 'cj', h: ['見', '本'], r: [['未然形', 'a', '*b'], ['連用形', '[ア]', '○']] }, { k: 'bk', r: [['見本', '名詞', '見本', 1], ['の', '助詞', 'の']] }, { k: 'fl', s: [['見本の問い？', '見本A'], ['ほかの時', '見本B', 1]] }, { k: 'ky', r: [['見本', '尊敬', '見本の人', '見本の相手', '見本の' + Z + '理由です。']] }, { k: 'tl', r: [['見本', 'dot', '前に終わった'], ['見本', 'bar', 'いまも続く']] }],
          ans: [{ k: 'p', t: '見本の答え' }], miss: [['見本のまちがい', 'その理由の' + Z + '見本です。']], key: ['見本の' + Z + '\u0001覚える所\u0002です。'] } }); }
    return L;
  }
  var sampleK = { s: '見本の一言です。', b: [{ k: 'con', g: [['見本の形', '見本', ['A', 'B']]] }] };
  window.KouzaKoten = { sampleK: sampleK, load: load, play: play, intro: intro, wire: wire, print: print, sample: sample };
})();
