/*
  大学・学部別講座：1冊 → 単元 → 問題 → 解説 → 終わり の画面。2026/12/28 作（★見本の段階。?pv=room&c=wsho-goi&an=1 か an=2 の時だけ動く。塾長が決めたら、その案だけを残して全部の部屋へ広げる）
  案1「始める前の1画面」：単元の画面で、画面で解く・紙で解くを同じ大きさで選ぶ。1問ずつ解いて、すぐ解説
  案2「1枚の答案用紙」：単元の画面が、そのまま答案用紙。画面でも紙でも同じ用紙に答えを入れ、まとめて丸つけ。丸つけの後も同じ用紙に○×と解説が出る
  採点・記録は kouza-room.js の mark をそのまま使う（ここで新しい記録を作らない）。解きかけの答えだけ、この端末に置く（gk_wip）
  R … kouza-room.js の tanR()。★このファイル（公開）に講座の問題を書かない。下の見本の問題は、この見本のために書いた物
*/
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  function X() { return window.IPB; }
  function E() { return window.KouzaEigo; }
  function an() { return X() && X().PV === 'room' ? +Q.get('an') || 0 : 0; }
  function is(id) { return !!an() && !!(window.Gakubu && Gakubu.of(id)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var TY = { '連想': '字面からの連想', '反意': '反対の意味', '意味': '意味がちがう', '語法': '語の使い方', '文法': '文の形', '流用': '本文の語句の流用', '記述なし': '本文に書いていない', '逆': '本文と逆' };
  var mem = {};   // 解きかけ（見本では、この画面を閉じるまで）
  function wip(k, v) { if (v !== undefined) { if (v === null) delete mem[k]; else mem[k] = v; } return mem[k]; }

  /* ---------- 答える所の一覧（紙の答えを入れる・案2の用紙）。1つ＝{ q 問題の番号, i その中の何番目, id, ks 記号, v 正解, r 設問 } ---------- */
  function places(it, q) {
    var m = it.m, o = [];
    if (m.p) m.q.forEach(function (r, i) { o.push({ q: q, i: i, r: r, m: m, v: r.v, ks: r.k === 'T' ? ['T', 'F'] : r.o ? Object.keys(r.o) : null }); });
    else m.q.forEach(function (r) { if (r.k === 'G') r.b.forEach(function (b) { o.push({ q: q, id: 'g' + b[0], n: b[0], r: r, m: m, v: b[1], b: b, ks: Object.keys(r.o) }); }); else o.push({ q: q, id: r.k === 'U' ? 'u' + r.n : 's', r: r, m: m, v: r.v, ks: r.o ? Object.keys(r.o) : null }); });
    return o;
  }
  function cell(r) { return r.n && r.l && r.n.indexOf(r.l) === 0 ? r.n : ((r.l || '') + (r.n ? /^\d$/.test(r.n) && r.kind === 'text' ? ' ' + r.n + '.' : ' (' + r.n + ')' : '')).trim(); }   // 設問の印。印刷の PDF（scripts/kouza-room/eigo_print.js の cell）と同じ
  function list(R, qs) {   // no … この用紙の中の順番、lab … 紙と同じ名前（問題n ＋ 設問の印。のこりだけ・×だけの時も変えない）、sh … 終わりの表の短い番号
    var L = [], lab = 0; R.v.items.forEach(function (it, i) { places(it, i + 1).forEach(function (p) { ++lab; var c = p.n ? cell({ l: p.r.l, n: p.n }) : cell(p.r); p.lab = it.m.p || c ? (R.v.items.length > 1 ? '問題' + (i + 1) + ' ' : '') + (c || '問' + lab) : '問題' + (i + 1); p.sh = it.m.p ? lab : i + 1; if (qs.indexOf(i + 1) >= 0) { p.no = L.length + 1; L.push(p); } }); }); return L;
  }
  function all(R) { return R.v.items.map(function (_, i) { return i + 1; }); }
  function rest(R) { return all(R).filter(function (q) { return !R.my[q]; }); }
  function long(R) { return !!R.v.items[0].m.p; }
  function mins(R, qs) { var n = 0; qs.forEach(function (q) { var m = R.v.items[q - 1].m; n += m.min ? m.min * 60 : places(R.v.items[q - 1], q).length * 30; }); return Math.max(1, Math.round(n / 60)); }
  function grade(R, L, A) {   // 問題ごとに○×を付けて、記録に残す。返す物 { n 合った数, of, L [{…p, my, ok}], ty 型の数, q { 問題: ○× } }
    var by = {}, o = { n: 0, of: L.length, L: L, ty: {}, q: {} };
    L.forEach(function (p) { p.my = A[p.no] || ''; p.ok = p.my === p.v; if (p.ok) o.n++; else { var w = p.r.w && p.r.w[p.my], t = w && w[0] ? TY[w[0]] || w[0] : p.my ? '' : '答えていない'; if (t) o.ty[t] = (o.ty[t] || 0) + 1; } (by[p.q] = by[p.q] || []).push(p); });
    Object.keys(by).forEach(function (q) { var m = by[q][0].m, k = by[q].filter(function (p) { return p.ok; }).length; o.q[q] = k >= (m.go || by[q].length); R.mark(+q, o.q[q]); });
    return o;
  }

  /* ---------- 部品 ---------- */
  var IC = {
    sc: '<svg class="gt-i" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="12" y="4" width="24" height="40" rx="4"/><path d="M18 13h12M18 18h8"/><rect x="17" y="24" width="14" height="5" rx="1.5" fill="currentColor"/><rect x="17" y="33" width="14" height="5" rx="1.5"/></svg>',
    pp: '<svg class="gt-i" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5h20l7 7v14M8 5v38h16"/><path d="M28 5v7h7M14 18h14M14 25h12M14 32h7"/><path d="M41 27L30 38l-1.5 5.5L34 42l11-11z" fill="currentColor"/></svg>' };
  function set(R) { return window.Gakubu.of(R.id); }
  function vk(R) { return set(R).rooms.filter(function (r) { return r.id === R.id; })[0].vols[0]; }
  function big(n, u) { return '<b class="t-num">' + n + '</b><small>' + u + '</small>'; }
  function where(R) { var h = Gakubu.HON[set(R).id], k = vk(R), x = h && h.q ? h.q.filter(function (q) { return q[3][k]; }).map(function (q) { return q[0]; }) : []; return x.length ? x.join('・') : ''; }
  function wday(d) { return +d.slice(5, 7) + '/' + +d.slice(8) + '（' + '日月火水木金土'[new Date(d + 'T00:00:00Z').getUTCDay()] + '）'; }
  function revs(R) { var o = null, n = 0; for (var q in R.my) { var m = R.my[q]; if (m[2] && m[2] < 4 && m[3]) { if (!o || m[3] < o) { o = m[3]; n = 1; } else if (m[3] === o) n++; } } return o && { d: o, n: n }; }
  function bar(R) {   // 見本の切りかえ（見本の時だけ）
    var st = Q.get('st') || 'zero', a = an(), l = Q.get('u') === '3', H = function (o) { var q = new URLSearchParams(Q); for (var k in o) q.set(k, o[k]); return '?' + q; };
    function g(L) { return '<span>' + L.map(function (x) { return '<a href="' + esc(x[1]) + '"' + (x[2] ? ' class="on"' : '') + '>' + x[0] + '</a>'; }).join('') + '</span>'; }
    return '<nav class="gt-pv" aria-label="見本の切りかえ">' + g([['案1', H({ an: 1 }), a === 1], ['案2', H({ an: 2 }), a === 2]]) + g([['短い問題', H({ u: 0 }), !l], ['長文', H({ u: 3 }), l]]) + g([['初めて', H({ st: 'zero' }), st === 'zero'], ['とちゅう', H({ st: 'half' }), st === 'half'], ['終わった後', H({ st: 'full' }), st === 'full']].filter(function (x, i) { return !l || i !== 1; })) + '</nav>';
  }
  function head(R, cls) {
    var s = set(R), w = where(R), n = list(R, all(R)).length;
    return '<header class="gt-h ' + (cls || '') + '"><div class="p"><img src="/app/img/uni/' + Gakubu.uni(s.id) + '.webp" alt=""><p>Vol.' + vk(R) + '　' + esc(R.c.name.replace(/^.* /, '')) + '</p><h1>' + esc(R.v.t) + '</h1></div>' +
      '<dl>' + (w ? '<div><dt>本番で出る所</dt><dd><small>大問</small> <b>' + w + '</b></dd></div>' : '') + '<div><dt>' + (long(R) ? '本文' + R.v.items.length + 'つの設問' : '問題') + '</dt><dd>' + big(n, '問') + '</dd></div><div><dt>めやす</dt><dd>' + big(mins(R, all(R)), '分') + '</dd></div></dl></header>';
  }
  function aim(R) { return R.v.ne ? '<p class="gt-aim">' + esc(R.v.ne) + '</p>' : ''; }
  function tip(R) { return R.v.k ? '<section class="gt-tip"><h2>解き方のコツ</h2><p>' + esc(R.v.k) + '</p></section>' : ''; }
  function two(a, b) { return '<div class="gt-2"><button type="button" class="sc" data-sc>' + IC.sc + '<b>画面で解く</b><small>' + a + '</small></button><button type="button" class="pp" data-pp>' + IC.pp + '<b>紙で解く</b><small>' + b + '</small></button></div>'; }
  function nums(R) {   // 番号の表。解いた後にだけ出す。色の説明も、今ある色だけ
    var use = {}, h = all(R).map(function (q) { var st = R.stat(R.my[q]); if (st[0]) use[st[0]] = st[1]; return '<button type="button" class="rm-q ' + st[0] + '" data-q="' + q + '" aria-label="問' + q + '（' + st[1] + '）"><b class="t-num">' + q + '</b>' + (st[0] === 'x' ? R.ic(R.I.x) : st[0] ? R.ic(R.I.check) : '') + '</button>'; }).join('');
    return '<section class="gt-n"><h2>問題ごとの結果</h2><div class="rm-nums">' + h + '</div><p>' + ['lv1', 'lv2', 'lv3', 'lv4', 'x'].filter(function (k) { return use[k]; }).map(function (k) { return '<span><i class="' + (k === 'x' ? 'rm-lvx' : 'tg-' + k) + '"></i>' + use[k] + '</span>'; }).join('') + '<span>番号を押すと、その問題へ</span></p></section>';
  }
  function next(R) { var us = R.home.units; for (var k = 1; k < us.length; k++) { var y = (R.u + k) % us.length; if (R.count(y).a < us[y].n) return y; } return -1; }
  function wire(R, s) {
    R.on(s, '[data-back]', R.drawHome); R.on(s, '[data-pp]', function () { paper(R); });
    R.on(s, '[data-q]', function (b) { R.play(all(R), +b.dataset.q - 1); }); R.on(s, '[data-pdf]', function (b) { pdf(R, b, b.dataset.pdf); });
    R.on(s, '[data-redo]', function () { R.play(R.wrong(), 0, true); }); R.on(s, '[data-nu]', function (b) { R.open(+b.dataset.nu); }); R.on(s, '[data-unit]', function () { R.unit(); }); R.on(s, '[data-ans]', function () { sheet(R); });
  }

  /* ========== 案1：単元の画面 ========== */
  function unit(R) {
    if (an() === 2) return yoshi(R);   // 案1は、画面＝1問ずつ、紙＝答案用紙でまとめて（丸つけの後は yoshi の用紙）
    var C = R.count(R.u), n = R.v.items.length, L = rest(R), w = R.wrong(), rv = revs(R), kp = wip('kami' + R.u), t = bar(R) + R.top(R.c.name.replace(/^.* /, ''), '') + '<div class="gt">' + '<div class="l">' + head(R) + aim(R) + '</div><div class="r">';
    var hf = long(R) && L.length && wip('n' + R.u + ':' + L[0]), got = hf ? hf.a.filter(Boolean).length : 0;   // 長文の、解きかけの答え
    if (kp && L.length) t += '<section class="gt-now"><h2>紙で解いている途中です</h2><button type="button" class="t-btn" data-ans>解き終わった。答えを入れる</button><p><button type="button" class="gt-a" data-pp>問題をもう一度印刷する</button></p></section>' + '<p class="gt-or"><button type="button" class="gt-a" data-sc>画面で解く方に変える</button></p>';
    else if (got) t += '<section class="gt-now"><h2>解きかけです<span>' + hf.a.length + '問中 ' + got + '問に答えた</span></h2><button type="button" class="t-btn" data-sc>つづきから</button><p><button type="button" class="gt-a" data-pp>紙で解く方に変える</button></p></section>' + tip(R);
    else if (!C.a) t += two('1問ずつ、<br>すぐ解説', '印刷して、<br>まとめて丸つけ') + '<p class="gt-s">とちゅうでやめても、次はつづきから始まります。</p>' + tip(R);
    else if (L.length) t += '<section class="gt-now"><h2>のこり ' + big(L.length, '問') + '<span>約' + mins(R, L) + '分</span></h2><button type="button" class="t-btn" data-sc>つづきから（問' + L[0] + '）</button><p><button type="button" class="gt-a" data-pp>のこりを紙で解く</button></p></section>' + nums(R) + tip(R);
    else t += '<section class="gt-now"><h2>' + big(C.d, '問') + '<span>' + n + '問中、できた問題</span></h2>' + (w.length ? '<button type="button" class="t-btn" data-redo>まちがえた' + w.length + '問だけ、もう一度</button>' : next(R) >= 0 ? '<button type="button" class="t-btn" data-nu="' + next(R) + '">次の単元へ</button>' : '') + (rv ? '<p class="gt-rv"><b>次の復習は ' + wday(rv.d) + '</b><span>' + rv.n + '問。この日になると、学部のホームの「今日やること」に出ます</span></p>' : '') + '</section>' + nums(R) +
      '<section class="gt-l"><button type="button" data-all>もう一度、全部を画面で解く' + R.ic(R.I.chev) + '</button><button type="button" data-pp>もう一度、全部を紙で解く' + R.ic(R.I.chev) + '</button><button type="button" data-pdf="a">解答・解説を紙で見る' + R.ic(R.I.chev) + '</button></section>';
    var s = R.show(t + '</div></div>' + R.rule, 'gt-u'); wire(R, s);
    R.on(s, '[data-sc]', function () { wip('kami' + R.u, null); R.play(all(R), (L[0] || 1) - 1); }); R.on(s, '[data-all]', function () { R.play(all(R), 0); });
  }

  /* ========== 紙で解く（案1） ========== */
  function paper(R) {
    var L = rest(R).length ? rest(R) : all(R), pr = wip('kami' + R.u);
    var s = R.show(bar(R) + R.top(R.v.t, '') + '<div class="gt-p"><h1>紙で解く</h1><ol><li class="' + (pr ? 'ok' : 'on') + '"><i>1</i><div><h2>問題を印刷する</h2><p>印刷できない時は、そのまま開いて、ノートに答えを書いても使えます。</p><button type="button" class="t-btn' + (pr ? ' ghost' : '') + '" data-pdf="q">' + (pr ? '問題をもう一度開く' : '問題を開く・印刷する') + '</button></div></li>' +
      '<li' + (pr ? ' class="on"' : '') + '><i>2</i><div><h2>紙で解く<span>約' + mins(R, L) + '分</span></h2><p>答えの記号を、紙に書いておきます。画面は閉じてもかまいません。</p></div></li><li><i>3</i><div><h2>答えを入れて、丸つけ</h2><p>記号だけを、番号順に押していきます。</p><button type="button" class="t-btn' + (pr ? '' : ' ghost') + '" data-ans>解き終わった。答えを入れる</button></div></li></ol><p class="gt-s">解答・解説の紙は、丸つけの後に開けます。</p></div>', 'gt-u');
    R.on(s, '[data-back]', function () { R.unit(); }); R.on(s, '[data-ans]', function () { sheet(R); }); R.on(s, '[data-pdf]', function (b) { wip('kami' + R.u, 1); pdf(R, b, 'q'); paper(R); });
  }
  function rowH(p, a, cur) { return '<div class="gt-r' + (cur ? ' cur' : '') + '" data-row="' + p.no + '"><b>' + esc(p.lab) + '</b><div role="group" aria-label="' + esc(p.lab) + 'の答え">' + (p.ks || []).map(function (k) { return '<button type="button" data-k="' + k + '" aria-pressed="' + (a === k) + '">' + k + '</button>'; }).join('') + '</div></div>'; }
  function sheet(R) {   // 答えだけを一気に入れる。PC はキーボードの a〜d か 1〜4 で、つぎつぎ入る
    var qs = rest(R).length ? rest(R) : all(R), L = list(R, qs), A = wip('ans' + R.u) || {}, cur = 1; while (A[cur] && cur < L.length) cur++;
    var s = R.show(R.top('紙で解く', '') + '<div class="gt-e"><h1>答えを入れる</h1><p class="gt-s">紙に書いた記号を押します。空のままの問題は、×になります。<span class="gt-kb">キーボードの a〜d でも入ります。</span></p><div class="gt-rs">' + L.map(function (p) { return rowH(p, A[p.no], p.no === cur); }).join('') + '</div></div><div class="rm-foot"><div class="rm-foot-in" id="gtF"></div></div>', 'gt-u gt-ft');
    function foot() { var n = Object.keys(A).length, f = s.querySelector('#gtF'); f.innerHTML = '<p class="gt-c"><b class="t-num">' + n + '</b> / ' + L.length + '問</p><button type="button" class="t-btn"' + (n ? '' : ' disabled') + ' data-ok>丸つけする</button>'; f.querySelector('[data-ok]').onclick = function () { wip('ans' + R.u, null); wip('kami' + R.u, null); yoshi(R, grade(R, L, A)); }; }
    function put(no, k) { A[no] = A[no] === k ? undefined : k; if (!A[no]) delete A[no]; else cur = Math.min(L.length, no + 1); wip('ans' + R.u, A); s.querySelectorAll('.gt-r').forEach(function (e) { var i = +e.dataset.row; e.classList.toggle('cur', i === cur); e.querySelectorAll('[data-k]').forEach(function (b) { b.setAttribute('aria-pressed', String(A[i] === b.dataset.k)); }); }); foot(); }
    s.querySelectorAll('.gt-r [data-k]').forEach(function (b) { b.onclick = function () { put(+b.closest('.gt-r').dataset.row, b.dataset.k); }; });
    s._key = function (k) { var p = L[cur - 1], x = p.ks[+k - 1] || (p.ks.indexOf(k) >= 0 ? k : ''); if (!x) return false; if (A[cur] === x) delete A[cur]; put(cur, x); var e = s.querySelector('.gt-r.cur'); if (e) e.scrollIntoView({ block: 'nearest' }); return true; };
    R.on(s, '[data-back]', function () { paper(R); }); foot();
  }

  /* ========== 終わり（画面でも紙でも同じ） ==========
     o … { n, of, L, ty }、pp … 紙で解いた */
  function fin(R, o, pp) {
    var ng = o.L.filter(function (p) { return !p.ok; }), nu = next(R), rv = revs(R), ty = Object.keys(o.ty).sort(function (a, b) { return o.ty[b] - o.ty[a]; });
    var main = ng.length ? ['data-redo', long(R) ? 'この本文を、もう一度解く' : 'まちがえた' + ng.length + '問を、もう一度'] : nu >= 0 ? ['data-nu="' + nu + '"', '次の単元へ'] : ['data-back', 'この1冊にもどる'];
    if (/redo/.test(main[0]) && !R.wrong().length) main = nu >= 0 ? ['data-nu="' + nu + '"', '次の単元へ'] : ['data-back', 'この1冊にもどる'];
    var t = bar(R) + R.top(R.c.name.replace(/^.* /, ''), '') + '<div class="gt gt-z"><div class="l"><section class="gt-sc"><p>' + esc(R.v.t) + '</p><h1>' + big(o.n, '問できた') + '<span>' + o.of + '問中</span></h1><div class="d">' + o.L.map(function (p) { return '<button type="button" class="' + (p.ok ? 'o' : 'x') + '" data-p="' + p.no + '" aria-label="' + esc(p.lab) + ' ' + (p.ok ? '正解' : '不正解') + '。解説を見る"><b class="t-num">' + p.sh + '</b>' + R.ic(p.ok ? R.I.o : R.I.x) + '</button>'; }).join('') + '</div><small>番号を押すと、その問題の解説が開きます</small></section></div><div class="r">' +
      '<section class="gt-now"><h2>次にやること</h2><button type="button" class="t-btn" ' + main[0] + '>' + main[1] + '</button></section>' +
      (ty.length ? '<section class="gt-ty"><h2>まちがえ方</h2><ul>' + ty.map(function (k) { return '<li><b>' + esc(k) + '</b><span>' + big(o.ty[k], '問') + '</span></li>'; }).join('') + '</ul></section>' : '') +
      (rv ? '<p class="gt-rv"><b>次の復習は ' + wday(rv.d) + '</b><span>' + (long(R) ? 'この本文' : rv.n + '問') + '。この日になると、学部のホームの「今日やること」に出ます</span></p>' : '') +
      '<section class="gt-l">' + (nu >= 0 && !/nu/.test(main[0]) ? '<button type="button" data-nu="' + nu + '"><span>次の単元<b>' + esc(R.home.units[nu].t) + '</b></span>' + R.ic(R.I.chev) + '</button>' : '') + (pp ? '<button type="button" data-pdf="a">解答・解説を紙で見る' + R.ic(R.I.chev) + '</button>' : '') + '<button type="button" data-unit>この単元にもどる' + R.ic(R.I.chev) + '</button></section></div></div>';
    var s = R.show(t, 'gt-u'); wire(R, s);
    R.on(s, '[data-p]', function (b) { why(R, o, [o.L[+b.dataset.p - 1]], 0, pp); });
  }
  function why(R, o, W, i, pp) {   // 丸つけの後に、解説を1問ずつ（1問の画面をそのまま使う。記録は動かさない）
    var p = W[i], it = R.v.items[p.q - 1], lg = !!it.m.p, a;
    if (lg) { a = []; o.L.forEach(function (x) { if (x.q === p.q) a[x.i] = x.my; }); } else { a = {}; o.L.forEach(function (x) { if (x.q === p.q) a[x.id] = x.my; }); }
    var last = lg || i + 1 >= W.length, back = function () { fin(R, o, pp); };
    R.play1(p.q, { a: a, nx: last ? '結果にもどる' : '次の解説へ', sec: 0, cur: lg ? p.i : 0 }, i + 1, lg ? 1 : W.length, back, function () { if (last) back(); else why(R, o, W, i + 1, pp); });
  }
  function end(R, log) {   // 画面で1問ずつ解いた後：答えの控え（log の4つ目）から、終わりの画面の形にそろえる
    var L = [], ty = {}, N = list(R, all(R));
    log.forEach(function (x) { var nn = N.filter(function (p) { return p.q === x[0]; }); (x[3] || [{ ok: x[1], my: '' }]).forEach(function (d, z) { var p = { lab: (nn[z] || {}).lab, sh: (nn[z] || {}).sh, q: x[0], i: d.i, id: d.id, my: d.my, ok: d.ok, no: L.length + 1 }; L.push(p); var k = d.ty ? TY[d.ty] || d.ty : ''; if (!d.ok && k) ty[k] = (ty[k] || 0) + 1; }); });
    fin(R, { n: L.filter(function (p) { return p.ok; }).length, of: L.length, L: L, ty: ty, q: {} }, false);
  }

  /* ========== 案2：1枚の答案用紙 ========== */
  function yoshi(R, G) {   // G … 丸つけの後（grade の結果）
    var lg = long(R), qs = all(R), key = 'yo' + R.u, W = wip(key) || { A: {}, pp: 0, cur: 1 }, L = G ? G.L : list(R, W.qs || qs), A = W.A, tab = W.tab || 'q', op = 0;
    if (!G && !wip(key)) { var pre = R.count(R.u); if (pre.a) { if (!lg) L.forEach(function (p) { if (R.my[p.q]) p.was = R.my[p.q][2] ? 'o' : 'x'; }); if (!lg && pre.a < qs.length) { W.qs = rest(R); L = list(R, W.qs); } else if (R.wrong().length && !lg) { W.qs = R.wrong(); L = list(R, W.qs); W.re = 1; } } wip(key, W); }
    var s = R.show(bar(R) + R.top(R.c.name.replace(/^.* /, ''), '') + '<div class="gy' + (lg ? ' lg' : '') + (G ? ' done' : '') + '" data-t="' + tab + '">' + head(R, 'sm') + (lg ? '<div class="gy-tb" role="group" aria-label="見る物の切りかえ"><button type="button" data-t="p">本文</button><button type="button" data-t="q">答案用紙</button></div><section class="gy-p" id="gyP" aria-label="本文"></section>' : '') + '<section class="gy-s" id="gyS" aria-label="答案用紙"></section></div><div class="rm-foot"><div class="rm-foot-in" id="gtF"></div></div>', 'gt-u gt-ft gy-u' + (lg ? ' gy-lg' : ''));
    var box = s.querySelector('.gy'), S = s.querySelector('#gyS'), P = s.querySelector('#gyP'), f = s.querySelector('#gtF');
    function mk(t, p) { t = esc(t); if (p && p.r.u) t = t.replace(esc(p.r.u), '<u>' + esc(p.r.u) + '</u>'); return t.replace(/\( 1 \)/g, '(　　)'); }
    function q1(p) { return p.r.s ? '<span lang="en">' + esc(p.r.s) + '</span>' : p.r.i ? esc(p.r.i) : '<span lang="en">' + mk(p.m.d.map(function (d) { return d[1]; }).join(' '), p) + '</span>'; }
    function rs(p) { return '<div class="ex">' + exH(p) + (Array.isArray(p.m.ja) || !p.m.ja ? '' : '<p class="ja">' + esc(p.m.ja) + '</p>') + (lg && p.r.p ? '<button type="button" class="gt-a" data-ev="' + p.no + '">本文の根拠を見る</button>' : '') + '</div>'; }
    function draw() {
      var ng = G && L.filter(function (p) { return !p.ok; }), rv = G && revs(R);
      S.innerHTML = (G ? '<div class="sc"><p>' + big(G.n, '問') + '<span>' + G.of + '問中、できた問題</span></p>' + (ng.length ? '<small>×の行に、解説が出ます。○の行も押すと開きます。</small>' : '<small>全部できました。</small>') + '</div>' + (Object.keys(G.ty).length ? '<p class="ty"><b>まちがえ方</b>' + Object.keys(G.ty).sort(function (a, b) { return G.ty[b] - G.ty[a]; }).map(function (k) { return '<span>' + esc(k) + ' <b class="t-num">' + G.ty[k] + '</b>問</span>'; }).join('') + '</p>' : '')
        : '<div class="md"><div role="group" aria-label="どちらで解くか"><button type="button" data-m="0" aria-pressed="' + !W.pp + '">画面で解く</button><button type="button" data-m="1" aria-pressed="' + !!W.pp + '">紙で解く</button></div>' + (W.pp ? '<button type="button" class="pr" data-pdf="q">問題を開く・印刷する</button><p>紙で解いて、答えの記号だけを、下の用紙に写します。</p>' : W.re ? '<p>前にまちがえた' + L.length + '問だけの用紙です。</p>' : W.qs ? '<p>のこり' + L.length + '問の用紙です。</p>' : '') + '</div>') +
        '<ol class="' + (W.pp && !G ? 'pp' : '') + '">' + L.map(function (p) {
          var o = G ? (op === p.no || (!p.ok && op !== -p.no)) : !W.pp && W.cur === p.no;
          if (W.pp && !G) return '<li>' + rowH(p, A[p.no], W.cur === p.no) + '</li>';
          return '<li class="' + (o ? 'op ' : '') + (G ? p.ok ? 'o' : 'x' : A[p.no] ? 'in' : '') + '" data-l="' + p.no + '"><button type="button" class="h" data-o="' + p.no + '" aria-expanded="' + o + '"><b>' + esc(p.lab) + '</b><span class="t">' + (o ? '' : q1(p)) + '</span><em>' + (G ? R.ic(p.ok ? R.I.o : R.I.x) + (p.ok ? p.v : (p.my || 'なし') + '→' + p.v) : A[p.no] || '') + '</em></button>' +
            (o ? '<div class="c"><p class="s">' + q1(p) + '</p>' + (G ? rs(p) : '<div class="ke-o">' + p.ks.map(function (k) { return '<button type="button" data-k="' + k + '" aria-pressed="' + (A[p.no] === k) + '"><i>' + k + '</i><span lang="en">' + esc(p.r.o[k]) + '</span></button>'; }).join('') + '</div>') + '</div>' : '') + '</li>'; }).join('') + '</ol>' + (G ? (rv ? '<p class="gt-rv"><b>次の復習は ' + wday(rv.d) + '</b><span>この日になると、学部のホームの「今日やること」に出ます</span></p>' : '') + '<section class="gt-l">' + (ng.length && next(R) >= 0 ? '<button type="button" data-nu="' + next(R) + '"><span>次の単元<b>' + esc(R.home.units[next(R)].t) + '</b></span>' + R.ic(R.I.chev) + '</button>' : '') + '<button type="button" data-pdf="a">解答・解説を紙で見る' + R.ic(R.I.chev) + '</button></section>' : tip(R));
      R.on(S, '[data-m]', function (b) { W.pp = +b.dataset.m; draw(); }); R.on(S, '[data-pdf]', function (b) { pdf(R, b, b.dataset.pdf); });
      R.on(S, '[data-o]', function (b) { var no = +b.dataset.o, p = L[no - 1]; if (G) op = b.getAttribute('aria-expanded') === 'true' ? -no : no; else W.cur = no; draw(); see(no); text(p); });
      R.on(S, '[data-k]', function (b) { put(W.pp ? +b.closest('[data-row]').dataset.row : W.cur, b.dataset.k); });
      R.on(S, '[data-nu]', function (b) { R.open(+b.dataset.nu); }); R.on(S, '[data-ev]', function (b) { text(L[+b.dataset.ev - 1]); go('p'); var e = P.querySelector('mark'); if (e) e.scrollIntoView({ block: 'center' }); });
      foot(); text(G ? L.filter(function (p) { return op === p.no; })[0] : L[W.cur - 1]);
    }
    function see(no) { var e = S.querySelector('[data-l="' + no + '"], [data-row="' + no + '"]'); if (!e) return; var r = e.getBoundingClientRect(), a = 70, b = innerHeight - 96; if (r.top >= a && r.bottom <= b) return; if (lg && innerWidth >= 960) S.scrollTo({ top: S.scrollTop + r.top - S.getBoundingClientRect().top - 60 }); else window.scrollTo({ top: Math.max(0, r.top + scrollY - (r.height > b - a ? a : Math.max(a, (b - r.height) / 2))), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    function put(no, k) { if (G) return; A[no] = k; var x = 0; for (var i = 1; i <= L.length; i++) { var y = (no - 1 + i) % L.length + 1; if (!A[y]) { x = y; break; } } W.cur = x || (W.pp ? no : 0); wip(key, W); draw(); if (x) see(x); }
    function text(p) {   // 長文の本文。丸つけの後は、いまの問題の根拠に色
      if (!lg) return; var m = R.v.items[0].m, k = 0;
      P.innerHTML = m.p.map(function (t) { if (typeof t !== 'string') return ''; k++; var h = t; if (G && p) (p.r.hl || []).forEach(function (x) { if (x[0] === k) h = h.replace(x[1], function (y) { return '\u0001' + y + '\u0002'; }); });
        return '<p lang="en">' + esc(h).replace(/\u0001/g, '<mark>').replace(/\u0002/g, '</mark>').replace(/⟦(.+?)\|(.+?)⟧/g, function (_, n, u) { var q = L.filter(function (z) { return z.r.n === n; })[0]; return '<u' + (q && !G && q.no === W.cur ? ' class="cur"' : '') + '>' + u + '</u><sup>' + esc(q ? q.lab : n) + '</sup>'; }).replace(/\( ([A-Z]) \)/g, function (_, n) { var q = L.filter(function (z) { return z.r.n === n; })[0], a = q && (G ? q.v : A[q.no]); return '<span class="hole' + (q && !G && q.no === W.cur ? ' cur' : '') + '">' + (a ? esc(q.r.o[a]) : '&nbsp;') + '</span><sup>' + esc(q ? q.lab : n) + '</sup>'; }) + '</p>'; }).join('');
    }
    function go(t) { var y = W['y' + tab] = scrollY; tab = W.tab = t; box.dataset.t = t; s.querySelectorAll('.gy-tb [data-t]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.t === t)); }); window.scrollTo(0, W['y' + t] == null ? 0 : W['y' + t]); foot(); }
    function foot() {
      if (G) { var ng = R.wrong(), nu = next(R); f.innerHTML = ng.length ? '<button type="button" class="t-btn" data-re>' + (lg ? 'この本文を、もう一度解く' : '×の' + ng.length + '問だけ、もう一度') + '</button>' : '<button type="button" class="t-btn" data-nu="' + nu + '">次の単元へ</button>'; R.on(f, '[data-re]', function () { if (an() === 1) return R.play(ng, 0, true); wip(key, lg ? null : { A: {}, pp: 0, cur: 1, qs: ng, re: 1 }); yoshi(R); }); R.on(f, '[data-nu]', function () { if (nu < 0) R.drawHome(); else R.open(nu); }); return; }
      var n = L.filter(function (p) { return A[p.no]; }).length, ok = n === L.length;
      f.innerHTML = '<p class="gt-c"><b class="t-num">' + n + '</b> / ' + L.length + '問</p>' + (lg && innerWidth < 960 && !ok && !W.pp ? '<button type="button" class="t-btn" data-sw>' + (tab === 'p' ? '答案用紙へ' : '本文を見る') + '</button>' : '<button type="button" class="t-btn"' + (n ? '' : ' disabled') + ' data-ok>丸つけする</button>');
      R.on(f, '[data-ok]', function () { wip(key, null); var g = grade(R, L, A); yoshi(R, g); }); R.on(f, '[data-sw]', function () { go(tab === 'p' ? 'q' : 'p'); });
    }
    R.on(s, '[data-back]', an() === 1 ? function () { R.unit(); } : R.drawHome); s.querySelectorAll('.gy-tb [data-t]').forEach(function (b) { b.onclick = function () { go(b.dataset.t); }; b.setAttribute('aria-pressed', String(b.dataset.t === tab)); });
    s._key = function (k) { if (G || !W.cur) return false; var p = L[W.cur - 1], x = p.ks[+k - 1] || (p.ks.indexOf(k) >= 0 ? k : ''); if (!x) return false; put(W.cur, x); return true; };
    draw();
  }

  /* ========== 1冊の画面 ========== */
  function book(R) {
    var h = R.home, us = h.units, nx = R.next, s0 = set(R), T = R.total, pt = null, t = bar(R) + R.top(Gakubu.short(s0.id), '') + '<div class="gt gt-b"><div class="l">' + Gakubu.rh(R.id, T, us.length);
    function inf(u) { return (u.q ? '本文1つ・' + u.q + '問' : u.n + '問') + '・約' + (u.min || Math.max(1, Math.round(u.n / 2))) + '分'; }
    if (nx) { var u = us[nx.u], c = R.count(nx.u); t += '<section class="gt-nx"><p>' + (c.a ? 'つづきから' : T.a ? '次の単元' : '最初の単元') + '</p><h2>' + esc(u.t) + '</h2><p class="i">' + (c.a ? 'のこり' + (u.n - c.a) + '問' : inf(u)) + '</p><button type="button" class="t-btn" data-u="' + nx.u + '">' + (c.a ? 'つづきをひらく' : 'この単元をひらく') + '</button></section>'; }
    t += '<section class="gt-l"><button type="button" data-allp><span>この1冊を紙で解く<b>全部の単元の問題を、まとめて印刷</b></span>' + R.ic(R.I.chev) + '</button></section></div><div class="r">';
    us.forEach(function (u, i) { if (u.part !== pt) { t += (pt === null ? '' : '</ul>') + '<h2>' + esc(u.part) + '</h2><ul>'; pt = u.part; } var c = R.count(i), f = c.d >= u.n; t += '<li><button type="button" data-u="' + i + '"' + (nx && nx.u === i ? ' class="now"' : '') + '><span><b>' + esc(u.t) + '</b><small>' + inf(u) + '</small></span><em class="' + (f ? 'ok' : c.a ? 'ha' : '') + '">' + (f ? R.ic(R.I.check) + '完成' : c.a ? 'できた ' + c.d + ' / ' + u.n : 'まだ') + '</em>' + R.ic(R.I.chev) + '</button></li>'; });
    var s = R.show(t + '</ul></div></div>' + R.rule, 'gt-u'); R.on(s, '[data-back]', R.leave); R.on(s, '[data-u]', function (b) { R.open(+b.dataset.u); }); R.on(s, '[data-allp]', function (b) { pdf(R, b, 'allq'); });
  }

  function exH(p, gave) {   // 正解の箱（答え・理由）と、あなたの答えの箱（なぜちがうか）。画面でも紙でも同じ
    var w = p.r.w && p.r.w[p.my], x = p.b ? p.b[2] : p.r.x, hd = p.b ? p.b[3] : p.r.hd;
    return '<div class="g"><small>正解</small><p class="v" lang="en"><i>' + p.v + '</i>' + esc(p.r.o[p.v]) + '</p>' + (hd ? '<p class="hd">' + esc(hd) + '</p>' : '') + '<p>' + esc(x) + '</p></div>' + (!p.ok && !gave ? '<div class="b"><small>あなたの答え</small>' + (p.my ? '<p class="v" lang="en"><i>' + p.my + '</i>' + esc(p.r.o[p.my]) + '</p>' + (w ? '<p>' + esc(w[1]) + '</p>' : '') : '<p>答えていません</p>') + '</div>' : '');
  }
  /* 1問の丸つけの直後：選択肢を残して、どれが正解・どれを選んだかを見せる（答える所が1つの問題） */
  function after(o) {
    o.s.querySelectorAll('.ke-r > .ke-v').forEach(function (e) { e.insertAdjacentHTML('beforebegin', '<small class="gt-ok">正解</small>'); });
    var L = places({ m: o.m }, 1), p = L[0]; if (L.length !== 1 || !p.ks) return;
    p.my = o.how === 'gave' ? '' : o.A[p.id] || ''; p.ok = p.my === p.v; o.Q.hidden = false;
    o.Q.innerHTML = '<div class="ke-o gt-od' + (p.ks.every(function (k) { return p.r.o[k].length < 24; }) ? ' s2' : '') + '">' + p.ks.map(function (k) { return '<div class="' + (k === p.v ? 'ok' : k === p.my ? 'ng' : '') + '"><i>' + k + '</i><span lang="en">' + esc(p.r.o[k]) + '</span>' + (k === p.v ? '<small>' + (p.ok ? '正解・あなたの答え' : '正解') + '</small>' : k === p.my ? '<small>あなたの答え</small>' : '') + '</div>'; }).join('') + '</div>';
    var a = o.res.querySelector('.ke-r'); if (a) { var m = a.querySelector('.ke-more'), d = document.createElement('div'); d.className = 'gt-ex'; d.innerHTML = exH(p, o.how === 'gave'); if (m) d.appendChild(m); a.parentNode.replaceChild(d, a); }
  }

  /* ========== 問題の画面の手直し（案1） ========== */
  function dress(s, c) {   // 1問の画面を描いた直後（短い問題）
    s.classList.add('gt-q'); var n = s.querySelector('.rm-pn'); if (n) { if (s.classList.contains('yn')) n.innerHTML = (c.all > 1 ? '本文<b>' + c.pos + '</b> / ' + c.all : '') + (c.min ? (c.all > 1 ? '・' : '') + 'めやす<b>' + c.min + '</b>分' : ''); else n.innerHTML = '問<b>' + c.pos + '</b> / ' + c.all; }
    var ck = s.querySelector('[data-chk]'); if (ck && !ck.querySelector('span')) ck.textContent = '丸つけする';
    var b = s.querySelector('[data-quit]'); if (b) b.setAttribute('aria-label', 'やめて単元にもどる（つづきから始められます）');
  }
  function solve(o) {   // 長文：描くたびに（Gakubu.after から）。いまの設問の1行目をいつも見せ、番号を「問1」に、主なボタンを1つに
    var r = o.m.q[o.cur], lab = cell(r);
    o.s.querySelectorAll('#ynNav [data-n]').forEach(function (b) { b.classList.add('w'); b.innerHTML = '<small>問</small>' + (+b.dataset.n + 1); });
    if (o.done) { var art = o.B.querySelector('.yn-r'), my = art && art.querySelector(':scope > .ke-my:not(.yj-my)'), ev = art && art.querySelector('.gk-ev'); if (my && ev && my.firstChild.textContent === 'あなたの答え') ev.parentNode.insertBefore(my, ev.nextSibling); var nx = o.foot.querySelector('[data-nx]'), q = o.foot.querySelector('.gk-q'); if (nx && q) nx.remove(); return; }
    var pb = o.s.querySelector('.rm-pbar i'); if (pb) pb.style.width = o.got / o.n * 100 + '%';   // 上の線は、答えた数
    var bar = o.s.querySelector('#ynBar'); bar.innerHTML = '<button type="button" class="gt-pk" aria-expanded="' + !o.shut + '"><span class="n">問<b>' + (o.cur + 1) + '</b> / ' + o.n + '</span><span class="q"' + (r.s ? ' lang="en"' : '') + '>' + esc(r.s || r.i || '') + '</span><em>' + (o.shut ? '答える' : '本文') + (o.shut ? ' ▲' : ' ▼') + '</em></button>';
    bar.firstChild.onclick = function () { o.set(!o.shut); };
    var see = o.foot.querySelector('.rm-see'); if (see) { see.classList.add('gt-see'); see.textContent = o.any ? 'ここまでで丸つけ' : 'わからない'; o.B.appendChild(see); }
    var ok = o.foot.querySelector('[data-chk]'); if (ok) ok.textContent = '丸つけする';
    if (lab) { var k = o.B.querySelector('.ke-q'); if (k) k.insertAdjacentHTML('afterbegin', '<small class="gt-lab">' + esc(lab) + '</small>'); }
  }
  document.addEventListener('keydown', function (e) {   // PC：1〜4・a〜d で選ぶ、Enter で進む
    var s = document.querySelector('#s-room.gk.on'); if (!s || !an() || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName)) return;
    var k = e.key.toLowerCase();
    if (k === 'enter') { var b = s.querySelector('.rm-foot .t-btn:not(.ghost):not(:disabled)'); if (b && document.activeElement !== b) { e.preventDefault(); b.click(); } return; }
    if (!/^[1-9a-j]$/.test(k)) return;
    if (s._key && s.classList.contains('gt-ft')) { if (s._key(k)) e.preventDefault(); return; }
    if (!s.classList.contains('rm-play')) return; var L = [].slice.call(s.querySelectorAll('.ke-o button:not(:disabled)')), x = /\d/.test(k) ? L[+k - 1] : L.filter(function (y) { return y.dataset.k === k; })[0]; if (x) { e.preventDefault(); x.click(); }
  });

  /* ---------- 見本 ---------- */
  function pdf(R, b, kind) {   // 見本では、その場で紙の形を作って開く（本物は、できている PDF を開く）
    if (!X().PV) return R.pdf(b, kind);
    var L = list(R, all(R)), lg = long(R), w = window.open('', '_blank'); if (!w) return;
    var p = lg ? R.v.items[0].m.p.map(function (t) { return '<p class="t">' + esc(t).replace(/⟦(.+?)\|(.+?)⟧/g, '<u>$2</u>（$1）') + '</p>'; }).join('') : '';
    w.document.write('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>' + esc(R.v.t) + '</title><style>@page{size:A4;margin:16mm}body{max-width:720px;margin:24px auto;padding:0 16px;font:15px/1.7 sans-serif}h1{font-size:20px}article{margin:0 0 16px;break-inside:avoid}.t,.s{font-family:serif}.o{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px;font-family:serif}button{min-height:44px;padding:0 20px;font-size:15px}@media print{button{display:none}}</style><button onclick="print()">印刷する</button><h1>' + esc(R.v.t) + (kind === 'a' ? '　解答・解説' : '') + '（見本）</h1>' + (kind === 'a' ? '' : p) +
      L.map(function (x) { return '<article><b>' + esc(x.lab) + '</b> <span class="s">' + (x.r.s ? esc(x.r.s) : x.r.i ? esc(x.r.i) : esc(x.m.d[0][1]).replace(esc(x.r.u), '<u>' + esc(x.r.u) + '</u>')) + '</span>' + (kind === 'a' ? '<div>正解 <b>' + x.v + '</b>　' + esc(x.r.o[x.v]) + '　' + esc(x.r.x) + '</div>' : '<div class="o">' + x.ks.map(function (k) { return '<span>' + k + '. ' + esc(x.r.o[k]) + '</span>'; }).join('') + '</div>') + '</article>'; }).join('')); w.document.close();
  }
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
  function mihon() {
    var st = Q.get('st') || 'zero', d = function (n) { return window.KouzaRoom._.day(n); }, h = { units: [{ t: '語句の言い換え 1', part: '型のドリル', n: 10 }, { t: '語句の言い換え 2', part: '型のドリル', n: 10 }, { t: '語句の言い換え 3', part: '型のドリル', n: 10 }, { t: '窓ぎわのテーブル', part: '本番形式の長文', n: 1, q: 5, min: 7 }, { t: '夜の図書館', part: '本番形式の長文', n: 1, q: 5, min: 7 }], my: {}, days: [], last: null, words: 0 };
    var n = st === 'full' ? 10 : st === 'half' ? 5 : 0; if (n) { h.my[0] = {}; for (var q = 1; q <= n; q++) { var x = q === 4 || q === 9; h.my[0][q] = [x ? 0 : 1, x ? 0 : 1, x ? 0 : 1, x ? '' : d(3)]; } h.last = { u: 0, q: n }; h.days = [[d(-1), n, n - 1]]; } if (st === 'full') h.my[3] = { 1: [1, 1, 1, d(3)] };
    return h;
  }
  function sample(U) {
    return U.q ? { t: U.t, part: U.part, ne: '本文を行き来しながら、5問を7分で解き切る。', k: '先に設問を1つ読み、本文の答えの所で止まる。選択肢は、本文の語をそのまま使っている物ほど、まず疑います。', items: [{ t: U.t, lv: '本番形式', b: [], m: Object.assign({}, Gakubu._mi, { q: Gakubu._mi.q.map(function (r, i) { return Object.assign({}, r, { l: '設問' + Math.min(4, i + 1), n: ['', 'A', 'イ', '1', '2'][i] }); }) }) }] }
      : { t: U.t, part: U.part, ne: '下線の語句を、前後の流れから、やさしい言葉に言い換えられるようになる。', k: '下線をかくして、空所だと思って読みます。前後の語から入る意味を先に決めてから、選択肢を見ます。', items: D.map(function (x) { return { t: '語句の言い換え', lv: 'ドリル', b: [], m: { eigo: 1, d: [['', x[0]]], q: [{ k: 'U', n: '', u: x[1], o: x[2], v: x[3], hd: x[4], x: x[5], w: x[6] }], ja: x[7] } }; }) };
  }
  window.GakubuTan = { is: is, unit: unit, end: end, book: book, dress: dress, after: after, solve: solve, mihon: mihon, sample: sample, wip: wip, start: function () { return Q.get('u'); } };
})();
