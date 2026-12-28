/*
  英語（会話文など）の問題を、講座の部屋の中で見せる・解く。2026/12/27 作。kouza-room.js から呼ばれるだけ（1問に play()）。形は kouza-eigo.css の .ke-
  画面の1問＝会話1つ。その中に答える所が1つ以上ある（m.q の並び）：
    G … 会話の空所に、選択肢から入れる（各1回）。o 選択肢・b [[空所の番号, 正解, 理由, 表現と意味]…]・w ほかの選択肢 { 記号: [型, 理由] }
    U … 下線部の言い換え。n 記号（イ など）・u 下線の語句・o・v 正解・hd 表現と意味・x 理由・w
    U の er:1 … 誤り指摘（2026/12/28）。文の中の ⟦1|語句⟧ が下線4つ。o { 1: 下線の語句…}・v 誤りの番号・hd 正しい形・w はほかの下線が正しい理由。文の下線を押しても選べる
    S … 整序。g 語群・n 指示・v 正解の文字列・alt ほかにも正解にする並び・at/gv 与えられた語（何番目か）・lack 1語補う・ex [[見出し, 文]…]
  m のほか：sc 場面（英文）・d 会話 [[話す人, 文]…]・ja 訳・go 本番形式の目標の数・min 目安の分・fl 話の流れ・sa 差がつく所・wd 語句
  長文（m.p がある物）の形は、下の naga() の上に書いてある。単語帳（m.v がある物）は tango() の上
  合っていたか（部屋の記録）：ドリルは全部正解で○、本番形式は目標の数に届けば○
  ★このファイル（公開）に問題の中身を書かない
*/
(function () {
  'use strict';
  var TY = { '逆': '向きが逆', '流れ×': '流れに合わない', 'すり替え': '人・向きのすり替え', '字義連想': '字面からの連想', '一部': '一部だけ', '言い過ぎ': '言い過ぎ', '語法': '語の使い方' };
  function tag(k) { return String(k).split('・').map(function (x) { return TY[x] || TN[x] || x; }).join('・'); }   // 誤答の型（「連想・同頭」のように2つの時もある）
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function br(s) { return esc(s).replace(/&lt;br&gt;/g, '<br>'); }   // 解説の文だけ：中身の <br> を改行に（ほかの印はそのまま文字）
  function still() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function long(o) { return Object.keys(o).some(function (k) { var t = String(o[k]); return t.length > 8 && t.indexOf(' ') > 0 || t.split(' ').some(function (w) { return w.length > 9; }); }) ? ' l' : ''; }   // 長い単語や、2語で1行に入らない物がある時は、狭い画面で1列にする
  function norm(t) { return String(t).replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').replace(/^[ .]+|[ .,!?]+$/g, '').toLowerCase(); }
  function ja(t) { return Array.isArray(t) ? t.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') : esc(t).replace(/([。！？」]) ([A-Z] )/g, '$1<br>$2'); }

  function ern(n, u) { return '<span class="nb"><i>' + n + '</i>' + u.replace(/ |$/, function (x) { return '</span>' + x; }); }   // 誤り指摘：番号と1語目を、行で分けない
  function need(r) { return unit(r.g) === '個' && !r.lack && !r.more && !r.sh ? r.g.length + (r.at ? 1 : 0) : norm(r.v).split(' ').length; }   // 整序で並べる数。2語以上の札がある時だけ札の数、ほかは正解の語の数（使わない語がある問題は、語群の方が多い）
  /* 整序の ga（2026/12/28）：g の ga 番目から後ろは「補う語の候補」。1つだけ使う（more は候補の数−1）。1つ選ぶと、ほかの候補は押せなくなる */
  function gaH(r, i) { return r.ga && i === r.ga ? '<span class="ga" lang="ja">補う語（1つだけ使う）</span>' : ''; }
  function gaX(r, i, has) { return !!r.ga && i >= r.ga && r.g.some(function (_, j) { return j >= r.ga && has(j); }); }
  function unit(g) { return g.some(function (w) { return / /.test(w); }) ? '個' : '語'; }

  function play(c) {
    if (c.it.m.p) return naga(c);   // 長文は、下の naga()
    if (c.it.m.v) return tango(c);   // 単語帳は、下の tango()
    var it = c.it, m = it.m, done = false, cur = null, A = {}, P = [];   // P … 答える所の並び { id, r 設問, z 空所の何番目 }
    m.q.forEach(function (r, i) { if (r.k === 'G') r.b.forEach(function (b, z) { P.push({ id: 'g' + b[0], r: r, i: i, z: z, n: b[0] }); }); else P.push({ id: r.k === 'U' ? 'u' + r.n : 's', r: r, i: i, n: r.k === 'U' ? r.n : 'X' }); });
    var at = {}; P.forEach(function (p) { at[p.id] = p; if (p.r.k === 'S') A[p.id] = []; });
    var mock = !!m.go, solo = m.d.length === 1 && !m.d[0][0];   // solo … 会話ではなく、1つの文だけの問題（話す人なし）
    var h = '<div class="rm-ptop"><button type="button" class="rm-x" data-quit aria-label="やめて単元にもどる">' + c.ic(c.I.x) + '</button><span class="rm-pbar"><i style="width:' + (c.pos / c.all * 100) + '%"></i></span><span class="rm-pn t-num">' + c.pos + ' / ' + c.all + '</span></div>' +
      '<div class="rm-qh"><h1><b>' + (c.rev ? esc(c.name) + ' ' : '問題 ') + '<span class="t-num">' + c.q + '</span></b><span>' + esc(it.t) + '</span></h1><span class="t-badge' + (c.trial || c.rev ? ' gold' : '') + '">' + (c.trial ? 'お試し' : c.rev ? '復習' : mock ? '目安 ' + m.min + '分' : esc(it.lv)) + '</span></div>' +
      '<section class="ke-d" lang="en" id="keD"></section><section class="ke-a" id="keA" aria-label="答えを入れる"></section><div id="rmRes" aria-live="polite"></div>' +
      '<div class="rm-foot"><div class="rm-foot-in" id="rmFoot"></div></div>';
    var s = c.show(h, 'rm-play'), D = s.querySelector('#keD'), Q = s.querySelector('#keA'), res = s.querySelector('#rmRes'), foot = s.querySelector('#rmFoot');
    s.querySelector('[data-quit]').onclick = c.quit;

    function full(p) { return p.r.k === 'S' ? sent(p).length === size(p) && (!p.r.lack || !!add(p)) : !!A[p.id]; }
    function add(p) { var x = A[p.id].filter(function (t) { return t.add != null; })[0]; return x ? x.add.trim() : ''; }
    function size(p) { return need(p.r); }   // 語群に2語以上の札（of all など）があってもよい
    function sent(p) {   // 並べた語（与えられた語は、決まった場所に入れる）
      var a = A[p.id].map(function (t) { return { w: t.add != null ? t.add || '＿＿' : p.r.g[t.i], t: t }; }), r = p.r;
      if (r.at) a.splice(Math.min(r.at - 1, a.length), 0, { w: r.gv, gv: 1 });
      return a;
    }
    function good(p) {
      if (p.r.k === 'G') return A[p.id] === p.r.b[p.z][1];
      if (p.r.k === 'U') return A[p.id] === p.r.v;
      var t = norm(sent(p).map(function (x) { return x.w; }).join(' ')); return full(p) && [p.r.v].concat(p.r.alt || []).some(function (v) { return norm(v) === t; });
    }
    function next() { var k = P.indexOf(at[cur]); for (var i = 1; i <= P.length; i++) { var p = P[(k + i) % P.length]; if (!full(p)) return p.id; } return cur; }

    /* 会話：空所はボタン。押すと、下の選択肢がその空所の物になる */
    function line(t) {
      t = esc(t);
      t = t.replace(/\( ([ⅰⅱⅲⅳ]|[1-9]\d?) \)/g, function (_, n) { return hole('g' + n, solo ? '(　)' : '(' + n + ')'); }).replace('【 X 】', function () { return hole('s', 'X'); });
      t = t.replace(/⟦([\dア-オイロハニ])\|(.+?)⟧/g, function (_, n, u) { return '<span role="button" tabindex="0" class="ke-u er' + (done ? n === m.q[0].v ? ' ok' : A.u === n ? ' ng' : '' : A.u === n ? ' cur' : '') + '" data-er="' + n + '">' + ern(n, u) + '</span>'; });
      m.q.forEach(function (r) { if (r.k === 'U' && !r.er) { var u = esc(r.u), k = r.n ? '(' + r.n + ')' + u : u, p = 'u' + r.n; t = t.replace(k, function () { var g = solo ? ['<span role="button" tabindex="0"', '</span>'] : ['<button type="button"', '</button>']; return g[0] + ' class="ke-u' + cls(p) + '" data-go="' + p + '">' + (r.n ? '<i>' + r.n + '</i>' : '') + u + g[1]; }); } });   // 1文だけの問題は、長い下線が行をまたぐので span
      return t;
    }
    function cls(id) { return done ? (done === 'gave' ? ' ok' : good(at[id]) ? ' ok' : ' ng') : cur === id ? ' cur' : ''; }
    function hole(id, n) {
      var p = at[id], v = '';
      if (p.r.k === 'G') { var k = done === 'gave' ? p.r.b[p.z][1] : A[id]; v = k ? p.r.o[k] : ''; }
      else v = done === 'gave' ? p.r.v : sent(p).length > (p.r.at ? 1 : 0) ? sent(p).map(function (x) { return x.w; }).join(' ') : '';
      return '<button type="button" class="ke-h' + cls(id) + (v ? ' in' : '') + '" data-go="' + id + '" aria-label="空所' + esc(p.n) + (v ? ' ' + esc(v) : '') + '">' + (solo && v ? '' : '<i>' + n + '</i>') + (!v ? '' : solo ? esc(v) : '<span>' + esc(v) + '</span>') + '</button>';
    }
    function drawD() {
      D.innerHTML = (m.sc ? '<p class="ke-sc' + (/[ぁ-ん]/.test(m.sc) ? ' ja' : '') + '">' + esc(m.sc) + '</p>' : '') + m.d.map(function (d) { return '<div class="ke-l' + (d[0].length > 1 || solo ? ' nm' : '') + '">' + (solo ? '' : '<b>' + esc(d[0]) + '</b>') + '<p>' + line(d[1]) + '</p></div>'; }).join('');
      D.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { if (done) { var e = res.querySelector('[data-r="' + b.dataset.go + '"]'); if (e) to(e); return; } cur = b.dataset.go; draw(); to(Q, 1); }; b.onkeydown = function (e) { if (b.tagName === 'SPAN' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); b.click(); } }; });
      if (!done) D.querySelectorAll('[data-er]').forEach(function (b) { b.onclick = function () { A.u = b.dataset.er; draw(); }; b.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } }; });
    }

    /* 長い会話：いま答える所の、前後の発話を選択肢の上に出す（画面を行き来しなくてよいように） */
    function near(p) {
      if (m.d.length < 4) return '';
      var mk = p.r.k === 'G' ? '( ' + p.n + ' )' : p.r.k === 'S' ? '【 X 】' : (p.r.n ? '(' + p.r.n + ')' : '') + p.r.u, k = -1; m.d.forEach(function (d, i) { if (d[1].indexOf(mk) >= 0) k = i; });
      return '<div class="ke-near" lang="en">' + [k - 1, k, k + 1].filter(function (i) { return m.d[i]; }).map(function (i) {
        var t = esc(m.d[i][1]).replace(/\( ([ⅰⅱⅲⅳ]|[1-9]\d?) \)/g, function (_, n) { var on = i === k && mk === '( ' + n + ' )', v = A['g' + n]; return '<span class="' + (on ? 'on' : 'of') + '">' + (v ? esc(at['g' + n].r.o[v]) : '(' + n + ')') + '</span>'; }).replace('【 X 】', '<span class="' + (p.r.k === 'S' ? 'on' : 'of') + '">X</span>').replace(/\(([イロハ])\)/g, '');
        if (i === k && p.r.k === 'U') t = t.replace(esc(p.r.u), function (u) { return '<u>' + u + '</u>'; });
        return '<p><b>' + esc(m.d[i][0]) + '</b>' + t + '</p>'; }).join('') + '</div>';
    }

    /* 答える所：いま選んでいる1か所だけを出す（上の番号で移る） */
    function opts(r, on, off) {
      var ks = Object.keys(r.o), short = ks.every(function (k) { return r.o[k].length < 11; });
      return '<div class="ke-o' + (short ? ' s' + long(r.o) : '') + '">' + ks.map(function (k) { var u = off(k); return '<button type="button" data-k="' + k + '" aria-pressed="' + on(k) + '"' + (u ? ' class="used"' : '') + '><i>' + k + '</i><span lang="en">' + esc(r.o[k]) + '</span>' + (u ? '<small>(' + esc(u) + ')で使用</small>' : '') + '</button>'; }).join('') + '</div>';
    }
    function drawA() {
      if (done) { Q.innerHTML = ''; Q.hidden = true; return; }
      var p = at[cur], r = p.r, t = '';
      if (P.length > 1) t += '<div class="ke-nav" role="group" aria-label="答える所">' + P.map(function (x) { return '<button type="button" data-go="' + x.id + '" class="' + (full(x) ? 'in' : '') + '" aria-pressed="' + (x.id === cur) + '" aria-label="' + esc(x.n) + (full(x) ? '（答えた）' : '（まだ）') + '">' + esc(x.n) + '</button>'; }).join('') + '</div>';
      t += near(p) + '<p class="ke-q">' + (r.er ? '<b>誤り</b>がある下線部は？' : r.k === 'G' && solo ? '<b>空所</b>に、いちばん合う物は？' : r.k === 'G' ? '<b>空所 (' + esc(p.n) + ')</b>に入る' + (r.b.length < 2 ? '物は？' : (/[ⅰⅱⅲⅳ]/.test(p.n) ? '語' : '文') + 'は？<small>同じ物は1回だけ</small>') : r.k === 'U' && solo && r.u.length > 40 ? '<b>下線部</b>の言い換えに、いちばん合う物は？' : r.k === 'U' ? '<b lang="en">' + esc(r.u) + '</b>の意味に、いちばん近い物は？' : '<b>空所 X</b>に入る語を、順に押す<small>' + esc(r.n) + '</small>') + '</p>';
      if (r.k === 'G') t += opts(r, function (k) { return A[cur] === k; }, function (k) { var u = P.filter(function (x) { return x.r === r && x.id !== cur && A[x.id] === k; })[0]; return u ? u.n : ''; });
      else if (r.k === 'U') t += opts(r, function (k) { return A[cur] === k; }, function () { return ''; });
      else {
        var a = A[cur], S = sent(p), has = a.some(function (x) { return x.add != null; });
        t += '<div class="ke-s" lang="en" aria-label="並べた語">' + (S.length ? S.map(function (x) { return x.gv ? '<span class="gv">' + esc(x.w) + '</span>' : x.t.add != null ? '<input class="t-input" id="keAdd" value="' + esc(x.t.add) + '" placeholder="1語" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="14" aria-label="補う語">' : '<button type="button" data-out="' + a.indexOf(x.t) + '">' + esc(x.w) + '</button>'; }).join('') : '<em>ここに並びます</em>') + '</div>' +
          '<div class="ke-g" lang="en">' + r.g.map(function (w, i) { var has = function (j) { return a.some(function (x) { return x.i === j; }); }, u = has(i); return gaH(r, i) + '<button type="button" data-in="' + i + '"' + (u || S.length >= size(p) || gaX(r, i, has) ? ' disabled' : '') + (u ? ' class="used"' : '') + '>' + esc(w) + '</button>'; }).join('') + (r.lack ? '<button type="button" class="add" data-add' + (has || S.length >= size(p) ? ' disabled' : '') + '>＋ 補う語</button>' : '') + '</div>' +
          '<div class="ke-sc2"><span class="t-num">' + S.length + ' / ' + size(p) + unit(r.g) + '</span><button type="button" data-back1' + (a.length ? '' : ' disabled') + '>1つもどす</button></div>';
      }
      Q.innerHTML = t;
      Q.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { cur = b.dataset.go; draw(); }; });
      Q.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () {
        var k = b.dataset.k; if (r.k === 'G') P.forEach(function (x) { if (x.r === r && x.id !== cur && A[x.id] === k) A[x.id] = ''; });   // ほかの空所で使っていたら、こちらへ移す
        A[cur] = k; cur = next(); draw(); }; });
      Q.querySelectorAll('[data-in]').forEach(function (b) { b.onclick = function () { A[cur].push({ i: +b.dataset.in }); draw(); }; });
      Q.querySelectorAll('[data-out]').forEach(function (b) { b.onclick = function () { A[cur].splice(+b.dataset.out, 1); draw(); }; });
      var ad = Q.querySelector('[data-add]'), b1 = Q.querySelector('[data-back1]'), inp = Q.querySelector('#keAdd');
      if (ad) ad.onclick = function () { A[cur].push({ add: '' }); draw(); var e = Q.querySelector('#keAdd'); if (e) e.focus(); };
      if (b1) b1.onclick = function () { A[cur].pop(); draw(); };
      if (inp) inp.oninput = function () { A[cur].filter(function (x) { return x.add != null; })[0].add = inp.value.replace(/\s/g, ''); drawFoot(); drawD(); };
    }
    function drawFoot() {
      var n = P.filter(full).length, ok = n === P.length;
      foot.innerHTML = '<button type="button" class="t-btn ghost rm-see" data-see>わからない</button><button type="button" class="t-btn" data-chk' + (ok ? '' : ' disabled') + '>' + (P.length > 1 && !ok ? '<span>あと<b class="t-num">' + (P.length - n) + '</b>か所</span>' : c.tan ? '丸つけする' : '答え合わせ') + '</button>';
      foot.querySelector('[data-see]').onclick = function () { check('gave'); }; foot.querySelector('[data-chk]').onclick = function () { if (P.every(full)) check('yes'); };
    }
    function draw() { drawD(); drawA(); drawFoot(); }
    function to(e, near) { var y = e.getBoundingClientRect(); if (near && y.top > 60 && y.top < innerHeight * .55) return; window.scrollTo({ top: Math.max(0, y.top + window.scrollY - 70), behavior: still() ? 'auto' : 'smooth' }); }

    /* 解説：1か所ずつ。まちがえた時は「選んだ物が、なぜちがうか」を先に出す */
    function why(r, k) { var w = r.w && r.w[k]; return w ? (w[0] ? '<p class="ke-ty"><b>' + esc(tag(w[0])) + '</b></p>' : '') + '<p>' + br(w[1]) + '</p>' : ''; }
    function other(r, vs) { return '<details class="ke-more"><summary>' + (r.er ? 'ほかの下線が正しい理由' : 'ほかの選択肢がちがう理由') + '</summary><dl>' + Object.keys(r.o).filter(function (k) { return r.w[k]; }).map(function (k) { return '<div><dt><i>' + k + '</i><span lang="en">' + esc(r.o[k]) + '</span><small>' + esc(tag(r.w[k][0])) + '</small></dt><dd>' + esc(r.w[k][1]) + '</dd></div>'; }).join('') + '</dl></details>'; }
    function explain() {
      var h = '';
      m.q.forEach(function (r, i) {
        if (r.l && (!i || m.q[i - 1].l !== r.l)) h += '<h2 class="rm-h">' + esc(r.l) + '</h2>'; else if (!i) h += '<h2 class="rm-h">解説</h2>';
        P.filter(function (p) { return p.r === r; }).forEach(function (p) {
          var g = done !== 'gave' && good(p), my = A[p.id], v = r.k === 'G' ? r.b[p.z][1] : r.v, x = r.k === 'G' ? r.b[p.z][2] : r.x;
          h += '<article class="ke-r ' + (done === 'gave' ? '' : g ? 'o' : 'x') + '" data-r="' + p.id + '"><header>' + (P.length > 1 ? '<span class="n">' + esc(p.n) + '</span>' : '') + (done === 'gave' ? '' : '<span class="j">' + c.ic(g ? c.I.o : c.I.x) + (g ? '正解' : '不正解') + '</span>') + '</header>' +
            '<p class="ke-v" lang="en">' + (r.k === 'S' ? '' : '<i>' + v + '</i>') + esc(r.k === 'S' ? r.v : r.o[v]) + '</p>';
          var hd = r.k === 'G' ? r.b[p.z][3] : r.hd; if (hd) h += '<p class="ke-hd">' + esc(/^（.*）$/.test(hd) ? hd.slice(1, -1) : hd) + '</p>';
          if (r.k !== 'S') h += '<p>' + br(x) + '</p>';
          if (done !== 'gave' && !g && r.k !== 'S' && my) { var o = r.k === 'G' && !r.w[my] ? r.b.filter(function (b) { return b[1] === my; })[0] : null; h += '<div class="ke-my"><small>あなたの答え</small><p class="a" lang="en"><i>' + my + '</i>' + esc(r.o[my]) + '</p>' + (o ? '<p>この答えは (' + esc(o[0]) + ') に入ります。' + '直前と直後の文に、もう一度つないで読みます。</p>' : why(r, my)) + '</div>'; }
          if (done !== 'gave' && !g && r.k === 'S') h += '<div class="ke-my"><small>あなたの答え</small><p class="a" lang="en">' + esc(sent(p).map(function (y) { return y.w; }).join(' ')) + '</p></div>';
          if (r.k === 'S') h += '<dl class="ke-ex">' + r.ex.map(function (e) { return '<div><dt>' + esc(e[0]) + '</dt><dd>' + (Array.isArray(e[1]) ? e[1].map(function (l) { return '<p>' + br(l) + '</p>'; }).join('') : br(e[1])) + '</dd></div>'; }).join('') + '</dl>';
          if (r.k === 'U') h += other(r);
          h += '</article>';
        });
        if (r.k === 'G') h += other(r);
      });
      if (m.sa) h += '<div class="rm-pt"><small>この題で差がつくところ</small><p>' + esc(m.sa) + '</p></div>';
      if (m.fl || (Array.isArray(m.ja) ? m.ja.some(Boolean) : m.ja)) h += '<details class="ke-more"><summary>' + (solo ? '訳' : '会話の訳') + '</summary><div class="ke-ja">' + (m.fl ? '<p class="fl">' + esc(m.fl) + '</p>' : '') + ja(m.ja) + '</div></details>';
      if (m.wd && m.wd.length) h += '<details class="ke-more"><summary>語句</summary><div class="ke-ja">' + ja(m.wd) + '</div></details>';
      return h;
    }
    function check(how) {
      if (done) return; done = how; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      var n = how === 'gave' ? 0 : P.filter(good).length, ok = how !== 'gave' && n >= (m.go || P.length), was = c.was, up = was && was[2] && was[2] < 4 && was[3] && was[3] <= c.day();
      draw0();
      res.innerHTML = (how === 'gave' ? '' : '<div class="rm-judge ' + (ok ? 'o' : 'x') + '">' + c.ic(ok ? c.I.o : c.I.x) + '<div><b>' + (P.length > 1 ? P.length + 'か所中 ' + n + 'か所 正解' : ok ? '正解' : c.tan ? 'ちがいます' : 'おしい') + '</b><span>' + (mock ? '目標は' + m.go + 'か所。' + (ok ? '届きました' : 'あと' + (m.go - n) + 'か所です') : ok ? (was && !was[2] ? 'できるようになりました' : up ? '「' + c.LV[was[2] + 1] + '」に上がりました' : '決め手も、解説で確かめましょう') : '解説を読んで、あとでもう一度解きます') + '</span></div></div>') + explain();
      foot.innerHTML = '<button type="button" class="t-btn" data-nx>' + (c.rv ? c.rv.nx : c.pos < c.all ? '次の問題へ' : '結果を見る') + '</button>'; foot.querySelector('[data-nx]').onclick = c.next;
      if (!c.rv) c.mark(ok, P.map(function (p) { var w = p.r.w && p.r.w[A[p.id]]; return { id: p.id, my: A[p.id], ok: how !== 'gave' && good(p), ty: how === 'gave' ? '' : w && w[0] }; })); if (c.naoshi) c.naoshi(res, P.map(function (p) { return p.n + ':' + (p.r.k === 'S' ? sent(p).map(function (x) { return x.w; }).join(' ') : A[p.id] || ''); }).join(' , '));
      if (c.tan && window.GakubuTan) { GakubuTan.after({ s: s, Q: Q, res: res, m: m, P: P, A: A, how: how }); return window.scrollTo(0, 0); }   // 学部別：選択肢を残して、正解と自分の答えを見くらべる
      to(how === 'gave' ? D : res);
    }
    function draw0() { drawD(); drawA(); }
    cur = P[0].id; if (c.rv) { A = c.rv.a; check('yes'); } else draw();   // rv … 丸つけの後に、解説だけを見る（記録しない）
  }

  /* ---------- 長文（内容一致など）。2026/12/27 ----------
     画面の1問＝本文1つ。上に本文、下のシートに設問1つ（シートはたためる）。本文を見ながら答えられる
       m.p 本文の段落の並び（{ h: 小見出し・〔イ〕などの空欄 } か、文字列。{ z: … } は図（グラフ・表・メールの頭書き。kouza-zu.js））。文字列の中の印：⟦イ|語句⟧＝下線、( A )＝空所、【 X 】＝整序の空所（2つある時は、設問の n と同じ字）
       m.q 設問：k 'M' 4択（kind 'err' は誤り指摘：本文の ⟦26.1|語句⟧ が問26の下線1） / 'T' 本文に合うか / 'C' 組み合わせ（8択） / 'S' 整序（会話文と同じ形）
         共通 l 設問の番号・n 記号・i 何を答えるか・s 設問文（英文）・v 正解・x 理由・p 根拠の段落 [番号…]・hl 根拠の語句 [[段落, 語句]…]
         M の any ['b','f'] … 「合う物を2つ選ぶ（順不同）」。選ぶ数だけ設問を並べ、どれにも同じ once と any を付ける（v は1つずつ）
         M は o 選択肢・w { 記号: [誤答の型, 理由] }・hd 語句と意味（あれば）・once 同じ選択肢を分け合う設問の組（各1回。w に無い物は、ほかの空所の正解）、C は c 空欄の並び・hs 見出し・o { 記号: [番号…] }・ng 迷いやすい組
       m.ja 段落ごとの訳（m.p と同じ並び）・sr 整理・fl 流れ・sa 身につけること・mt ドリルのまとめ・wd 語句・nw 本文の下に出す用語の注 [[語, 意味]…]・bg 背景・go 目標の数・min 目安の分
     記述の巻（2026/12/27）で足した物：
         S … n 空所の印（本文の【 あ 】と同じ字。h は見せる字）・lack 1語補う・sh 同じ語群を2つの空所で分け合う印
         W … 打って答える（抜き出し・和文英訳）。i 指示・v 正解・alt ほかの正解・wc 決まった語数・gv 最初の語・self 合わない時に、模範解答と自分で比べて決める
         J … 自己採点（日本語の説明・要約・和訳・英作文。2026/12/28）。打つか紙に書く → 模範解答と採点のポイントを見て、ポイントごとに ○△× を付ける。使い方は scripts/kouza-room/EIGO_GUIDE.md の「自己採点」
             i 指示（s 英文の問い）・lang 'ja'（書かなければこれ）か 'en'・lim 字数（日本語。50 か [40, 50]）・wc 語数（英語。100 か [80, 100]）・pre 前の決まった文・post 後の決まった文
             v 模範解答・alt ほかの満点の答え […]・pt 採点のポイント [[見出し, 求める中身, 点, △の点（書かなければ半分。0 なら△なし）]…]・ok ○にする点（書かなければ6割）
             x 根拠・p・hl・ex は、ほかの設問と同じ。ge 減点される答えの例 [[答え, 得点, どこが減点か]…]。答え A[i] は { t 打った文, pa 紙に書いた, g ポイントごとの 0×・1△・2○ }
         F … 本文の ( 1 )( 2 )… に1語ずつ打つ。b 正解の並び・v 見せる正解・alt ほかの正解の並び
         m.p の { j } は日本語の文（訳す文）
       ほかに pa 言い換えの対応 [[本文, 選択肢]…]・nt 整序の条件・m.ld この大問の形と決め手・jk 時間内の解き方・kb 構文・hy 会話の表現・no 大問の番号（ある時は、番号の帯に「設問1」などの区切りを出す）
     総合模試（kouza-moshi.js）で足した形：段落 { w 話す人（'' は場面の説明）, t 文 }＝会話文・M の once 同じ組の空所で各1回だけ使う10択・S の sh 2つの空所で語群を分け合う・more 使わない語の数
       c.ex … 通しで解く時（答えだけを入れる。採点も解説も出さない）{ a 答え, put(答え), cur, head 上の帯, go(ずれ) となりの大問へ, last 最後の大問か }、c.rv … 採点の後に解説を見る時 { a 答え, sec, nx ボタンの言葉, grade 自己採点がまだの記述があれば先に採点して、終わったら呼ぶ }
     答え合わせの後：シートに1問ずつの解説、本文に根拠の段落と語句。解説の「第3段落」を押すと、本文のそこへ動く */
  var TN = { '逆': '本文と逆', '記述なし': '本文に書いていない', 'すり替え': '人・物・数字のすり替え', '流用': '本文の語句の流用', '一部': '一部だけで足りない', '言い過ぎ': '言い過ぎ', '論理': '前後の流れに合わない', '意味': '意味がちがう', '反意': '反対の意味', '連想': '字面からの連想', '語法': '語の使い方', '文法': '文の形', '半分': '半分だけ正しい', '本文どおり': '本文に合っている', '記述あり': '本文に書いてある', '同頭': '綴りが似ているだけ', '同型': '形が似ているだけ', '強弱': '強さがちがう', 'コロケーション': '語の結びつき', '話者': '話す人が合わない', '指示語': '指す物が見つからない', '応答': '受け答えが合わない', '順序': '話の順に合わない',
    '字義': '字面どおりに読んだ誤り', '反対': '反対の意味', '別義': '別の場面での意味', '形似': '形が似ているだけ', '近い名詞': '近くの名詞に引かれた', '寄せ集め': '本文の語の寄せ集め', '言い足りない': '言い足りない', '根拠なし': '本文に根拠がない' };
  var TYP = 'autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"';
  function put(r, a) { a = a.map(function (g) { return typeof g === 'object' ? { w: g.t || '＿＿', g: g, add: 1 } : { w: r.g[g], g: g }; }); if (r.at && (a.length || !r.sh)) a.splice(Math.min(r.at - 1, a.length), 0, { w: r.gv, gv: 1 }); return a; }   // 並べた語に、与えられた語を足す
  /* 打って答える物（W 文・F 空所に1語ずつ）：大文字小文字・句読点・全角半角・引用符のちがいは、同じと見る */
  function wn(t) { t = String(t); if (t.normalize) t = t.normalize('NFKC'); return t.replace(/[’‘`´′]/g, "'").replace(/[‐‑−ー]/g, '-').replace(/[—–]/g, ' ').replace(/[.,;:!?"“”()、。，．]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function words(t) { t = wn(t); return t ? t.split(' ').length : 0; }
  function whole(r, t) { var g = r.gv ? wn(r.gv) + ' ' : ''; t = wn(t); return g && t.indexOf(g) !== 0 ? g + t : t; }   // 最初の語が決まっている文：打っても打たなくてもよい
  function gotF(r, a, k) { return [r.b].concat(r.alt || []).some(function (v) { return (k == null ? v : [v[k]]).every(function (x, j) { return wn(x) === wn(k == null ? a[j] : a[k]); }); }); }
  /* 自己採点（J）：点の数え方 */
  function jl(p, g) { return g === 2 ? p[2] : g === 1 ? (p[3] == null ? Math.round(p[2] / 2) : p[3]) : 0; }
  function jmax(r) { return r.pt.reduce(function (n, p) { return n + p[2]; }, 0); }
  function jsum(r, a) { return a && a.g && a.g.length ? r.pt.reduce(function (n, p, k) { return n + jl(p, a.g[k]); }, 0) : 0; }
  /* 本に採点のポイントが無い短い和訳・英訳：点は出さず、模範解答と見くらべて ○△× の1つだけを選ぶ（○だけが正解） */
  function jself(r) { if (r.k === 'J' && !(r.pt && r.pt.length)) { r.pt = [['模範解答と同じ内容が書けましたか？', '', 2, 1]]; r.ok = 2; r.jz = 1; } }
  var SELF = ['まだ', '直す所がある', '書けた'];
  function jok(r) { return r.ok || Math.ceil(jmax(r) * .6); }
  function jset(r, a) { return !!a && !!a.g && r.pt.every(function (_, k) { return a.g[k] != null; }); }   // 全部のポイントに点を付けた
  function letters(t) { return Array.from(String(t).replace(/[\s\u3000]+/g, '')).length; }
  function range(v) { return Array.isArray(v) ? v : [0, v]; }
  function blank(r) { return r.k === 'S' ? [] : r.k === 'F' ? r.b.map(function () { return ''; }) : r.k === 'J' ? { t: '', g: [] } : ''; }
  function given(r, a) { return r.k === 'S' ? !!a && a.length > 0 : r.k === 'F' ? !!a && a.some(Boolean) : r.k === 'J' ? !!a && (!!a.pa || !!String(a.t || '').trim()) : r.k === 'W' ? !!words(a || '') : !!a; }
  function hit(r, a) {
    if (r.k === 'J') return given(r, a) && jset(r, a) && jsum(r, a) >= jok(r);
    if (r.k === 'W') return [r.v].concat(r.alt || []).some(function (v) { return whole(r, v) === whole(r, a || ''); });
    if (r.k === 'F') return !!a && gotF(r, a);
    if (r.any) return r.any.indexOf(a) >= 0;   // 順不同で2つ・3つ選ぶ（once と一緒に使う）
    return r.k !== 'S' ? !!a && a === r.v : !!a && !!a.length && [r.v].concat(r.alt || []).some(function (v) { return wn(v) === wn(put(r, a).map(function (x) { return x.w; }).join(' ')); });
  }
  function judge(m, A) {   // 1題ぶんの○×。組の別解（m.pair ＝ [[[設問の番号（0から）…], [答え…]]…]。語群を分け合う整序と W）は、全部そろった時だけ
    var R = m.q.map(function (r, i) { return hit(r, A[i]); });
    (m.pair || []).forEach(function (p) { var ix = p[0]; if (p[1].every(function (v, k) { return m.q[ix[k]].k === 'W' ? wn(v) === whole(m.q[ix[k]], A[ix[k]] || '') : norm(v) === norm(put(m.q[ix[k]], A[ix[k]] || []).map(function (x) { return x.w; }).join(' ')); })) ix.forEach(function (i) { R[i] = true; }); });
    return R;
  }
  function naga(c) {
    if (c.it.m.q) c.it.m.q.forEach(jself);
    var ex = c.ex, rv = c.rv, it = c.it, m = it.m, L = m.q, wp = !ex && !rv && c.wip && c.wip(), A = ex || rv || wp ? (ex || rv || wp).a : L.map(blank), cur = ex ? ex.cur || 0 : rv && rv.cur || wp && wp.cur || 0, pend = false, Q = [], mine = {}, done = false, shut = !!(window.Gakubu && Gakubu.begin(c.it.m)) && !(ex && ex.cur) && !rv, t0 = Date.now(), sec = 0, seen = {};   // shut：学部別の長い本文は、設問を閉じて始める
    var pn = [], z = 0; m.p.forEach(function (p, i) { if (typeof p === 'string') pn[i] = ++z; });   // 段落の番号
    var jaP = Array.isArray(m.ja) && m.ja.length === m.p.length && m.ja.some(Boolean);
    var h = (c.head || '<div class="rm-ptop"><button type="button" class="rm-x" data-quit aria-label="やめて単元にもどる">' + c.ic(c.I.x) + '</button><span class="rm-pbar"><i style="width:' + (c.pos / c.all * 100) + '%"></i></span><span class="rm-pn t-num">' + c.pos + ' / ' + c.all + '</span></div>') +
      '<div class="rm-qh"><h1><b>' + (m.no ? '大問 ' + m.no : (c.rev ? esc(c.name) + ' ' : '問題 ') + '<span class="t-num">' + c.q + '</span>') + '</b><span>' + esc(m.no && !rv ? it.lv : it.t) + '</span></h1><span class="t-badge' + (c.trial || c.rev ? ' gold' : '') + '">' + (c.trial ? 'お試し' : c.rev ? '復習' : m.min ? '目安 ' + m.min + '分' : esc(it.lv)) + '</span></div>' +
      '<section class="ke-d yn-p" id="ynP" aria-label="本文"></section><div id="rmRes"></div>' +
      '<section class="rm-foot yn-s" id="ynS" aria-label="設問"><div class="yn-in"><div class="yn-bar" id="ynBar"></div><div class="yn-nav" id="ynNav" role="group" aria-label="設問の番号"></div><div class="yn-b" id="ynB"></div></div><div class="rm-foot-in" id="rmFoot"></div></section>';
    var s = c.show(h, 'rm-play yn'), D = s.querySelector('#ynP'), S = s.querySelector('#ynS'), bar = s.querySelector('#ynBar'), nav = s.querySelector('#ynNav'), B = s.querySelector('#ynB'), res = s.querySelector('#rmRes'), foot = s.querySelector('#rmFoot');
    var qb = s.querySelector('[data-quit]'); if (qb) qb.onclick = c.quit;
    if (window.ResizeObserver) new ResizeObserver(function () { s.style.paddingBottom = S.offsetHeight + 28 + 'px'; }).observe(S);   // シートの高さの分だけ、下をあける

    function size(r) { return need(r); }
    function sent(i) { return put(L[i].sh ? L[i] : Object.assign({}, L[i], { sh: 0 }), A[i]); }
    function text(i) { return L[i].k === 'F' ? A[i].join(' / ') : L[i].k === 'W' ? A[i] : L[i].k === 'J' ? A[i].pa ? '（紙に書いた）' : A[i].t : sent(i).map(function (x) { return x.w; }).join(' '); }
    function free(r) { return !!m.no && !!(r.sh || r.more); }   // 模試：使わない語がある・語群を分け合う整序は、語の数を教えない（打ち切りも可）
    function taken(i, k) { return find(function (r) { var j = L.indexOf(r); return j !== i && r.once && r.once === L[i].once && A[j] === k; }); }   // 各1回の10択：その記号を使った、ほかの空所
    function full(i) { return L[i].k === 'S' ? free(L[i]) ? A[i].length > 0 : sent(i).length === size(L[i]) && !A[i].some(function (g) { return g.t === ''; }) : L[i].k === 'F' ? A[i].every(Boolean) : /[WJ]/.test(L[i].k) ? given(L[i], A[i]) : !!A[i]; }
    function good(i) { return !!mine[i] || judge(m, A)[i]; }
    function left() { return L.filter(function (_, i) { return !full(i); }).length; }
    function cls(i) { return done ? (done === 'gave' || good(i) ? ' ok' : ' ng') + (i === cur ? ' cur' : '') : i === cur ? ' cur' : ''; }
    function no(i) { var r = L[i]; return m.no && (r.k === 'M' && !r.kind.indexOf('text') || /^\d+$/.test(r.n) && /^(word|title)$/.test(r.kind) && L.some(function (x) { return x.l === r.l && x.k === 'M' && x.kind === 'text'; })) ? '問' + r.n : m.no && r.k === 'S' ? '整序' + r.n : r.n || (r.k === 'S' ? '整序' : r.k === 'C' ? '組み合わせ' : r.kind === 'title' ? 'タイトル' : i + 1); }
    function name(i) { var r = L[i]; return (r.l && !(r.n && r.n.indexOf(r.l) === 0) ? r.l + ' ' : '') + (r.k === 'S' && r.n ? '空所 ' + (r.h || r.n) : r.n ? (/^\d+$/.test(r.n) && !/word|hole/.test(r.kind) ? '問' + r.n : '(' + r.n + ')') : r.l ? '' : '設問'); }

    /* 本文 */
    function find(f) { for (var i = 0; i < L.length; i++) if (f(L[i])) return i; return -1; }
    function slot(i, n, v) { return '<span role="button" tabindex="0" class="ke-h' + cls(i) + (v ? ' in' : '') + '" data-go="' + i + '" aria-label="空所' + esc(n) + (v ? ' ' + esc(v) : '') + '"><i>' + esc(n) + '</i>' + (v ? '&nbsp;&nbsp;' + esc(v) : '') + '</span>'; }   // button は行をまたげないので span
    function pick(i, k) { var r = L[i], a = done === 'gave' ? r.v : A[i]; return !a ? '' : r.k === 'W' ? a : r.k === 'C' ? r.o[a][k] : r.o[a]; }
    function para(t, k) {
      if (done) (L[cur].hl || []).forEach(function (x) { if (x[0] === k) t = t.replace(x[1], function (y) { return '\u0001' + y + '\u0002'; }); });
      return esc(t).replace(/\u0001/g, '<mark>').replace(/\u0002/g, '</mark>')
        .replace(/⟦(\d+)\.([\dア-オイロハニ])\|(.+?)⟧/g, function (_, n, k, u) { var i = find(function (r) { return r.kind === 'err' && r.n === n; }), v = L[i].v; return '<span role="button" tabindex="0" class="ke-u er' + (done ? k === v ? ' ok' : A[i] === k ? ' ng' : '' : A[i] === k ? ' cur' : '') + '" data-go="' + i + '" data-er="' + k + '">' + ern(k, u) + '</span>'; })
        .replace(/⟦(.+?)\|(.+?)⟧/g, function (_, n, u) { var i = find(function (r) { return r.n === n && (/ref|para|word/.test(r.kind) || r.k === 'W' || r.un); }); if (i < 0) return '<u>' + u + '</u>'; return '<span role="button" tabindex="0" class="ke-u' + (L[i].kind === 'word' && u.length < 25 ? ' wd' : '') + cls(i) + '" data-go="' + i + '"><i>' + n + '</i>' + u + '</span>'; })
        .replace(/\( ([A-Za-zⅰ-ⅹア-オイロハニあ-こ]|[1-9]\d?) \)/g, function (_, n) { var i = find(function (r) { return r.kind === 'hole' && r.n === n; }); if (i >= 0) return slot(i, '(' + n + ')', pick(i)); i = find(function (r) { return r.k === 'C' && !r.hs; }); return i < 0 ? _ : slot(i, '(' + n + ')', pick(i, L[i].c.indexOf(n))); })
        .replace(/\( ([1-9]) \)/g, function (x, n) { var i = find(function (r) { return r.k === 'F'; }), v; if (i < 0) return x; v = done === 'gave' ? L[i].b[n - 1] : A[i][n - 1]; return '<span role="button" tabindex="0" class="ke-h yn-fh' + (done ? done === 'gave' || gotF(L[i], A[i], n - 1) ? ' ok' : ' ng' : '') + (v ? ' in' : '') + '" data-go="' + i + '" data-f="' + n + '" aria-label="空所' + n + (v ? ' ' + esc(v) : '') + '"><i>(' + n + ')</i>' + (v ? '&ensp;' + esc(v) : '') + '</span>'; })
        .replace(/【 (\S+) 】/g, function (_, n) { var i = find(function (r) { return r.k === 'S' && r.n === n; }); if (i < 0) i = find(function (r) { return r.k === 'S'; }); n = L[i].h || n; return slot(i, n, done === 'gave' ? L[i].v : A[i].length ? text(i) : ''); });
    }
    function drawP() {
      var ev = done ? L[cur].p || [] : [];
      D.innerHTML = (done && jaP ? '<div class="yn-allja"><button type="button" data-all aria-pressed="' + !!seen.all + '">' + (seen.all ? '訳をしまう' : '全部の訳を出す') + '</button></div>' : '') + m.p.map(function (p, i) {
        var t = '', g = jaP && (seen.all || seen[i]) ? '<p class="yn-ja">' + esc(m.ja[i]) + '</p>' : '';
        if (!jaP || !m.ja[i]) g = '';
        if (p.j) return '<p class="yn-n">' + esc(p.j) + '</p>';
        if (p.z) return '<div class="yn-z">' + (window.KouzaZu ? KouzaZu(p.z) : '') + '</div>';   // 図（グラフ・表・メールの頭書き）。形は kouza-zu.js
        if (p.h) { var w = p.h.match(/^〔(.)〕$/), q = w ? find(function (r) { return r.k === 'C' && r.hs; }) : -1; if (q < 0) return '<h2 class="yn-h" lang="en">' + esc(p.h) + '</h2>' + g; var v = pick(q, L[q].c.indexOf(w[1])); return '<h2 class="yn-h">' + slot(q, p.h, v ? L[q].hs[v] : '') + '</h2>'; }
        if (p.t != null) return '<div class="yn-tk' + (p.w ? '' : ' sc') + '">' + (p.w ? '<b>' + esc(p.w) + '</b>' : '') + '<p lang="en">' + para(p.t, 0) + '</p>' + g + (done && jaP && !seen.all ? '<button type="button" class="yn-t" data-ja="' + i + '" aria-pressed="' + !!seen[i] + '">' + (seen[i] ? '訳をしまう' : /^\d+$/.test(p.w) ? 'この文の訳' : p.w ? 'この発言の訳' : '場面の訳') + '</button>' : '') + '</div>';
        t = '<div class="yn-g' + (ev.indexOf(pn[i]) >= 0 ? ' ev' : '') + '" data-p="' + pn[i] + '"><b class="t-num" aria-hidden="true">' + pn[i] + '</b><div><p lang="en">' + (window.Gakubu ? Gakubu.para(p, pn[i], para, done ? (L[cur].hl || []).filter(function (x) { return x[0] === pn[i]; }).map(function (x) { return x[1]; }) : []) : para(p, pn[i])) + '</p>' + g + (done && jaP && m.ja[i] && !seen.all ? '<button type="button" class="yn-t" data-ja="' + i + '" aria-pressed="' + !!seen[i] + '">' + (seen[i] ? '訳をしまう' : 'この段落の訳') + '</button>' : '') + '</div></div>';
        return t; }).join('') + (m.nw && m.nw.length ? '<dl class="yn-nw">' + m.nw.map(function (x) { return '<div><dt lang="en">' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>' : '');
      D.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { if (b.dataset.er && !done) A[+b.dataset.go] = b.dataset.er; go(+b.dataset.go, true); var f = b.dataset.f && B.querySelector('[data-f="' + b.dataset.f + '"]'); if (f) f.focus(); }; b.onkeydown = key; });
      D.querySelectorAll('[data-ja]').forEach(function (b) { b.onclick = function () { seen[b.dataset.ja] = !seen[b.dataset.ja]; drawP(); }; });
      var al = D.querySelector('[data-all]'); if (al) al.onclick = function () { seen.all = !seen.all; drawP(); };
    }
    /* 見えている所（上の帯とシートの間）に、本文のその場所を持ってくる */
    function to(e) {
      if (!e) return; var r = e.getBoundingClientRect(), a = 64, b = innerHeight - S.offsetHeight - 16; if (r.top >= a && r.bottom <= b) return;
      window.scrollTo({ top: Math.max(0, r.top + scrollY - a - Math.max(0, Math.min(60, (b - a - r.height) / 2))), behavior: still() ? 'auto' : 'smooth' });
    }
    function go(i, open) { cur = i; if (open) shut = false; draw(); B.scrollTop = 0; to(done ? D.querySelector('.yn-g.ev') || D.querySelector('.cur') : D.querySelector('.cur')); }

    /* 下のシート */
    var twin = L.some(function (r, i) { return r.n && L.some(function (x, j) { return j < i && x.n === r.n && x.l !== r.l; }); });   // 問1 と 問2 に同じ記号 (A) がある時は、番号の帯に「問1」などの区切りを出す
    function clock() { var x = Math.floor(sec / 60); return x + ':' + ('0' + sec % 60).slice(-2); }
    function drawBar() {
      var n = L.filter(function (_, i) { return done && done !== 'gave' && good(i); }).length, ok = n >= (m.go || L.length);
      if (pend) { bar.innerHTML = '<p class="yn-j" role="status"><b>' + (L[pend - 1].k === 'J' ? '自分で採点する' : '模範解答と比べる') + '</b>' + (Q.length > 1 ? '<span>のこり ' + Q.length + '問</span>' : '') + '</p><button type="button" data-shut aria-expanded="' + !shut + '">' + (shut ? '採点をひらく' : '本文を広く') + '</button>'; bar.querySelector('[data-shut]').onclick = function () { shut = !shut; draw(); }; return; }
      bar.innerHTML = (done ? '<p class="yn-j ' + (done === 'gave' ? '' : ok ? 'o' : 'x') + '" role="status">' + (done === 'gave' ? '<b>正解と解説</b>' : c.ic(ok ? c.I.o : c.I.x) + '<b>' + (L.length < 2 ? L[0].jz ? SELF[A[0].g[0] || 0] : L[0].k === 'J' ? jsum(L[0], A[0]) + ' / ' + jmax(L[0]) + '点' : ok ? '正解' : '不正解' : L.length + '問中 ' + n + '問 正解') + '</b>' + (m.go ? '<span>目標 ' + m.go + '問</span>' : '')) + '</p>'
        : '<p class="yn-j"><b>' + esc(name(cur)) + '</b>' + (ex ? '<span>答えた数 <b class="t-num">' + (L.length - left()) + '</b> / ' + L.length + '</span>' : m.min ? '<span class="t-num' + (sec > m.min * 60 ? ' over' : '') + '" id="ynT">' + clock() + '</span>' : '') + '</p>') +
        '<button type="button" data-shut aria-expanded="' + !shut + '">' + (shut ? (done ? '解説をひらく' : '設問をひらく') : '本文を広く') + '</button>';
      bar.querySelector('[data-shut]').onclick = function () { shut = !shut; draw(); };
    }
    function drawNav() {
      nav.hidden = L.length < 2;
      nav.innerHTML = L.map(function (r, i) { return ((m.no || twin) && r.l && (!i || L[i - 1].l !== r.l) ? '<span class="yn-l1">' + esc(r.l.replace('設問', '設問 ')) + '</span>' : '') + '<button type="button" data-n="' + i + '" class="' + (done ? done === 'gave' || Q.indexOf(i) >= 0 ? '' : good(i) ? 'ok' : 'ng' : full(i) ? 'in' : '') + (String(no(i)).length > 1 ? ' w' : '') + '" aria-pressed="' + (i === cur) + '" aria-label="' + esc(name(i)) + (done ? done === 'gave' ? '' : Q.indexOf(i) >= 0 ? '（採点はこれから）' : good(i) ? '（正解）' : '（不正解）' : full(i) ? '（答えた）' : '（まだ）') + '">' + esc(no(i)) + '</button>'; }).join('') + (done && !pend && res.innerHTML ? '<button type="button" class="w" data-sum>まとめ</button>' : '');
      nav.querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { go(+b.dataset.n, true); }; });
      var sm = nav.querySelector('[data-sum]'); if (sm) sm.onclick = function () { shut = true; draw(); window.scrollTo({ top: res.getBoundingClientRect().top + scrollY - 70, behavior: still() ? 'auto' : 'smooth' }); };
      var on = nav.querySelector('[aria-pressed="true"]'); if (on) nav.scrollLeft = on.offsetLeft - nav.clientWidth / 2 + 22;
    }
    function ask(r) { return (r.s ? '<p class="ke-q" lang="en">' + esc(r.s).replace(/\bNOT\b/, '<em>NOT</em>') + '</p>' : '') + (r.i ? '<p class="ke-q">' + esc(r.i) + (r.nt ? '<small>' + esc(r.nt) + (r.at ? '。' + r.at + '番目の語は <b lang="en">' + esc(r.gv) + '</b>' : '') + '</small>' : '') + (r.once && !done && !m.no ? '<small>同じ物は1回だけ</small>' : '') + '</p>' : '') + (r.k === 'J' && (r.pre || r.post) ? '<p class="yj-fr">' + esc(r.pre || '') + '<b>［　　　］</b>' + esc(r.post || '') + '</p>' : ''); }
    function heads(r) { return r.hs ? '<ol class="yn-hs" lang="en">' + Object.keys(r.hs).map(function (k) { return '<li><i>' + k + '</i>' + esc(r.hs[k]) + '</li>'; }).join('') + '</ol>' : ''; }
    function combo(r, k) { return '<span class="yn-c">' + r.o[k].map(function (v, j) { return '<span><small>' + r.c[j] + '</small><b class="t-num">' + v + '</b></span>'; }).join('') + '</span>'; }
    function drawB() {
      var r = L[cur], t = '';
      if (done) { t = explain(cur); }
      else if (r.k === 'S') {
        var S1 = sent(cur), a = A[cur];
        t = ask(r) + '<div class="ke-s" lang="en" aria-label="並べた語">' + (S1.length ? S1.map(function (x) { return x.gv ? '<span class="gv">' + esc(x.w) + '</span>' : x.add ? '<input class="t-input" id="ynAdd" value="' + esc(x.g.t) + '" placeholder="1語" ' + TYP + ' maxlength="14" aria-label="補う語">' : '<button type="button" data-out="' + a.indexOf(x.g) + '">' + esc(x.w) + '</button>'; }).join('') : '<em>ここに並びます</em>') + '</div>' +
          '<div class="ke-g" lang="en">' + r.g.map(function (w, i) { var u = a.indexOf(i) >= 0 || (r.sh && L.some(function (x, j) { return j !== cur && x.sh === r.sh && A[j].indexOf(i) >= 0; })); return gaH(r, i) + '<button type="button" data-in="' + i + '"' + (u ? ' disabled class="used"' : gaX(r, i, function (j) { return a.indexOf(j) >= 0; }) ? ' disabled' : '') + '>' + esc(w) + '</button>'; }).join('') + (r.lack ? '<button type="button" class="add" data-add' + (a.some(function (x) { return typeof x === 'object'; }) || S1.length >= size(r) ? ' disabled' : '') + '>＋ 補う語</button>' : '') + '</div><div class="ke-sc2"><span class="t-num">' + (!free(r) ? S1.length + ' / ' + size(r) + unit(r.g) : r.sh ? 'のこり ' + (r.g.length - L.reduce(function (n, x, j) { return n + (x.sh === r.sh ? A[j].length : 0); }, 0)) + '語' : '並べた語 ' + S1.length + '語') + '</span><button type="button" data-back1' + (a.length ? '' : ' disabled') + '>1つもどす</button></div>';
      } else if (r.k === 'W') {
        t = ask(r) + '<div class="yn-w">' + (r.gv ? '<b lang="en">' + esc(r.gv) + '</b>' : '') + '<textarea class="t-input" id="ynW" lang="en" rows="' + (words(r.v) > 4 ? 2 : 1) + '" ' + TYP + ' maxlength="240" placeholder="ここに英語を打つ" aria-label="答え">' + esc(A[cur]) + '</textarea></div><div class="ke-sc2"><span class="t-num" id="ynC"></span></div>';
      } else if (r.k === 'J') {
        var en = r.lang === 'en', aj = A[cur];
        t = ask(r) + (aj.pa ? '<p class="yj-pa">紙に書いた答えを、このあと自分で採点します。</p>' : '<textarea class="t-input yj-t" id="ynJ" lang="' + (en ? 'en' : 'ja') + '" rows="' + (en && range(r.wc)[1] > 40 ? 6 : 4) + '" ' + (en ? TYP : 'autocomplete="off"') + ' maxlength="2000" placeholder="' + (en ? 'ここに英語を打つ' : 'ここに答えを打つ') + '" aria-label="答え">' + esc(aj.t) + '</textarea>') +
          '<div class="ke-sc2"><span class="t-num" id="ynJc"></span><button type="button" data-paper>' + (aj.pa ? '画面に打つ' : '紙に書いた') + '</button></div>';
      } else if (r.k === 'F') {
        t = ask(r) + '<div class="yn-f">' + r.b.map(function (_, j) { return '<label><span class="t-num">(' + (j + 1) + ')</span><input class="t-input" lang="en" data-f="' + (j + 1) + '" value="' + esc(A[cur][j]) + '" ' + TYP + ' maxlength="24" enterkeyhint="' + (j + 1 < r.b.length ? 'next' : 'done') + '" aria-label="空所' + (j + 1) + '"></label>'; }).join('') + '</div>';
      } else {
        var o = r.k === 'T' ? { T: '合う', F: '合わない' } : r.o, ks = Object.keys(o);
        var tk = {}; if (r.once) ks.forEach(function (k) { var j = taken(cur, k); if (j >= 0) tk[k] = no(j); });
        t = ask(r) + heads(r) + '<div class="ke-o' + (r.k !== 'M' || ks.every(function (k) { return o[k].length < 15; }) ? ' s' + (r.k === 'M' ? long(o) + (ks.some(function (k) { return o[k].split(' ').some(function (w) { return w.length > 11; }); }) ? ' xl' : '') + (/^［.+］の場所$/.test(o[ks[0]]) ? ' ba' : '') : '') : '') + '">' + ks.map(function (k) { return '<button type="button" data-k="' + k + '" aria-pressed="' + (A[cur] === k) + '"' + (tk[k] ? ' class="used" aria-label="' + k + ' ' + esc(o[k]) + '（' + esc(tk[k]) + 'で使用）"' : '') + '><i>' + k + '</i>' + (r.k === 'C' ? combo(r, k) : '<span' + (r.k === 'M' ? ' lang="en"' : '') + '>' + esc(o[k]) + '</span>') + (tk[k] ? '<small>(' + esc(tk[k]) + ')で使用</small>' : '') + '</button>'; }).join('') + '</div>';
      }
      B.innerHTML = t; B.hidden = shut;
      var W = B.querySelector('#ynW'), wc = B.querySelector('#ynC'), ad = B.querySelector('#ynAdd'), ab = B.querySelector('[data-add]'), cnt = function () { wc.textContent = (words(A[cur]) ? words(whole(L[cur], A[cur])) : 0) + '語' + (L[cur].wc ? ' / ' + L[cur].wc + '語' : ''); };
      if (W) { cnt(); W.oninput = function () { A[cur] = W.value.replace(/\n/g, ' '); cnt(); typed(); }; W.onkeydown = function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); W.blur(); } }; }
      B.querySelectorAll('input[data-f]').forEach(function (e, j, all) { e.oninput = function () { A[cur][j] = e.value.trim(); typed(); }; e.onkeydown = function (k) { if (k.key === 'Enter' && !k.isComposing) { k.preventDefault(); if (all[j + 1]) all[j + 1].focus(); else e.blur(); } }; });
      var J = B.querySelector('#ynJ'), pa = B.querySelector('[data-paper]');
      if (J) { var jc = function () { var x = long1(L[cur], A[cur].t), e = B.querySelector('#ynJc'); e.textContent = x.t; e.classList.toggle('yj-ov', x.ov); }; jc(); J.oninput = function () { A[cur].t = J.value; jc(); typed(); }; }
      if (pa) pa.onclick = function () { A[cur].pa = A[cur].pa ? 0 : 1; draw(); };
      B.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { var x = b.dataset.g.split(':'); A[cur].g[+x[0]] = +x[1]; draw(true); }; });
      if (ad) ad.oninput = function () { A[cur].filter(function (x) { return typeof x === 'object'; })[0].t = ad.value.replace(/\s/g, ''); typed(); };
      if (ab) ab.onclick = function () { A[cur].push({ t: '' }); draw(true); B.querySelector('#ynAdd').focus({ preventScroll: true }); };
      B.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { var j = r.once ? taken(cur, b.dataset.k) : -1; if (j >= 0) A[j] = ''; A[cur] = b.dataset.k; draw(true); }; });   // 各1回：ほかの空所で使っていたら、こちらへ移す
      B.querySelectorAll('[data-in]').forEach(function (b) { b.onclick = function () { A[cur].push(+b.dataset.in); draw(true); }; });
      B.querySelectorAll('[data-out]').forEach(function (b) { b.onclick = function () { A[cur].splice(+b.dataset.out, 1); draw(true); }; });
      var b1 = B.querySelector('[data-back1]'); if (b1) b1.onclick = function () { A[cur].pop(); draw(true); };
      jump(B);
    }
    /* 自己採点（J）：長さ・採点の表 */
    function long1(r, t) { var en = r.lang === 'en', n = en ? words(t) : letters(t), v = en ? r.wc : r.lim, g = range(v || 0), u = en ? '語' : '字'; return { t: n + u + (v ? ' / ' + (g[0] ? g[0] + '〜' : '') + g[1] + u : ''), ov: !!v && n > g[1], un: !!v && n < g[0], n: n, u: u, g: g }; }
    function jiko(i, now) {
      var r = L[i], a = A[i], x = long1(r, a.t), t = '', mk = given(r, a) && done !== 'gave';
      if (mk) t += '<div class="ke-my yj-my"><small>あなたの答え' + (a.pa ? '' : '（' + x.n + x.u + '）') + '</small><p' + (r.lang === 'en' ? ' lang="en"' : '') + '>' + (a.pa ? '紙に書いた答えを見ます。' : esc(a.t).replace(/\n/g, '<br>')) + '</p></div>' + (!a.pa && (x.ov || x.un) ? '<p class="yj-w">' + (x.ov ? x.g[1] + x.u + 'をこえています。本番では点にならないことがあります。' : x.g[0] + x.u + 'に足りません。本番では点が下がることがあります。') + '</p>' : '');
      t += '<div class="yj-v"><small>模範解答</small><p' + (r.lang === 'en' ? ' lang="en"' : '') + '>' + esc(r.v).replace(/\n/g, '<br>') + '</p></div>';
      if (r.alt && r.alt.length) t += '<details class="ke-more"><summary>ほかの満点の答え</summary><dl>' + r.alt.map(function (v) { return '<div><dd' + (r.lang === 'en' ? ' lang="en"' : '') + '>' + esc(v) + '</dd></div>'; }).join('') + '</dl></details>';
      t += r.jz ? (r.ge && r.ge.length ? '<h3 class="yj-h">まちがえやすい所</h3><ul class="yj-ge">' + r.ge.map(function (e) { return '<li>' + link(e.filter(Boolean).join('　')) + '</li>'; }).join('') + '</ul>' : '') : '<h3 class="yj-h">採点のポイント<span><b class="t-num">' + (mk ? jsum(r, a) + ' / ' : '') + jmax(r) + '</b>点</span></h3>' + (now ? '<p class="yj-n">自分の答えに入っているかを、1つずつ選びます。</p>' : '');
      if (!r.jz || now) t += '' + '<ol class="yj-pt">' + r.pt.map(function (p, k) {
        var g = a.g[k], half = jl(p, 1), bt = [[2, '○', p[2]], [1, '△', half], [0, '×', 0]].map(function (b) { return [b[0], b[1], r.jz ? SELF[b[0]] : b[2] + '点']; }).filter(function (b) { return b[0] !== 1 || half > 0; });
        return '<li><p class="h"><b>' + esc(p[0]) + '</b>' + (r.jz ? '' : '<span class="t-num">' + p[2] + '点</span>') + '</p>' + (p[1] ? '<p class="d">' + link(p[1]) + '</p>' : '') + (now ? '<div class="yj-g" role="group" aria-label="' + esc(p[0]) + '">' + bt.map(function (b) { return '<button type="button" data-g="' + k + ':' + b[0] + '" class="g' + b[0] + '" aria-pressed="' + (g === b[0]) + '"><i>' + b[1] + '</i><span>' + b[2] + '</span></button>'; }).join('') + '</div>' : mk && g != null ? '<p class="yj-r g' + g + '"><i>' + ['×', '△', '○'][g] + '</i><span>' + jl(p, g) + '点</span></p>' : '') + '</li>'; }).join('') + '</ol>';
      if (!r.jz && r.ge && r.ge.length) t += '<details class="ke-more"><summary>減点される答えの例</summary><dl>' + r.ge.map(function (e) { return '<div><dt><span' + (r.lang === 'en' ? ' lang="en"' : '') + '>' + esc(e[0]) + '</span><small>' + esc(e[1]) + '</small></dt><dd>' + link(e[2]) + '</dd></div>'; }).join('') + '</dl></details>';
      return t;
    }
    function info() { return L.map(function (r, i) { var w = r.w && r.w[A[i]]; return { i: i, my: A[i], ok: done !== 'gave' && good(i), ty: done === 'gave' ? '' : w && w[0] }; }); }   // 終わりの画面用：設問ごとの答え・○×・まちがえた型
    function decided() {   // 1つ決めたら、次の自己採点へ。全部済んだら記録する
      Q.shift(); pend = Q.length ? Q[0] + 1 : false;
      if (pend) return go(pend - 1, true);
      if (rv) { if (rv.grade) rv.grade(A); } else c.mark(L.filter(function (_, i) { return good(i); }).length >= (m.go || L.length), info());
      res.innerHTML = summary(); jump(res); draw(); B.scrollTop = 0;
    }
    function typed() { drawP(); drawNav(); drawFoot(); }   // 打っている間は、入力の所は作り直さない（文字が消えないように）
    function drawFoot() {
      if (ex) {   // 通し：答え合わせはしない。大問を行き来する
        var l0 = left(); foot.hidden = shut;
        foot.innerHTML = (l0 ? '<button type="button" class="t-btn" data-q>次の問いへ</button>' : '<button type="button" class="t-btn" data-ex>' + (ex.last ? '見直しと提出へ' : '次の大問へ') + '</button>');
        var q0 = foot.querySelector('[data-q]'), e0 = foot.querySelector('[data-ex]');
        if (q0) q0.onclick = function () { if (cur + 1 < L.length) go(cur + 1, true); else for (var i = 0; i < L.length; i++) if (!full(i)) return go(i, true); };
        if (e0) e0.onclick = function () { ex.go(1); };
        ex.put(A, cur); return;
      }
      if (pend && cur !== pend - 1) { foot.innerHTML = '<button type="button" class="t-btn" data-ret>採点にもどる</button>'; foot.querySelector('[data-ret]').onclick = function () { go(pend - 1, true); }; return; }
      if (pend && L[cur].k === 'J') {
        var ng = L[cur].pt.filter(function (_, k) { return A[cur].g[k] == null; }).length; foot.hidden = shut;
        foot.innerHTML = '<button type="button" class="t-btn" data-dec' + (ng ? ' disabled' : '') + '><span>' + (ng ? L[cur].jz ? '1つ選ぶ' : 'あと<b class="t-num">' + ng + '</b>つ選ぶ' : L[cur].jz ? 'これで決める' : '<b class="t-num">' + jsum(L[cur], A[cur]) + '</b>点で決める') + '</span></button>';
        foot.querySelector('[data-dec]').onclick = decided; return;
      }
      foot.hidden = false;
      if (rv && !pend) { foot.innerHTML = '<button type="button" class="t-btn" data-nx>' + esc(rv.nx) + '</button>'; foot.querySelector('[data-nx]').onclick = c.next; return; }
      if (pend) { foot.innerHTML = '<button type="button" class="t-btn ghost" data-mine="0"><span>ちがった</span></button><button type="button" class="t-btn" data-mine="1"><span>合っていた</span></button>'; foot.querySelectorAll('[data-mine]').forEach(function (b) { b.onclick = function () { mine[pend - 1] = b.dataset.mine === '1'; decided(); }; }); return; }
      if (done) { foot.innerHTML = '<button type="button" class="t-btn" data-nx>' + (c.pos < c.all ? '次の問題へ' : '結果を見る') + '</button>'; foot.querySelector('[data-nx]').onclick = c.next; return; }
      var l = left(), any = l < L.length;
      foot.hidden = shut;
      foot.innerHTML = (l ? '<button type="button" class="t-btn ghost rm-see" data-see>' + (any ? 'ここまでで採点' : 'わからない') + '</button>' : '') + (l ? '<button type="button" class="t-btn" data-q' + (full(cur) ? '' : ' disabled') + '><span>次の問いへ</span></button>' : '<button type="button" class="t-btn" data-chk>' + (c.tan ? '丸つけする' : '答え合わせ') + '</button>');
      var a = foot.querySelector('[data-see]'), q = foot.querySelector('[data-q]'), k = foot.querySelector('[data-chk]');
      if (a) a.onclick = function () { check(any ? 'yes' : 'gave'); };
      if (q) q.onclick = function () { for (var i = 1; i <= L.length; i++) { var x = (cur + i) % L.length; if (!full(x)) return go(x, true); } };
      if (k) k.onclick = function () { check('yes'); };
    }
    function draw(keep) { if (c.wip && !ex && !rv) c.wip(done ? null : { a: A, cur: cur }); var y = B.scrollTop; drawP(); drawBar(); drawNav(); drawB(); drawFoot(); if (window.Gakubu) Gakubu.after({ s: s, D: D, B: B, foot: foot, m: m, cur: cur, n: L.length, done: done && !pend, pn: pn, go: go, ex: !!ex, shut: shut, any: left() < L.length, got: L.length - left(), chk: function () { check(left() < L.length ? 'yes' : 'gave'); }, set: function (v) { shut = v; draw(); } }); if (keep) B.scrollTop = y; }

    /* 解説 */
    function link(t) { return br(t).replace(/第(\d+)(?:[〜・](?:第)?\d+)*段落/g, function (x, n) { return +n <= z ? '<span role="button" tabindex="0" class="yn-l" data-jp="' + n + '">' + x + '</span>' : x; }); }
    function jump(e) { e.querySelectorAll('[data-jp]').forEach(function (b) { b.onclick = function () { var g = D.querySelector('[data-p="' + b.dataset.jp + '"]'); to(g); g.classList.remove('hit'); void g.offsetWidth; g.classList.add('hit'); }; b.onkeydown = key; }); }
    function key(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.click(); } }
    function ty(w) { return !w[0] ? '' : '<p class="ke-ty"><b>' + esc(String(w[0]).split('・').map(function (x) { return TN[x] || x; }).join('・')) + '</b></p>'; }
    function explain(i) {
      var r = L[i], g = done !== 'gave' && good(i), my = r.k === 'S' ? A[i].length ? text(i) : '' : r.k === 'F' ? A[i].some(Boolean) ? text(i) : '' : r.k === 'J' ? text(i) : r.k === 'W' && A[i] && r.gv && whole(r, A[i]) !== wn(A[i]) ? r.gv + ' ' + A[i] : A[i], t = '<article class="yn-r">' + (done === 'gave' || L.length < 2 || pend ? '' : '<p class="yn-m ' + (g ? 'o' : 'x') + '">' + c.ic(g ? c.I.o : c.I.x) + (g ? '正解' : my ? '不正解' : '答えていません') + '</p>') + ask(r) + heads(r);
      if (r.k === 'J') return '<article class="yn-r">' + ask(r) + (pend === i + 1 || Q.indexOf(i) >= 0 || !my ? '' : '<p class="yn-m ' + (g ? 'o' : 'x') + '">' + c.ic(g ? c.I.o : c.I.x) + (r.jz ? SELF[A[i].g[0] || 0] : g ? '目安（' + jok(r) + '点）に届いた' : '目安（' + jok(r) + '点）まで、あと' + (jok(r) - jsum(r, A[i])) + '点') + '</p>') + jiko(i, pend === i + 1) + (r.x ? '<h3 class="yj-h">根拠</h3><p>' + link(r.x) + '</p>' : '') + (r.ex ? '<dl class="ke-ex">' + r.ex.map(function (e) { return '<div><dt>' + esc(e[0]) + '</dt><dd>' + [].concat(e[1]).map(function (l) { return '<p>' + link(l) + '</p>'; }).join('') + '</dd></div>'; }).join('') + '</dl>' : '') + '</article>';
      t += '<p class="ke-v" lang="en">' + (r.k === 'M' ? '<i>' + r.v + '</i>' + esc(r.o[r.v]) : r.k === 'T' ? '<i>' + r.v + '</i><span lang="ja">' + (r.v === 'T' ? '本文に合う' : '本文に合わない') + '</span>' : r.k === 'C' ? '<i>' + r.v + '</i>' + combo(r, r.v) : esc(r.v)) + '</p>';
      if (g && r.k === 'S' && wn(my) !== wn(r.v)) t += '<p class="yn-self">あなたの並び（<span lang="en">' + esc(my) + '</span>）も正解です。本番では、上の並びで書くのが安全です。</p>';   // 別解で合った時も、本の答えを必ず見せる
      if (r.hd) t += '<p class="ke-hd">' + esc(r.hd) + '</p>';
      if (r.x) t += '<p>' + link(r.x) + '</p>';
      if (done !== 'gave' && !g && my && r.k !== 'T') t += '<div class="ke-my"><small>あなたの答え</small><p class="a" lang="en">' + (/[SWF]/.test(r.k) ? esc(my) : '<i>' + my + '</i>' + (r.k === 'C' ? combo(r, my) : esc(r.o[my]))) + '</p>' + (r.w && r.w[my] ? ty(r.w[my]) + '<p>' + link(r.w[my][1]) + '</p>' : r.once ? '<p>これは、ほかの空所 (' + esc(L.filter(function (x) { return x.once === r.once && x.v === my; }).map(function (x) { return x.n; }).join()) + ') に入ります。直前と直後の文に、もう一度つないで読みます。</p>' : '') + '</div>';
      if (r.k === 'C' && r.ng) t += '<div class="ke-my"><small>迷いやすい組み合わせ</small><p>' + link(r.ng) + '</p></div>';
      if (pend) t += '<p class="yn-self">自分の文が、条件を守っていて、同じ意味になっているかを確かめて、下のボタンを押します。</p>';
      if (r.pa) t += '<dl class="ke-ex yn-pa">' + r.pa.map(function (x) { return '<div><dt>本文</dt><dd>' + esc(x[0]) + '</dd><dt>選択肢</dt><dd><b>' + esc(x[1]) + '</b></dd></div>'; }).join('') + '</dl>';
      if (r.ex) t += '<dl class="ke-ex">' + r.ex.map(function (e) { return '<div><dt>' + esc(e[0]) + '</dt><dd>' + [].concat(e[1]).map(function (l) { return '<p>' + link(l) + '</p>'; }).join('') + '</dd></div>'; }).join('') + '</dl>';
      if (r.k === 'M') { var ks = Object.keys(r.o).filter(function (k) { return r.w && r.w[k] && (k !== my || g || done === 'gave'); }); if (ks.length) t += '<details class="ke-more"' + (g || done === 'gave' ? '' : '') + '><summary>' + (ks.length < 3 ? 'ほかの選択肢' : '選ばない物の理由') + '</summary><dl>' + ks.map(function (k) { return '<div><dt><i>' + k + '</i><span lang="en">' + esc(r.o[k]) + '</span></dt><dd>' + ty(r.w[k]) + link(r.w[k][1]) + '</dd></div>'; }).join('') + '</dl></details>'; }
      return t + '</article>';
    }
    function rows(a) { return Array.isArray(a) ? '<dl class="yn-sr">' + a.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + link(x[1]) + '</dd></div>'; }).join('') + '</dl>' : ''; }
    function more(t, b, op) { return b ? '<details class="ke-more"' + (op ? ' open' : '') + '><summary>' + t + '</summary>' + b + '</details>' : ''; }
    function summary() {
      var h = '', ts = {}, tn = 0;
      L.forEach(function (r, i) { var w = r.w && r.kind !== 'err' && !good(i) && r.w[A[i]]; if (w && w[0] && !/^(同じ意味|正しい文)$/.test(w[0])) { ts[w[0]] = (ts[w[0]] || 0) + 1; tn++; } });
      if (m.min && done !== 'gave' && sec) h += '<dl class="yn-time"><div><dt>かかった時間</dt><dd><b class="t-num">' + Math.max(1, Math.round(sec / 60)) + '</b>分</dd></div><div><dt>目安</dt><dd><b class="t-num">' + m.min + '</b>分</dd></div></dl>';
      if (tn) h += '<section class="yn-ts"><h3>今回選んだ誤答の型</h3><ul>' + Object.keys(ts).map(function (k) { return '<li><span>' + esc(k.split('・').map(function (x) { return TN[x] || x; }).join('・')) + '</span><b><span class="t-num">' + ts[k] + '</span>問</b></li>'; }).join('') + '</ul></section>';
      if (m.sa) h += '<div class="rm-pt"><small>この題で身につけること</small><p>' + esc(m.sa) + '</p></div>';
      if (m.mt) h += '<div class="rm-pt"><small>このドリルのまとめ</small><p>' + esc(m.mt) + '</p></div>';
      h += more('この大問の形と決め手', rows(m.ld && m.ld.map(function (x, i) { return [i ? '決め手' : '形', x]; }))) + more('人物・数字の整理', rows(m.sr), true) + more('本文の流れ', rows(m.fl)) + more('時間内の解き方', rows(m.jk)) + more('構文と読解のポイント', rows(m.kb).replace('yn-sr', 'yn-sr en')) + more('会話の表現', rows(m.hy).replace('yn-sr', 'yn-sr en'));
      if (!jaP && [].concat(m.ja).join('')) h += more('本文の訳', '<div class="ke-ja"><p>' + esc([].concat(m.ja).join('')) + '</p></div>');
      if (m.wd) h += more('重要な語句', rows(m.wd).replace('yn-sr', 'yn-sr en'));
      h += more('背景知識', m.bg ? '<div class="ke-ja"><p>' + esc(m.bg) + '</p></div>' : '');
      return h && '<h2 class="rm-h">この文章のまとめ</h2>' + h;
    }
    function check(how) {
      if (done) return; if (!rv) tick(); clearInterval(tm); done = how; shut = false; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      var n = how === 'gave' ? 0 : L.filter(function (_, i) { return good(i); }).length, ok = how !== 'gave' && n >= (m.go || L.length), f = how === 'gave' ? 0 : find(function (r) { return !good(L.indexOf(r)); });
      if (how === 'yes') { L.forEach(function (r, i) { if (r.k === 'J' ? given(r, A[i]) && !jset(r, A[i]) && (!rv || rv.grade) : !rv && r.self && given(r, A[i]) && !good(i)) Q.push(i); }); if (Q.length) { pend = Q[0] + 1; f = Q[0]; } }   // 答えが1つに決まらない物は、模範解答と自分で比べてから記録する
      if (!pend) { res.innerHTML = summary(); jump(res); } if (!pend && !rv) c.mark(ok, info());
      if (c.naoshi) c.naoshi(res, L.map(function (r, i) { return name(i) + ':' + (/[SWFJ]/.test(r.k) ? text(i).slice(0, 80) : A[i]); }).join(' , '));
      go(f < 0 ? 0 : f, true);
    }
    function tick() { if (!document.body.contains(s) || S.parentNode === null) return clearInterval(tm); sec = Math.floor((Date.now() - t0) / 1000); var e = bar.querySelector('#ynT'); if (e) { e.textContent = clock(); e.classList.toggle('over', sec > m.min * 60); } }
    /* スマホで打つ時：キーボードの上にシートを出し、いらない所はたたむ */
    var vv = window.visualViewport;
    function kb() { if (!document.body.contains(S)) { vv.removeEventListener('resize', kb); vv.removeEventListener('scroll', kb); return; } var e = document.activeElement, up = innerHeight - vv.height - vv.offsetTop, on = !!e && B.contains(e) && /INPUT|TEXTAREA/.test(e.tagName) && vv.height < screen.height * .72; S.classList.toggle('kb', on); S.style.bottom = on && up > 1 ? up + 'px' : ''; }
    if (vv && L.some(function (r) { return /[WFJ]/.test(r.k) || r.lack; }) && matchMedia('(pointer: coarse)').matches) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); }
    var tm = ex || rv ? 0 : setInterval(tick, 1000);
    if (rv) { sec = rv.sec || 0; check('yes'); } else draw();
  }

  /* ---------- 単語帳の1枚（覚える：見る → めくる）。2026/12/27 ----------
     m.v … { n 番号, w 見出し語, pos 品詞・場面, s [{ m 意味, y 言い換え, e 例文, j 例文の訳 }…]（多義語は2つ以上）, x 語法・関連語, hi [例文の中で太くする語…] } */
  function tango(c) {
    var v = c.it.m.v, many = v.s.length > 1;
    function eg(e) { var t = esc(e); (v.hi || []).forEach(function (h) { t = t.replace(new RegExp('(^|[^A-Za-z])(' + esc(h).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![A-Za-z])'), '$1<b>$2</b>'); }); return t.split(/ (?=[AB]: )/).map(function (l) { return '<span>' + l + '</span>'; }).join(''); }
    var t = '<div class="rm-ptop"><button type="button" class="rm-x" data-quit aria-label="やめて単元にもどる">' + c.ic(c.I.x) + '</button><span class="rm-pbar"><i style="width:' + (c.pos / c.all * 100) + '%"></i></span><span class="rm-pn t-num">' + c.pos + ' / ' + c.all + '</span></div>' +
      '<div class="rm-card yt"><button type="button" class="rm-card-w" data-open><span class="rm-card-n t-num">' + v.n + '</span><b lang="en"' + (v.w.length > 13 ? ' class="l"' : '') + '>' + esc(v.w) + '</b><small>' + esc(v.pos) + '</small><em>意味を思い出してから、押します</em></button><div class="rm-card-a">' +
      v.s.map(function (x, i) { return '<section class="yt-s"><p class="yt-m">' + (many ? '<i class="t-num">' + (i + 1) + '</i>' : '') + '<span>' + esc(x.m) + '</span></p>' + (x.y ? '<p class="yt-y"><small>言い換え</small><span lang="en">' + esc(x.y) + '</span></p>' : '') + (x.e ? '<p class="yt-e" lang="en">' + eg(x.e) + '</p>' : '') + (x.j ? '<p class="yt-j">' + esc(x.j).split(/(?<=[。？！」])(?=[AB]：)/).join('<br>') + '</p>' : '') + '</section>'; }).join('') +
      (v.x ? '<p class="yt-x">' + esc(v.x) + '</p>' : '') + '<div data-res></div></div></div><div class="rm-foot"><div class="rm-foot-in" id="rmFoot"><button type="button" class="t-btn" data-open>意味を見る</button></div></div>';
    var s = c.show(t, 'rm-play'), foot = s.querySelector('#rmFoot'), card = s.querySelector('.rm-card');
    s.querySelector('[data-quit]').onclick = c.quit;
    function open() {
      if (card.classList.contains('open')) return; card.classList.add('open');
      foot.innerHTML = '<button type="button" class="t-btn rm-no" data-s="0"><span>まだ</span></button><button type="button" class="t-btn rm-yes" data-s="1"><span>おぼえた</span></button>';
      foot.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { c.mark(b.dataset.s === '1'); c.next(); }; });
      if (c.naoshi) c.naoshi(s.querySelector('[data-res]'), v.w);
    }
    s.querySelectorAll('[data-open]').forEach(function (b) { b.onclick = open; });
  }

  /* 見本（?pv=room）：この画面のために作った物。講座の中身ではない */
  function sample(n) {
    var L = [], o = { a: 'Sample one.', b: 'Sample two.', c: 'Sample three.', d: 'Sample four.' }, w = { b: ['逆', '見本の理由です。'], c: ['流れ×', '見本の理由です。'], d: ['字義連想', '見本の理由です。'] };
    for (var i = 0; i < n; i++) { var z = i % 3;
      L.push({ t: '見本の場面', lv: '型のドリル', b: [], m: { eigo: 1, d: [['A', 'This is a sample line.'], ['B', z === 0 ? '( 1 ) This is a sample answer.' : z === 1 ? 'This is a sample phrase here.' : 'Well, 【 X 】 today.']], ja: '見本の訳です。',
        q: [z === 0 ? { k: 'G', o: o, b: [['1', 'a', '見本の理由です。']], w: w } : z === 1 ? { k: 'U', n: '', u: 'sample phrase', o: o, v: 'a', hd: 'sample phrase 見本の表現', x: '見本の理由です。', w: w } : { k: 'S', g: ['is', 'it', 'sample', 'a'], n: 'すべての語を使う', v: 'it is a sample', ex: [['構文', '見本の構文です。']] }] } }); }
    return L;
  }
  window.KouzaEigo = { load: function () { return Promise.resolve(); }, play: play, sample: sample, judge: judge, blank: blank, given: given, jiko: { self: jself, sum: jsum, max: jmax, ok: jok, set: jset } };
})();
