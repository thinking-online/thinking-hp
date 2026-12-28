/*
  大学・学部別講座：1冊 → 単元 → 問題 → 解説 → 終わり の画面。2026/12/28（塾長が案1に決めた形）
  単元の画面＝「始める前の1画面」。画面で解く（1問ずつ、すぐ解説）と、紙で解く（印刷 → 記号だけ入れる → まとめて丸つけ）を、同じ大きさで選ぶ
  2回目からは、つづき・まちがえた物・次の復習を先に出す。番号の表は、解いた後にだけ出す
  採点・記録は kouza-room.js の mark をそのまま使う（ここで新しい記録を作らない）。解きかけの答えだけ、この端末に置く（gk_wip）
  総合模試（kouza-moshi.js）と戦略編（kouza-yomi.js）の単元の画面は、それぞれのまま。学部別でない講座には効かない
  R … kouza-room.js の tanR()。★このファイル（公開）に講座の問題を書かない。下の D は、見本（?pv=room）のために書いた物
*/
(function () {
  'use strict';
  function X() { return window.IPB; }
  function is(id) { return !!(window.Gakubu && Gakubu.of(id)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function br(s) { return esc(s).replace(/&lt;br&gt;/g, '<br>'); }
  var TY = { '逆': '本文と逆', '記述なし': '本文に書いていない', 'すり替え': '人・物・数字のすり替え', '流用': '本文の語句の流用', '一部': '一部だけで足りない', '言い過ぎ': '言い過ぎ', '論理': '前後の流れに合わない', '流れ×': '前後の流れに合わない', '意味': '意味がちがう', '反意': '反対の意味', '反対': '反対の意味', '連想': '字面からの連想', '字義連想': '字面からの連想', '字義': '字面どおりに読んだ', '語法': '語の使い方', '文法': '文の形', '半分': '半分だけ正しい', '本文どおり': '本文に合っている', '記述あり': '本文に書いてある', '同頭': 'つづりが似ているだけ', '同型': '形が似ているだけ', '形似': '形が似ているだけ', '強弱': '強さがちがう', 'コロケーション': '語の結びつき', '話者': '話す人が合わない', '指示語': '指す物が見つからない', '応答': '受け答えが合わない', '順序': '話の順に合わない', '別義': '別の場面での意味', '近い名詞': '近くの名詞に引かれた', '寄せ集め': '本文の語の寄せ集め', '言い足りない': '言い足りない', '根拠なし': '本文に根拠がない' };
  function ty(t) { return String(t).split('・').map(function (x) { return TY[x] || x; })[0]; }

  /* 解きかけ（この端末だけ）。鍵は 部屋:種類と単元。古い物から捨てる */
  var mem = {};
  function wip(k, v) {
    var pv = X().PV && !X().look, o = mem; if (!pv) { try { o = JSON.parse(localStorage.getItem('gk_wip') || '{}') || {}; } catch (e) { o = {}; } }
    if (v === undefined) return o[k] && o[k].v;
    if (v === null) delete o[k]; else o[k] = { v: v, t: Date.now() };
    if (!pv) { Object.keys(o).sort(function (a, b) { return o[b].t - o[a].t; }).slice(60).forEach(function (x) { delete o[x]; }); try { localStorage.setItem('gk_wip', JSON.stringify(o)); } catch (e) {} }
  }
  function key(R, k) { return R.id + ':' + k + R.u; }

  /* ---------- 答える所の一覧。1つ＝{ q 問題の番号, i / id その中の場所, lab 紙と同じ名前, sh 短い番号, no この用紙の順番, ks 記号（無い物は、書いて自分で丸つけ）, v 正解, r 設問, m 問題 } ---------- */
  function places(it, q) {
    var m = it.m, o = [];
    if (!m || m.v || !m.q) return o;
    if (m.p) m.q.forEach(function (r, i) { o.push({ q: q, i: i, r: r, m: m, v: r.v, ks: r.k === 'T' ? ['T', 'F'] : r.o && /[MC]/.test(r.k) ? Object.keys(r.o) : null }); });
    else m.q.forEach(function (r) { if (r.k === 'G') r.b.forEach(function (b) { o.push({ q: q, id: 'g' + b[0], n: b[0], r: r, m: m, v: b[1], b: b, ks: Object.keys(r.o) }); }); else o.push({ q: q, id: r.k === 'U' ? 'u' + r.n : 's', r: r, m: m, v: r.v, ks: r.o ? Object.keys(r.o) : null }); });
    return o;
  }
  function cell(r) { return r.n && r.l && r.n.indexOf(r.l) === 0 ? r.n : ((r.l || '') + (r.n ? /^\d$/.test(r.n) && r.kind === 'text' ? ' ' + r.n + '.' : ' (' + r.n + ')' : '')).trim(); }   // 設問の印。印刷の PDF（scripts/kouza-room/eigo_print.js の cell）と同じ。片方を変えたら、もう片方も
  function list(R, qs) {   // のこりだけ・×だけの時も、名前は変えない（印刷した紙と合うように）
    var L = [], z = 0, one = R.v.items.length < 2;
    R.v.items.forEach(function (it, i) { var P = places(it, i + 1); P.forEach(function (p) { z++; var c = p.n ? cell({ l: p.r.l, n: p.n }) : !p.m.p && p.r.k === 'S' ? p.r.l || '' : cell(p.r);   // 会話の整序の n は、記号でなく指示の文
      p.gr = !one && P.length > 1 ? '問題' + (i + 1) : ''; p.lab = P.length > 1 ? (c || '問' + z) : one && c ? c : '問題' + (i + 1); p.sh = P.length > 1 ? z : i + 1; if (qs.indexOf(i + 1) >= 0) { p.no = L.length + 1; L.push(p); } }); }); return L;
  }
  function grH(p, L, i) { return p.gr && (!i || L[i - 1].gr !== p.gr) ? '<h2 class="gt-gr">' + p.gr + '</h2>' : ''; }   // 本文や会話が2つ以上ある単元の、「問題2」の見出し
  function all(R) { return R.v.items.map(function (_, i) { return i + 1; }); }
  function rest(R) { return all(R).filter(function (q) { return !R.my[q]; }); }
  function long(R) { return !!R.v.items[0].m.p; }
  function card(R) { return !!R.v.items[0].m.v; }
  function noun(R) { return R.v.items.every(function (it) { return places(it, 1).length < 2; }) ? '' : long(R) ? '本文' : !card(R) && talk(R.v.items[0].m) ? '会話' : ''; }   // 1つの中に答える所がいくつもある単元は、「本文2つ」「会話2つ」と数える（1文に1問だけの物は、ふつうに「2問」）
  function ko(n) { return n + (n < 10 ? 'つ' : 'こ'); }
  function talk(m) { return !!m.d && !(m.d.length === 1 && !m.d[0][0]); }
  /* めやすの時間：中身に「目安の分」がある物はその数。無い物は、選ぶ問い30秒・並べかえと書く問い1分・自己採点3分で数える（本文を読む分として、100語で40秒を足す） */
  function secs(it) { var m = it.m; if (!m || m.v || m.y) return 0; if (m.min) return m.min * 60; var w = (m.p || []).reduce(function (n, p) { return n + String(typeof p === 'string' ? p : p.t || '').split(/\s+/).length; }, 0); return places(it, 1).reduce(function (n, p) { return n + (p.ks ? 30 : p.r.k === 'J' ? 180 : 60); }, 0) + w * .4; }
  function mins(R, qs) { return Math.max(1, Math.round(qs.reduce(function (n, q) { return n + secs(R.v.items[q - 1]); }, 0) / 60)); }
  /* 1冊の画面で使う数 [答える所, 分]。scripts/kouza-room/su.mjs が、置き場の全部の単元から gakubu-su.js を作る時に使う */
  function su(items) { var mo = items[0].m && items[0].m.mo; return [items.reduce(function (n, it) { return n + places(it, 1).length; }, 0), mo ? mo.min || 0 : Math.round(items.reduce(function (n, it) { return n + secs(it); }, 0) / 60)]; }

  function grade(R, L, A) {   // 問題ごとに○×を付けて、記録に残す。返す物 { n 合った数, of, L [{…p, my, ok}], ty 型の数 }
    var by = {}, o = { n: 0, of: L.length, L: L, ty: {} };
    L.forEach(function (p) { (by[p.q] = by[p.q] || []).push(p); });
    Object.keys(by).forEach(function (q) {
      var P = by[q], m = P[0].m, J = m.p && window.KouzaEigo.judge(m, m.q.map(function (r, i) { return P[i].ks ? A[P[i].no] || '' : window.KouzaEigo.blank(r); }));   // 順不同・組の別解も、画面で解いた時と同じ決まりで
      P.forEach(function (p) { p.my = A[p.no] || ''; p.ok = !p.ks ? p.my === 'o' : J ? J[p.i] : p.my === p.v; if (p.ok) return o.n++; var w = p.ks && p.r.w && p.r.w[p.my], t = w && w[0] ? ty(w[0]) : p.ks && !p.my ? '答えていない' : ''; if (t) o.ty[t] = (o.ty[t] || 0) + 1; });
      R.mark(+q, P.filter(function (p) { return p.ok; }).length >= (m.go || P.length));
    });
    return o;
  }

  /* ---------- 部品 ---------- */
  var IC = {
    sc: '<svg class="gt-i" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="12" y="4" width="24" height="40" rx="4"/><path d="M18 13h12M18 18h8"/><rect x="17" y="24" width="14" height="5" rx="1.5" fill="currentColor"/><rect x="17" y="33" width="14" height="5" rx="1.5"/></svg>',
    pp: '<svg class="gt-i" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5h20l7 7v14M8 5v38h16"/><path d="M28 5v7h7M14 18h14M14 25h12M14 32h7"/><path d="M41 27L30 38l-1.5 5.5L34 42l11-11z" fill="currentColor"/></svg>' };
  function set(R) { return Gakubu.of(R.id); }
  function vk(R) { var r = set(R).rooms.filter(function (r) { return r.id === R.id; })[0]; return r.vols[0]; }
  function nm(R) { return Gakubu.vol(R.id); }
  function big(n, u) { return '<b class="t-num">' + n + '</b><small>' + u + '</small>'; }
  function where(R) {   // 本番のどの大問に効くか：単元の名前にあればそれ、無ければ巻から
    var h = Gakubu.HON[set(R).id], k = vk(R), t = /大問([IVX]+(?:[・〜][IVX]+)*)/.exec((R.v.part || '') + ' ' + R.v.t); if (t) return t[1];
    var x = h && h.q ? h.q.filter(function (q) { return q[3][k]; }).map(function (q) { return q[0]; }) : []; return x.length && x.length < 5 ? x.join('・') : '';
  }
  function wday(d) { return +d.slice(5, 7) + '/' + +d.slice(8) + '（' + '日月火水木金土'[new Date(d + 'T00:00:00Z').getUTCDay()] + '）'; }
  function revs(R) { var o = null, n = 0; for (var q in R.my) { var m = R.my[q]; if (m[2] && m[2] < 4 && m[3]) { if (!o || m[3] < o) { o = m[3]; n = 1; } else if (m[3] === o) n++; } } return o && { d: o, n: n }; }
  function revH(R) { var rv = revs(R); if (!rv) return ''; var td = window.KouzaRoom._.day(); return '<p class="gt-rv"><b>' + (rv.d <= td ? '今日が復習の日です' : '次の復習は ' + wday(rv.d)) + '</b><span>' + (noun(R) ? noun(R) + ko(rv.n) : rv.n + (card(R) ? '語' : '問')) + '。' + (rv.d <= td ? '' : 'この日になると、') + '学部のホームの「今日やること」に出ます</span></p>'; }
  function go(R, lab, a) { return '<button type="button" ' + a + '>' + lab + R.ic(R.I.chev) + '</button>'; }
  function head(R, cls) {
    var s = set(R), w = where(R), its = R.v.items, n = list(R, all(R)).length, t = R.v.t;
    return '<header class="gt-h ' + (cls || '') + '"><div class="p"><img src="/app/img/uni/' + Gakubu.uni(s.id) + '.webp" alt=""><p>Vol.' + vk(R) + '　' + esc(nm(R)) + '</p><h1' + (t.length > 8 ? ' class="l"' : '') + '>' + esc(t) + '</h1></div>' +
      '<dl>' + (w ? '<div><dt>本番で出る所</dt><dd><small>大問</small> <b>' + w + '</b></dd></div>' : '') + (card(R) ? '<div><dt>単語</dt><dd>' + big(its.length, '語') + '</dd></div>' : '<div><dt>' + (noun(R) ? '設問' + (its.length > 1 ? '（' + noun(R) + its.length + '）' : '') : '問題') + '</dt><dd>' + big(n, '問') + '</dd></div><div><dt>めやす</dt><dd>' + big(mins(R, all(R)), '分') + '</dd></div>') + '</dl></header>';
  }
  function aim(R) { return R.v.ne ? '<p class="gt-aim">' + esc(R.v.ne) + '</p>' : ''; }   // この単元で取れるようになる事（無くてもよい）
  function tip(R) { var lng = String(R.v.k || '').length > 130 || (String(R.v.k || '').match(/<br>/g) || []).length > 4; return R.v.k && !R.v.k.b ? '<section class="gt-tip"><h2>' + (card(R) ? '覚え方' : '解き方のコツ') + '</h2><p' + (lng ? ' class="cl"' : '') + '>' + br(R.v.k) + '</p>' + (lng ? '<button type="button" class="gt-a" data-more aria-expanded="false">続きを読む</button>' : '') + '</section>' : ''; }
  function two(a, b, w) { return '<div class="gt-2"><button type="button" class="sc" data-sc>' + IC.sc + '<b>画面で' + w + '</b><small>' + a + '</small></button><button type="button" class="pp" data-pp>' + IC.pp + '<b>紙で' + w + '</b><small>' + b + '</small></button></div>'; }
  function nums(R) {   // 番号の表。解いた後にだけ出す。色の説明も、今ある色だけ
    if (R.v.items.length < 2) return '';
    var use = {}, h = all(R).map(function (q) { var st = R.stat(R.my[q]); if (st[0]) use[st[0]] = st[1]; return '<button type="button" class="rm-q ' + st[0] + '" data-q="' + q + '" aria-label="' + q + '番（' + st[1] + '）"><b class="t-num">' + q + '</b>' + (st[0] === 'x' ? R.ic(R.I.x) : st[0] ? R.ic(R.I.check) : '') + '</button>'; }).join('');
    if (R.v.items.length > 40) { var bad = all(R).filter(function (q) { return R.my[q] && !R.my[q][2]; }).length; return '<details class="gt-n gt-nd"><summary>' + (card(R) ? '単語' : '問題') + 'ごとの結果<span>' + (bad ? 'まだ ' + bad : '') + '</span>' + R.ic(R.I.chev) + '</summary><div class="rm-nums">' + h + '</div></details>'; }   // 数が多い単元は、たたんでおく
    return '<section class="gt-n"><h2>' + (noun(R) || (card(R) ? '単語' : '問題')) + 'ごとの結果</h2><div class="rm-nums">' + h + '</div><p>' + ['lv1', 'lv2', 'lv3', 'lv4', 'x'].filter(function (k) { return use[k]; }).map(function (k) { return '<span><i class="' + (k === 'x' ? 'rm-lvx' : 'tg-' + k) + '"></i>' + use[k] + '</span>'; }).join('') + '<span>番号を押すと、そこから始まります</span></p></section>';
  }
  function next(R) { var us = R.home.units; for (var k = 1; k < us.length; k++) { var y = (R.u + k) % us.length; if (R.count(y).a < us[y].n) return y; } return -1; }
  function redoT(R, n) { var g = noun(R); return g ? R.v.items.length < 2 ? 'この' + g + 'を、もう一度解く' : 'まちがえた' + g + ko(n) + 'を、もう一度' : card(R) ? 'まだの' + n + '語を、もう一度' : 'まちがえた' + n + '問を、もう一度'; }
  function wire(R, s) {
    R.on(s, '[data-back]', R.drawHome); R.on(s, '[data-pp]', function () { paper(R); });
    R.on(s, '[data-q]', function (b) { R.play(all(R), +b.dataset.q - 1); }); R.on(s, '[data-pdf]', function (b) { R.pdf(b, b.dataset.pdf); });
    R.on(s, '[data-redo]', function () { R.play(R.wrong(), 0, true); }); R.on(s, '[data-nu]', function (b) { R.open(+b.dataset.nu); }); R.on(s, '[data-unit]', R.unit); R.on(s, '[data-ans]', function () { sheet(R); });
    R.on(s, '[data-more]', function (b) { var o = b.previousElementSibling.classList.toggle('cl'); b.textContent = o ? '続きを読む' : 'たたむ'; b.setAttribute('aria-expanded', String(!o)); });
    if (window.Gakubu && R.v.k && R.v.k.b) window.KouzaKoten.wire(s);
  }

  /* ========== 単元の画面 ========== */
  function unit(R) {
    var C = R.count(R.u), n = R.v.items.length, L = rest(R), w = R.wrong(), kp = wip(key(R, 'kami')), lg = long(R), g = noun(R), cd = card(R), wd = cd ? '覚える' : '解く', nu = next(R), t = R.top(nm(R), '') + '<div class="gt"><div class="l">' + head(R) + aim(R) + '</div><div class="r">';
    var hf = lg && L.length && wip(key(R, 'n') + ':' + L[0]), got = hf ? hf.a.filter(function (a) { return a && (typeof a === 'string' || (a.length ? a.some(Boolean) : a.t || a.pa)); }).length : 0;   // 長文の、解きかけの答え
    if (kp && L.length) t += '<section class="gt-now"><h2>紙で解いている途中です</h2><button type="button" class="t-btn" data-ans>解き終わった。答えを入れる</button><p><button type="button" class="gt-a" data-pp>問題をもう一度印刷する</button><br><button type="button" class="gt-a" data-sc>画面で解く方に変える</button></p></section>';
    else if (got) t += '<section class="gt-now"><h2>解きかけです<span>' + hf.a.length + '問中 ' + got + '問に答えた</span></h2><button type="button" class="t-btn" data-sc>つづきから</button><p><button type="button" class="gt-a" data-pp>紙で解く方に変える</button></p></section>' + tip(R);
    else if (!C.a) t += two(cd ? '見て、<br>めくって確かめる' : (g ? '1題' : '1問') + 'ずつ、<br>すぐ解説', cd ? '覚える紙と、<br>テスト' : '印刷して、<br>まとめて丸つけ', wd) + '<p class="gt-s">とちゅうでやめても、次はつづきから始まります。</p>' + tip(R);
    else if (L.length) t += '<section class="gt-now"><h2>' + (g ? 'のこりの' + g + ' ' + big(L.length, L.length < 10 ? 'つ' : 'こ') : 'のこり ' + big(L.length, cd ? '語' : '問')) + (cd ? '' : '<span>約' + mins(R, L) + '分</span>') + '</h2><button type="button" class="t-btn" data-sc>つづきから' + (cd ? '' : '（' + (g || '問題') + L[0] + '）') + '</button><p><button type="button" class="gt-a" data-pp>' + (cd ? '紙で覚える' : 'のこりを紙で解く') + '</button></p></section>' + nums(R) + tip(R);
    else t += '<section class="gt-now"><h2>' + (g && n < 2 ? 'この' + g + (C.d ? 'は、できました' : 'は、まだ目標に届いていません') : big(C.d, g ? C.d < 10 ? 'つ' : 'こ' : cd ? '語' : '問') + '<span>' + (g ? ko(n) : n) + (g ? '中、できた' + g : cd ? '語中、おぼえた語' : '問中、できた問題') + '</span>') + '</h2>' + (w.length ? '<button type="button" class="t-btn" data-redo>' + redoT(R, w.length) + '</button>' : nu >= 0 ? '<button type="button" class="t-btn" data-nu="' + nu + '">次の単元へ</button>' : '') + revH(R) + '</section>' + nums(R) +
      '<section class="gt-l">' + go(R, 'もう一度、全部を画面で' + wd, 'data-all') + go(R, cd ? '紙で覚える' : 'もう一度、全部を紙で解く', 'data-pp') + (cd ? '' : go(R, '解答・解説を紙で見る', 'data-pdf="a"')) + '</section>';
    var s = R.show(t + '</div></div>' + R.rule, 'gt-u'); wire(R, s);
    R.on(s, '[data-sc]', function () { wip(key(R, 'kami'), null); R.play(all(R), (L[0] || 1) - 1); }); R.on(s, '[data-all]', function () { R.play(all(R), 0); });
  }

  /* ========== 紙で解く ========== */
  function paper(R) {
    var L = rest(R).length ? rest(R) : all(R), pr = wip(key(R, 'kami')), s;
    if (card(R)) {
      s = R.show(R.top(R.v.t, '') + '<div class="gt-p"><h1>紙で覚える</h1><ol><li class="on"><i>1</i><div><h2>覚える紙</h2><p>意味は、赤シートでかくせます。</p><button type="button" class="t-btn" data-pdf="q">覚える紙を開く</button></div></li><li><i>2</i><div><h2>テスト</h2><p>点線で後ろに折ると、答えがかくれます。</p><button type="button" class="t-btn ghost" data-pdf="a">テストを開く</button></div></li></ol><p class="gt-s">おぼえたかどうかの記録は、画面のカードで残します。</p></div>', 'gt-u');
      R.on(s, '[data-back]', R.unit); return R.on(s, '[data-pdf]', function (b) { R.pdf(b, b.dataset.pdf); });
    }
    var ch = list(R, L).some(function (p) { return p.ks; });
    s = R.show(R.top(R.v.t, '') + '<div class="gt-p"><h1>紙で解く</h1><ol><li class="' + (pr ? 'ok' : 'on') + '"><i>1</i><div><h2>問題を印刷する</h2><p>印刷できない時は、そのまま開いて、ノートに答えを書いても使えます。</p><button type="button" class="t-btn' + (pr ? ' ghost' : '') + '" data-pdf="q">' + (pr ? '問題をもう一度開く' : '問題を開く・印刷する') + '</button></div></li>' +
      '<li' + (pr ? ' class="on"' : '') + '><i>2</i><div><h2>紙で解く<span>約' + mins(R, L) + '分</span></h2><p>答えを、紙に書いておきます。画面は閉じてもかまいません。</p></div></li><li><i>3</i><div><h2>丸つけ</h2><p>' + (ch ? '答えの記号を、番号順に押していきます。' : '正解を見ながら、自分で○か×を付けます。') + '</p><button type="button" class="t-btn' + (pr ? '' : ' ghost') + '" data-ans>解き終わった。' + (ch ? '答えを入れる' : '丸つけする') + '</button></div></li></ol><p class="gt-s">解答・解説の紙は、丸つけの後に開けます。</p></div>', 'gt-u');
    R.on(s, '[data-back]', R.unit); R.on(s, '[data-ans]', function () { sheet(R); }); R.on(s, '[data-pdf]', function (b) { wip(key(R, 'kami'), 1); R.pdf(b, 'q'); setTimeout(function () { if (document.body.contains(b) && s.querySelector('.gt-p') && s.contains(b)) paper(R); }, 900); });
  }
  function sheet(R) {   // 答えだけを一気に入れる。PC はキーボードの a〜d か 1〜4 で、つぎつぎ入る。書く問題は、次の画面で自分で丸つけ
    var qs = rest(R).length ? rest(R) : all(R), L = list(R, qs), K = L.filter(function (p) { return p.ks; }), A = wip(key(R, 'ans')) || {};
    if (!K.length) return selfC(R, L, A);
    var z = 0; while (z < K.length - 1 && A[K[z].no]) z++;
    var s = R.show(R.top('紙で解く', '') + '<div class="gt-e"><h1>答えを入れる</h1><p class="gt-s">紙に書いた記号を押します。空のままの問題は、×になります。<span class="gt-kb">キーボードでも入ります。</span></p>' + (K.length < L.length ? '<p class="gt-s">書いて答える' + (L.length - K.length) + '問は、次の画面で、正解を見ながら自分で丸つけします。</p>' : '') + '<div class="gt-rs">' + K.map(function (p, i) { return grH(p, K, i) + '<div class="gt-r' + (i === z ? ' cur' : '') + (p.ks.length > 4 ? ' m' : '') + '" data-row="' + i + '"><b>' + esc(p.lab) + '</b><div role="group" aria-label="' + esc(p.lab) + 'の答え">' + p.ks.map(function (k) { return '<button type="button" data-k="' + esc(k) + '" aria-pressed="' + (A[p.no] === k) + '">' + esc(k) + '</button>'; }).join('') + '</div></div>'; }).join('') + '</div></div><div class="rm-foot"><div class="rm-foot-in" id="gtF"></div></div>', 'gt-u gt-ft');
    function foot() { var n = K.filter(function (p) { return A[p.no]; }).length, f = s.querySelector('#gtF'); f.innerHTML = '<p class="gt-c"><b class="t-num">' + n + '</b> / ' + K.length + '問</p><button type="button" class="t-btn"' + (n ? '' : ' disabled') + ' data-ok>' + (K.length < L.length ? '書いた答えの丸つけへ' : '丸つけする') + '</button>'; f.querySelector('[data-ok]').onclick = function () { if (K.length < L.length) selfC(R, L, A); else done(R, L, A); }; }
    function put(i, k) { var p = K[i]; if (A[p.no] === k) delete A[p.no]; else { A[p.no] = k; z = Math.min(K.length - 1, i + 1); } wip(key(R, 'ans'), A); s.querySelectorAll('.gt-r').forEach(function (e, j) { e.classList.toggle('cur', j === z); e.querySelectorAll('[data-k]').forEach(function (b) { b.setAttribute('aria-pressed', String(A[K[j].no] === b.dataset.k)); }); }); foot(); }
    s.querySelectorAll('.gt-r [data-k]').forEach(function (b) { b.onclick = function () { put(+b.closest('.gt-r').dataset.row, b.dataset.k); }; });
    s._key = function (k) { if (!s.querySelector('.gt-r')) return false; var p = K[z], x = p.ks[+k - 1] || p.ks.filter(function (y) { return y.toLowerCase() === k; })[0]; if (!x) return false; if (A[p.no] === x) delete A[p.no]; put(z, x); var e = s.querySelector('.gt-r.cur'); if (e) e.scrollIntoView({ block: 'nearest' }); return true; };
    R.on(s, '[data-back]', function () { paper(R); }); foot();
  }
  function done(R, L, A) { wip(key(R, 'ans'), null); wip(key(R, 'kami'), null); result(R, grade(R, L, A)); }
  function selfC(R, L, A) {   // 書いて答える問題：正解を見ながら、自分で○か×
    var W = L.filter(function (p) { return !p.ks; });
    var s = R.show(R.top('答えを入れる', '') + '<div class="gt-e"><h1>自分で丸つけ</h1><p class="gt-s">正解と、紙に書いた答えを見くらべます。</p>' + W.map(function (p) { return '<section class="gt-w" data-w="' + p.no + '"><h2>' + (p.gr ? p.gr + ' ' : '') + esc(p.lab) + '</h2><p class="q">' + q1(p) + '</p>' + right(p) + '<div class="yn" role="group" aria-label="' + esc(p.lab) + 'は合っていたか"><button type="button" data-s="x" aria-pressed="' + (A[p.no] === 'x') + '">' + R.ic(R.I.x) + 'ちがった</button><button type="button" data-s="o" aria-pressed="' + (A[p.no] === 'o') + '">' + R.ic(R.I.o) + '合っていた</button></div></section>'; }).join('') + '</div><div class="rm-foot"><div class="rm-foot-in" id="gtF"></div></div>', 'gt-u gt-ft'); s._key = null;
    function foot() { var n = W.filter(function (p) { return A[p.no]; }).length, f = s.querySelector('#gtF'); f.innerHTML = '<p class="gt-c"><b class="t-num">' + n + '</b> / ' + W.length + '問</p><button type="button" class="t-btn"' + (n < W.length ? ' disabled' : '') + ' data-ok>結果を見る</button>'; f.querySelector('[data-ok]').onclick = function () { done(R, L, A); }; }
    s.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { var e = b.closest('[data-w]'); A[e.dataset.w] = b.dataset.s; wip(key(R, 'ans'), A); e.querySelectorAll('[data-s]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); foot(); }; });
    R.on(s, '[data-back]', function () { if (W.length < L.length) sheet(R); else paper(R); }); foot();
  }

  /* ---------- 問い・正解・自分の答えの見せ方（紙の丸つけと、画面の丸つけの後で同じ） ---------- */
  function txt(p, k) { var r = p.r; return r.k === 'T' ? k === 'T' ? '本文に合う' : '本文に合わない' : r.k === 'C' ? (r.o[k] || []).map(function (v, j) { return r.c[j] + '-' + v; }).join('　') : r.o && r.o[k] != null ? r.o[k] : ''; }
  function mk(t, r) { t = esc(t); if (r.u) t = t.replace(esc(r.u), '<u>' + esc(r.u) + '</u>'); return t.replace(/⟦(\S+?)\|(.+?)⟧/g, '<u><small>$1</small> $2</u>').replace(/\( ([1-9]\d?) \)/g, '(　　)').replace('【 X 】', '［　　　］'); }
  function q1(p) {
    var r = p.r, m = p.m, one = m.p && m.q.length < 2 && m.p.filter(function (t) { return typeof t === 'string' || t.j || t.t; }).map(function (t) { return typeof t === 'string' ? t : t.j || t.t; }).join(' ');   // 短い文に1問だけ（和訳・英訳など）は、その文を出す
    if (one && one.length < 420) return (r.i && !r.s ? '<small class="n">' + esc(r.i) + '</small>' : r.s ? '<small class="n" lang="en">' + esc(r.s) + '</small>' : '') + '<span' + (/[ぁ-ん]/.test(one) ? '' : ' lang="en"') + '>' + mk(one.replace(/【 \S+ 】/g, '【 X 】'), {}) + '</span>';
    if (m.p) return r.s ? '<span lang="en">' + esc(r.s) + '</span>' : esc(r.i || r.nt || (r.k === 'C' ? '組み合わせを選ぶ' : '')) + (r.k === 'M' && r.kind === 'err' ? '誤りのある下線部を選ぶ' : '');
    if (!talk(m)) return '<span lang="en">' + mk(m.d[0][1], r) + '</span>' + (r.k === 'S' && r.n ? '<small class="n">' + esc(r.n) + '</small>' : '');
    return r.k === 'G' ? '空所 (' + esc(p.n) + ') に入る物' : r.k === 'U' ? '<span lang="en">' + esc(r.u) + '</span>' : '空所 X の並べかえ' + (r.n ? '（' + esc(r.n) + '）' : '');
  }
  function right(p) {   // 正解の箱
    var r = p.r, x = p.b ? p.b[2] : r.x, hd = p.b ? p.b[3] : r.hd, h = '<div class="g"><small>' + (r.k === 'J' ? '模範解答' : '正解') + '</small>', en = r.k === 'J' ? r.lang === 'en' : r.k !== 'T' && r.k !== 'C';
    h += '<p class="v"' + (en ? ' lang="en"' : '') + '>' + (p.ks ? '<i>' + esc(p.v) + '</i>' + esc(txt(p, p.v)) : esc(r.v).replace(/\n/g, '<br>')) + '</p>';
    if (!p.ks && r.alt && r.alt.length) h += '<p class="al">ほかの正解：<span' + (en ? ' lang="en"' : '') + '>' + r.alt.map(function (a) { return esc(Array.isArray(a) ? a.join(' / ') : a); }).join('　') + '</span></p>';
    if (hd) h += '<p class="hd">' + esc(hd) + '</p>'; if (x) h += '<p>' + br(x) + '</p>';
    if (r.pt && r.pt.length && !p.ks) h += '<ul>' + r.pt.map(function (t) { return '<li><b>' + esc(t[0]) + '</b>' + (t[1] ? '　' + br(t[1]) : '') + '</li>'; }).join('') + '</ul>';
    h += '</div>'; if (r.ex && !p.ks) h += '<details class="ke-more gt-dx"><summary>くわしい解説</summary><dl>' + r.ex.map(function (e) { return '<div><dt>' + esc(e[0]) + '</dt><dd>' + [].concat(e[1]).map(br).join('<br>') + '</dd></div>'; }).join('') + '</dl></details>';
    return h;
  }
  function wrongB(p) { if (p.ok || !p.ks) return ''; var w = p.r.w && p.r.w[p.my]; return '<div class="b"><small>あなたの答え</small>' + (p.my ? '<p class="v"' + (/[TC]/.test(p.r.k) ? '' : ' lang="en"') + '><i>' + esc(p.my) + '</i>' + esc(txt(p, p.my)) + '</p>' + (w ? '<p>' + br(w[1]) + '</p>' : p.r.once || p.b ? '<p>これは、ほかの空所に入る答えです。</p>' : '') : '<p>答えていません</p>') + '</div>'; }

  /* ========== 紙の丸つけの後：答案用紙に○×。×の行だけ、解説が開いている ========== */
  function result(R, G) {
    var lg = long(R), L = G.L, op = {}, cur = null, ng = L.filter(function (p) { return !p.ok; }), w = R.wrong(), nu = next(R), T = Object.keys(G.ty).sort(function (a, b) { return G.ty[b] - G.ty[a]; }); ng.forEach(function (p) { op[p.no] = 1; });
    var s = R.show(R.top(nm(R), '') + '<div class="gy' + (lg ? ' lg' : '') + '" data-t="q">' + head(R, 'sm') + (lg ? '<div class="gy-tb" role="group" aria-label="見る物の切りかえ"><button type="button" data-t="q">答案用紙</button><button type="button" data-t="p">本文</button></div><section class="gy-p" id="gyP" aria-label="本文"></section>' : '') + '<section class="gy-s" id="gyS" aria-label="答案用紙"></section></div><div class="rm-foot"><div class="rm-foot-in"><button type="button" class="t-btn" ' + (w.length ? 'data-redo>' + redoT(R, w.length) : nu >= 0 ? 'data-nu="' + nu + '">次の単元へ' : 'data-back>この1冊にもどる') + '</button></div></div>', 'gt-u gt-ft' + (lg ? ' gy-lg' : '')); s._key = null;
    var box = s.querySelector('.gy'), S = s.querySelector('#gyS'), P = s.querySelector('#gyP');
    function draw() {
      S.innerHTML = '<div class="sc"><p>' + big(G.n, '問') + '<span>' + G.of + '問中、できた問題</span></p><small>' + (ng.length ? '×の行に、解説が出ます。○の行も押すと開きます。' : '全部できました。') + '</small></div>' + (T.length ? '<p class="ty"><b>まちがえ方</b>' + T.map(function (k) { return '<span>' + esc(k) + ' <b class="t-num">' + G.ty[k] + '</b>問</span>'; }).join('') + '</p>' : '') +
        '<ol>' + L.map(function (p, i) { var o = !!op[p.no], first = talk(p.m) && (p.no < 2 || L[p.no - 2].q !== p.q);
          return grH(p, L, i) + '<li class="' + (o ? 'op ' : '') + (p.ok ? 'o' : 'x') + '"><button type="button" class="h" data-o="' + p.no + '" aria-expanded="' + o + '"><b>' + esc(p.lab) + '</b><span class="t">' + (o ? '' : q1(p)) + '</span><em>' + R.ic(p.ok ? R.I.o : R.I.x) + (!p.ks ? '' : p.ok ? esc(p.my) : esc(p.my || 'なし') + '→' + esc(p.v)) + '</em></button>' +
            (o ? '<div class="c"><p class="s">' + q1(p) + '</p>' + (first ? '<details class="ke-more"><summary>会話を見る</summary><dl class="tk">' + p.m.d.map(function (d) { return '<div><dt>' + esc(d[0]) + '</dt><dd lang="en">' + mk(d[1], {}) + '</dd></div>'; }).join('') + '</dl></details>' : '') + '<div class="gt-ex">' + wrongB(p) + right(p) + '</div>' + (typeof p.m.ja === 'string' && p.m.ja ? '<p class="ja">' + esc(p.m.ja) + '</p>' : '') + (lg && p.r.p && p.r.p.length ? '<button type="button" class="gt-a" data-ev="' + p.no + '">本文の根拠を見る</button>' : '') + '</div>' : '') + '</li>'; }).join('') + '</ol>' +
        revH(R) + '<section class="gt-l">' + (w.length && nu >= 0 ? go(R, '<span>次の単元<b>' + esc(R.home.units[nu].t) + '</b></span>', 'data-nu="' + nu + '"') : '') + go(R, '解答・解説を紙で見る', 'data-pdf="a"') + go(R, 'この単元にもどる', 'data-unit') + '</section>';
      wire(R, s); R.on(s, '[data-back]', function (b) { if (b.closest('.rm-foot')) R.drawHome(); else R.unit(); });
      R.on(S, '[data-o]', function (b) { var no = +b.dataset.o, y = b.getBoundingClientRect().top; if (op[no]) delete op[no]; else op[no] = 1; cur = L[no - 1]; draw(); window.scrollBy(0, S.querySelector('[data-o="' + no + '"]').getBoundingClientRect().top - y); });
      R.on(S, '[data-ev]', function (b) { cur = L[+b.dataset.ev - 1]; text(); tab('p'); var e = P.querySelector('mark') || P.querySelector('.ev'); if (e) e.scrollIntoView({ block: 'center' }); });
      text();
    }
    function text() {   // 本文。開いている問いの根拠に色
      if (!lg) return; var p = cur || ng[0] || L[0], its = R.v.items, m = p.m, k = 0;
      P.innerHTML = (its.length > 1 ? '<h2>問題' + p.q + '</h2>' : '') + m.p.map(function (t) {
        if (t.h) return '<h3 lang="en">' + esc(t.h) + '</h3>'; if (t.j) return '<p>' + esc(t.j) + '</p>'; if (t.z) return window.KouzaZu ? '<div class="yn-z">' + KouzaZu(t.z) + '</div>' : '';
        var o = typeof t !== 'string', h = o ? t.t : t, ev = !o && (p.r.p || []).indexOf(++k) >= 0; if (ev) (p.r.hl || []).forEach(function (x) { if (x[0] === k) h = h.replace(x[1], function (y) { return '\u0001' + y + '\u0002'; }); });
        return '<p lang="en"' + (ev ? ' class="ev"' : '') + '>' + (t.w ? '<b>' + esc(t.w) + '</b>　' : '') + esc(h || '').replace(/\u0001/g, '<mark>').replace(/\u0002/g, '</mark>').replace(/⟦(.+?)\|(.+?)⟧/g, '<u>$2</u><sup>$1</sup>') + '</p>'; }).join('');
    }
    function tab(t) { box.dataset.t = t; s.querySelectorAll('.gy-tb [data-t]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.t === t)); }); window.scrollTo(0, 0); }
    s.querySelectorAll('.gy-tb [data-t]').forEach(function (b) { b.onclick = function () { tab(b.dataset.t); }; }); draw(); if (lg) tab('q');
  }

  /* ========== 画面で1問ずつ解いた後の、終わり ==========
     log … [問題, ○×, 単元, 答えの控え（kouza-eigo.js の info）]。rev … 今日の復習（単元をまたぐ） */
  function end(R, log, rev) {
    var L = [], T = {}, cd = card(R), lg = long(R), N = rev || cd ? [] : list(R, all(R)), u = cd ? '語' : '問';
    log.forEach(function (x) { var nn = N.filter(function (p) { return p.q === x[0]; }); (!rev && x[3] || [{ ok: x[1], my: '' }]).forEach(function (d, z) { L.push({ q: x[0], i: d.i, id: d.id, my: d.my, ok: d.ok, sh: (nn[z] || {}).sh || (rev ? L.length + 1 : x[0]), no: L.length + 1 }); var k = !d.ok && d.ty ? ty(d.ty) : ''; if (k) T[k] = (T[k] || 0) + 1; }); });
    var ok = L.filter(function (p) { return p.ok; }).length, w = rev ? [] : R.wrong(), nu = rev ? -1 : next(R), due = rev ? R.total.due : 0, tk = Object.keys(T).sort(function (a, b) { return T[b] - T[a]; }), tap = !rev && !cd;
    var main = rev ? due ? ['data-rev', 'つづけて復習する（' + Math.min(10, due) + '問）'] : ['data-leave', '学部のホームへ'] : w.length ? ['data-redo', redoT(R, w.length)] : nu >= 0 ? ['data-nu="' + nu + '"', '次の単元へ'] : ['data-back', 'この1冊にもどる'];
    var s = R.show(R.top(nm(R), '') + '<div class="gt gt-z"><div class="l"><section class="gt-sc"><p>' + (rev ? '今日の復習' : esc(R.v.t)) + '</p><h1>' + big(ok, u + (cd ? 'おぼえた' : 'できた')) + '<span>' + L.length + u + '中</span></h1>' + (L.length > 40 ? '' : '<div class="d">' + L.map(function (p) { var h = '<b class="t-num">' + p.sh + '</b>' + R.ic(p.ok ? R.I.o : R.I.x), c = ' class="' + (p.ok ? 'o' : 'x') + '" aria-label="' + p.sh + '番 ' + (p.ok ? 'できた' : 'まだ'); return tap ? '<button type="button"' + c + '。解説を見る" data-p="' + p.no + '">' + h + '</button>' : '<span role="img"' + c + '">' + h + '</span>'; }).join('') + '</div>' + (tap ? '<small>番号を押すと、その問題の解説が開きます</small>' : '')) + '</section></div><div class="r">' +
      '<section class="gt-now"><h2>次にやること</h2><button type="button" class="t-btn" ' + main[0] + '>' + main[1] + '</button></section>' +
      (tk.length ? '<section class="gt-ty"><h2>まちがえ方</h2><ul>' + tk.map(function (k) { return '<li><b>' + esc(k) + '</b><span>' + big(T[k], '問') + '</span></li>'; }).join('') + '</ul></section>' : '') + (rev ? '' : revH(R)) +
      '<section class="gt-l">' + (nu >= 0 && w.length ? go(R, '<span>次の単元<b>' + esc(R.home.units[nu].t) + '</b></span>', 'data-nu="' + nu + '"') : '') + (rev ? due ? go(R, '学部のホームへ', 'data-leave') : '' : go(R, 'この単元にもどる', 'data-unit')) + '</section></div></div>', 'gt-u');
    if (rev) { R.on(s, '[data-back]', R.drawHome); R.on(s, '[data-rev]', R.review); return R.on(s, '[data-leave]', R.leave); }
    wire(R, s);
    R.on(s, '[data-p]', function (b) {   // 丸つけの後に、その問題の解説だけを見る（1問の画面をそのまま使う。記録は動かさない）
      var p = L[+b.dataset.p - 1], a = R.v.items[p.q - 1].m.p ? [] : {}, back = function () { end(R, log); }; L.forEach(function (x) { if (x.q === p.q) a[x.i == null ? x.id : x.i] = x.my; });
      R.play1(p.q, { a: a, nx: '結果にもどる', sec: 0, cur: p.i || 0 }, p.sh, L[L.length - 1].sh, back, back);
    });
  }

  /* ========== 1冊の画面 ========== */
  function book(R) {
    var h = R.home, us = h.units, nx = R.next, s0 = set(R), T = R.total, pt = null, M = (window.GAKUBU_SU || {})[R.id], N = M && M.split(',').map(function (x) { return x.split(':').map(Number); }), kd = Gakubu.kind(R.id), H = h.hon || [];
    if (N && N.length !== us.length) N = null;   // 中身が変わって、数の表が古い時は出さない
    function inf(u, i) { var x = N && N[i], n = x && x[0] || 0; return !n ? u.n + (N || kd === 't' ? '語' : '問') : kd === 'm' ? n + '問・' + x[1] + '分' : (n !== u.n ? '本文' + ko(u.n) + '・' : '') + n + '問' + (x[1] ? '・約' + x[1] + '分' : ''); }
    var t = R.top(Gakubu.short(s0.id), '') + (R.look || '') + '<div class="gt gt-b"><div class="l">' + Gakubu.rh(R.id, T, us.length, nx && nx.u);
    if (T.due) t += '<section class="gt-now"><button type="button" class="t-btn ghost" data-rev>今日の復習 ' + T.due + '問</button></section>';
    if (nx) { var u = us[nx.u], c = nx.c, w = nx.kind === 'redo'; t += '<section class="gt-nx"><p>' + (w ? 'やり直し' : c.a ? 'つづきから' : T.a ? '次の単元' : '最初の単元') + '</p><h2>' + esc(u.t) + '</h2><p class="i">' + (w ? 'まちがえた ' + c.x : c.a ? 'のこり ' + (u.n - c.a) : '') + (w || c.a ? kd === 't' ? '語' : N && N[nx.u][0] !== u.n ? 'つ' : '問' : inf(u, nx.u)) + '</p><button type="button" class="t-btn" data-u="' + nx.u + '">' + (w ? 'この単元をひらく' : c.a ? 'つづきをひらく' : 'この単元をひらく') + '</button></section>'; }
    else t += '<p class="gt-s">この1冊は、全部できました。日をおくと、学部のホームに復習が出ます。</p>';
    if (H.length) t += '<section class="gt-l">' + go(R, '<span>この1冊を紙で' + (kd === 't' ? '覚える' : '解く') + '<b>全部の単元を、まとめて印刷</b></span>', 'data-hon') + '</section>';
    t += '</div><div class="r">';
    us.forEach(function (u, i) { if (u.part !== pt) { t += (pt === null ? '' : '</ul>') + (u.part ? '<h2>' + esc(u.part) + '</h2>' : '') + '<ul>'; pt = u.part; } var c = R.count(i), f = c.d >= u.n, rd = /（読む）$/.test(u.part || ''); t += '<li><button type="button" data-u="' + i + '"' + (nx && nx.u === i ? ' class="now"' : '') + '><span><b>' + esc(u.t) + '</b><small>' + (rd ? '読む章' : inf(u, i)) + '</small></span><em class="' + (f ? 'ok' : c.a ? 'ha' : '') + '">' + (f ? R.ic(R.I.check) + (rd ? '読んだ' : '完成') : c.a ? (c.x ? 'やり直し ' + c.x : c.d + ' / ' + u.n) : 'まだ') + '</em>' + R.ic(R.I.chev) + '</button></li>'; });
    var s = R.show(t + '</ul>' + '<details class="gk-rc"><summary>記録' + R.ic(R.I.chev) + '</summary>' + R.stair + R.record + '</details></div></div>' + R.rule, 'gt-u'); R.on(s, '[data-back]', R.leave); R.on(s, '[data-u]', function (b) { R.open(+b.dataset.u); }); R.on(s, '[data-rev]', R.review); R.on(s, '[data-hon]', function () { honP(R, H, kd); }); if (R.demo) R.on(s, '[data-demo]', R.demo);
  }
  function honP(R, H, kd) {   // 1冊まとめて印刷。本は置き場の 部屋/hon巻-q.pdf・-a.pdf（印刷の係が作る）。H … ある本の名前 ['1q','1a'…]
    var s0 = set(R), V = []; H.forEach(function (x) { var v = parseInt(x, 10); if (V.indexOf(v) < 0) V.push(v); }); V.sort(function (a, b) { return a - b; });
    var s = R.show(R.top(nm(R), '') + '<div class="gt-p"><h1>この1冊を紙で' + (kd === 't' ? '覚える' : '解く') + '</h1><p class="gt-s">表紙・もくじと、全部の単元が入っています。ページが多いので、もくじを見て、使う単元だけ印刷するのがおすすめです。</p>' + V.map(function (v) { return '<section class="gt-hn">' + Gakubu.hy(s0.id, v) + '<div><h2>' + esc(s0.vols[v][1]) + '</h2>' + (H.indexOf(v + 'q') >= 0 ? '<button type="button" class="t-btn" data-h="q" data-v="' + v + '">' + (kd === 't' ? '覚える紙の本' : '問題の本') + 'を開く</button>' : '') + (H.indexOf(v + 'a') >= 0 ? '<button type="button" class="t-btn ghost" data-h="a" data-v="' + v + '">' + (kd === 't' ? 'テストの本' : '解答・解説の本') + 'を開く</button>' : '') + '</div></section>'; }).join('') + '<p class="gt-s">' + (kd !== 'd' ? '' : '丸つけは、それぞれの単元の「紙で解く」から、答えを入れるとできます。') + '</p></div>' + R.rule, 'gt-u');
    R.on(s, '[data-back]', R.drawHome); R.on(s, '[data-h]', function (b) { R.pdf(b, 'h' + b.dataset.h, +b.dataset.v); });
  }

  /* ========== 問題の画面の手直し ========== */
  function dress(s, c) {   // 1問の画面を描いた直後
    if (c.no) return; s.classList.add('gt-q'); if (c.rev) s.classList.add('gt-rq'); var n = s.querySelector('.rm-pn'), yn = s.classList.contains('yn');
    if (n) n.innerHTML = yn && !c.rev ? (c.all > 1 ? '本文<b>' + c.pos + '</b> / ' + c.all : '') + (c.min ? (c.all > 1 ? '・' : '') + 'めやす<b>' + c.min + '</b>分' : '') : (c.card ? '' : '問<b>') + (c.card ? '<b>' : '') + c.pos + '</b> / ' + c.all + (c.card ? '語' : '');
    var b = s.querySelector('[data-quit]'); if (b) b.setAttribute('aria-label', 'やめて単元にもどる（次は、つづきから始まります）');
  }
  /* 丸つけの直後：選択肢を残して、どれが正解・どれを選んだかを見せる（答える所が1つの短い問題） */
  function after(o) {
    o.s.querySelectorAll('.ke-r > .ke-v').forEach(function (e) { var my = e.parentNode.querySelector(':scope > .ke-my'); if (my) e.parentNode.insertBefore(my, e); e.insertAdjacentHTML('beforebegin', '<small class="gt-ok">正解</small>'); });   // どの問題も「あなたの答え → 正解」の順で続ける
    var L = places({ m: o.m }, 1), p = L[0]; if (L.length !== 1 || !p.ks) return;
    p.my = o.how === 'gave' ? '' : o.A[p.id] || ''; p.ok = p.my === p.v; o.Q.hidden = false;
    o.Q.innerHTML = '<div class="ke-o gt-od' + (p.ks.every(function (k) { return p.r.o[k].length < 24; }) ? ' s2' : '') + '">' + p.ks.map(function (k) { return '<div class="' + (k === p.v ? 'ok' : k === p.my ? 'ng' : '') + '"><i>' + k + '</i><span lang="en">' + esc(p.r.o[k]) + '</span>' + (k === p.v ? '<small>' + (p.ok ? '正解・あなたの答え' : '正解') + '</small>' : k === p.my ? '<small>あなたの答え</small>' : '') + '</div>'; }).join('') + '</div>';
    var a = o.res.querySelector('.ke-r'); if (a) { var m = a.querySelector('.ke-more') || o.res.querySelector('.ke-r + .ke-more'), d = document.createElement('div'); d.className = 'gt-ex'; d.innerHTML = (o.how === 'gave' ? '' : wrongB(p)) + right(p); a.parentNode.replaceChild(d, a); if (m) d.appendChild(m); }
  }
  function solve(o) {   // 長文：描くたびに（Gakubu.after から）。いまの設問の1行目をいつも見せ、番号を「問1」に、主なボタンを1つに
    var r = o.m.q[o.cur], lab = cell(r);
    o.s.querySelectorAll('#ynNav [data-n]').forEach(function (b) { b.classList.add('w'); b.innerHTML = '<small>問</small>' + (+b.dataset.n + 1); });
    if (o.done) { var nx = o.foot.querySelector('[data-nx]'), q = o.foot.querySelector('.gk-q'); if (nx && q) nx.remove(); return; }
    var pb = o.s.querySelector('.rm-pbar i'); if (pb) pb.style.width = o.got / o.n * 100 + '%';   // 上の線は、答えた数
    var bar = o.s.querySelector('#ynBar'); if (!bar.querySelector('[data-shut]')) return;
    bar.innerHTML = '<button type="button" class="gt-pk" aria-expanded="' + !o.shut + '"><span class="n">問<b>' + (o.cur + 1) + '</b> / ' + o.n + '</span><span class="q"' + (r.s ? ' lang="en"' : '') + '>' + esc(r.s || r.i || '') + '</span><em>' + (o.shut ? '答える ▲' : '本文 ▼') + '</em></button>';
    bar.firstChild.onclick = function () { o.set(!o.shut); };
    if (o.got < o.n) { var e = document.createElement('button'); e.type = 'button'; e.className = 'gt-see'; e.textContent = o.got ? 'ここまでで丸つけ' : 'わからない'; e.onclick = o.chk; o.B.appendChild(e); }
    if (lab) { var k = o.B.querySelector('.ke-q'); if (k) k.insertAdjacentHTML('afterbegin', '<small class="gt-lab">' + esc(lab) + '</small>'); }
  }
  document.addEventListener('keydown', function (e) {   // PC：1〜4・a〜d で選ぶ、Enter で進む
    var s = document.querySelector('#s-room.gk.on'); if (!s || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName)) return;
    var k = e.key.toLowerCase(), f = document.activeElement;
    if (k === 'enter') { if (!s.classList.contains('rm-play') || f && f.matches && f.matches('button, a, summary, [tabindex]') && f.matches(':focus-visible') && !f.matches('.ke-o button')) return; var b = s.querySelector('.rm-foot .t-btn:not(.ghost):not(:disabled):not(.rm-no):not(.rm-yes)'); if (b) { e.preventDefault(); b.click(); } return; }
    if (!/^[1-9a-m]$/.test(k)) return;
    if (s._key && s.classList.contains('gt-ft')) { if (s._key(k)) e.preventDefault(); return; }
    if (!s.classList.contains('rm-play')) return; var L = [].slice.call(s.querySelectorAll('.ke-o button:not(:disabled)')), x = /\d/.test(k) ? L[+k - 1] : L.filter(function (y) { return (y.dataset.k || '').toLowerCase() === k; })[0]; if (x) { e.preventDefault(); x.click(); }
  });

  /* ---------- 見本の問題（講座の中身ではない） ---------- */
  var D = [
    ['The committee turned down the proposal because it would cost too much.', 'turned down', { a: 'improved', b: 'rejected', c: 'delayed', d: 'lowered' }, 'b', '（句動詞）〜を断る', '理由が「費用がかかりすぎる」なので、案を通さなかったと読めます。', { a: ['意味', '費用が高すぎる事は、案をよくした理由になりません。'], c: ['意味', '「遅らせる」なら、いつまで遅らせたかが続くのがふつうです。'], d: ['連想', 'down の「下げる」からの連想です。'] }, '費用がかかりすぎるので、委員会はその案を断った。'],
    ['She came across an old letter while cleaning the attic.', 'came across', { a: 'found by chance', b: 'crossed out', c: 'mailed', d: 'read aloud' }, 'a', '（句動詞）〜を偶然見つける', '掃除をしている時の話です。探していたのではなく、たまたま見つけています。', { b: ['連想', 'across の「横切る」からの連想です。'], c: ['意味', '古い手紙を、掃除中に出す話ではありません。'], d: ['意味', '声に出して読んだとは、どこにも書いてありません。'] }, '屋根裏を掃除していて、彼女は古い手紙を偶然見つけた。'],
    ['The new rule applies to everyone who works in the building.', 'applies to', { a: 'asks', b: 'is added to', c: 'concerns', d: 'permits' }, 'c', 'apply to 〜　〜に当てはまる', '主語が rule（規則）なので「〜に当てはまる・関係する」です。', { a: ['連想', 'apply for（申し込む）からの連想です。'], b: ['意味', '人に規則を足す、では意味が通りません。'], d: ['意味', '許可するとは、書いてありません。'] }, '新しい規則は、この建物で働く全員に当てはまる。'],
    ['It took him a while to figure out the ticket machine.', 'figure out', { a: 'draw', b: 'repair', c: 'count', d: 'understand' }, 'd', '（句動詞）〜が分かる', '券売機の使い方が分かるまでに時間がかかった、という文です。', { a: ['連想', 'figure の「図」からの連想です。'], b: ['意味', '機械がこわれていたとは、書いてありません。'], c: ['連想', 'figure の「数」からの連想です。'] }, '券売機の使い方が分かるまでに、彼は少し時間がかかった。'],
    ['The shop ran out of umbrellas on the first day of rain.', 'ran out of', { a: 'hurried past', b: 'had none left of', c: 'gave away', d: 'ordered more' }, 'b', '（句動詞）〜を切らす', '雨の初日に売れて、傘がなくなったと読めます。', { a: ['連想', 'run の「走る」からの連想です。'], c: ['意味', 'ただで配ったとは、書いてありません。'], d: ['意味', '注文は、なくなった後の話です。'] }, '雨が降った最初の日に、店の傘が売り切れた。'],
    ['We cannot rule out the possibility of a second delay.', 'rule out', { a: 'dismiss', b: 'govern', c: 'predict', d: 'cause' }, 'a', '（句動詞）〜の可能性を消す', 'the possibility（可能性）が目的語なので「ないと決める」です。', { b: ['連想', 'rule の「治める」からの連想です。'], c: ['意味', '可能性を予想できない、では文の向きが変わります。'], d: ['意味', '遅れの原因の話ではありません。'] }, 'もう一度遅れる可能性がないとは、言い切れない。'],
    ['The mayor’s speech was brief but to the point.', 'to the point', { a: 'sharp', b: 'nearly finished', c: 'relevant', d: 'famous' }, 'c', '（形容詞の働き）要点をついた', 'brief but（短いが）の後なので、よい向きの言葉が入ります。', { a: ['連想', 'point の「とがった先」からの連想です。'], b: ['意味', '終わりかけ、では but とつながりません。'], d: ['意味', '有名かどうかの話ではありません。'] }, '市長の話は、短いが要点をついていた。'],
    ['They put off the picnic until the following weekend.', 'put off', { a: 'cancelled', b: 'postponed', c: 'moved indoors', d: 'packed for' }, 'b', '（句動詞）〜を延期する', 'until the following weekend（次の週末まで）が手がかりです。', { a: ['意味', 'やめたのなら「次の週末まで」とは言いません。'], c: ['意味', '場所ではなく、日を変えています。'], d: ['連想', 'put の「入れる」からの連想です。'] }, '彼らはピクニックを、次の週末まで延期した。'],
    ['Her patience paid off when the plant finally bloomed.', 'paid off', { a: 'was used up', b: 'cost money', c: 'ended suddenly', d: 'brought a good result' }, 'd', '（句動詞）実を結ぶ', '「ついに花がさいた」時の話なので、よい結果になったと読みます。', { a: ['反意', '根気がつきた、では反対の意味になります。'], b: ['連想', 'pay の「払う」からの連想です。'], c: ['意味', '急に終わったとは、書いてありません。'] }, '植物がついに花をさかせ、彼女の根気が実を結んだ。'],
    ['The manual is hard to follow without pictures.', 'follow', { a: 'understand', b: 'chase', c: 'obey', d: 'carry' }, 'a', '（動詞）〜を理解する', '目的語は manual（説明書）です。絵がないと難しいと言っているので「分かる」です。', { b: ['連想', '「追いかける」は、いちばん知られた意味からの連想です。'], c: ['意味', '「従う」では、絵がないと難しい理由になりません。'], d: ['意味', '重さの話ではありません。'] }, 'その説明書は、絵がないと分かりにくい。']];
  function sample(U) {
    return U.n === 1 ? { t: U.t, part: U.part, k: '先に設問を1つ読み、本文の答えの所で止まる。選択肢は、本文の語をそのまま使っている物ほど、まず疑います。', items: [{ t: U.t, lv: '本番形式', b: [], m: Object.assign({}, Gakubu._mi, { q: Gakubu._mi.q.map(function (r, i) { return Object.assign({}, r, { l: '設問' + Math.min(4, i + 1), n: ['', 'A', 'イ', '1', '2'][i] }); }) }) }] }
      : { t: U.t, part: U.part, k: '下線をかくして、空所だと思って読みます。前後の語から入る意味を先に決めてから、選択肢を見ます。', items: D.map(function (x) { return { t: '語句の言い換え', lv: 'ドリル', b: [], m: { eigo: 1, d: [['', x[0]]], q: [{ k: 'U', n: '', u: x[1], o: x[2], v: x[3], hd: x[4], x: x[5], w: x[6] }], ja: x[7] } }; }) };
  }
  window.GakubuTan = { is: is, unit: unit, end: end, book: book, dress: dress, after: after, solve: solve, sample: sample, wip: wip, su: su, _places: places };
})();
