/*
  有料講座の部屋：講座を買った人が、中で最後まで進める画面（家勉部 /app/ippan/ の中の s-room）。2026/12/22 作。
  流れ：講座のホーム（つづきから・単元の一覧）→ 単元（題ごとの問題・プリント）→ 1問ずつ解く（問題 → 答え合わせ → 解説 → 次へ）→ 単元の結果 → やり直し
        古典だけ、塾のオリジナルのイラスト古文単語300（カード・赤シートの一覧。絵・コアイメージ・解説・動画のその場面。順番は動画の番号どおり）
  進め方は、もとの「極めるパック」のシートと同じ：初回の○× を残す・×だった問題は、○になるまでやり直す（全部○で完成）
  買った講座はずっと見られる（塾長 2026/12/22。本入部をやめても・していなくても）
  中身（問題の絵・答え・PDF）はサーバー（netlify/lib/kouza-room.mjs）が、買った人にだけ期限つきのリンクで渡す。★このファイル（公開）に中身を書かない
  見本：?pv=room&c=sugaku1a&step=home|unit|play|ans|self|end|words|card（&open=1 で意味を開く）|list（見本の問題は、この画面のために作った物）
  色は var(--名前) だけ。この画面だけの形は kouza-room.css の .rm-。
*/
(function () {
  'use strict';
  var WORD = 100, STEP = 25;   // 古文単語帳は unit = 100、25語ずつ
  var KQ = 'ip_room_wait';     // 送れなかった結果（次に開いた時に送る）
  var X = function () { return window.IPB; };
  var pv = function () { return X().PV && !X().look; };            // 見本（中身も見本）
  var api = function (op, b) { return (X().look || X().api)(op, b); };   // look … スタッフの確認（?look=講座。中身は本物・記録は残らない）
  var S = null;                // いま開いている講座 { id, c, home, units: {番号: 中身}, words, back }
  var tok = 0;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(p, cls) { return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var I = {
    back: '<path d="M15 5l-7 7 7 7"/>', chev: '<path d="M9 6l6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', o: '<circle cx="12" cy="12" r="7.5"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/>', redo: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/>', card: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 9h6M9 13h4"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'
  };
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function num(n, u) { return '<b class="t-num">' + n + '</b><span>' + u + '</span>'; }
  function bar(a, b) { return '<span class="rm-bar" role="img" aria-label="' + b + '問のうち' + a + '問できた"><i style="width:' + pct(a, b) + '%"></i></span>'; }
  function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  /* ---------- 画面の入れもの ---------- */
  function el() {
    var s = document.getElementById('s-room');
    if (!s) { s = document.createElement('div'); s.className = 't-wrap ip-scr rm'; s.id = 's-room'; document.body.insertBefore(s, document.getElementById('tabbar')); }
    return s;
  }
  function show(html, cls) { var s = el(); tok++; s.className = 't-wrap ip-scr rm ' + (cls || '') + (s.classList.contains('on') ? ' on' : ''); s.innerHTML = html; X().go('room'); window.scrollTo(0, 0); return s; }
  function on(s, q, f) { s.querySelectorAll(q).forEach(function (b) { b.onclick = function (e) { f(b, e); }; }); }
  function top(label, title, right) { return '<div class="rm-top"><button type="button" class="rm-back" data-back aria-label="' + esc(label) + 'へもどる">' + ic(I.back) + '<span>' + esc(label) + '</span></button>' + (title ? '<span class="rm-top-t">' + esc(title) + '</span>' : '') + (right || '') + '</div>'; }
  var RULE = '<p class="rm-rule">問題・解説・プリントは、購入した方だけが使えます。複製・配布・転載・SNSへの投稿は禁止です。</p>';
  function wait(t) { show(top('もどる', '') + '<div class="rm-wait" role="status"><i></i><p>' + esc(t || '開いています') + '</p></div>'); on(el(), '[data-back]', leave); }
  function fail(e, again) {
    var code = e && (e.code || e.error || e.message), sk = code === 'bad_staff_key', nr = code === 'not_ready', np = code === 'not_paid';
    if (np && S) { var id = S.id; S = null; return window.Kouza.open(id); }
    var s = show(top('もどる', '') + '<div class="t-empty rm-empty"><img class="t-ou" src="/app/img/aad78bcbbc.webp" alt=""><b>' + (sk ? 'スタッフ用のリンクから開いてください' : nr ? 'この講座は、いま準備中です' : 'うまく開けませんでした') + '</b><p>' + (sk ? '塾長から届いたリンクを一度開くと、このスマホで見られるようになります' : nr ? 'お申込みは済んでいます。開いたら、公式LINEでお知らせします' : '通信を確かめて、もう一度開いてください') + '</p>' + (nr || sk ? '' : '<button type="button" class="t-btn" data-again>もう一度開く</button>') + '</div>');
    on(s, '[data-back]', leave); on(s, '[data-again]', function () { again(); });
  }
  function leave() { S = null; tok++; if (X().look) { location.href = '/app/ui/kakunin.html'; return; } window.Kouza.ctx.home(); }

  /* ---------- 結果を残す（送れない時はスマホに置いて、あとで送る） ---------- */
  function flush() {
    var w = ls(KQ) || []; if (X().PV || !w.length || flush.busy) return;
    flush.busy = true;
    api('room_save', w[0]).then(function () { var n = ls(KQ) || []; n.shift(); ls(KQ, n.length ? n : null); flush.busy = false; flush(); }, function (e) {
      flush.busy = false;
      if (e && /^(bad_|not_paid)/.test(String(e.code || e.error || e.message))) { var n = ls(KQ) || []; n.shift(); ls(KQ, n.length ? n : null); }   // 直しようのない物は捨てる
    });
  }
  function save(u, q, ok) {
    if (X().PV) return;   // 見本とスタッフの確認では残さない
    var w = ls(KQ) || []; w.push({ kouza: S.id, u: u, q: q, ok: ok }); ls(KQ, w.slice(-500)); flush();
  }
  function mark(u, q, ok) {   // 手元の数字もすぐ直す
    var my = S.units[u].my, m = my[q], h = S.home.units[u];
    if (!m) { my[q] = [ok ? 1 : 0, ok ? 1 : 0, ok ? 1 : 0]; h.a++; if (ok) { h.f++; h.d++; } }
    else { if (ok && !m[2]) h.d++; m[1] = ok ? 1 : 0; if (ok) m[2] = 1; }
    S.home.last = { u: u, q: q }; save(u, q, ok);
  }

  /* ---------- 講座のホーム ---------- */
  function sum(k) { return S.home.units.reduce(function (n, u) { return n + u[k]; }, 0); }
  function nextOf() {   // つぎにやる所：最後にやった単元の続き → 手をつけていない最初の単元
    var us = S.home.units, l = S.home.last;
    if (l && us[l.u] && us[l.u].a < us[l.u].n) return { u: l.u, kind: 'go' };
    for (var i = 0; i < us.length; i++) { var k = l ? (l.u + 1 + i) % us.length : i; if (us[k].a < us[k].n) return { u: k, kind: us[k].a ? 'go' : 'new' }; }
    for (i = 0; i < us.length; i++) if (us[i].d < us[i].n) return { u: i, kind: 'redo' };
    return null;
  }
  function drawHome() {
    var c = S.c, h = S.home, n = sum('n'), d = sum('d'), a = sum('a'), nx = nextOf(), ng = a - d, w = h.words;
    var t = top(X().look ? '確認ページ' : S.back || 'もどる', '') + (X().look ? '<p class="t-note rm-look">スタッフの確認用です。買った人と同じ画面で、解いた記録は残りません。</p>' : '') +
      '<section class="rm-hero"><div class="rm-hero-t"><div class="rm-hero-m"><h1>' + esc(c.name) + '</h1><p class="rm-hero-n">' + num(d, '問できた') + '<small>全部で ' + n + '問</small></p>' + bar(d, n) + '</div><img class="t-ou" src="' + (nx ? c.art : '/app/img/962a635b18.webp') + '" alt=""></div>';
    if (nx) {
      var u = h.units[nx.u];
      t += '<button type="button" class="rm-next" data-next><span class="rm-next-m"><small>' + (a ? nx.kind === 'redo' ? 'やり直し' : 'つづきから' : 'はじめの1問から') + '</small><strong>' + esc(u.t) + '</strong><span>' + (nx.kind === 'redo' ? 'あと ' + (u.a - u.d) + '問' : '問題 ' + (u.a + 1) + ' / ' + u.n) + '</span></span><span class="rm-next-go">' + ic(I.chev) + '</span></button>';
    } else t += '<p class="rm-allp"><b>全部できました</b>この講座の問題が、全部できるようになりました</p>';
    t += '</section>';
    if (ng > 0 && nx && nx.kind !== 'redo') t += '<button type="button" class="t-btn ghost rm-redo" data-redo>' + ic(I.redo) + '<span>まちがえた ' + ng + '問をやり直す</span></button>';
    if (w) t += '<h2 class="t-sec"><span>単語</span></h2><div class="t-list"><button type="button" class="t-row rm-u" data-words><div class="t-main"><div class="t-title">イラスト古文単語</div><div class="rm-u-s">' + bar(w.d, w.n) + '<span class="t-nw"><span class="t-num">' + w.d + '</span> / ' + w.n + '語おぼえた</span></div></div><div class="t-end">' + ic(I.chev) + '</div></button></div>';
    var part = null;
    h.units.forEach(function (u, i) {
      if (u.part !== part) { t += (part === null ? '' : '</div>') + '<h2 class="t-sec"><span>' + esc(u.part || '単元') + '</span></h2><div class="t-list">'; part = u.part; }
      var fin = u.d === u.n;
      t += '<button type="button" class="t-row rm-u' + (fin ? ' fin' : '') + '" data-u="' + i + '"><div class="t-main"><div class="t-title">' + esc(u.t) + '</div><div class="rm-u-s">' + bar(u.d, u.n) + '<span class="t-nw"><span class="t-num">' + u.d + '</span> / ' + u.n + '問</span></div></div><div class="t-end">' + (fin ? '<span class="rm-fin">' + ic(I.check) + '完成</span>' : ic(I.chev)) + '</div></button>';
    });
    t += '</div><details class="rm-how"><summary>この講座の進め方' + ic(I.chev) + '</summary><ol><li><b>1問ずつ解く</b><span>紙に書いて考えてから、答えを入れます</span></li><li><b>解説を読む</b><span>合っていた問題も、考え方を確かめます</span></li><li><b>×だけやり直す</b><span>全部の問題が○になったら、単元が「完成」です</span></li></ol></details>' +
      '<p class="rm-keep">この講座は、これからもずっと見られます。</p>' + RULE;
    var s = show(t);
    on(s, '[data-back]', leave);
    on(s, '[data-next]', function () { if (nx.kind === 'redo') redo(nx.u); else openUnit(nx.u, 'go'); });
    on(s, '[data-redo]', function () { for (var i = 0; i < h.units.length; i++) if (h.units[i].a > h.units[i].d) return redo(i); });
    on(s, '[data-u]', function (b) { openUnit(+b.dataset.u); });
    on(s, '[data-words]', openWords);
  }

  /* ---------- 単元 ---------- */
  function loadUnit(u) {
    if (S.units[u] && Date.now() - S.units[u].at < 5 * 3600e3) return Promise.resolve(S.units[u]);   // 絵のリンクは6時間で切れる
    var p = pv() ? Promise.resolve(sampleUnit(u)) : api('room_unit', { kouza: S.id, u: u }).then(function (r) { return r.unit; });
    return p.then(function (v) { v.at = Date.now(); (ls(KQ) || []).forEach(function (w) { if (w.kouza === S.id && w.u === u && !v.my[w.q]) v.my[w.q] = [+w.ok, +w.ok, +w.ok]; }); S.units[u] = v; return v; });
  }
  function openUnit(u, go) {
    var t; wait(); t = tok;
    return loadUnit(u).then(function (v) {
      if (t !== tok) return;
      if (go === 'go') { for (var q = 1; q <= v.items.length; q++) if (!v.my[q]) return play(u, all(v), q - 1); }
      drawUnit(u);
    }).catch(function (e) { if (t === tok) fail(e, function () { openUnit(u, go); }); });
  }
  function all(v) { return v.items.map(function (_, i) { return i + 1; }); }
  function wrong(v) { return all(v).filter(function (q) { return v.my[q] && !v.my[q][2]; }); }
  function redo(u) { var t; wait(); t = tok; loadUnit(u).then(function (v) { if (t !== tok) return; var w = wrong(v); if (w.length) play(u, w, 0, true); else drawUnit(u); }).catch(function (e) { if (t === tok) fail(e, function () { redo(u); }); }); }
  function stat(q, m) { return !m ? ['', 'まだ'] : m[2] ? (m[0] ? ['o', '初回で○'] : ['d', 'やり直して○']) : ['x', '×']; }
  function drawUnit(u) {
    var v = S.units[u], n = v.items.length, k = all(v), a = k.filter(function (q) { return v.my[q]; }).length, f = k.filter(function (q) { return v.my[q] && v.my[q][0]; }).length, d = k.filter(function (q) { return v.my[q] && v.my[q][2]; }).length, w = wrong(v);
    var t = top(S.c.name, '') + '<header class="rm-uh"><p>' + esc(v.part || S.c.name) + '</p><h1>' + esc(v.t) + '</h1></header>' +
      '<dl class="rm-facts"><div><dt>できた</dt><dd>' + num(d, '/ ' + n + '問') + '</dd></div><div><dt>初回の正答率</dt><dd>' + (a ? num(pct(f, a), '%') : '<span class="none">まだ</span>') + '</dd></div><div><dt>やり直し</dt><dd>' + num(w.length, '問') + '</dd></div></dl>';
    t += '<div class="rm-cta">' + (a < n ? '<button type="button" class="t-btn" data-go>' + (a ? 'つづきから（問題 ' + k.filter(function (q) { return !v.my[q]; })[0] + '）' : 'はじめの1問から') + '</button>' : '') +
      (w.length ? '<button type="button" class="t-btn' + (a < n ? ' ghost' : '') + '" data-redo>' + ic(I.redo) + '<span>×の ' + w.length + '問をやり直す</span></button>' : a >= n ? '<div class="rm-all sm"><img class="t-ou" src="/app/img/962a635b18.webp" alt=""><div><b>この単元は完成です</b><span>テストの前に、もう一度解いてみましょう</span></div></div>' : '') + '</div>';
    t += '<h2 class="t-sec"><span>問題</span></h2><div class="rm-topics">';
    var i = 0;
    while (i < n) {
      var j = i; while (j < n && v.items[j].t === v.items[i].t) j++;
      t += '<div class="rm-topic"><p>' + esc(v.items[i].t || '問題') + '</p><div class="rm-nums">';
      for (; i < j; i++) { var st = stat(i + 1, v.my[i + 1]); t += '<button type="button" class="rm-q ' + st[0] + '" data-q="' + (i + 1) + '" aria-label="問題' + (i + 1) + '（' + st[1] + '）"><b class="t-num">' + (i + 1) + '</b>' + (st[0] ? ic(st[0] === 'x' ? I.x : I.check) : '') + '</button>'; }
      t += '</div></div>';
    }
    t += '</div><p class="rm-legend"><span class="o">' + ic(I.check) + 'できた</span><span class="d">' + ic(I.check) + 'やり直してできた</span><span class="x">' + ic(I.x) + 'やり直し</span></p>';
    t += '<h2 class="t-sec"><span>印刷して解く</span></h2><div class="rm-pdf"><button type="button" data-pdf="q">' + ic(I.doc) + '<span>問題<small>PDF</small></span></button><button type="button" data-pdf="a">' + ic(I.doc) + '<span>解答・解説<small>PDF</small></span></button></div>' + RULE;
    var s = show(t);
    on(s, '[data-back]', drawHome);
    on(s, '[data-go]', function () { play(u, k, k.filter(function (q) { return !v.my[q]; })[0] - 1); });
    on(s, '[data-redo]', function () { play(u, w, 0, true); });
    on(s, '[data-q]', function (b) { play(u, k, +b.dataset.q - 1); });
    on(s, '[data-pdf]', function (b) { pdf(b, u, b.dataset.pdf); });
  }
  function pdf(b, u, kind) {
    if (pv()) return X().toast('見本では、プリントは開きません');
    var win = window.open('', '_blank');   // 押した時に開いておく（あとからだと止められる）
    b.disabled = true;
    api('room_pdf', { kouza: S.id, u: u, kind: kind }).then(function (r) { b.disabled = false; if (win) win.location.href = r.pdf.url; else location.href = r.pdf.url; }).catch(function () { b.disabled = false; if (win) win.close(); X().toast('開けませんでした。もう一度押してください'); });
  }

  /* ---------- 1問ずつ解く ----------
     qs … 解く問題の番号の並び、i … 何番目、rd … やり直しか */
  function paper(x, alt) { return '<img class="rm-img" src="' + esc(x[0]) + '" width="340" height="' + x[1] + '" alt="' + esc(alt) + '">'; }
  function play(u, qs, i, rd, log) {
    var v = S.units[u], q = qs[i], it = v.items[q - 1], bs = it.b || [], ans = {}, done = false; log = log || [];
    var auto = bs.length > 0 && bs.every(function (b) { return b.c || b.n; });
    var nx = qs[i + 1] && v.items[qs[i + 1] - 1]; [it.x, nx && nx.q].forEach(function (x) { if (x) { var pre = new Image(); pre.src = x[0]; } });   // 解説と次の問題を先に読んでおく（押した時に待たせない）
    var h = '<div class="rm-ptop"><button type="button" class="rm-x" data-quit aria-label="やめて単元にもどる">' + ic(I.x) + '</button><span class="rm-pbar"><i style="width:' + ((i + 1) / qs.length * 100) + '%"></i></span><span class="rm-pn t-num">' + (i + 1) + ' / ' + qs.length + '</span></div>' +
      '<div class="rm-qh"><h1><b>問題 <span class="t-num">' + q + '</span></b><span>' + esc(it.t) + '</span></h1>' + (it.lv ? '<span class="t-badge">' + esc(it.lv) + '</span>' : '') + '</div>' +
      '<div class="rm-paper">' + paper(it.q, it.alt) + '</div>';
    h += '<section class="rm-ans' + (bs.length > 1 && bs.every(function (b) { return b.n && !b.c; }) ? ' two' : '') + '" aria-label="答えを入れる">';
    if (auto || bs.some(function (b) { return b.c || b.n; })) h += bs.map(function (b, k) {
      var multi = b.v.indexOf(',') > 0;
      if (b.c) { var o = ''; for (var z = 1; z <= b.c; z++) o += '<button type="button" class="rm-c" data-k="' + k + '" data-v="' + z + '" aria-pressed="false"><span class="t-num">' + z + '</span></button>'; return '<div class="rm-a" data-row="' + k + '"><span class="rm-k">' + esc(b.k) + '</span><div class="rm-cs">' + o + (multi ? '<small>あてはまる物を全部</small>' : '') + '</div></div>'; }
      if (b.n) return '<div class="rm-a" data-row="' + k + '"><label class="rm-k" for="rmA' + k + '">' + esc(b.k) + '</label><input class="t-input rm-in t-num" id="rmA' + k + '" data-in="' + k + '" inputmode="' + (/[-]/.test(b.v) ? 'text' : 'decimal') + '" autocomplete="off" placeholder="数字" maxlength="12"></div>';
      return '<div class="rm-a" data-row="' + k + '"><span class="rm-k">' + esc(b.k) + '</span><span class="rm-own">紙に書いて、あとで見くらべます</span></div>';
    }).join('');
    else h += '<p class="rm-write">紙に答えを書いてから、答え合わせをします</p>';
    h += '</section><div class="rm-res" id="rmRes" aria-live="polite"></div><div class="rm-foot"><div class="rm-foot-in" id="rmFoot"></div></div>';
    var s = show(h, 'rm-play'), foot = s.querySelector('#rmFoot'), res = s.querySelector('#rmRes');
    on(s, '[data-quit]', function () { drawUnit(u); });
    function filled() { return auto && bs.every(function (b, k) { return ans[k] && ans[k].length; }); }
    function drawFoot() {
      foot.innerHTML = auto ? '<button type="button" class="t-btn ghost rm-see" data-see>わからない</button><button type="button" class="t-btn" data-chk' + (filled() ? '' : ' disabled') + '>答え合わせ</button>' : '<button type="button" class="t-btn" data-see>答え合わせ</button>';
      on(foot, '[data-chk]', function () { check(false); }); on(foot, '[data-see]', function () { check(auto); });
    }
    on(s, '.rm-c', function (b) {
      if (done) return; var k = b.dataset.k, z = b.dataset.v, a = ans[k] || [];
      if (bs[k].v.indexOf(',') > 0) a = a.indexOf(z) >= 0 ? a.filter(function (y) { return y !== z; }) : a.concat(z); else a = [z];
      ans[k] = a; s.querySelectorAll('.rm-c[data-k="' + k + '"]').forEach(function (y) { y.setAttribute('aria-pressed', String(a.indexOf(y.dataset.v) >= 0)); }); drawFoot();
    });
    s.querySelectorAll('[data-in]').forEach(function (n) { n.oninput = function () { var t = n.value.trim(); ans[n.dataset.in] = t ? [t] : []; drawFoot(); }; });
    function norm(t) { return String(t).replace(/[０-９．－]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/[ー−―]/g, '-').replace(/\s/g, ''); }
    function hit(b, a) { if (b.c) return b.v.split(',').slice().sort().join() === (a || []).slice().sort().join(); return norm((a || [''])[0]) === norm(b.v); }
    function check(gave) {   // gave … 「わからない」で答えを見た（×）
      if (done) return; done = true;
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      s.querySelectorAll('.rm-c, .rm-in').forEach(function (n) { n.disabled = true; });
      var ok = auto && !gave && bs.every(function (b, k) { return hit(b, ans[k]); });
      bs.forEach(function (b, k) {
        var row = s.querySelector('[data-row="' + k + '"]'); if (!row) return;
        var good = (b.c || b.n) && ans[k] && ans[k].length ? hit(b, ans[k]) : null, r = document.createElement('span');
        row.classList.add(good === null ? 'n' : good ? 'o' : 'x');
        if (b.c) { var vs = b.v.split(','); row.querySelectorAll('.rm-c').forEach(function (y) { if (vs.indexOf(y.dataset.v) >= 0) y.classList.add('ok'); }); }
        r.className = 'rm-r'; r.innerHTML = good === true ? ic(I.o) : (good === false ? ic(I.x) : '') + '<span>正解 <b>' + esc(b.v.replace(/,/g, '・')) + '</b></span>'; row.appendChild(r);
        var own = row.querySelector('.rm-own'); if (own) own.remove();
      });
      var t = '';
      if (auto && !gave) t += '<div class="rm-judge ' + (ok ? 'o' : 'x') + '">' + ic(ok ? I.o : I.x) + '<div><b>' + (ok ? '正解' : 'おしい') + '</b><span>' + (ok ? (v.my[q] && !v.my[q][2] ? 'できるようになりました' : '考え方も、解説で確かめましょう') : '解説を読んで、あとでもう一度解きます') + '</span></div></div>';
      if (it.a) t += '<h2 class="rm-h">正解</h2><div class="rm-paper">' + paper(it.a, '正解') + '</div>';
      if (!bs.some(function (b) { return b.c || b.n; }) && bs.length) t += '<h2 class="rm-h">正解</h2><dl class="rm-key">' + bs.map(function (b) { return '<div><dt>' + esc(b.k) + '</dt><dd>' + esc(b.v) + '</dd></div>'; }).join('') + '</dl>';
      if (it.x) t += '<h2 class="rm-h">解説</h2><div class="rm-paper">' + paper(it.x, '解説') + '</div>';
      res.innerHTML = t;
      function fin(r) {
        log.push([q, r]); mark(u, q, r);
        foot.innerHTML = '<button type="button" class="t-btn" data-nx>' + (i + 1 < qs.length ? '次の問題へ' : '結果を見る') + '</button>';
        on(foot, '[data-nx]', function () { if (i + 1 < qs.length) play(u, qs, i + 1, rd, log); else end(u, log, rd); });
      }
      if (auto) fin(ok);
      else {
        foot.innerHTML = '<p class="rm-selfq">自分の答えは、合っていましたか？</p><button type="button" class="t-btn rm-no" data-s="0">' + ic(I.x) + '<span>できなかった</span></button><button type="button" class="t-btn rm-yes" data-s="1">' + ic(I.o) + '<span>できた</span></button>';
        foot.classList.add('self'); on(foot, '[data-s]', function (b) { foot.classList.remove('self'); fin(b.dataset.s === '1'); });
      }
      var y = (auto && !gave ? res : s.querySelector('.rm-ans')).getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top: Math.max(0, y), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    drawFoot();
  }

  /* ---------- 終わり（結果） ---------- */
  function end(u, log, rd) {
    var v = S.units[u], ok = log.filter(function (x) { return x[1]; }).length, w = wrong(v), h = S.home.units[u], fin = h.d === h.n, us = S.home.units, nu = -1;
    for (var k = 1; k < us.length; k++) if (us[(u + k) % us.length].a < us[(u + k) % us.length].n) { nu = (u + k) % us.length; break; }
    var t = top(S.c.name, '') + '<section class="rm-end"><img class="t-ou" src="' + (fin ? '/app/img/962a635b18.webp' : S.c.art) + '" alt=""><p>' + esc(v.t) + '</p><h1>' + (fin ? '単元が完成しました' : rd ? 'やり直し、おつかれさまでした' : 'ここまで、おつかれさまでした') + '</h1></section>' +
      '<dl class="rm-facts"><div><dt>今回できた</dt><dd>' + num(ok, '/ ' + log.length + '問') + '</dd></div><div><dt>初回の正答率</dt><dd>' + num(pct(h.f, h.a), '%') + '</dd></div><div><dt>やり直し</dt><dd>' + num(w.length, '問') + '</dd></div></dl><div class="rm-cta">';
    if (w.length) t += '<button type="button" class="t-btn" data-redo>' + ic(I.redo) + '<span>×の ' + w.length + '問をやり直す</span></button>';
    if (nu >= 0) t += '<button type="button" class="t-btn' + (w.length ? ' ghost' : '') + '" data-nu><span>次の単元：' + esc(us[nu].t) + '</span></button>';
    t += '<button type="button" class="t-btn ' + (w.length || nu >= 0 ? 'line' : '') + '" data-unit>この単元にもどる</button></div>';
    var s = show(t);
    on(s, '[data-back]', drawHome); on(s, '[data-unit]', function () { drawUnit(u); });
    on(s, '[data-redo]', function () { play(u, w, 0, true); }); on(s, '[data-nu]', function () { openUnit(nu, us[nu].a ? 'go' : ''); });
  }

  /* ---------- 古文単語帳 ---------- */
  function openWords() {
    if (S.words) return drawWords();
    var t; wait(); t = tok;
    (pv() ? Promise.resolve({ words: sampleWords() }) : api('room_words', { kouza: S.id })).then(function (r) { if (t !== tok) return; S.words = r.words; drawWords(); }).catch(function (e) { if (t === tok) fail(e, openWords); });
  }
  function drawWords() {
    var L = S.words.list, my = S.words.my, n = L.length, d = L.filter(function (w) { return my[w[0]] === 1; }).length, ng = L.filter(function (w) { return my[w[0]] === 0; });
    var t = top(S.c.name, '') + '<header class="rm-uh"><p>古文</p><h1>イラスト古文単語' + n + '</h1></header><dl class="rm-facts two"><div><dt>おぼえた</dt><dd>' + num(d, '/ ' + n + '語') + '</dd></div><div><dt>まだの単語</dt><dd>' + num(ng.length, '語') + '</dd></div></dl>';
    t += '<p class="rm-lead">訳を丸暗記せず、絵と「コアイメージ」で覚えます。</p>';
    if (ng.length) t += '<div class="rm-cta"><button type="button" class="t-btn" data-ng>' + ic(I.redo) + '<span>まだの ' + ng.length + '語をやり直す</span></button></div>';
    t += '<h2 class="t-sec"><span>' + STEP + '語ずつ進める</span></h2><div class="t-list">';
    for (var a = 0; a < n; a += STEP) {
      var g = L.slice(a, a + STEP), k = g.filter(function (w) { return my[w[0]] === 1; }).length;
      t += '<div class="t-row rm-w"><div class="t-main"><div class="t-title t-num">' + (a + 1) + '〜' + (a + g.length) + '</div><div class="rm-u-s">' + bar(k, g.length) + '<span class="t-nw"><span class="t-num">' + k + '</span> / ' + g.length + '語</span></div></div><div class="t-end"><button type="button" class="rm-mini" data-list="' + a + '">' + ic(I.list) + '<span>一覧</span></button><button type="button" class="rm-mini on" data-card="' + a + '">' + ic(I.card) + '<span>カード</span></button></div></div>';
    }
    t += '</div><h2 class="t-sec"><span>印刷して使う</span></h2><div class="rm-pdf one"><button type="button" data-pdf="w">' + ic(I.doc) + '<span>古文単語の一覧<small>PDF</small></span></button></div>' + RULE;
    var s = show(t);
    on(s, '[data-back]', function () { S.home.words.d = d; drawHome(); });
    on(s, '[data-ng]', function () { card(ng, 0, []); });
    on(s, '[data-card]', function (b) { card(L.slice(+b.dataset.card, +b.dataset.card + STEP), 0, []); });
    on(s, '[data-list]', function (b) { list(+b.dataset.list); });
    on(s, '[data-pdf]', function (b) { pdf(b, 0, 'w'); });
  }
  /* 絵のリンク：これから使う20語の分だけもらう（重くしない） */
  function pics(g, i) {
    var W = S.words; if (!W.wimg) return Promise.resolve(); W.img = W.img || {};
    var ns = g.slice(i, i + 20).map(function (w) { return w[0]; }).filter(function (n) { return !W.img[n]; });
    if (!ns.length || (i % 10 && W.img[g[i][0]])) return Promise.resolve();
    return api('room_words', { kouza: S.id, ns: ns }).then(function (r) { for (var k in r.words.img) W.img[k] = r.words.img[k]; }).catch(function () {});
  }
  function pic(w) { var u = S.words.img && S.words.img[w[0]]; return u ? '<img class="rm-wpic" src="' + esc(u) + '" width="480" height="480" alt="' + esc(w[1] + 'のイラスト：' + w[4]) + '">' : ''; }
  function means(w) { return '<ol class="rm-mean' + (w[3].length > 1 ? '' : ' one') + '">' + w[3].map(function (m) { return '<li><span>' + esc(m) + '</span></li>'; }).join('') + '</ol>'; }
  function more(w) {
    var v = S.words.video, t = v ? '<a class="rm-vid" href="https://youtu.be/' + esc(v) + '?t=' + (w[6] || 0) + '" target="_blank" rel="noopener">' + ic('<path d="M8 5.5v13l11-6.5z"/>') + '<span>この単語の解説動画を見る</span></a>' : '';
    return (w[5].length ? '<details class="rm-more"><summary>くわしい解説' + ic(I.chev) + '</summary><div>' + w[5].map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div></details>' : '') + t;
  }
  function card(g, i, log) {
    var w = g[i], t = '<div class="rm-ptop"><button type="button" class="rm-x" data-quit aria-label="やめて単語帳にもどる">' + ic(I.x) + '</button><span class="rm-pbar"><i style="width:' + ((i + 1) / g.length * 100) + '%"></i></span><span class="rm-pn t-num">' + (i + 1) + ' / ' + g.length + '</span></div>' +
      '<div class="rm-card"><button type="button" class="rm-card-w" data-open><span class="rm-card-n t-num">' + w[0] + '</span><b>' + esc(w[1]) + '</b>' + (w[2] ? '<small>' + esc(w[2]) + '</small>' : '') + '<em>意味を思い出してから、押します</em></button><div class="rm-card-a"><div data-pic></div><p class="rm-core"><small>コアイメージ</small><strong>' + esc(w[4]) + '</strong></p>' + means(w) + more(w) + '</div></div><div class="rm-foot"><div class="rm-foot-in" id="rmFoot"><button type="button" class="t-btn" data-open>意味を見る</button></div></div>';
    var s = show(t, 'rm-play'), foot = s.querySelector('#rmFoot');
    on(s, '[data-quit]', drawWords);
    var my = tok, ready = pics(g, i).then(function () { if (my !== tok) return; [g[i], g[i + 1]].forEach(function (x) { if (x && S.words.img && S.words.img[x[0]]) { var im = new Image(); im.src = S.words.img[x[0]]; } }); });
    function open() {
      ready.then(function () { if (my === tok) s.querySelector('[data-pic]').innerHTML = pic(w); });
      s.querySelector('.rm-card').classList.add('open');
      foot.innerHTML = '<button type="button" class="t-btn rm-no" data-s="0"><span>まだ</span></button><button type="button" class="t-btn rm-yes" data-s="1"><span>おぼえた</span></button>';
      on(foot, '[data-s]', function (b) {
        var ok = b.dataset.s === '1'; S.words.my[w[0]] = ok ? 1 : 0; save(WORD, w[0], ok); log.push([w, ok]);
        if (i + 1 < g.length) card(g, i + 1, log); else cardEnd(log);
      });
    }
    on(s, '[data-open]', open);
  }
  function cardEnd(log) {
    var ok = log.filter(function (x) { return x[1]; }).length, ng = log.filter(function (x) { return !x[1]; }).map(function (x) { return x[0]; });
    var s = show(top('単語帳', '') + '<section class="rm-end"><img class="t-ou" src="' + (ng.length ? S.c.art : '/app/img/962a635b18.webp') + '" alt=""><p>古文単語帳</p><h1>' + (ng.length ? 'ここまで、おつかれさまでした' : '全部おぼえていました') + '</h1></section><dl class="rm-facts two"><div><dt>おぼえた</dt><dd>' + num(ok, '/ ' + log.length + '語') + '</dd></div><div><dt>まだの単語</dt><dd>' + num(ng.length, '語') + '</dd></div></dl><div class="rm-cta">' + (ng.length ? '<button type="button" class="t-btn" data-ng>' + ic(I.redo) + '<span>まだの ' + ng.length + '語をもう一度</span></button>' : '') + '<button type="button" class="t-btn ' + (ng.length ? 'ghost' : '') + '" data-w>単語帳にもどる</button></div>');
    on(s, '[data-back]', drawWords); on(s, '[data-w]', drawWords); on(s, '[data-ng]', function () { card(ng, 0, []); });
  }
  function list(a) {   // 赤シートの一覧（押した語だけ、意味・コアイメージ・絵が見える）
    var g = S.words.list.slice(a, a + STEP), hide;
    var s = show(top('単語帳', '') + '<header class="rm-uh"><p>イラスト古文単語</p><h1 class="t-num">' + (a + 1) + '〜' + (a + g.length) + '</h1></header><div class="rm-sheet"><span>赤シート<small>隠れている語を押すと見えます</small></span><label class="t-switch"><input type="checkbox" checked aria-label="赤シート" data-sh><span></span></label></div><ol class="rm-wl hide">' + g.map(function (w, i) {
      return '<li data-i="' + i + '"><span class="t-num">' + w[0] + '</span><div><button type="button" class="rm-wt"><b>' + esc(w[1]) + '</b>' + (w[2] ? '<small>' + esc(w[2]) + '</small>' : '') + '</button><div class="rm-red">' + means(w) + '</div><p class="rm-wc">' + esc(w[4]) + '</p><div class="rm-wx"></div></div></li>'; }).join('') + '</ol><div class="rm-cta"><button type="button" class="t-btn" data-card>' + ic(I.card) + '<span>この ' + g.length + '語をカードで確かめる</span></button></div>' + RULE);
    var my = tok;
    on(s, '[data-back]', drawWords); on(s, '[data-card]', function () { card(g, 0, []); });
    on(s, '[data-sh]', function (b) { hide = b.checked; s.querySelector('.rm-wl').classList.toggle('hide', hide); s.querySelectorAll('.rm-wl .see').forEach(function (n) { n.classList.remove('see'); }); });
    s.querySelectorAll('.rm-wl li').forEach(function (li) { li.querySelectorAll('.rm-wt, .rm-red').forEach(function (n) { n.onclick = function () {
      var w = g[+li.dataset.i], x = li.querySelector('.rm-wx'); li.classList.toggle('see');
      if (li.classList.contains('see') && !x.innerHTML) { x.innerHTML = more(w); pics(g, +li.dataset.i).then(function () { if (my === tok) x.insertAdjacentHTML('afterbegin', pic(w)); }); }
    }; }); });
  }

  /* ---------- 見本（?pv=room）：この画面のために作った問題。講座の中身ではない ---------- */
  function svg(lines, h) { return ['data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="340" height="' + h + '" font-family="serif" font-size="15">' + lines.map(function (t, i) { return '<text x="0" y="' + (20 + i * 28) + '">' + t + '</text>'; }).join('') + '</svg>'), h]; }
  function sampleUnit(u) {   // window.KouzaDemo … 紹介ページの画面写真を撮る道具（scripts/kouza-room/shots.mjs）が入れる見本問題
    var D = window.KouzaDemo;
    var q = svg(['次の空欄に当てはまる値を答えよ。', '(1) 3 + 4 = [ ア ]', '(2) 12 − 5 = [ イ ]'], 90), c = svg(['次のうち、偶数を選べ。[ ア ]', '① 3', '② 8', '③ 11', '④ 15'], 150), x = svg(['たし算と引き算の見本です。', '(1) 3 に 4 をたすと 7', '(2) 12 から 5 をひくと 7'], 90), n = S.home.units[u].n, L = [], my = {};
    for (var i = 0; i < n; i++) L.push({ t: ['計算のきほん', '式の見方', '文章の問題'][Math.floor(i / 5) % 3], lv: i % 5 === 4 ? '応用' : '基礎', q: i % 2 ? c : q, x: x, b: i % 2 ? [{ k: 'ア', v: '2', c: 4 }] : [{ k: 'ア', v: '7', n: 1 }, { k: 'イ', v: '7', n: 1 }], alt: '見本の問題' });
    if (n > 2) L[2].b = [{ k: 'ア', v: '見本の答え' }, { k: 'イ', v: '7' }];
    if (D) { L.forEach(function (x, k) { x.t = D.ts[Math.floor(k / 5) % D.ts.length]; }); L[Math.min(9, n - 1)] = D.item; }
    for (i = 1; i <= S.home.units[u].a; i++) my[i] = i % 4 === 0 ? [0, 0, 0] : i % 7 === 0 ? [0, 1, 1] : [1, 1, 1];
    return { t: S.home.units[u].t, part: S.home.units[u].part, items: L, my: my };
  }
  function sampleWords() { var L = [], my = {}, img = {}; for (var i = 1; i <= 60; i++) { L.push([i, ['みほん', 'たんごのれい', 'ながいたんごのみほん'][i % 3], i % 2 ? '見本' : '', i % 3 ? ['見本の意味', '二つ目の見本の意味', '三つ目'] : ['見本の意味'], '見本のコアイメージ', ['見本の解説です。単語のおぼえ方が、ここに出ます。', 'つづきの段落。'], 200]); if (i < 30) my[i] = i % 6 ? 1 : 0; img[i] = '/app/img/5a594d48d9.webp'; } return { list: L, my: my, img: img, wimg: true, video: 'x' }; }
  function sampleHome(id) {
    var c = window.Kouza.find(id), z = X().params.get('zero') === '1', us = (c.units || [['', [['見本の単元', 12]]]]), out = [];
    us.forEach(function (g) { g[1].forEach(function (u) { out.push({ part: g[0], t: u[0], n: u[1], a: 0, f: 0, d: 0 }); }); });
    var at = window.KouzaDemo ? window.KouzaDemo.u : 1;
    if (!z) out.forEach(function (u, i) { if (i < at) { u.a = u.f = u.d = u.n; } else if (i === at) { u.a = Math.min(u.n - 1, 9); u.d = u.a - Math.floor(u.a / 4); u.f = u.d - Math.floor(u.a / 7); } });
    return { id: id, units: out, last: z ? null : { u: Math.min(at, out.length - 1), q: 9 }, words: id === 'kobun' ? { n: window.KouzaDemo ? 300 : 60, a: z ? 0 : 29, d: z ? 0 : 25 } : null };
  }
  function pvStep(step) {
    var D = window.KouzaDemo, u = Math.min(D ? D.u : 1, S.home.units.length - 1);
    if (step === 'home') return drawHome();
    if (step === 'words' || step === 'card' || step === 'list') { S.words = sampleWords(); if (step === 'words') return drawWords(); if (step === 'list') { list(0); el().querySelector('.rm-wl li:nth-child(2) .rm-wt').click(); return; } card(S.words.list.slice(0, 25), 3, []); if (X().params.get('open') === '1') el().querySelector('.rm-card-w').click(); return; }
    S.units[u] = sampleUnit(u);
    if (step === 'unit') return drawUnit(u);
    if (step === 'end') return end(u, [[1, true], [2, true], [3, false], [4, true]]);
    play(u, all(S.units[u]), D ? Math.min(9, S.units[u].items.length - 1) : step === 'self' ? 2 : step === 'ans' ? 1 : 0);
    if (step === 'ans') { el().querySelector('.rm-c[data-v="3"]').click(); el().querySelector('[data-chk]').click(); }
    if (step === 'self') el().querySelector('[data-see]').click();
  }

  /* ---------- 外から使う所 ---------- */
  window.KouzaRoom = {
    open: function (id, back) {   // 講座の部屋を開く（id … sugaku1a など）
      var c = window.Kouza && window.Kouza.find(id); if (!c || !c.room) return false;
      S = { id: id, c: c, units: {}, home: null, words: null, back: back || (window.Kouza.ctx.homeLabel && window.Kouza.ctx.homeLabel() ? 'もどる' : 'ホーム') };
      if (pv()) { S.home = sampleHome(id); pvStep(X().params.get('step') || 'home'); return true; }
      var t; wait(); t = tok; flush();
      api('room', { kouza: id }).then(function (r) { if (t !== tok) return; S.home = r.room; drawHome(); }).catch(function (e) { if (t === tok) fail(e, function () { window.KouzaRoom.open(id, back); }); });
      return true;
    }
  };
})();
