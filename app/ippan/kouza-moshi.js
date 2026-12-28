/*
  総合模試（90分・大問5つを通しで解く）。2026/12/27 作。kouza-room.js の単元の画面から呼ばれる（unit.json の1問目の m.mo がある単元）。形は kouza-moshi.css の .mo-
  1回＝1単元、大問1つ＝1問。1問の画面は kouza-eigo.js の naga() をそのまま使い、ここは「通しの枠」だけを持つ
    始める → 5つの大問を行き来しながら答えだけを入れる（採点も解説も出ない）→ 見直しと提出 → 採点 → 大問ごとの解説
  時計：始めた時刻から90分で終わり。閉じても止まらない（本番と同じ）。答え・大問ごとに使った秒・終わりの時刻は、その端末に残る。時間が来たら、そこまでの答えで採点する
  大問1つずつ解く形は、ふつうの1問（部屋の play）のまま
    m.mo { go 目標の欄, safe 次の目標の欄, min 分, name 第1回, r: [{ go, safe }…] }・ほかの大学は、下の4つも付ける（無ければ早稲田商の物）：full 換算の満点・tp { 型: 見せる名前 }・back { 型: [部屋の id, 巻の名前] }・nt 目標の決め方の説明・sn 「次の目標」の代わりの言葉
   ・m.q[i].tp 設問の型・m.q[i].bu 戻る単元の名前
    点で数える模試（2026/12/28。学部ごとの仮の配点がある物）：mo.ten 満点（150 など。go・safe も点）・m.q[i].ten その問いの点・m.gp 大問の目標の点。1問ずつ解く時の目標の数は m.go
    記述の自己採点（kouza-eigo.js の J）がある時：提出の後に、書いた物だけ自分で採点する。それまでは「記述の採点がまだ」と出し、点に入れない
  端末に残す物：kz_mo_講座_単元（解いているとちゅう）・kz_moh_講座_単元（終わった回。新しい順に5つ）。部屋の記録には、大問ごとに「目標に届いたか」を○×で残す
  解き終わるまで、話の題名は出さない（タイトルの設問のヒントになる）
  ★このファイル（公開）に問題の中身を書かない
*/
(function () {
  'use strict';
  var TP = { kaiwa: '会話', goi: '語彙・言い換え', kuusho: '空所', naiyou: '内容一致', kijutsu: '記述（整序）' };
  var BACK = { kaiwa: ['wsho-kaiwa', '会話文'], goi: ['wsho-goi', '長文の語彙'], kuusho: ['wsho-kuusho', '空所補充'], naiyou: ['wsho-naiyou', '長文の内容一致'], kijutsu: ['wsho-kijutsu', '記述対策'] };   // 戻る巻。講座が一覧（kouza.js）に無い間は出さない
  var WB = { naiyou: { '逆': '本文と逆の誤答', '記述なし': '本文に書いていない誤答', 'すり替え': '人物のすり替え 1', '一部': '一部だけの誤答' }, goi: { '連想': '字義の連想 1' } };   // 選んだ誤答の型 → 戻る単元
  var tm = 0;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function clock(s) { s = Math.max(0, s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function given(r, a) { return window.KouzaEigo.given(r, a); }

  /* R … 部屋から受け取る物 { id, u, v, my, stat, show, on, top, ic, I, day, LV, mark, naoshi, home, play, pdf, toast, rule, look } */
  function unit(R) {
    var its = R.v.items, M = its.map(function (x) { return x.m; }), mo = M[0].mo, K = 'kz_mo_' + R.id + '_' + R.u, H = 'kz_moh_' + R.id + '_' + R.u;
    var TP0 = mo.tp || TP, BK = mo.back || (mo.tp ? {} : BACK), WR = mo.tp ? {} : WB, full = mo.full || 80, sfn = mo.sn || '次の目標';   // 大学ごとの型・戻る巻・満点
    var N = M.reduce(function (n, m) { return n + m.q.length; }, 0);
    var S = ls(K); if (S && (!S.A || S.A.length !== M.length)) S = null;
    var ten = mo.ten, U = ten ? '点' : '欄', FULL = ten || N;   // ten … 点で数える
    clearInterval(tm);
    if (window.KouzaEigo.judge && S && Date.now() >= S.end) return finish(true);
    page();

    function left() { return Math.ceil((S.end - Date.now()) / 1000); }
    function cnt(i) { return M[i].q.filter(function (r, j) { return given(r, S.A[i][j]); }).length; }
    function hist() { return ls(H) || []; }
    function r1(n) { return Math.round(n * 10) / 10; }   // 1か所 3.35点 のような仮の配点でも、小数1けたまでにそろえる
    function top(m) { return ten ? r1(m.q.reduce(function (n, r) { return n + r.ten; }, 0)) : m.q.length; }   // 大問の満点
    function gp(m) { return ten ? m.gp || Math.round(top(m) * .7) : m.go; }   // 大問の目標
    function pt(n) { return (n / N * full).toFixed(1); }

    /* ---------- はじめの画面 ---------- */
    function page() {
      clearInterval(tm); var h = hist(), l = h[0];
      var t = R.top('') + '<header class="rm-uh"><p>' + esc(R.v.part) + '</p><h1>' + esc(R.v.t) + '</h1></header>' +
        '<section class="mo-card"><h2>本番と同じ' + mo.min + '分で解く</h2><dl class="rm-facts"><div><dt>時間</dt><dd><b class="t-num">' + mo.min + '</b><span>分</span></dd></div><div><dt>答える所</dt><dd><b class="t-num">' + N + '</b><span>欄</span></dd></div><div><dt>目標</dt><dd><b class="t-num">' + mo.go + '</b><span>' + (ten ? '/ ' + ten + '点' : '欄') + '</span></dd></div></dl>' +
        (S ? '<p class="mo-run"><span>のこり</span><b class="t-num" id="moL">' + clock(left()) + '</b></p><button type="button" class="t-btn" data-go>つづきから解く</button><button type="button" class="t-btn ghost" data-fin>ここまでの答えで採点する</button>'
          : '<ul class="mo-rule"><li>始めると、時計は止まりません。画面を閉じても進みます</li><li>大問は、どの順番でも解けます</li><li>答えと解説は、終わるまで出ません</li><li>時間が来たら、そこまでの答えで採点します</li></ul><button type="button" class="t-btn" data-new>' + (l ? 'もう一度、' : '') + mo.min + '分を始める</button>') + '</section>';
      if (h.length) t += '<h2 class="t-sec"><span>これまでの結果</span></h2><div class="mo-hs">' + h.map(function (x, i) { return '<button type="button" data-h="' + i + '"><span class="d">' + (+x.d.slice(5, 7)) + '月' + (+x.d.slice(8, 10)) + '日</span><span class="v"><b class="t-num">' + x.n + '</b> / ' + FULL + U + '</span><span class="p">' + (ten ? (todo(x) ? '<small>記述の採点がまだ</small>' : '') : '<b class="t-num">' + pt(x.n) + '</b>点<small>' + full + '点換算</small>') + '</span>' + R.ic(R.I.chev) + '</button>'; }).join('') + '</div>';
      t += '<h2 class="t-sec"><span>大問を1つずつ解く</span></h2><p class="mo-n">1つ解くごとに、答えと解説が出ます。時間は目安です。</p><div class="mo-ls">' + its.map(function (x, i) { var st = R.stat(R.my[i + 1]); return '<button type="button" data-q="' + i + '"><i>' + esc(x.m.no) + '</i><span class="t"><b>' + esc(x.lv) + '</b><small>' + x.m.q.length + '欄・目安 ' + x.m.min + '分・目標 ' + x.m.go + '欄</small></span>' + (st[0] ? '<em class="' + (st[0] === 'x' ? 'x' : 'o') + '">' + (st[0] === 'x' ? 'やり直し' : '目標に届いた') + '</em>' : '') + R.ic(R.I.chev) + '</button>'; }).join('') + '</div>' +
        '<h2 class="t-sec"><span>印刷して解く</span></h2><div class="rm-pdf"><button type="button" data-pdf="q">' + R.ic(R.I.doc) + '<span>問題と解答用紙</span></button><button type="button" data-pdf="a">' + R.ic(R.I.doc) + '<span>解答・解説</span></button></div>' + R.rule;
      var s = R.show(t);
      R.on(s, '[data-back]', R.home); R.on(s, '[data-q]', function (b) { R.play(+b.dataset.q + 1); }); R.on(s, '[data-pdf]', function (b) { R.pdf(b, b.dataset.pdf); });
      R.on(s, '[data-h]', function (b) { result(+b.dataset.h); });
      R.on(s, '[data-new]', function () { S = { st: Date.now(), end: Date.now() + mo.min * 6e4, z: 0, c: M.map(function () { return 0; }), t: M.map(function () { return 0; }), A: M.map(function (m) { return m.q.map(window.KouzaEigo.blank); }) }; ls(K, S); solve(0); });
      R.on(s, '[data-go]', function () { solve(S.z); }); R.on(s, '[data-fin]', check);
      if (S) run(s, 0);
    }

    /* 時計：1秒ごと。画面が変わったら止まる（各画面が自分の物を動かす） */
    function run(s, z) {
      clearInterval(tm); var last = Date.now();
      tm = setInterval(function () {
        if (!S || !document.body.contains(s) || !s.querySelector('#moL')) return clearInterval(tm);
        var now = Date.now(), d = Math.min(5, (now - last) / 1000), l = left(), e = s.querySelector('#moL'); last = now;   // 閉じていた間は、解いた時間に数えない
        if (z > 0) { S.t[z - 1] += d; if (Math.round(now / 1000) % 5 === 0) ls(K, S); }
        if (l <= 0) return finish(true);
        e.textContent = clock(l); e.classList.toggle('low', l <= 300);
        if (l === 600 || l === 300) R.toast('のこり' + l / 60 + '分です');
      }, 1000);
    }
    function tabs(z) { return '<nav class="mo-tabs" aria-label="大問">' + M.map(function (m, i) { var n = cnt(i); return '<button type="button" data-z="' + i + '" aria-pressed="' + (i === z) + '" aria-label="大問' + m.no + '（' + n + ' / ' + m.q.length + '欄 答えた）"><b>' + m.no + '</b><small class="t-num">' + n + '/' + m.q.length + '</small></button>'; }).join('') + '</nav>'; }
    function head(z) { return '<div class="mo-top"><div class="mo-top-h"><button type="button" class="rm-x" data-stop aria-label="いったん閉じる（時計は進みます）">' + R.ic(R.I.x) + '</button><p><span>のこり</span><b class="t-num" id="moL">' + clock(left()) + '</b></p><button type="button" class="mo-fin" data-fin>提出</button></div>' + tabs(z) + '</div>'; }
    function wire(s) {
      R.on(s, '[data-stop]', function () { page(); R.toast('答えは残っています。時計は進んでいます'); });
      R.on(s, '[data-fin]', check); R.on(s, '[data-z]', function (b) { solve(+b.dataset.z); });
    }

    /* ---------- 解く ---------- */
    function solve(z) {
      S.z = z; ls(K, S); var m = M[z], s;
      window.KouzaEigo.play({ it: its[z], q: z + 1, name: '', head: head(z), show: function (h, c) { return s = R.show(h, c + ' mo-ex'); }, ic: R.ic, I: R.I, LV: R.LV, day: R.day,
        ex: { a: S.A[z], cur: S.c[z], last: z === M.length - 1, go: function (d) { if (z + d >= M.length) check(); else solve(z + d); },
          put: function (A, cur) { S.A[z] = A; S.c[z] = cur; ls(K, S); var e = s.querySelector('.mo-tabs [data-z="' + z + '"] small'); if (e) e.textContent = cnt(z) + '/' + m.q.length; } } });
      wire(s); run(s, z + 1);
    }

    /* ---------- 見直しと提出 ---------- */
    function check() {
      var a = M.reduce(function (n, _, i) { return n + cnt(i); }, 0), rest = N - a;
      var s = R.show(head(-1) + '<header class="rm-uh"><h1>見直しと提出</h1></header><section class="mo-card"><p class="mo-rest">' + (rest ? 'まだ答えていない所が <b class="t-num">' + rest + '</b>欄 あります' : N + '欄、全部に答えました') + '</p><div class="mo-ck">' + M.map(function (m, i) {
        var e = m.q.map(function (r, j) { return [j, r]; }).filter(function (x) { return !given(x[1], S.A[i][x[0]]); });
        return '<div><button type="button" class="h" data-z="' + i + '"><i>' + m.no + '</i><b>' + esc(its[i].lv) + '</b><span class="t-num">' + cnt(i) + ' / ' + m.q.length + '</span></button>' + (e.length ? '<p>' + e.map(function (x) { return '<button type="button" data-j="' + i + ':' + x[0] + '">' + esc(lab(x[1])) + '</button>'; }).join('') + '</p>' : '') + '</div>'; }).join('') + '</div></section>' +
        '<div class="rm-cta"><button type="button" class="t-btn" data-end>提出して採点する</button><button type="button" class="t-btn ghost" data-mon>問題にもどる</button></div>');
      wire(s); R.on(s, '[data-fin]', function () { s.querySelector('[data-end]').scrollIntoView({ block: 'center' }); });
      R.on(s, '[data-j]', function (b) { var x = b.dataset.j.split(':'); S.c[+x[0]] = +x[1]; solve(+x[0]); });
      R.on(s, '[data-mon]', function () { solve(S.z); }); R.on(s, '[data-end]', function () { finish(false); }); run(s, 0);
    }
    function lab(r) { return r.n && r.l && r.n.indexOf(r.l) === 0 ? r.n : (r.l ? r.l.replace('設問', '') + '-' : '') + (r.n || (r.kind === 'title' ? 'タイトル' : r.k === 'C' ? '見出し' : r.k === 'J' ? '記述' : '整序')); }

    /* ---------- 採点 ---------- */
    function score(A) { return M.map(function (m, i) { return window.KouzaEigo.judge(m, A[i]); }); }
    function got(m, o, A) { return r1(m.q.reduce(function (n, r, j) { return n + (!ten ? o[j] ? 1 : 0 : r.k === 'J' ? given(r, A[j]) ? Math.round(window.KouzaEigo.jiko.sum(r, A[j]) / window.KouzaEigo.jiko.max(r) * r.ten) : 0 : o[j] ? r.ten : 0); }, 0)); }   // 大問の点
    function yet(i, x) { return M[i].q.filter(function (r, j) { return r.k === 'J' && given(r, x.A[i][j]) && !window.KouzaEigo.jiko.set(r, x.A[i][j]); }).length; }   // 自己採点がまだの記述
    function todo(x) { return M.reduce(function (n, _, i) { return n + yet(i, x); }, 0); }
    function count(x) { x.by = score(x.A).map(function (o, i) { return got(M[i], o, x.A[i]); }); x.n = r1(x.by.reduce(function (a, b) { return a + b; }, 0)); }
    function finish(over) {
      clearInterval(tm); var h = hist(), x = { d: R.day(), A: S.A, t: S.t.map(Math.round), min: over ? mo.min : Math.max(1, Math.round((Date.now() - S.st) / 6e4)), over: over ? 1 : 0 };
      count(x); h.unshift(x); ls(H, h.slice(0, 5)); ls(K, null); S = null;
      x.by.forEach(function (v, i) { if (!yet(i, x)) R.mark(i + 1, v >= gp(M[i])); });   // 自己採点がまだの大問は、採点した後に記録する
      result(0, over);
    }
    function gauge(n) { return '<div class="mo-g" role="img" aria-label="' + FULL + U + 'のうち' + n + U + '。目標' + mo.go + U + '、' + sfn + mo.safe + U + '"><span class="b"><i style="width:' + n / FULL * 100 + '%"></i></span><span class="k" style="left:' + mo.go / FULL * 100 + '%"></span><span class="k" style="left:' + mo.safe / FULL * 100 + '%"></span></div><dl class="mo-gl"><div class="' + (n >= mo.go ? 'ok' : '') + '"><dt>目標</dt><dd><b class="t-num">' + mo.go + '</b>' + U + (ten ? '' : '<small>' + pt(mo.go) + '点</small>') + '</dd></div><div class="' + (n >= mo.safe ? 'ok' : '') + '"><dt>' + sfn + '</dt><dd><b class="t-num">' + mo.safe + '</b>' + U + (ten ? '' : '<small>' + pt(mo.safe) + '点</small>') + '</dd></div></dl>'; }
    function bar(a, b) { return '<span class="rm-bar"><i style="width:' + (b ? a / b * 100 : 0) + '%"></i></span>'; }
    function types(A, o) {   // 型ごとの点と、戻る単元
      var T = {}; Object.keys(TP0).forEach(function (k) { T[k] = { n: 0, ok: 0, bu: {} }; });
      M.forEach(function (m, i) { m.q.forEach(function (r, j) { var t = T[r.tp]; if (!t) return; t.n++; if (o[i][j]) { t.ok++; return; } var w = r.w && typeof A[i][j] === 'string' && r.w[A[i][j]], b = (w && WR[r.tp] && WR[r.tp][w[0]]) || '', u = (r.kind === 'word' && b) || r.bu || b; if (u) t.bu[u] = (t.bu[u] || 0) + 1; }); });
      return T;
    }
    function result(k, over) {
      clearInterval(tm); var h = hist(), x = h[k]; if (!x) return page();
      var o = score(x.A), n = x.n, T = types(x.A, o), pv = h[k + 1], nj = todo(x), fj = nj ? M.findIndex(function (_, i) { return yet(i, x); }) : -1; if (pv && todo(pv)) pv = null;
      var bk = Object.keys(T).filter(function (t) { return T[t].ok < T[t].n && BK[t] && window.Kouza && window.Kouza.find(BK[t][0]); }).sort(function (a, b) { return T[a].ok / T[a].n - T[b].ok / T[b].n; });
      var t = R.top(R.v.t) + (over ? '<p class="mo-over" role="status">時間になったので、そこまでの答えで採点しました</p>' : '') +
        '<section class="mo-res"><p class="s">' + esc(R.v.t) + 'の結果</p><p class="n"><b class="t-num">' + n + '</b><span>/ ' + (ten ? ten + '点' : N + '欄 正解') + '</span></p>' + (ten ? '' : '<p class="p"><span>' + full + '点に直すと</span><b class="t-num">' + pt(n) + '</b><span>点</span></p>') + gauge(n) +
        '<p class="m">' + (nj ? '記述がまだ入っていない点です。下で採点すると、点が足されます' : n >= mo.safe ? sfn + 'に届いています。この配分のまま、次の回へ' : n >= mo.go ? '目標に届きました。' + sfn + 'まで、あと' + (mo.safe - n) + U + 'です' : '目標まで、あと' + (mo.go - n) + U + 'です') + '</p></section>' + (nj ? '<div class="rm-cta"><button type="button" class="t-btn" data-r="' + fj + '">記述 ' + nj + '問を自分で採点する</button></div>' : '') +
        '<p class="mo-n">' + esc(mo.nt || 'THINKING の目安：まず7割。超えたら、次は8割をめざす。大学の合格点ではありません。実際の合格最低点は、大学の発表で確かめてください。配点は発表されていないので、どの欄も同じ重みで数えています。') + '</p>' +
        '<dl class="rm-facts two"><div><dt>かかった時間</dt><dd><b class="t-num">' + x.min + '</b><span>/ ' + mo.min + '分</span></dd></div><div><dt>' + (pv ? '前の回から' : '答えていない所') + '</dt><dd><b class="t-num">' + (pv ? (n >= pv.n ? '+' : '−') + Math.abs(n - pv.n) : M.reduce(function (a, m, i) { return a + m.q.filter(function (r, j) { return !given(r, x.A[i][j]); }).length; }, 0)) + '</b><span>' + (pv ? U : '欄') + '</span></dd></div></dl>' +
        '<h2 class="t-sec"><span>大問ごとの点と解説</span></h2><div class="mo-ls r">' + M.map(function (m, i) { return '<button type="button" data-r="' + i + '"><i>' + m.no + '</i><span class="t"><b>' + esc(its[i].t) + '</b>' + bar(x.by[i], top(m)) + '<small>目標 ' + gp(m) + U + '・時間 ' + Math.round(x.t[i] / 60) + '分（目安 ' + m.min + '分）</small></span><span class="v' + (x.by[i] >= gp(m) ? ' ok' : '') + '"><b class="t-num">' + x.by[i] + '</b><small>/ ' + top(m) + '</small></span>' + R.ic(R.I.chev) + '</button>'; }).join('') + '</div>' +
        '<h2 class="t-sec"><span>設問の型ごとの点</span></h2><div class="mo-tp">' + Object.keys(TP0).filter(function (t) { return T[t].n; }).map(function (t) { return '<div><b>' + esc(TP0[t]) + '</b>' + bar(T[t].ok, T[t].n) + '<span><b class="t-num">' + T[t].ok + '</b> / ' + T[t].n + '欄</span></div>'; }).join('') + '</div>';
      if (bk.length) t += '<h2 class="t-sec"><span>落とした型は、ここに戻る</span></h2><div class="mo-bk">' + bk.map(function (t) {
        var c = window.Kouza.find(BK[t][0]), us = Object.keys(T[t].bu).sort(function (a, b) { return T[t].bu[b] - T[t].bu[a]; }).slice(0, 3), go = R.look || (c.ready && window.Kouza.ctx && window.Kouza.ctx.paid && window.Kouza.ctx.paid(c));
        return '<section><header><b>' + TP0[t] + '</b><span>落とした所 <b class="t-num">' + (T[t].n - T[t].ok) + '</b>欄</span></header><p>「' + BK[t][1] + '」の巻' + (us.length ? 'の、この単元から</p><ul>' + us.map(function (u) { return '<li>' + esc(u) + '</li>'; }).join('') + '</ul>' : '</p>') + (go ? '<button type="button" class="t-btn line" data-b="' + c.id + '">この巻をひらく</button>' : '') + '</section>'; }).join('') + '</div>';
      t += '<div class="rm-cta"><button type="button" class="t-btn' + (nj ? ' line' : '') + '" data-r="' + weak(x) + '">' + (n >= FULL ? '解説を読む' : '落とした所の解説を読む') + '</button><button type="button" class="t-btn ghost" data-back>模試のページにもどる</button></div>' + R.rule;
      var s = R.show(t);
      R.on(s, '[data-back]', page); R.on(s, '[data-r]', function (b) { read(k, +b.dataset.r); }); R.on(s, '[data-b]', function (b) { window.KouzaRoom.open(b.dataset.b, 'もどる'); });
    }
    function weak(x) { var b = 0, d = -1; M.forEach(function (m, i) { var v = 1 - x.by[i] / top(m); if (v > d) { d = v; b = i; } }); return b; }
    /* 採点の後に、大問ごとの解説を読む */
    function read(k, i) {
      var h = hist(), x = h[k], jy = yet(i, x);
      window.KouzaEigo.play({ it: its[i], q: i + 1, name: '', pos: i + 1, all: M.length, show: R.show, ic: R.ic, I: R.I, LV: R.LV, day: R.day, naoshi: R.naoshi(i + 1), quit: function () { result(k); }, mark: function () {},
        rv: { a: x.A[i], sec: x.t[i], grade: jy && function () { count(x); ls(H, h); R.mark(i + 1, x.by[i] >= gp(M[i])); }, nx: i + 1 < M.length ? '大問 ' + M[i + 1].no + ' の解説へ' : '結果にもどる' }, next: function () { if (i + 1 < M.length) read(k, i + 1); else result(k); } });
    }
  }
  window.KouzaMoshi = { unit: unit };
})();
