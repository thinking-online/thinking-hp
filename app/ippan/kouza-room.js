/*
  有料講座の部屋：講座を買った人が、中で最後まで進める画面（家勉部 /app/ippan/ の中の s-room）。2026/12/22 作。
  流れ：講座のホーム（つづきから・単元の一覧）→ 単元（題ごとの問題・プリント）→ 1問ずつ解く（問題 → 答え合わせ → 解説 → 次へ）→ 単元の結果 → やり直し
        古典だけ、塾のオリジナルのイラスト古文単語300（カード・赤シートの一覧。絵・コアイメージ・解説・動画のその場面。順番は動画の番号どおり）
  進め方は、もとの「極めるパック」のシートと同じ：初回の○× を残す・×だった問題は、○になるまでやり直す（全部○で完成）
  進み具合（塾長 2026/12/22：英単語帳と同じ感じで、完成度がパッとわかるように）：完成度％ → 階段（できた・3日後も・1週間後も・1か月後も）→ 単元の地図 → 記録。
    記録1つ＝[初回, いま, 段 0〜4, つぎに解き直す日]。段の決まりは upd()＝サーバーの kouza_answer（0069_kouza_steps.sql）と同じ。形は tango.css の .tg- をそのまま使う
  スタッフの確認（?look=）：買った人と同じ動き。記録はその端末の中だけに残る（lookKeep）。見本の進み具合にも切りかえられる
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
  var api = function (op, b) { return (X().look || X().api)(op, b); };   // look … スタッフの確認（?look=講座。中身は本物・記録はその端末の中だけ）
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
  function show(html, cls, gid) {   // gid … 学部のホーム（gakubu.js）
    var s = el(); tok++; s.className = 't-wrap ip-scr rm ' + (cls || '') + (s.classList.contains('on') ? ' on' : ''); if (window.Gakubu) Gakubu.skin(s, gid || (S && S.id)); s.innerHTML = html; X().go('room'); window.scrollTo(0, 0); return s; }
  function on(s, q, f) { s.querySelectorAll(q).forEach(function (b) { b.onclick = function (e) { f(b, e); }; }); }
  function top(label, title, right) { return '<div class="rm-top"><button type="button" class="rm-back" data-back aria-label="' + esc(label) + 'へもどる">' + ic(I.back) + '<span>' + esc(label) + '</span></button>' + (title ? '<span class="rm-top-t">' + esc(title) + '</span>' : '') + (right || '') + '</div>'; }
  var RULE = '<p class="rm-rule">問題・解説・プリントは、' + (window.Juku && Juku.on ? '塾生' : '購入した方') + 'だけが使えます。複製・配布・転載・SNSへの投稿は禁止です。</p>';
  function wait(t) { show(top('もどる', '') + '<div class="rm-wait" role="status"><i></i><p>' + esc(t || '開いています') + '</p></div>'); on(el(), '[data-back]', leave); }
  function fail(e, again) {
    var code = e && (e.code || e.error || e.message), sk = code === 'bad_staff_key', nr = code === 'not_ready', np = code === 'not_paid';
    if (np && S) { var id = S.id; S = null; return window.Kouza.open(id); }
    var s = show(top('もどる', '') + '<div class="t-empty rm-empty"><img class="t-ou" src="/app/img/aad78bcbbc.webp" alt=""><b>' + (sk ? 'スタッフ用のリンクから開いてください' : nr ? 'この講座は、いま準備中です' : 'うまく開けませんでした') + '</b><p>' + (sk ? '塾長から届いたリンクを一度開くと、このスマホで見られるようになります' : nr ? 'お申込みは済んでいます。開いたら、公式LINEでお知らせします' : '通信を確かめて、もう一度開いてください') + '</p>' + (nr || sk ? '' : '<button type="button" class="t-btn" data-again>もう一度開く</button>') + '</div>');
    on(s, '[data-back]', leave); on(s, '[data-again]', function () { again(); });
  }
  function leave() { if (S && !S.try && window.Gakubu && Gakubu.of(S.id)) { var g = Gakubu.of(S.id).id; S = null; tok++; return Gakubu.open(g); }   // 学部別の部屋 → 学部のホームへ
    if (S && S.try) { location.href = '/app/ippan/kouza/?c=' + S.id; return; } S = null; tok++; if (X().look) { location.href = '/app/ui/kakunin.html'; return; } window.Kouza.ctx.home(); }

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
    if (S.try) { if (S.t.own) return; var k = ls('kz_try_' + S.id) || []; k.push([u, q, ok ? 1 : 0]); ls('kz_try_' + S.id, k.slice(-30)); return; }   // お試し：この端末に。申し込んだ後、記録に入れる
    if (X().look) return lookKeep();
    if (X().PV) return;   // 見本では残さない
    var w = ls(KQ) || []; w.push({ kouza: S.id, u: u, q: q, ok: ok }); ls(KQ, w.slice(-500)); flush();
  }

  /* ---------- 進み具合（正は S.home.my[単元][問題]） ---------- */
  var LV = ['やり直し', 'できた', '3日後もOK', '1週間後もOK', '1か月後もOK'], WAIT = [0, 3, 7, 30];
  function day(add) { return new Date(Date.now() + 9 * 3600e3 + (add || 0) * 864e5).toISOString().slice(0, 10); }   // 日本時間の日付
  function upd(m, ok) {   // 1問の結果で、記録がどう変わるか
    if (!m) return [ok ? 1 : 0, ok ? 1 : 0, ok ? 1 : 0, ok ? day(WAIT[1]) : ''];
    var k = !ok ? 0 : !m[2] ? 1 : m[2] < 4 && m[3] && m[3] <= day() ? m[2] + 1 : m[2];
    return [m[0], ok ? 1 : 0, k, !ok ? '' : k === m[2] ? m[3] : k < 4 ? day(WAIT[k]) : ''];
  }
  function myOf(u) { return S.home.my[u] || (S.home.my[u] = {}); }
  function count(u) {   // a 解いた・f 初回で○・d できた・x やり直し・due 今日の復習・s 段ごとの数
    var my = S.home.my[u] || {}, c = { a: 0, f: 0, d: 0, x: 0, due: 0, s: [0, 0, 0, 0, 0] }, T = day();
    for (var q in my) { var m = my[q]; c.a++; c.f += m[0]; c.s[m[2]]++; if (m[2]) c.d++; else c.x++; if (m[2] && m[2] < 4 && m[3] && m[3] <= T) c.due++; }
    return c;
  }
  function add(a, b) { ['a', 'f', 'd', 'x', 'due'].forEach(function (k) { a[k] += b[k]; }); b.s.forEach(function (n, i) { a.s[i] += n; }); return a; }
  function total(noWords) {   // 講座ぜんたい（古典は単語も入れる）
    var t = { a: 0, f: 0, d: 0, x: 0, due: 0, s: [0, 0, 0, 0, 0], n: 0, fin: 0 };
    S.home.units.forEach(function (u, i) { var c = count(i); add(t, c); t.n += u.n; if (c.d >= u.n) t.fin++; });
    if (S.home.words && !noWords) { add(t, count(WORD)); t.n += S.home.words; }
    return t;
  }
  function rate(a, b) { return !b ? 0 : a >= b ? 100 : a ? Math.max(1, Math.min(99, Math.round(a / b * 100))) : 0; }   // 1問でもできたら1％、全部できるまでは99％
  function segs(c, n) { return [4, 3, 2, 1].map(function (k) { return c.s[k] ? '<i class="tg-lv' + k + '" style="width:' + (c.s[k] / n * 100) + '%"></i>' : ''; }).join('') + (c.x ? '<i class="rm-lvx" style="width:' + (c.x / n * 100) + '%"></i>' : ''); }
  function mark(u, q, ok) {   // 手元の数字もすぐ直す
    var my = myOf(u), h = S.home, T = day(), d = h.days[h.days.length - 1];
    my[q] = upd(my[q], ok);
    if (!d || d[0] !== T) h.days.push(d = [T, 0, 0]);
    d[1]++; if (ok) d[2]++;
    if (u !== WORD) h.last = { u: u, q: q };
    save(u, q, ok);
  }
  /* スタッフの確認：記録をこの端末の中だけに残す。kind … 見本の進み具合（zero はじめて・half とちゅう・near もうすぐ完成・full 全部完成） */
  function mix(id, h) {   // サーバーの記録に、この端末に残っている分を足す
    if (X().look) { var k = ls('kz_look_' + id); if (k && k.my) { h.my = k.my; h.days = k.days || []; h.last = k.last; } }
    else (ls(KQ) || []).forEach(function (w) { if (w.kouza === id) { var my = h.my[w.u] || (h.my[w.u] = {}); my[w.q] = upd(my[w.q], w.ok); } });   // まだ送れていない分
    return h;
  }
  function lookKeep() { ls('kz_look_' + S.id, { my: S.home.my, days: S.home.days, last: S.home.last }); }
  function demo(h, kind) {
    var N = 0, i = 0, us = h.units.map(function (u, k) { return [k, u.n]; }), T = day();
    h.my = {}; h.days = []; h.last = null;
    if (kind === 'zero') return h;
    us.forEach(function (u) { N += u[1]; });
    var go = kind === 'half' ? N * .46 : kind === 'near' ? N * .985 : N;
    us.forEach(function (u) {
      for (var q = 1; q <= u[1] && i < go; q++, i++) {
        var p = i / go, x = kind === 'full' ? 0 : kind === 'near' ? i % 41 === 40 : i % 9 === 7 && p > .5, k = x ? 0 : kind === 'full' ? (i % 7 ? 4 : 3) : p < .3 ? 4 : p < .55 ? 3 : p < .8 ? 2 : 1;
        (h.my[u[0]] = h.my[u[0]] || {})[q] = [x || i % 6 === 2 ? 0 : 1, x ? 0 : 1, k, !k || k === 4 ? '' : i % 13 === 5 ? T : day(1 + i % 5)]; h.last = { u: u[0], q: q };
      }
    });
    if (h.words) { h.my[WORD] = {}; for (var w = 1; w <= Math.floor(h.words * (go / N)); w++) h.my[WORD][w] = [w % 5 ? 1 : 0, w % 11 || kind === 'full' ? 1 : 0, w % 11 || kind === 'full' ? 1 + (w * 7) % 4 : 0, w % 17 ? day(2) : T]; }
    [0, 12, 18, 9, 0, 15, 22, 26, 14, 0, 19, 31, 24, 11].forEach(function (n, k) { if (n) h.days.push([day(k - 13), n, Math.round(n * .8)]); });
    return h;
  }

  /* ---------- 講座のホーム ---------- */
  function nextOf() {   // つぎにやる所：最後にやった単元の続き → 手をつけていない最初の単元 → ×のある単元
    var us = S.home.units, l = S.home.last, C = us.map(function (_, i) { return count(i); });
    if (chu()) {   // 中学生の講座：やりかけの後半 → きほんがまだの、いちばん早い日 → のこり
      if (l && us[l.u] && C[l.u].a > KH && C[l.u].a < us[l.u].n) return { u: l.u, kind: 'go', c: C[l.u] };
      for (var h = 0; h < us.length; h++) if (!based(h)) return { u: h, kind: C[h].a ? 'go' : 'new', c: C[h] };
      l = null;
    }
    if (l && !(S.home.my[l.u] || {})[1]) l = null;   // お試しで解いただけの単元は、「続き」にしない（1問目から始めた単元だけ）
    if (l && us[l.u] && C[l.u].a < us[l.u].n) return { u: l.u, kind: 'go', c: C[l.u] };
    for (var i = 0; i < us.length; i++) { var k = l ? (l.u + 1 + i) % us.length : i; if (C[k].a < us[k].n) return { u: k, kind: C[k].a ? 'go' : 'new', c: C[k] }; }
    for (i = 0; i < us.length; i++) if (C[i].x) return { u: i, kind: 'redo', c: C[i] };
    return null;
  }
  var CROWN = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-2 10H5z"/></svg>';
  /* 階段：いま覚えている深さ（英単語帳の「記憶の階段」と同じ形） */
  function stairHTML(c, n, w) {
    var d = S.home.days[S.home.days.length - 1], td = d && d[0] === day() ? d[1] : 0, u = w ? '語' : '問';
    return '<div class="tg-st"><div class="tg-st-h"><div><span>' + (w ? '覚えた語' : S.home.words ? 'できた問題と単語' : 'できた問題') + '</span><b>' + c.d + '<small>/ ' + n + (S.home.words && !w ? '' : u) + '</small></b></div>' + (w ? '' : '<p>今日 解いた数 <b>' + td + '</b></p>') + '</div>' +
      '<ol class="tg-stair" aria-label="どれくらい身についたか">' + [1, 2, 3, 4].map(function (k) { return '<li class="s' + k + (c.s[k] ? '' : ' none') + '"><em>' + c.s[k] + '<small>' + (S.home.words && !w ? '' : u) + '</small></em><i>' + (k === 4 ? '<span class="cr">' + CROWN + '</span>' : '') + '</i><b>' + (k === 1 && w ? '覚えたて' : LV[k]) + '</b></li>'; }).join('') + '</ol>' +
      '<p class="tg-st-f">日をおいて、もう一度正解すると1段上がります。まちがえると「やり直し」にもどります。</p></div>';
  }
  function recordHTML() {
    var ds = S.home.days, by = {}, n = 0, st = 0, k, ser = [], mx = 1, c = total();
    ds.forEach(function (d) { by[d[0]] = d[1]; n += d[1]; });
    for (k = by[day()] ? 0 : -1; by[day(k)]; k--) st++;
    for (k = -13; k <= 0; k++) { var v = by[day(k)] || 0; ser.push(v); mx = Math.max(mx, v); }
    var md = function (x) { return +x.slice(5, 7) + '/' + +x.slice(8, 10); }, max = Math.max.apply(null, ser);
    return '<div class="tg-rec"><dl class="tg-kpis"><div><dt>解いた日</dt><dd>' + ds.length + '<small>日</small></dd></div><div><dt>連続</dt><dd>' + st + '<small>日</small></dd></div><div><dt>解いた回数</dt><dd>' + n + '<small>回</small></dd></div><div><dt>初回の正答率</dt><dd>' + (c.a ? pct(c.f, c.a) : 0) + '<small>％</small></dd></div></dl>' +
      '<div class="tg-chart-h"><span>この14日 解いた数</span><span>いちばん多い日 <b>' + max + '</b></span></div><div class="tg-chart" aria-hidden="true">' + ser.map(function (v, i) { return '<span class="' + (i === 13 ? 'today' : '') + '"><i style="height:' + (v ? Math.max(8, Math.round(v / mx * 100)) : 0) + '%"></i></span>'; }).join('') + '</div><div class="tg-chart-x"><span>' + md(day(-13)) + '</span><span>今日</span></div></div>';
  }
  function near(nx) {   // あと少しの目標：手をつけた単元の中で、完成にいちばん近い物
    var b = null; S.home.units.forEach(function (u, i) { var c = count(i), k = u.n - c.d; if (c.a && k > 0 && (!b || k < b.k)) b = { k: k, t: u.t }; });
    return b ? 'あと<b class="t-num">' + b.k + '</b>問で「' + esc(b.t) + '」が完成' : nx ? 'まずは「' + esc(S.home.units[nx.u].t) + '」の完成をめざしましょう' : '';
  }
  function row(i, u, c, n, name) {
    var fin = c.d >= n;
    if (/（読む）$/.test(u && u.part || '')) return '<button type="button" class="rm-map" data-u="' + i + '"><span class="t">' + esc(name) + '</span><span class="v">' + (fin ? '読んだ' : 'まだ') + '</span></button>';   // 問題の部屋の中の「読む章」（区分の名前が「…（読む）」）
    return '<button type="button" class="rm-map' + (fin ? ' fin' : '') + '" ' + (i === WORD ? 'data-words' : 'data-u="' + i + '"') + '><span class="t">' + esc(name) + '</span><span class="v">' + (fin ? '<i class="cr">' + CROWN + '</i>完成' : '<b class="t-num">' + rate(c.d, n) + '</b>％') + '</span><span class="bar" role="img" aria-label="' + n + 'のうち' + c.d + 'できた">' + segs(c, n) + '</span><span class="m"><span>' + c.d + ' / ' + n + (i === WORD ? '語' : '問') + '</span>' + (c.x ? '<span class="x">やり直し ' + c.x + '</span>' : '') + '</span></button>';
  }
  function lookBar() {
    return '<div class="rm-look"><p><b>スタッフの確認用</b>買った人とまったく同じ動きです。解いた記録は、この端末の中だけに残ります。</p><div role="group" aria-label="進み具合を切りかえる">' + [['zero', 'はじめて'], ['half', 'とちゅう'], ['near', 'もうすぐ完成'], ['full', '全部完成']].map(function (k) { return '<button type="button" data-demo="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div></div>';
  }
  /* 中学生の講座（塾長 2026/12/22：やりきれる量に）：1日3教科・30問。前半5問（きほん）が3教科とも済めば、その日は「達成」。のこり5問は、余裕がある時に */
  var KH = 5;
  function chu() { return S.c.band === 'chu'; }
  function based(u) { var my = myOf(u), n = Math.min(KH, S.home.units[u].n); for (var q = 1; q <= n; q++) if (!my[q]) return false; return true; }
  function days() {   // [{ t: '1日目', us: [単元の番号], ok: 達成 }]
    var D = []; S.home.units.forEach(function (u, i) { var d = D[D.length - 1]; if (!d || d.t !== u.part) D.push(d = { t: u.part, us: [], ok: true }); d.us.push(i); if (!based(i)) d.ok = false; }); return D;
  }
  function goChu(u) {   // その単元で、次に解く5問
    var v = S.units[u], my = myOf(u), k = all(v), H = based(u) ? k.slice(KH) : k.slice(0, KH), at = H.map(function (q) { return !!my[q]; }).indexOf(false);
    if (at < 0) return drawUnit(u);
    play(u, H, at);
  }
  function dayHTML() {
    var D = days(), ok = D.filter(function (d) { return d.ok; }).length, d = D.filter(function (x) { return !x.ok; })[0];
    if (!d) return '<section class="rm-day fin"><img class="t-ou" src="/app/img/962a635b18.webp" alt=""><div><b>' + D.length + '日ぶん、やりきりました</b><p>のこりの問題と「今日の復習」で、もっと確かにできます</p></div></section>';
    return '<section class="rm-day"><div class="rm-day-h"><h2>' + esc(d.t) + '</h2><p>' + (ok ? '<b class="t-num">' + ok + '</b>日 達成・' : '') + 'あと<b class="t-num">' + (D.length - ok) + '</b>日ぶん</p></div><ul>' + d.us.map(function (u) { var b = based(u), p = us2(u); return '<li><button type="button" data-u="' + u + '"' + (b ? ' class="ok"' : '') + '><i>' + (b ? ic(I.check) : '') + '</i><span><small>' + p[0] + '</small>' + p[1] + '</span><em>' + (b ? 'きほん済み' : 'きほん5問') + '</em></button></li>'; }).join('') + '</ul><p class="n">3つとも前半の5問が済めば、この日は達成です。「1日目」は日付ではなく順番です。何日休んでも、続きの日から始まります。</p></section>';
  }
  function us2(u) { var t = S.home.units[u].t, k = t.indexOf('：'); return k > 0 ? [esc(t.slice(0, k)), esc(t.slice(k + 1))] : ['', esc(t)]; }
  function yomi() { return !!(window.KouzaYomi && S && KouzaYomi.is(S.id)); }   // 戦略編（読む部屋）：もくじと章は kouza-yomi.js
  function yomiR(u) { return { c: S.c, home: S.home, u: u, v: S.units[u], count: count, show: show, on: on, top: top(u == null ? window.Gakubu && Gakubu.of(S.id) ? Gakubu.short(S.id) : X().look ? '確認ページ' : S.back || 'もどる' : S.c.name, ''), ic: ic, I: I, rule: RULE, leave: leave, drawHome: drawHome, open: function (k) { openUnit(k); },
    mark: function () { mark(u, 1, true); }, pdf: function (b, k) { pdf(b, u, k); }, naoshi: u == null ? null : naoshi(u, 1) }; }
  function drawHome() {
    if (yomi()) return window.KouzaYomi.home(yomiR());   // 戦略編は、もくじと「読んだ章」のまま
    if (window.Gakubu && Gakubu.of(S.id)) return gakubuHome();
    var c = S.c, h = S.home, T = total(), p = rate(T.d, T.n), nx = nextOf(), parts = [], us = h.units, no = 0;
    var H = function (t, r) { no++; return '<div class="tg-h"><b>0' + no + '</b><h2>' + t + '</h2>' + (r ? '<span>' + r + '</span>' : '') + '</div>'; };
    var t = top(X().look ? '確認ページ' : S.back || 'もどる', '') + (X().look ? lookBar() : '') +
      '<section class="rm-hero"><div class="rm-hero-t"><div class="rm-hero-m"><h1>' + esc(c.name) + '</h1><p class="rm-pc"><small>完成度</small><b class="t-num" data-up="' + p + '">' + p + '</b><span>％</span></p></div><img class="t-ou" src="' + (nx ? c.art : '/app/img/962a635b18.webp') + '" alt=""></div>' +
      '<div class="rm-goal"><span class="rm-bar" role="img" aria-label="完成度' + p + '％"><i style="width:' + p + '%"></i></span><p><span>完成した単元 <b class="t-num">' + T.fin + '</b> / ' + us.length + '</span></p></div>';
    if (nx) {
      var u = us[nx.u];
      t += (chu() ? '' : '<p class="rm-near">' + near(nx) + '</p>') + '<button type="button" class="rm-next" data-next><span class="rm-next-m"><small>' + (T.a ? nx.kind === 'redo' ? 'やり直し' : 'つづきから' : 'はじめの1問から') + '</small><strong>' + esc(u.t) + '</strong><span>' + (nx.kind === 'redo' ? 'あと ' + nx.c.x + '問' : (chu() && nx.c.a < KH ? 'きほん ' + (nx.c.a + 1) + ' / ' + KH : '問題 ' + (nx.c.a + 1) + ' / ' + u.n)) + '</span></span><span class="rm-next-go">' + ic(I.chev) + '</span></button>';
    } else t += '<p class="rm-allp"><b>全部の単元が完成しました</b>日をおいて解き直すと、階段をいちばん上まで上がれます</p>';
    t += '</section>';
    if (chu()) t += dayHTML();
    var q = total(true), rev = q.due;
    if (rev) t += '<section class="rm-rev"><div><small>今日の復習</small><b class="t-num">' + rev + '</b><span>問</span></div><p>忘れかけたころに、もう一度。正解すると1段上がります。</p><button type="button" class="t-btn" data-rev>復習する（' + Math.min(10, rev) + '問）</button></section>';
    if (q.x && nx && nx.kind !== 'redo') t += '<button type="button" class="t-btn ghost rm-redo" data-redo>' + ic(I.redo) + '<span>×の ' + q.x + '問をやり直す</span></button>';
    t += stairHTML(T, T.n);
    t += H('単元の地図', '押すと、そこから解ける');
    if (h.words) t += '<p class="rm-part"><span>古文単語</span></p><div class="rm-maps">' + row(WORD, 0, count(WORD), h.words, 'イラスト古文単語') + '</div>';
    us.forEach(function (u, i) {
      if (!parts.length || parts[parts.length - 1] !== u.part) {
        var n = 0, d = 0; us.forEach(function (x, k) { if (x.part === u.part) { n += x.n; d += count(k).d; } });
        t += (parts.length ? '</div>' : '') + '<p class="rm-part"><span>' + esc(u.part || '単元') + '</span><span><b class="t-num">' + rate(d, n) + '</b>％</span></p><div class="rm-maps">'; parts.push(u.part);
      }
      t += row(i, u, count(i), u.n, u.t);
    });
    t += '</div><div class="tg-map-k rm-key4">' + [1, 2, 3, 4].map(function (k) { return '<span><i class="tg-lv' + k + '"></i>' + LV[k] + '</span>'; }).join('') + '<span><i class="rm-lvx"></i>やり直し</span></div>';
    t += H('あなたの記録') + recordHTML();
    t += '<details class="rm-how"><summary>この講座の進め方' + ic(I.chev) + '</summary><ol><li><b>1問ずつ解く</b><span>紙に書いて考えてから、答えを入れます</span></li><li><b>解説を読む</b><span>合っていた問題も、考え方を確かめます</span></li><li><b>×だけやり直す</b><span>全部の問題ができるようになると、単元が「完成」です</span></li><li><b>日をおいて、もう一度</b><span>3日後・1週間後・1か月後に正解すると、階段を上がります</span></li></ol></details>' +
      '<p class="rm-keep">この講座は、これからもずっと見られます。</p>' + RULE;
    var s = show(t);
    on(s, '[data-back]', leave);
    on(s, '[data-next]', function () { if (nx.kind === 'redo') redo(nx.u); else openUnit(nx.u, 'go'); });
    on(s, '[data-redo]', function () { for (var i = 0; i < us.length; i++) if (count(i).x) return redo(i); });
    on(s, '[data-rev]', review);
    on(s, '[data-u]', function (b) { openUnit(+b.dataset.u); });
    on(s, '[data-words]', openWords);
    on(s, '[data-demo]', function (b) { demo(S.home, b.dataset.demo); lookKeep(); drawHome(); X().toast('「' + b.textContent + '」の人の画面にしました'); });
  }
  /* 今日の復習：日が来た問題を、古い順に10問まで（単元をまたぐ） */
  function review() {
    var L = [], T = day(), us = {}, t;
    S.home.units.forEach(function (_, u) { var my = S.home.my[u] || {}; for (var q in my) { var m = my[q]; if (m[2] && m[2] < 4 && m[3] && m[3] <= T) L.push({ u: u, q: +q, at: m[3] }); } });
    L.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : a.u - b.u || a.q - b.q; }); L = L.slice(0, 10); L.forEach(function (x) { us[x.u] = 1; });
    if (!L.length) return drawHome();
    wait(); t = tok;
    Promise.all(Object.keys(us).map(function (u) { return loadUnit(+u); })).then(function () { if (t === tok) play(L[0].u, L, 0, true); }).catch(function (e) { if (t === tok) fail(e, review); });
  }

  /* ---------- 単元 ---------- */
  function eng(x) { return x.m.eigo ? window.KouzaEigo : x.m.koten ? window.KouzaKoten : window.KouzaMath; }   // 1問の画面：数学（文字と数式）は kouza-math.js・古文法と漢文は kouza-koten.js・英語は kouza-eigo.js
  function loadUnit(u) {
    if (pv() && (S.c.math || S.c.koten) && !S.units[u] && !(window.KouzaDemo && window.KouzaDemo.ts)) return sampleMath(u).then(function (v) { v.at = Date.now(); return S.units[u] = v; });
    if (S.units[u] && Date.now() - S.units[u].at < 5 * 3600e3) return Promise.resolve(S.units[u]);   // 絵のリンクは6時間で切れる
    var p = pv() ? Promise.resolve(window.Gakubu && Gakubu.of(S.id) ? Gakubu.sample(S.id, S.home.units[u]) : sampleUnit(u)) : api('room_unit', { kouza: S.id, u: u }).then(function (r) { return r.unit; });
    return p.then(function (v) { var x = v.items.filter(function (x) { return x.m; })[0]; return x ? eng(x).load().then(function () { return v; }) : v; }).then(function (v) { v.at = Date.now(); S.units[u] = v; return v; });
  }
  function openUnit(u, go) {
    var t; wait(); t = tok;
    return loadUnit(u).then(function (v) {
      if (t !== tok) return;
      if (go === 'go' && !((v.k || tan()) && !count(u).a) && !moshi(v) && !(v.items[0].m && v.items[0].m.y)) { if (chu()) return goChu(u);   // はじめての単元にポイントがある時は、先にそれを見せる
        var my = myOf(u); for (var q = 1; q <= v.items.length; q++) if (!my[q]) return play(u, all(v), q - 1); }
      drawUnit(u);
    }).catch(function (e) { if (t === tok) fail(e, function () { openUnit(u, go); }); });
  }
  function gakubuHome() {   // 学部別の1冊のホーム（組み方は gakubu.js の room()）
    if (tan()) return GakubuTan.book(tanR());
    var h = S.home, T = total(true), nx = nextOf(), us = h.units;
    var s = show(Gakubu.room({ id: S.id, home: h, look: X().look ? lookBar() : '', next: nx, total: T, rate: rate, stair: stairHTML(T, T.n), record: recordHTML(), row: function (i) { return row(i, us[i], count(i), us[i].n, us[i].t); } }));
    on(s, '[data-back]', leave); on(s, '[data-next]', function () { if (nx.kind === 'redo') redo(nx.u); else openUnit(nx.u, 'go'); });
    on(s, '[data-redo]', function () { for (var i = 0; i < us.length; i++) if (count(i).x) return redo(i); }); on(s, '[data-rev]', review); on(s, '[data-u]', function (b) { openUnit(+b.dataset.u); });
    on(s, '[data-demo]', function (b) { demo(S.home, b.dataset.demo); lookKeep(); drawHome(); X().toast('「' + b.textContent + '」の人の画面にしました'); });
  }
  function all(v) { return v.items.map(function (_, i) { return i + 1; }); }
  function wrong(u) { var my = myOf(u); return all(S.units[u]).filter(function (q) { return my[q] && !my[q][2]; }); }
  function redo(u) { var t; wait(); t = tok; loadUnit(u).then(function (v) { if (t !== tok) return; var w = wrong(u); if (w.length) play(u, w, 0, true); else drawUnit(u); }).catch(function (e) { if (t === tok) fail(e, function () { redo(u); }); }); }
  function stat(m) { return !m ? ['', 'まだ'] : m[2] ? ['lv' + m[2], LV[m[2]]] : ['x', 'やり直し']; }
  function moshi(v) { return !!(window.KouzaMoshi && v.items[0] && v.items[0].m && v.items[0].m.mo); }   // 総合模試の単元：通しで解く枠は kouza-moshi.js
  function tan() { return !!(window.GakubuTan && S && GakubuTan.is(S.id)); }   // 学部別：単元〜終わりの新しい画面（gakubu-tan.js）
  function tanR(u) { return { id: S.id, u: u, v: u == null ? null : S.units[u], c: S.c, home: S.home, my: u == null ? null : myOf(u), count: count, stat: stat, show: show, on: on, top: top, ic: ic, I: I, rule: RULE, total: total(true), next: nextOf(), drawHome: drawHome, leave: leave, review: review, look: u == null && X().look ? lookBar() : '', stair: u == null ? stairHTML(total(true), total(true).n) : '', record: u == null ? recordHTML() : '',
    demo: function (b) { demo(S.home, b.dataset.demo); lookKeep(); drawHome(); X().toast('「' + b.textContent + '」の人の画面にしました'); }, open: function (k) { openUnit(k); }, unit: function () { drawUnit(u); },
    wrong: function () { return wrong(u); }, mark: function (q, ok) { mark(u, q, ok); }, pdf: function (b, k, vol) { pdf(b, u || 0, k, vol); }, play: function (qs, i, rd) { play(u, qs, i, rd); },
    play1: function (q, rv, pos, all, quit, next) { var it = S.units[u].items[q - 1]; eng(it).play({ it: it, q: q, name: S.units[u].t, rv: rv, pos: pos, all: all, show: function (h, k) { var s = show(h, k); GakubuTan.dress(s, { pos: pos, all: all, min: it.m.min }); return s; }, ic: ic, I: I, LV: LV, day: day, naoshi: naoshi(u, q), tan: true, mark: function () {}, quit: quit, next: next }); } }; }
  function drawUnit(u) {
    if (S.units[u].items[0].m && S.units[u].items[0].m.y) return window.KouzaYomi.unit(yomiR(u));
    if (moshi(S.units[u])) return window.KouzaMoshi.unit({ id: S.id, u: u, v: S.units[u], my: myOf(u), stat: stat, show: show, on: on, top: function (t) { return top(t || S.c.name, ''); }, ic: ic, I: I, LV: LV, day: day, rule: RULE, look: !!X().look, toast: X().toast,
      home: drawHome, play: function (q) { play(u, all(S.units[u]), q - 1); }, pdf: function (b, k) { pdf(b, u, k); }, mark: function (q, ok) { mark(u, q, ok); }, naoshi: function (q) { return naoshi(u, q); } });
    if (tan()) return GakubuTan.unit(tanR(u));
    var v = S.units[u], my = myOf(u), n = v.items.length, k = all(v), C = count(u), a = C.a, w = wrong(u), p = rate(C.d, n);
    var t = top(S.c.name, '') + '<header class="rm-uh"><p>' + esc(v.part || S.c.name) + '</p><h1>' + esc(v.t) + '</h1></header>' +
      '<section class="rm-up' + (p === 100 ? ' fin' : '') + '"><div class="rm-up-h"><p class="rm-pc"><small>この単元の完成度</small><b class="t-num">' + p + '</b><span>％</span></p>' + (p === 100 ? '<span class="cr">' + CROWN + '</span>' : '<p class="rm-up-l">' + (a ? 'あと<b class="t-num">' + (n - C.d) + '</b>問で完成' : '全部で<b class="t-num">' + n + '</b>問') + '</p>') + '</div><span class="rm-seg">' + segs(C, n) + '</span>' +
      '<dl class="rm-facts"><div><dt>できた</dt><dd>' + num(C.d, '/ ' + n + '問') + '</dd></div><div><dt>初回の正答率</dt><dd>' + (a ? num(pct(C.f, a), '%') : '<span class="none">まだ</span>') + '</dd></div><div><dt>やり直し</dt><dd>' + num(w.length, '問') + '</dd></div></dl></section>';
    if (v.k && v.k.b) t += window.KouzaKoten.intro(v.k, p === 100);   // 古文法・漢文：図つき
    else if (v.k) t += '<section class="rm-key3"><small>はじめに、ここだけ読む</small><p>' + mx(v.k) + '</p></section>';
    t += '<div class="rm-cta">' + (a < n ? '<button type="button" class="t-btn" data-go>' + (chu() && !a ? 'きほんの5問から' : chu() && a === KH ? 'のこりの' + (n - KH) + '問に進む' : a ? 'つづきから（問題 ' + k.filter(function (q) { return !my[q]; })[0] + '）' : 'はじめの1問から') + '</button>' : '') +
      (w.length ? '<button type="button" class="t-btn' + (a < n ? ' ghost' : '') + '" data-redo>' + ic(I.redo) + '<span>×の ' + w.length + '問をやり直す</span></button>' : a >= n ? '<div class="rm-all sm"><img class="t-ou" src="/app/img/962a635b18.webp" alt=""><div><b>この単元は完成です</b><span>テストの前に、もう一度解いてみましょう</span></div></div>' : '') + '</div>';
    t += '<h2 class="t-sec"><span>問題</span></h2><div class="rm-topics">';
    var i = 0;
    while (i < n) {
      var tx = !!v.items[0].s || !!(v.items[0].m && (v.items[0].m.koten || v.items[0].m.eigo)), j = tx ? n : i; while (j < n && v.items[j].t === v.items[i].t) j++;   // 文字の問題は、テーマの名前を出さずに1つにまとめる
      t += '<div class="rm-topic"><p>' + esc(tx ? '全部で ' + n + '問' : v.items[i].t || '問題') + '</p><div class="rm-nums">';
      for (; i < j; i++) { var st = stat(my[i + 1]); t += '<button type="button" class="rm-q ' + st[0] + '" data-q="' + (i + 1) + '" aria-label="問題' + (i + 1) + '（' + st[1] + '）"><b class="t-num">' + (i + 1) + '</b>' + (st[0] === 'x' ? ic(I.x) : st[0] === 'lv4' ? CROWN : st[0] ? ic(I.check) : '') + '</button>'; }
      t += '</div></div>';
    }
    t += '</div><div class="tg-map-k rm-key4">' + [1, 2, 3, 4].map(function (k) { return '<span><i class="tg-lv' + k + '"></i>' + LV[k] + '</span>'; }).join('') + '<span><i class="rm-lvx"></i>やり直し</span></div>';
    var wd = !!(v.items[0].m && v.items[0].m.v);   // 単語帳：q＝覚える紙（赤シート）・a＝テスト（折って答えをかくす）
    t += '<h2 class="t-sec"><span>' + (wd ? '印刷して覚える' : '印刷して解く') + '</span></h2><div class="rm-pdf"><button type="button" data-pdf="q">' + ic(I.doc) + '<span>' + (wd ? '覚える紙' : '問題') + '<small>PDF</small></span></button><button type="button" data-pdf="a">' + ic(I.doc) + '<span>' + (wd ? 'テスト' : '解答・解説') + '<small>PDF</small></span></button></div>' + RULE;
    var s = show(t); if (v.k && v.k.b) window.KouzaKoten.wire(s);
    on(s, '[data-back]', drawHome);
    on(s, '[data-go]', function () { if (chu()) goChu(u); else play(u, k, k.filter(function (q) { return !my[q]; })[0] - 1); });
    on(s, '[data-redo]', function () { play(u, w, 0, true); });
    on(s, '[data-q]', function (b) { play(u, k, +b.dataset.q - 1); });
    on(s, '[data-pdf]', function (b) { pdf(b, u, b.dataset.pdf); });
  }
  function pdf(b, u, kind, vol) {   // kind … q 問題・a 解答解説・hq / ha 1冊まとめ（学部別。vol 巻）
    if (pv()) return X().toast('見本では、プリントは開きません');
    var jl = window.Juku && Juku.on && Juku.inLine(), win = jl ? null : window.open('', '_blank');   // 押した時に開いておく（あとからだと止められる）
    b.disabled = true;
    api('room_pdf', { kouza: S.id, u: u, kind: kind, vol: vol }).then(function (r) { b.disabled = false; if (jl) return Juku.out(r.pdf.url); if (win) win.location.href = r.pdf.url; else location.href = r.pdf.url; }).catch(function () { b.disabled = false; if (win) win.close(); X().toast('開けませんでした。もう一度押してください'); });
  }

  /* ---------- 1問ずつ解く ----------
     qs … 解く問題の番号の並び、i … 何番目、rd … やり直しか */
  function paper(x, alt) { return '<img class="rm-img" src="' + esc(x[0]) + '" width="340" height="' + x[1] + '" alt="' + esc(alt) + '">'; }
  /* 文字の問題：{誤→正} の所を、答える前は誤りのまま、答えた後は「どこがどう違うか」を文の中に出す */
  /* 文の中の印：<br>＝改行、[[1/2]]＝分数、√12＝根号（数の上に線がのびる）、__語__＝傍線（中学生の講座で使う） */
  function mx(t) { return esc(t).replace(/&lt;br&gt;/g, '<br>')
    .replace(/(?:[A-Za-z0-9²³°√＋−×÷＝.]|\[\[[^\[\]]+\]\])+|何[A-Za-z%°]+/g, function (x) { return x.length < 22 && /[＋−×÷＝何√]/.test(x) ? '<span class="rm-nw">' + x + '</span>' : x; })   // 短い式と「何g」は、途中で折らない
   .replace(/\[\[([^\[\]\/]+)\/([^\[\]\/]+)\]\]/g, '<span class="rm-fr" role="img" aria-label="$2分の$1"><i>$1</i><i>$2</i></span>').replace(/√(\d+|[a-z△□○])/g, '√<span class="rm-rt">$1</span>').replace(/__([^_]+)__/g, '<u>$1</u>'); }
  function textHTML(it, open) {
    return '<p>' + mx(it.s).replace(/\{([^{}→]+)→([^{}→]+)\}/g, function (_, a, b) { return open ? '<del>' + a + '</del><ins>' + b + '</ins>' : a; }) + '</p>';
  }
  /* 解説の下に「ここ、まちがいかも？」（kouza-naoshi.js）。お試しには出さない。見本では送らない */
  function naoshi(u, q) { return function (el, mine) { if (S.try || !window.KouzaNaoshi) return; window.KouzaNaoshi.mount(el, { kouza: S.id, u: u, q: q, name: S.units[u].t, mine: mine, send: function (b) { return pv() ? Promise.resolve() : api('room_naoshi', b); } }); }; }
  function play(u, qs, i, rd, log) {
    var at = qs[i], rev = !!at.u || at.u === 0; if (rev) u = at.u;   // 復習は {u, q} の並び（単元をまたぐ）
    if (S.units[u].items[0].m && S.units[u].items[0].m.y) return drawUnit(u);   // 読む章
    var v = S.units[u], q = rev ? at.q : at, it = v.items[q - 1], bs = it.b || [], ans = {}, done = false, was = myOf(u)[q]; if (!log) { log = []; log.p0 = total(true); log.u0 = count(u); }
    var nq = qs[i + 1];
    var o0 = S.try && S.t.words ? S.t.words.list.length : 0;   // お試しで古文単語もある時は、通しの番号にする
    if (it.m) return eng(it).play({ it: it, q: S.try ? o0 + i + 1 : q, name: v.t, rev: rev && !S.try, trial: !!S.try, was: was, pos: o0 + i + 1, all: o0 + qs.length, show: !tan() ? show : function (h, k) { var s = show(h, k); GakubuTan.dress(s, { pos: i + 1, all: qs.length, min: it.m.min, rev: rev, card: !!it.m.v, no: !!it.m.no }); return s; }, ic: ic, I: I, LV: LV, day: day, naoshi: naoshi(u, q), tan: tan(), wip: tan() ? function (v) { return GakubuTan.wip(S.id + ':n' + u + ':' + q, v); } : null,   // 数学（文字と数式）：1問の画面は eng()
      quit: function () { if (S.try) leave(); else if (rev) drawHome(); else drawUnit(u); }, mark: function (r, d) { log.push([q, r, u, d]); mark(u, q, r); }, next: function () { if (i + 1 < qs.length) play(u, qs, i + 1, rd, log); else if (S.try) tryEnd(log.map(function (x) { return x[1]; })); else { log.rev = rev; end(u, log, rd); } } });
    var auto = bs.length > 0 && bs.every(function (b) { return b.c || b.n; });
    var nx = nq && (rev ? S.units[nq.u].items[nq.q - 1] : v.items[nq - 1]); [it.x, nx && nx.q].forEach(function (x) { if (x) { var pre = new Image(); pre.src = x[0]; } });   // 解説と次の問題を先に読んでおく（押した時に待たせない）
    var h = '<div class="rm-ptop"><button type="button" class="rm-x" data-quit aria-label="やめて単元にもどる">' + ic(I.x) + '</button><span class="rm-pbar"><i style="width:' + ((i + 1) / qs.length * 100) + '%"></i></span><span class="rm-pn t-num">' + (i + 1) + ' / ' + qs.length + '</span></div>' +
      '<div class="rm-qh"><h1><b>' + (S.try ? '問題 ' : rev ? esc(v.t) + ' ' : '問題 ') + '<span class="t-num">' + (S.try ? i + 1 : q) + '</span></b><span id="rmTh">' + esc(it.s ? (S.try ? v.t : rev ? '' : v.t) : it.t) + '</span></h1>' + (S.try ? '<span class="t-badge gold">お試し</span>' : rev ? '<span class="t-badge gold">復習</span>' : it.lv ? '<span class="t-badge">' + esc(it.lv) + '</span>' : '') + '</div>' +
      (it.ps ? '<div class="rm-tx ps"><p>' + mx(it.ps) + '</p></div>' : '') + (it.fg ? '<div class="rm-paper rm-fig"><img src="data:image/svg+xml,' + encodeURIComponent(it.fg) + '" alt="問題の図"></div>' : '') +
      (it.s ? '<div class="rm-tx" id="rmTx">' + textHTML(it, false) + '</div>' : '<div class="rm-paper">' + paper(it.q, it.alt) + '</div>');
    h += '<section class="rm-ans' + (bs.length > 1 && bs.every(function (b) { return b.n && !b.c && !b.un && b.k.length < 3; }) ? ' two' : '') + '" aria-label="答えを入れる">';
    if (it.s && !(bs[0] && bs[0].n)) h += '<div class="rm-a tx' + (it.cs ? '' : ' ox') + '" data-row="0">' + (it.cs || ['○', '×']).map(function (x, z) { return '<button type="button" class="rm-c" data-k="0" data-v="' + (z + 1) + '" aria-pressed="false">' + (it.cs ? '<span class="t-num">' + (z + 1) + '</span><span class="w">' + mx(x) + '</span>' : ic(z ? I.x : I.o) + '<span class="w">' + (z ? '誤り' : '正しい') + '</span>') + '</button>'; }).join('') + '</div>';
    else if (auto || bs.some(function (b) { return b.c || b.n; })) h += bs.map(function (b, k) {
      var multi = b.v.indexOf(',') > 0;
      if (b.c) { var o = ''; for (var z = 1; z <= b.c; z++) o += '<button type="button" class="rm-c" data-k="' + k + '" data-v="' + z + '" aria-pressed="false"><span class="t-num">' + z + '</span></button>'; return '<div class="rm-a" data-row="' + k + '"><span class="rm-k">' + esc(b.k) + '</span><div class="rm-cs">' + o + (multi ? '<small>あてはまる物を全部</small>' : '') + '</div></div>'; }
      if (b.n) return '<div class="rm-a" data-row="' + k + '"><label class="rm-k" for="rmA' + k + '">' + esc(b.k) + '</label><input class="t-input rm-in t-num" id="rmA' + k + '" data-in="' + k + '" inputmode="' + (/[-]/.test(b.v) ? 'text' : 'decimal') + '" autocomplete="off" placeholder="数字" maxlength="12">' + (b.un ? '<span class="rm-un">' + esc(b.un) + '</span>' : '') + '</div>';
      return '<div class="rm-a" data-row="' + k + '"><span class="rm-k">' + esc(b.k) + '</span><span class="rm-own">紙に書いて、あとで見くらべます</span></div>';
    }).join('');
    else h += '<p class="rm-write">紙に答えを書いてから、答え合わせをします</p>';
    h += '</section><div class="rm-res" id="rmRes" aria-live="polite"></div><div class="rm-foot"><div class="rm-foot-in" id="rmFoot"></div></div>';
    var s = show(h, 'rm-play'), foot = s.querySelector('#rmFoot'), res = s.querySelector('#rmRes');
    on(s, '[data-quit]', function () { if (S.try) leave(); else if (rev) drawHome(); else drawUnit(u); });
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
        if (it.s && !b.n) { if (!it.cs) s.querySelector('#rmTx').innerHTML = textHTML(it, true); return; }
        if (good === true) return;   // 合っていれば、選んだ所が緑になるだけ（小さな○を足さない）
        r.className = 'rm-r'; r.innerHTML = (good === false ? ic(I.x) : '') + '<span>正解 <b>' + esc(b.v.replace(/,/g, '・')) + '</b></span>'; row.appendChild(r);
        var own = row.querySelector('.rm-own'); if (own) own.remove();
      });
      var t = '';
      if (auto && !gave) t += '<div class="rm-judge ' + (ok ? 'o' : 'x') + '">' + ic(ok ? I.o : I.x) + '<div><b>' + (ok ? '正解' : 'おしい') + '</b><span>' + (ok ? (was && !was[2] ? 'できるようになりました' : was && was[2] < 4 && was[3] && was[3] <= day() ? '「' + LV[was[2] + 1] + '」に上がりました' : '考え方も、解説で確かめましょう') : '解説を読んで、あとでもう一度解きます') + '</span></div></div>';
      if (it.s) s.querySelector('#rmTh').textContent = it.t;   // 文字の問題：テーマの名前が答えになることがあるので、答えた後に出す
      if (it.a) t += '<h2 class="rm-h">正解</h2><div class="rm-paper">' + paper(it.a, '正解') + '</div>';
      if (!bs.some(function (b) { return b.c || b.n; }) && bs.length) t += '<h2 class="rm-h">正解</h2><dl class="rm-key">' + bs.map(function (b) { return '<div><dt>' + esc(b.k) + '</dt><dd>' + esc(b.v) + '</dd></div>'; }).join('') + '</dl>';
      if (it.e) t += '<h2 class="rm-h">解説</h2><div class="rm-tx ex"><p>' + mx(it.e) + '</p></div>' + (it.p ? '<div class="rm-pt"><small>ここを覚える</small><p>' + mx(it.p) + '</p></div>' : '');
      if (it.x) t += '<h2 class="rm-h">解説</h2><div class="rm-paper">' + paper(it.x, '解説') + '</div>';
      res.innerHTML = t; naoshi(u, q)(res, bs.map(function (b, k) { return (ans[k] || []).join('・'); }).join(' , '));
      function fin(r) {
        log.push([q, r, u]); mark(u, q, r);
        foot.innerHTML = '<button type="button" class="t-btn" data-nx>' + (i + 1 < qs.length ? '次の問題へ' : '結果を見る') + '</button>';
        on(foot, '[data-nx]', function () { if (i + 1 < qs.length) play(u, qs, i + 1, rd, log); else if (S.try) tryEnd(log.map(function (x) { return x[1]; })); else { log.rev = rev; end(u, log, rd); } });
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
  function grow(l, a, b, n, m) {   // 前 → 今 の完成度（棒が伸びる）
    var x = rate(a, n), y = rate(b, m || n);
    return '<div class="rm-gr"><p><span>' + l + '</span><span class="v">' + (x === y ? '' : '<small class="t-num">' + x + '％ →</small>') + '<b class="t-num">' + y + '</b>％</span></p><span class="rm-seg"><i class="old" style="width:' + x + '%"></i><i class="new" style="--w:' + Math.max(0, y - x) + '%"></i></span></div>';
  }
  function end(u, log, rd) {
    if (tan()) return GakubuTan.end(tanR(u), log, !!log.rev || log.some(function (x) { return x[2] !== u; }));
    var v = S.units[u], rev = log.some(function (x) { return x[2] !== u; }) || !!log.rev, ok = log.filter(function (x) { return x[1]; }).length, w = rev ? [] : wrong(u), us = S.home.units, C = count(u), U0 = log.u0 || C, P0 = log.p0 || total(true), P = total(true), fin = !rev && C.d === us[u].n, nw = fin && U0.d < us[u].n, nu = -1;
    for (var k = 1; k < us.length; k++) { var y = (u + k) % us.length; if (count(y).a < us[y].n) { nu = y; break; } }
    var t = top(S.c.name, '') + '<section class="rm-end' + (nw ? ' fin' : '') + '"><img class="t-ou" src="' + (fin ? '/app/img/962a635b18.webp' : S.c.art) + '" alt="">' + (nw ? '<span class="seal">' + CROWN + '</span>' : '') + '<p>' + (rev ? '今日の復習' : esc(v.t)) + '</p><h1>' + (nw ? P.fin + 'つ目の単元が完成しました' : fin ? '完成した単元です' : rev || rd ? 'やり直し、おつかれさまでした' : 'ここまで、おつかれさまでした') + '</h1></section>' +
      '<section class="rm-grow">' + (rev ? '' : grow('この単元', U0.d, C.d, us[u].n)) + grow(esc(S.c.name) + ' ぜんたい' + (S.home.words ? '（問題）' : ''), P0.d, P.d, P.n) + '</section>' +
      '<dl class="rm-facts"><div><dt>今回できた</dt><dd>' + num(ok, '/ ' + log.length + '問') + '</dd></div><div><dt>' + (rev ? '残りの復習' : '初回の正答率') + '</dt><dd>' + (rev ? num(P.due, '問') : num(pct(C.f, C.a), '%')) + '</dd></div><div><dt>やり直し</dt><dd>' + num(rev ? P.x : w.length, '問') + '</dd></div></dl><div class="rm-cta">';
    if (rev) { t += (P.due ? '<button type="button" class="t-btn" data-rev>つづけて復習する（' + Math.min(10, P.due) + '問）</button>' : '') + '<button type="button" class="t-btn' + (P.due ? ' ghost' : '') + '" data-home>講座のホームへ</button></div>'; var z = show(t); on(z, '[data-back]', drawHome); on(z, '[data-home]', drawHome); on(z, '[data-rev]', review); return; }
    if (w.length) t += '<button type="button" class="t-btn" data-redo>' + ic(I.redo) + '<span>×の ' + w.length + '問をやり直す</span></button>';
    var half = chu() && !rd && based(u) && C.a < us[u].n, dn = chu() && !rd && days().filter(function (d) { return d.us.indexOf(u) >= 0; })[0];   // きほんの5問が終わった所
    if (chu()) { var N2 = nextOf(); nu = N2 && N2.u !== u && N2.kind !== 'redo' ? N2.u : -1; }
    if (half) t = t.replace(/<h1>[^<]*<\/h1>/, '<h1>' + (dn && dn.ok ? esc(dn.t) + '、達成です' : 'きほん、できました') + '</h1>');
    if (nu >= 0) t += '<button type="button" class="t-btn' + (w.length ? ' ghost' : '') + '" data-nu><span>' + (chu() ? '次へ進む（' + us2(nu)[0] + '）' : '次の単元：' + esc(us[nu].t)) + '</span></button>';
    if (half) t += '<button type="button" class="t-btn ghost" data-half>この単元の のこり' + (us[u].n - KH) + '問も解く</button>';
    t += '<button type="button" class="t-btn ' + (w.length || nu >= 0 ? 'line' : '') + '" data-unit>この単元にもどる</button></div>';
    var s = show(t);
    on(s, '[data-back]', drawHome); on(s, '[data-unit]', function () { drawUnit(u); });
    on(s, '[data-half]', function () { goChu(u); }); on(s, '[data-redo]', function () { play(u, w, 0, true); }); on(s, '[data-nu]', function () { openUnit(nu, count(nu).a ? 'go' : ''); });
  }

  /* ---------- 古文単語帳 ---------- */
  function openWords() {
    if (S.words) return drawWords();
    var t; wait(); t = tok;
    (pv() ? Promise.resolve({ words: sampleWords() }) : api('room_words', { kouza: S.id })).then(function (r) { if (t !== tok) return; S.words = r.words; S.words.my = myOf(WORD); drawWords(); }).catch(function (e) { if (t === tok) fail(e, openWords); });
  }
  function drawWords() {
    var L = S.words.list, my = S.words.my, n = L.length, C = count(WORD), ng = L.filter(function (w) { return my[w[0]] && !my[w[0]][1]; }), T = day(), due = L.filter(function (w) { var m = my[w[0]]; return m && m[2] && m[2] < 4 && m[3] && m[3] <= T; });
    var t = top(S.c.name, '') + '<header class="rm-uh"><p>塾オリジナル</p><h1>イラスト古文単語' + n + '</h1></header><p class="rm-lead">訳を丸暗記せず、絵と「コアイメージ」で覚えます。</p>' + stairHTML(C, n, true);
    if (due.length || ng.length) t += '<div class="rm-cta">' + (due.length ? '<button type="button" class="t-btn" data-due>今日の復習（' + Math.min(20, due.length) + '語）</button>' : '') + (ng.length ? '<button type="button" class="t-btn' + (due.length ? ' ghost' : '') + '" data-ng>' + ic(I.redo) + '<span>まだの ' + ng.length + '語をやり直す</span></button>' : '') + '</div>';
    t += '<h2 class="t-sec"><span>' + STEP + '語ずつ進める</span></h2><div class="t-list">';
    for (var a = 0; a < n; a += STEP) {
      var g = L.slice(a, a + STEP), c = { s: [0, 0, 0, 0, 0], x: 0, d: 0 }; g.forEach(function (w) { var m = my[w[0]]; if (m) { c.s[m[2]]++; if (m[2]) c.d++; else c.x++; } });
      t += '<div class="t-row rm-w"><div class="t-main"><div class="t-title t-num">' + (a + 1) + '〜' + (a + g.length) + (c.d === g.length ? '<i class="cr">' + CROWN + '</i>' : '') + '</div><div class="rm-u-s"><span class="rm-seg">' + segs(c, g.length) + '</span><span class="t-nw"><span class="t-num">' + c.d + '</span> / ' + g.length + '語</span></div></div><div class="t-end"><button type="button" class="rm-mini" data-list="' + a + '">' + ic(I.list) + '<span>一覧</span></button><button type="button" class="rm-mini on" data-card="' + a + '">' + ic(I.card) + '<span>カード</span></button></div></div>';
    }
    t += '</div><h2 class="t-sec"><span>印刷して使う</span></h2><div class="rm-pdf one"><button type="button" data-pdf="w">' + ic(I.doc) + '<span>古文単語の一覧<small>PDF</small></span></button></div>' + RULE;
    var s = show(t);
    on(s, '[data-back]', drawHome);
    on(s, '[data-due]', function () { card(due.slice(0, 20), 0, []); });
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
    var w = g[i], L = g.length + (S.try && S.t.items ? S.t.items.length : 0), t = '<div class="rm-ptop"><button type="button" class="rm-x" data-quit aria-label="やめて単語帳にもどる">' + ic(I.x) + '</button><span class="rm-pbar"><i style="width:' + ((i + 1) / L * 100) + '%"></i></span><span class="rm-pn t-num">' + (i + 1) + ' / ' + L + '</span></div>' +
      '<div class="rm-card"><button type="button" class="rm-card-w" data-open><span class="rm-card-n t-num">' + w[0] + '</span><b>' + esc(w[1]) + '</b>' + (w[2] ? '<small>' + esc(w[2]) + '</small>' : '') + '<em>意味を思い出してから、押します</em></button><div class="rm-card-a"><div data-pic></div><p class="rm-core"><small>コアイメージ</small><strong>' + esc(w[4]) + '</strong></p>' + means(w) + more(w) + '</div></div><div class="rm-foot"><div class="rm-foot-in" id="rmFoot"><button type="button" class="t-btn" data-open>意味を見る</button></div></div>';
    var s = show(t, 'rm-play'), foot = s.querySelector('#rmFoot');
    on(s, '[data-quit]', S.try ? leave : drawWords);
    var my = tok, ready = pics(g, i).then(function () { if (my !== tok) return; [g[i], g[i + 1]].forEach(function (x) { if (x && S.words.img && S.words.img[x[0]]) { var im = new Image(); im.src = S.words.img[x[0]]; } }); });
    function open() {
      ready.then(function () { if (my === tok) s.querySelector('[data-pic]').innerHTML = pic(w); });
      s.querySelector('.rm-card').classList.add('open');
      foot.innerHTML = '<button type="button" class="t-btn rm-no" data-s="0"><span>まだ</span></button><button type="button" class="t-btn rm-yes" data-s="1"><span>おぼえた</span></button>';
      on(foot, '[data-s]', function (b) {
        var ok = b.dataset.s === '1'; mark(WORD, w[0], ok); log.push([w, ok]);
        if (i + 1 < g.length) card(g, i + 1, log); else if (S.try) tryPlay(log.map(function (x) { return [x[0][0], x[1], WORD]; })); else cardEnd(log);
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
  function sampleMath(u) { var K = S.c.koten ? window.KouzaKoten : window.KouzaMath; return K.load().then(function () { return { t: S.home.units[u].t, part: S.home.units[u].part, k: K.sampleK, items: K.sample(S.home.units[u].n) }; }); }
  function sampleUnit(u) {   // window.KouzaDemo … 紹介ページの画面写真を撮る道具（scripts/kouza-room/shots.mjs）が入れる見本問題
    var D = window.KouzaDemo;
    if (X().params.get('text') === '1') return sampleText(u);
    var q = svg(['次の空欄に当てはまる値を答えよ。', '(1) 3 + 4 = [ ア ]', '(2) 12 − 5 = [ イ ]'], 90), c = svg(['次のうち、偶数を選べ。[ ア ]', '① 3', '② 8', '③ 11', '④ 15'], 150), x = svg(['たし算と引き算の見本です。', '(1) 3 に 4 をたすと 7', '(2) 12 から 5 をひくと 7'], 90), n = S.home.units[u].n, L = [];
    for (var i = 0; i < n; i++) L.push({ t: ['計算のきほん', '式の見方', '文章の問題'][Math.floor(i / 5) % 3], lv: i % 5 === 4 ? '応用' : '基礎', q: i % 2 ? c : q, x: x, b: i % 2 ? [{ k: 'ア', v: '2', c: 4 }] : [{ k: 'ア', v: '7', n: 1 }, { k: 'イ', v: '7', n: 1 }], alt: '見本の問題' });
    if (n > 2) L[2].b = [{ k: 'ア', v: '見本の答え' }, { k: 'イ', v: '7' }];
    if (D) { L.forEach(function (x, k) { x.t = D.ts[Math.floor(k / 5) % D.ts.length]; }); L[Math.min(9, n - 1)] = D.item; }
    return { t: S.home.units[u].t, part: S.home.units[u].part, k: D && D.k, items: L };
  }
  function sampleText(u) {   // 文字の問題（社会）の見本
    if (X().params.get('mix') === '1') { var M = [];   // 中学生の講座の見本：文章・図・分数・数字の打ちこみ
      for (var j = 0; j < S.home.units[u].n; j++) M.push(j % 2 ? { t: '見本のテーマ', ps: '見本の文章です。朝、窓を開けると、庭が白くなっていた。__それ__を見た弟は、くつもはかずに外へ飛び出した。', s: '__それ__が指す物を、1つ選びなさい。', cs: ['開けた窓', '白くなった庭', '弟のくつ', '朝の空'], b: [{ k: '答え', v: '2', c: 4 }], e: '「それ」のすぐ前に「庭が白くなっていた」とある。', p: '指示語は、まず直前を見る' }
        : { t: '見本のテーマ', fg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 150" font-family="sans-serif" font-size="14"><path d="M40 120H220V40Z" fill="none" stroke="#111a2b" stroke-width="2"/><text x="120" y="140">6 cm</text><text x="228" y="86">4 cm</text></svg>', s: '図の三角形の面積を求めなさい。また、[[1/2]]＋[[1/3]]の分子を、分母を6として答えなさい。', b: [{ k: '面積', v: '12', n: 1, un: 'cm²' }, { k: '分子', v: '5', n: 1 }], e: '面積は 6×4×[[1/2]]＝12。[[1/2]]＋[[1/3]]＝[[5/6]]。', p: '三角形の面積＝底辺×高さ×[[1/2]]' });
      return { t: S.home.units[u].t, part: S.home.units[u].part, k: '見本のポイントです。<br>・三角形の面積＝底辺×高さ×[[1/2]]<br>・指示語は、まず直前を見る', items: M }; }
    var L = []; for (var i = 0; i < S.home.units[u].n; i++) L.push(i % 4 === 3 ? { t: '見本のテーマ', s: '見本の都市と、その場所の組合せとして正しいものを、1つ選びなさい。', cs: ['札幌 ― 九州地方', '福岡 ― 北海道地方', '仙台 ― 東北地方', '高松 ― 関東地方'], b: [{ k: '答え', v: '3', c: 4 }], e: '仙台は宮城県、札幌は北海道、福岡は九州地方、高松は四国地方の都市。', p: '仙台＝東北、高松＝四国' } : { t: '見本のテーマ', s: '日本でいちばん高い山は、標高3,776メートルの{北岳→富士山}である。', b: [{ k: '答え', v: '2', c: 2 }], e: '北岳は、富士山のつぎに高い、日本で2番目の山。山梨県にある。', p: '1位 富士山 → 2位 北岳' });
    return { t: S.home.units[u].t, part: S.home.units[u].part, items: L };
  }
  function sampleWords() { var L = [], img = {}; for (var i = 1; i <= S.home.words; i++) { L.push([i, ['みほん', 'たんごのれい', 'ながいたんごのみほん'][i % 3], i % 2 ? '見本' : '', i % 3 ? ['見本の意味', '二つ目の見本の意味', '三つ目'] : ['見本の意味'], '見本のコアイメージ', ['見本の解説です。単語のおぼえ方が、ここに出ます。', 'つづきの段落。'], 200]); img[i] = '/app/img/5a594d48d9.webp'; } return { list: L, my: myOf(WORD), img: img, wimg: true, video: 'x' }; }
  function sampleHome(id) {
    var c = window.Kouza.find(id), us = c.units || [['', [['見本の単元', 12], ['見本の単元2', 8]]]], h = { id: id, units: [], words: id === 'kobun' ? 300 : 0 }, D = window.KouzaDemo;
    us.forEach(function (g) { g[1].forEach(function (u) { h.units.push({ part: g[0], t: u[0], n: u[1] }); }); });
    demo(h, X().params.get('zero') === '1' ? 'zero' : X().params.get('prog') || 'half');
    if (D && h.units[D.u]) {   // 紹介の写真：見せたい単元が、とちゅうになるように
      var my = {}, n = h.units[D.u].n; for (var q = 1; q < Math.min(n, 10); q++) my[q] = q % 4 ? [q % 7 ? 1 : 0, 1, 1 + (q % 3), day(2)] : [0, 0, 0, '']; h.my[D.u] = my; h.last = { u: D.u, q: 9 };
    }
    return h;
  }
  function pvStep(step) {
    var D = window.KouzaDemo, u = Math.min(D ? D.u : S.home.last ? S.home.last.u : 1, S.home.units.length - 1);
    if (step === 'home') return drawHome();
    if (step === 'words' || step === 'card' || step === 'list') { S.words = sampleWords(); if (step === 'words') return drawWords(); if (step === 'list') { list(0); el().querySelector('.rm-wl li:nth-child(2) .rm-wt').click(); return; } card(S.words.list.slice(0, 25), 3, []); if (X().params.get('open') === '1') el().querySelector('.rm-card-w').click(); return; }
    if ((S.c.math || S.c.koten) && step !== 'end' && !(D && D.ts)) return loadUnit(u).then(function () { if (step === 'unit') return drawUnit(u); play(u, all(S.units[u]), +X().params.get('q') || 0); if (step === 'ans') el().querySelector('[data-see]').click(); });
    S.units[u] = sampleUnit(u);
    if (step === 'unit') return drawUnit(u);
    if (step === 'end') { var lg = [[1, true, u], [2, true, u], [3, false, u], [4, true, u]], my = myOf(u), n = S.home.units[u].n; if (X().params.get('fin') === '1') for (var q = 1; q <= n; q++) my[q] = [1, 1, 1, day(3)]; lg.u0 = count(u); lg.p0 = total(true); lg.u0.d = Math.max(0, lg.u0.d - 4); lg.p0.d -= 4; return end(u, lg); }
    play(u, all(S.units[u]), D ? Math.min(9, S.units[u].items.length - 1) : +X().params.get('q') || (step === 'self' ? 2 : step === 'ans' ? 1 : 0));
    if (step === 'ans') { el().querySelector('.rm-c[data-v="' + (X().params.get('text') === '1' ? 2 : 3) + '"]').click(); el().querySelector('[data-chk]').click(); }
    if (step === 'self') el().querySelector('[data-see]').click();
  }

  /* ---------- お試し（塾長 2026/12/22）：/app/ippan/?try=講座。登録もカードもなしで、買った人と同じ部屋で3問。問題はサーバーが選んだ物だけ（op try） ---------- */
  function tryPost(b) { return fetch('/.netlify/functions/ippan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'http'); return d; }); }); }
  function tryLog(step) { if (!S.sample) tryPost({ op: 'try_log', kouza: S.id, step: step }).catch(function () {}); }
  function tryOpen(id, sample) {
    var c = window.Kouza && window.Kouza.find(id); if (!c || !c.room) return false;
    S = { id: id, c: c, units: {}, home: { units: [], my: {}, days: [], last: null, words: 0 }, words: null, try: true, sample: !!sample }; wait('お試しを開いています'); var t = tok, k = ''; try { k = localStorage.getItem('kk_staff') || ''; } catch (e) {}
    (sample ? Promise.resolve({ try: sample }) : tryPost({ op: 'try', kouza: id, sk: k || undefined })).then(function (r) { if (t !== tok) return; S.t = r.try; tryStart(); }).catch(function () { if (t === tok) fail('', function () { tryOpen(id); }); });
    if (!sample) tryPost({ op: 'kouza_open' }).then(function (r) { window.Kouza._open(r.open, r.room); }).catch(function () {});
    return true;
  }
  function tryStart() {
    ls('kz_try_' + S.id, null); S.home.my = {}; S.home.days = []; tryLog('start');
    if (S.t.words) { S.home.words = S.t.words.list.length; S.words = { list: S.t.words.list, my: myOf(WORD), img: S.t.words.img, wimg: true, video: '' }; return card(S.words.list, 0, []); }
    tryPlay();
  }
  function tryPlay(log) {   // 問題（log … 先に古文単語をためした分）
    if (!S.t.items) return tryEnd(log.map(function (x) { return x[1]; }));
    if (log) { log.p0 = 0; log.u0 = 0; }
    S.t.items.forEach(function (x) { S.home.units[x.u] = { t: x.t, part: '', n: 0 }; var v = S.units[x.u] = S.units[x.u] || { t: x.t, part: '', items: [] }; v.items[x.q - 1] = x.it; });
    for (var i = 0; i < S.home.units.length; i++) if (!S.home.units[i]) S.home.units[i] = { t: '', part: '', n: 0 };
    var x = S.t.items.filter(function (x) { return x.it.m; })[0], my = tok, go = function () { if (my === tok) play(S.t.items[0].u, S.t.items.map(function (x) { return { u: x.u, q: x.q }; }), 0, true, log); };
    if (x) eng(x.it).load().then(go).catch(function () { if (my === tok) fail('', function () { tryPlay(log); }); }); else go();
  }
  function tryEnd(R) {
    var c = window.Kouza.find(S.id), n = R.length, ok = R.filter(Boolean).length, w = !!S.t.words && !S.t.items, mz = !!S.t.words && !!S.t.items, U = (c.units || []).reduce(function (a, g) { return a.concat(g[1]); }, []), N = U.reduce(function (a, u) { return a + u[1]; }, 0), P = window.Kouza.find(c.group || c.id), sib = (P.subs || []).filter(function (x) { return x.id !== S.id && window.Kouza.canTry(window.Kouza.find(x.id)); });
    tryLog('done');
    var s = show(top('講座の紹介', '') + '<section class="rm-end fin"><img class="t-ou" src="/app/img/962a635b18.webp" alt=""><p>' + esc(c.name) + 'のお試し</p><h1>' + (mz ? '最後まで、できました' : n + (w ? '語' : '問') + '、できました') + '</h1></section>' +
      '<p class="rm-try-l">' + (ok === n ? (w ? '全部、絵でおぼえられました。' : mz ? '単語も問題も、全部できました。' : '全部、正解です。') : (w ? '講座では、「まだ」の語が、日をおいてもう一度出てきます。' : '講座では、まちがえた問題が、日をおいてもう一度出てきます。')) + '</p>' +
      '<section class="rm-try-c"><h2>' + esc(c.name) + 'に入っている物</h2><dl><div><dt>単元</dt><dd>' + num(U.length, '') + '</dd></div><div><dt>問題</dt><dd>' + num(N, '問') + '</dd></div>' + (c.words ? '<div><dt>古文単語</dt><dd>' + num(c.words, '語') + '</dd></div>' : '') + '</dl><p>全部の問題に、解説がつきます。答えたその場で、1問ずつ確かめられます。完成度・復習・印刷用のプリントも使えます。</p>' +
      '<div class="rm-try-p"><span>1回だけのお支払いで、ずっと</span><strong><b class="t-num">' + Number(c.price).toLocaleString('ja-JP') + '</b>円<small>税込</small></strong></div>' +
      (c.open ? '<button type="button" class="t-btn" data-apply>続きをやる</button><small>家勉部にログインして、お申込みへ進みます' + (S.t.own ? '' : (mz ? '。いま解いた分は、記録に入ります' : '。いま解いた' + n + (w ? '語' : '問') + 'は、記録に入ります')) + '</small>' : '<p class="rm-try-w">受付は準備中です。始まったら、公式LINEでお知らせします</p>') + '</section>' +
      '<div class="rm-cta"><button type="button" class="t-btn ghost" data-again>' + ic(I.redo) + '<span>もう一度 解く</span></button></div>' +
      (sib.length ? '<section class="rm-try-s"><h2>ほかの' + (P.set ? '学年' : '科目') + 'をためす</h2><div>' + sib.map(function (x) { return '<a href="/app/ippan/?try=' + x.id + '">' + esc(x.name) + '</a>'; }).join('') + '</div></section>' : '') + '<p class="rm-rule">問題・解説の複製・配布・転載・SNSへの投稿は禁止です。</p>');
    on(s, '[data-back]', leave); on(s, '[data-again]', tryStart);
    on(s, '[data-apply]', function () { tryLog('apply'); setTimeout(function () { location.href = '/app/ippan/?kouza=' + S.id; }, 150); });
  }
  function tryMerge(id) {   // 買った後：お試しで解いた分を、まだ解いていない所にだけ入れる
    var k = ls('kz_try_' + id), l = S.home.last; if (!k || !k.length || X().look) return;
    ls('kz_try_' + id, null); k.forEach(function (x) { if (!myOf(x[0])[x[1]]) mark(x[0], x[1], !!x[2]); }); S.home.last = l;
  }

  function sampleTextItems() { var h = S, L; S = { home: { units: [{ t: '見本', part: '', n: 4 }] } }; L = sampleText(0).items; S = h; return L; }

  /* ---------- 外から使う所 ---------- */
  window.KouzaRoom = {
    _: { id: function () { return S && S.id; }, show: show, on: on, ic: ic, I: I, top: top, day: day, api: api, el: el, wait: wait, fail: function (e, again) { fail(e, again); }, tok: function () { return tok; }, mix: mix, rule: RULE, leave: function () { S = null; leave(); } },   // gakubu.js が使う
    tryOpen: tryOpen,
    trySample: function (id, step, open) {   // 見本（?pv=tryv）：中身は見本の問題
      var c = window.Kouza.find(id), w = id === 'kobun', a = sampleTextItems(), T = w ? { words: { list: [[1, 'みほん', '見本', ['見本の意味', '二つ目の意味'], '見本のコアイメージ', ['見本の解説です。'], 0], [2, 'たんごのれい', '', ['見本の意味'], '見本のコアイメージ', ['見本の解説です。'], 0]], img: { 1: '/app/img/5a594d48d9.webp', 2: '/app/img/5a594d48d9.webp' } } } : { items: [{ u: 1, q: 2, t: '見本の単元', it: a[0] }, { u: 1, q: 3, t: '見本の単元', it: a[3] }, { u: 2, q: 4, t: '見本の単元2', it: a[1] }] };
      if (open) window.Kouza._open({ shakai: true, kobun: true, chugaku: true }, {});
      tryOpen(id, T); if (step === 'end') setTimeout(function () { tryEnd(w ? [true, false] : [true, false, true]); }, 60);
    },
    open: function (id, back, go) {   // go … 'next'（つぎにやる所へまっすぐ）・'rev'（今日の復習へ）   // 講座の部屋を開く（id … sugaku1a など）
      if (window.Gakubu && Gakubu.isSet(id)) { S = null; if (window.Uni) Uni.at(id); return Gakubu.open(id, back || (window.Kouza.ctx.homeLabel && window.Kouza.ctx.homeLabel() ? 'もどる' : 'ホーム')); }   // 学部のホーム（gakubu.js）
      var c = window.Kouza && window.Kouza.find(id); if (!c || !c.room) return false;
      S = { id: id, c: c, units: {}, home: null, words: null, back: back || (window.Kouza.ctx.homeLabel && window.Kouza.ctx.homeLabel() ? 'もどる' : 'ホーム') };
      if (pv() && window.Gakubu && Gakubu.of(id)) { S.home = Gakubu.mihon(id); var pg = /^(u|go):(\d+)$/.exec(go || ''); if (go === 'rev') { var pr = nextOf(); pg = pr && [0, 'go', pr.u]; } else if (go === 'next') { var pn = nextOf(); pg = pn && [0, 'go', pn.u]; } if (!pg && /^\d$/.test(X().params.get('u') || '')) pg = [0, 'u', X().params.get('u')]; drawHome(); if (pg) openUnit(+pg[2], pg[1] === 'go' ? 'go' : ''); return true; }   // 学部別の見本
      if (pv() && go) { S.home = sampleHome(id); drawHome(); return true; }
      if (pv()) { S.home = sampleHome(id); pvStep(X().params.get('step') || 'home'); return true; }
      var t; wait(); t = tok; flush();
      api('room', { kouza: id }).then(function (r) { if (t !== tok) return; S.home = r.room;
        mix(id, S.home);
        tryMerge(id);
        var jp = /^q:(\d+):(\d+)$/.exec(go || ''); if (jp && S.home.units[jp[1]]) { drawHome(); wait(); t = tok; return loadUnit(+jp[1]).then(function () { if (t === tok) play(+jp[1], [+jp[2]], 0); }); }   // 運営の一覧から、その問題へまっすぐ
        var gu = /^(u|go):(\d+)$/.exec(go || ''); if (gu && S.home.units[gu[2]]) { drawHome(); return openUnit(+gu[2], gu[1] === 'go' ? 'go' : ''); }   // 学部のホームから、その単元へまっすぐ
        var nx = go === 'next' && nextOf(), rv = go === 'rev' && total(true).due; drawHome();
        if (rv) review(); else if (nx) { if (nx.kind === 'redo') redo(nx.u); else openUnit(nx.u, 'go'); } }).catch(function (e) { if (t === tok) fail(e, function () { window.KouzaRoom.open(id, back, go); }); });
      return true;
    }
  };
})();
