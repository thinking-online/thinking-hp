/*
  英語（会話文など）の問題を、講座の部屋の中で見せる・解く。2026/12/27 作。kouza-room.js から呼ばれるだけ（1問に play()）。形は kouza-eigo.css の .ke-
  画面の1問＝会話1つ。その中に答える所が1つ以上ある（m.q の並び）：
    G … 会話の空所に、選択肢から入れる（各1回）。o 選択肢・b [[空所の番号, 正解, 理由, 表現と意味]…]・w ほかの選択肢 { 記号: [型, 理由] }
    U … 下線部の言い換え。n 記号（イ など）・u 下線の語句・o・v 正解・hd 表現と意味・x 理由・w
    S … 整序。g 語群・n 指示・v 正解の文字列・alt ほかにも正解にする並び・at/gv 与えられた語（何番目か）・lack 1語補う・ex [[見出し, 文]…]
  m のほか：sc 場面（英文）・d 会話 [[話す人, 文]…]・ja 訳・go 本番形式の目標の数・min 目安の分・fl 話の流れ・sa 差がつく所・wd 語句
  合っていたか（部屋の記録）：ドリルは全部正解で○、本番形式は目標の数に届けば○
  ★このファイル（公開）に問題の中身を書かない
*/
(function () {
  'use strict';
  var TY = { '逆': '向きが逆', '流れ×': '流れに合わない', 'すり替え': '人・向きのすり替え', '字義連想': '字面からの連想', '一部': '一部だけ', '言い過ぎ': '言い過ぎ', '語法': '語の使い方' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function still() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function norm(t) { return String(t).replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').replace(/^[ .]+|[ .,!?]+$/g, '').toLowerCase(); }
  function ja(t) { return Array.isArray(t) ? t.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') : esc(t).replace(/([。！？」]) ([A-Z] )/g, '$1<br>$2'); }

  function play(c) {
    var it = c.it, m = it.m, done = false, cur = null, A = {}, P = [];   // P … 答える所の並び { id, r 設問, z 空所の何番目 }
    m.q.forEach(function (r, i) { if (r.k === 'G') r.b.forEach(function (b, z) { P.push({ id: 'g' + b[0], r: r, i: i, z: z, n: b[0] }); }); else P.push({ id: r.k === 'U' ? 'u' + r.n : 's', r: r, i: i, n: r.k === 'U' ? r.n : 'X' }); });
    var at = {}; P.forEach(function (p) { at[p.id] = p; if (p.r.k === 'S') A[p.id] = []; });
    var mock = !!m.go;
    var h = '<div class="rm-ptop"><button type="button" class="rm-x" data-quit aria-label="やめて単元にもどる">' + c.ic(c.I.x) + '</button><span class="rm-pbar"><i style="width:' + (c.pos / c.all * 100) + '%"></i></span><span class="rm-pn t-num">' + c.pos + ' / ' + c.all + '</span></div>' +
      '<div class="rm-qh"><h1><b>' + (c.rev ? esc(c.name) + ' ' : '問題 ') + '<span class="t-num">' + c.q + '</span></b><span>' + esc(it.t) + '</span></h1><span class="t-badge' + (c.trial || c.rev ? ' gold' : '') + '">' + (c.trial ? 'お試し' : c.rev ? '復習' : mock ? '目安 ' + m.min + '分' : esc(it.lv)) + '</span></div>' +
      '<section class="ke-d" lang="en" id="keD"></section><section class="ke-a" id="keA" aria-label="答えを入れる"></section><div id="rmRes" aria-live="polite"></div>' +
      '<div class="rm-foot"><div class="rm-foot-in" id="rmFoot"></div></div>';
    var s = c.show(h, 'rm-play'), D = s.querySelector('#keD'), Q = s.querySelector('#keA'), res = s.querySelector('#rmRes'), foot = s.querySelector('#rmFoot');
    s.querySelector('[data-quit]').onclick = c.quit;

    function full(p) { return p.r.k === 'S' ? sent(p).length === size(p) && (!p.r.lack || !!add(p)) : !!A[p.id]; }
    function add(p) { var x = A[p.id].filter(function (t) { return t.add != null; })[0]; return x ? x.add.trim() : ''; }
    function size(p) { return norm(p.r.v).split(' ').length; }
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
      t = t.replace(/\( ([ⅰⅱⅲⅳ1-9]) \)/g, function (_, n) { return hole('g' + n, '(' + n + ')'); }).replace('【 X 】', function () { return hole('s', 'X'); });
      m.q.forEach(function (r) { if (r.k === 'U') { var u = esc(r.u), k = r.n ? '(' + r.n + ')' + u : u, p = 'u' + r.n; t = t.replace(k, function () { return '<button type="button" class="ke-u' + cls(p) + '" data-go="' + p + '">' + (r.n ? '<i>' + r.n + '</i>' : '') + u + '</button>'; }); } });
      return t;
    }
    function cls(id) { return done ? (done === 'gave' ? ' ok' : good(at[id]) ? ' ok' : ' ng') : cur === id ? ' cur' : ''; }
    function hole(id, n) {
      var p = at[id], v = '';
      if (p.r.k === 'G') { var k = done === 'gave' ? p.r.b[p.z][1] : A[id]; v = k ? p.r.o[k] : ''; }
      else v = done === 'gave' ? p.r.v : sent(p).length > (p.r.at ? 1 : 0) ? sent(p).map(function (x) { return x.w; }).join(' ') : '';
      return '<button type="button" class="ke-h' + cls(id) + (v ? ' in' : '') + '" data-go="' + id + '" aria-label="空所' + esc(p.n) + (v ? ' ' + esc(v) : '') + '"><i>' + n + '</i>' + (v ? '<span>' + esc(v) + '</span>' : '') + '</button>';
    }
    function drawD() {
      D.innerHTML = (m.sc ? '<p class="ke-sc">' + esc(m.sc) + '</p>' : '') + m.d.map(function (d) { return '<div class="ke-l' + (d[0].length > 1 ? ' nm' : '') + '"><b>' + esc(d[0]) + '</b><p>' + line(d[1]) + '</p></div>'; }).join('');
      D.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { if (done) { var e = res.querySelector('[data-r="' + b.dataset.go + '"]'); if (e) to(e); return; } cur = b.dataset.go; draw(); to(Q, 1); }; });
    }

    /* 長い会話：いま答える所の、前後の発話を選択肢の上に出す（画面を行き来しなくてよいように） */
    function near(p) {
      if (m.d.length < 4) return '';
      var mk = p.r.k === 'G' ? '( ' + p.n + ' )' : p.r.k === 'S' ? '【 X 】' : (p.r.n ? '(' + p.r.n + ')' : '') + p.r.u, k = -1; m.d.forEach(function (d, i) { if (d[1].indexOf(mk) >= 0) k = i; });
      return '<div class="ke-near" lang="en">' + [k - 1, k, k + 1].filter(function (i) { return m.d[i]; }).map(function (i) {
        var t = esc(m.d[i][1]).replace(/\( ([ⅰⅱⅲⅳ1-9]) \)/g, function (_, n) { var on = i === k && mk === '( ' + n + ' )', v = A['g' + n]; return '<span class="' + (on ? 'on' : 'of') + '">' + (v ? esc(at['g' + n].r.o[v]) : '(' + n + ')') + '</span>'; }).replace('【 X 】', '<span class="' + (p.r.k === 'S' ? 'on' : 'of') + '">X</span>').replace(/\(([イロハ])\)/g, '');
        if (i === k && p.r.k === 'U') t = t.replace(esc(p.r.u), function (u) { return '<u>' + u + '</u>'; });
        return '<p><b>' + esc(m.d[i][0]) + '</b>' + t + '</p>'; }).join('') + '</div>';
    }

    /* 答える所：いま選んでいる1か所だけを出す（上の番号で移る） */
    function opts(r, on, off) {
      var ks = Object.keys(r.o), short = ks.every(function (k) { return r.o[k].length < 11; });
      return '<div class="ke-o' + (short ? ' s' : '') + '">' + ks.map(function (k) { var u = off(k); return '<button type="button" data-k="' + k + '" aria-pressed="' + on(k) + '"' + (u ? ' class="used"' : '') + '><i>' + k + '</i><span lang="en">' + esc(r.o[k]) + '</span>' + (u ? '<small>(' + esc(u) + ')で使用</small>' : '') + '</button>'; }).join('') + '</div>';
    }
    function drawA() {
      if (done) { Q.innerHTML = ''; Q.hidden = true; return; }
      var p = at[cur], r = p.r, t = '';
      if (P.length > 1) t += '<div class="ke-nav" role="group" aria-label="答える所">' + P.map(function (x) { return '<button type="button" data-go="' + x.id + '" class="' + (full(x) ? 'in' : '') + '" aria-pressed="' + (x.id === cur) + '" aria-label="' + esc(x.n) + (full(x) ? '（答えた）' : '（まだ）') + '">' + esc(x.n) + '</button>'; }).join('') + '</div>';
      t += near(p) + '<p class="ke-q">' + (r.k === 'G' ? '<b>空所 (' + esc(p.n) + ')</b>に入る' + (/[ⅰⅱⅲⅳ]/.test(p.n) ? '語' : '文') + 'は？<small>同じ物は1回だけ</small>' : r.k === 'U' ? '<b lang="en">' + esc(r.u) + '</b>の意味に、いちばん近い物は？' : '<b>空所 X</b>に入る語を、順に押す<small>' + esc(r.n) + '</small>') + '</p>';
      if (r.k === 'G') t += opts(r, function (k) { return A[cur] === k; }, function (k) { var u = P.filter(function (x) { return x.r === r && x.id !== cur && A[x.id] === k; })[0]; return u ? u.n : ''; });
      else if (r.k === 'U') t += opts(r, function (k) { return A[cur] === k; }, function () { return ''; });
      else {
        var a = A[cur], S = sent(p), has = a.some(function (x) { return x.add != null; });
        t += '<div class="ke-s" lang="en" aria-label="並べた語">' + (S.length ? S.map(function (x) { return x.gv ? '<span class="gv">' + esc(x.w) + '</span>' : x.t.add != null ? '<input class="t-input" id="keAdd" value="' + esc(x.t.add) + '" placeholder="1語" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="14" aria-label="補う語">' : '<button type="button" data-out="' + a.indexOf(x.t) + '">' + esc(x.w) + '</button>'; }).join('') : '<em>ここに並びます</em>') + '</div>' +
          '<div class="ke-g" lang="en">' + r.g.map(function (w, i) { var u = a.some(function (x) { return x.i === i; }); return '<button type="button" data-in="' + i + '"' + (u || S.length >= size(p) ? ' disabled' : '') + (u ? ' class="used"' : '') + '>' + esc(w) + '</button>'; }).join('') + (r.lack ? '<button type="button" class="add" data-add' + (has || S.length >= size(p) ? ' disabled' : '') + '>＋ 補う語</button>' : '') + '</div>' +
          '<div class="ke-sc2"><span class="t-num">' + S.length + ' / ' + size(p) + '語</span><button type="button" data-back1' + (a.length ? '' : ' disabled') + '>1つもどす</button></div>';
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
      foot.innerHTML = '<button type="button" class="t-btn ghost rm-see" data-see>わからない</button><button type="button" class="t-btn" data-chk' + (ok ? '' : ' disabled') + '>' + (P.length > 1 && !ok ? '<span>あと<b class="t-num">' + (P.length - n) + '</b>か所</span>' : '答え合わせ') + '</button>';
      foot.querySelector('[data-see]').onclick = function () { check('gave'); }; foot.querySelector('[data-chk]').onclick = function () { if (P.every(full)) check('yes'); };
    }
    function draw() { drawD(); drawA(); drawFoot(); }
    function to(e, near) { var y = e.getBoundingClientRect(); if (near && y.top > 60 && y.top < innerHeight * .55) return; window.scrollTo({ top: Math.max(0, y.top + window.scrollY - 70), behavior: still() ? 'auto' : 'smooth' }); }

    /* 解説：1か所ずつ。まちがえた時は「選んだ物が、なぜちがうか」を先に出す */
    function why(r, k) { var w = r.w && r.w[k]; return w ? '<p class="ke-ty"><b>' + esc(TY[w[0]] || w[0]) + '</b></p><p>' + esc(w[1]) + '</p>' : ''; }
    function other(r, vs) { return '<details class="ke-more"><summary>ほかの選択肢がちがう理由</summary><dl>' + Object.keys(r.o).filter(function (k) { return r.w[k]; }).map(function (k) { return '<div><dt><i>' + k + '</i><span lang="en">' + esc(r.o[k]) + '</span><small>' + esc(TY[r.w[k][0]] || r.w[k][0]) + '</small></dt><dd>' + esc(r.w[k][1]) + '</dd></div>'; }).join('') + '</dl></details>'; }
    function explain() {
      var h = '';
      m.q.forEach(function (r, i) {
        if (r.l && (!i || m.q[i - 1].l !== r.l)) h += '<h2 class="rm-h">' + esc(r.l) + '</h2>'; else if (!i) h += '<h2 class="rm-h">解説</h2>';
        P.filter(function (p) { return p.r === r; }).forEach(function (p) {
          var g = done !== 'gave' && good(p), my = A[p.id], v = r.k === 'G' ? r.b[p.z][1] : r.v, x = r.k === 'G' ? r.b[p.z][2] : r.x;
          h += '<article class="ke-r ' + (done === 'gave' ? '' : g ? 'o' : 'x') + '" data-r="' + p.id + '"><header>' + (P.length > 1 ? '<span class="n">' + esc(p.n) + '</span>' : '') + (done === 'gave' ? '' : '<span class="j">' + c.ic(g ? c.I.o : c.I.x) + (g ? '正解' : '不正解') + '</span>') + '</header>' +
            '<p class="ke-v" lang="en">' + (r.k === 'S' ? '' : '<i>' + v + '</i>') + esc(r.k === 'S' ? r.v : r.o[v]) + '</p>';
          var hd = r.k === 'G' ? r.b[p.z][3] : r.hd; if (hd) h += '<p class="ke-hd">' + esc(/^（.*）$/.test(hd) ? hd.slice(1, -1) : hd) + '</p>';
          if (r.k !== 'S') h += '<p>' + esc(x) + '</p>';
          if (done !== 'gave' && !g && r.k !== 'S' && my) { var o = r.k === 'G' && !r.w[my] ? r.b.filter(function (b) { return b[1] === my; })[0] : null; h += '<div class="ke-my"><small>あなたの答え</small><p class="a" lang="en"><i>' + my + '</i>' + esc(r.o[my]) + '</p>' + (o ? '<p>この答えは (' + esc(o[0]) + ') に入ります。' + '直前と直後の文に、もう一度つないで読みます。</p>' : why(r, my)) + '</div>'; }
          if (done !== 'gave' && !g && r.k === 'S') h += '<div class="ke-my"><small>あなたの答え</small><p class="a" lang="en">' + esc(sent(p).map(function (y) { return y.w; }).join(' ')) + '</p></div>';
          if (r.k === 'S') h += '<dl class="ke-ex">' + r.ex.map(function (e) { return '<div><dt>' + esc(e[0]) + '</dt><dd>' + (Array.isArray(e[1]) ? e[1].map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') : esc(e[1])) + '</dd></div>'; }).join('') + '</dl>';
          if (r.k === 'U') h += other(r);
          h += '</article>';
        });
        if (r.k === 'G') h += other(r);
      });
      if (m.sa) h += '<div class="rm-pt"><small>この題で差がつくところ</small><p>' + esc(m.sa) + '</p></div>';
      h += '<details class="ke-more"><summary>会話の訳</summary><div class="ke-ja">' + (m.fl ? '<p class="fl">' + esc(m.fl) + '</p>' : '') + ja(m.ja) + '</div></details>';
      if (m.wd && m.wd.length) h += '<details class="ke-more"><summary>語句</summary><div class="ke-ja">' + ja(m.wd) + '</div></details>';
      return h;
    }
    function check(how) {
      if (done) return; done = how; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      var n = how === 'gave' ? 0 : P.filter(good).length, ok = how !== 'gave' && n >= (m.go || P.length), was = c.was, up = was && was[2] && was[2] < 4 && was[3] && was[3] <= c.day();
      draw0();
      res.innerHTML = (how === 'gave' ? '' : '<div class="rm-judge ' + (ok ? 'o' : 'x') + '">' + c.ic(ok ? c.I.o : c.I.x) + '<div><b>' + (P.length > 1 ? P.length + 'か所中 ' + n + 'か所 正解' : ok ? '正解' : 'おしい') + '</b><span>' + (mock ? '目標は' + m.go + 'か所。' + (ok ? '届きました' : 'あと' + (m.go - n) + 'か所です') : ok ? (was && !was[2] ? 'できるようになりました' : up ? '「' + c.LV[was[2] + 1] + '」に上がりました' : '決め手も、解説で確かめましょう') : '解説を読んで、あとでもう一度解きます') + '</span></div></div>') + explain();
      foot.innerHTML = '<button type="button" class="t-btn" data-nx>' + (c.pos < c.all ? '次の問題へ' : '結果を見る') + '</button>'; foot.querySelector('[data-nx]').onclick = c.next;
      c.mark(ok); if (c.naoshi) c.naoshi(res, P.map(function (p) { return p.n + ':' + (p.r.k === 'S' ? sent(p).map(function (x) { return x.w; }).join(' ') : A[p.id] || ''); }).join(' , '));
      to(how === 'gave' ? D : res);
    }
    function draw0() { drawD(); drawA(); }
    cur = P[0].id; draw();
  }

  /* 見本（?pv=room）：この画面のために作った物。講座の中身ではない */
  function sample(n) {
    var L = [], o = { a: 'Sample one.', b: 'Sample two.', c: 'Sample three.', d: 'Sample four.' }, w = { b: ['逆', '見本の理由です。'], c: ['流れ×', '見本の理由です。'], d: ['字義連想', '見本の理由です。'] };
    for (var i = 0; i < n; i++) { var z = i % 3;
      L.push({ t: '見本の場面', lv: '型のドリル', b: [], m: { eigo: 1, d: [['A', 'This is a sample line.'], ['B', z === 0 ? '( 1 ) This is a sample answer.' : z === 1 ? 'This is a sample phrase here.' : 'Well, 【 X 】 today.']], ja: '見本の訳です。',
        q: [z === 0 ? { k: 'G', o: o, b: [['1', 'a', '見本の理由です。']], w: w } : z === 1 ? { k: 'U', n: '', u: 'sample phrase', o: o, v: 'a', hd: 'sample phrase 見本の表現', x: '見本の理由です。', w: w } : { k: 'S', g: ['is', 'it', 'sample', 'a'], n: 'すべての語を使う', v: 'it is a sample', ex: [['構文', '見本の構文です。']] }] } }); }
    return L;
  }
  window.KouzaEigo = { load: function () { return Promise.resolve(); }, play: play, sample: sample };
})();
