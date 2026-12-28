/*
  戦略編（Vol.0）を読む部屋。2026/12/28 作。部屋の id が「-senryaku」で終わる講座だけ、kouza-room.js の drawHome・drawUnit がここへ渡す。形は kouza-yomi.css の .yo-
  1章＝1単元（unit.json は1つだけ [{ t, lv: '読む', m: { eigo: 1, y: [まとまり…] } }]）。例題の章だけは、ほかの部屋と同じ問題の単元（m.p など）を並べる
    まとまり：{ h 見出し }・{ s 小見出し }・{ p 文 }・{ ul [文…] }・{ ol [文…] }・{ n 注 }・{ st [[大きい数, 説明]…] }・{ box 題（'' でもよい）, b [まとまり…] }・{ tb { h [列の名前…], r [[…]…] } }
    文の中の **…** は太字。表は、列が短い物（数字など）は横に動く表、長い物は1行ずつの箱に自動で変わる
  読んだ印は、部屋の記録（1問＝1章）に「できた」で残す。復習・階段・正答率は出さない
  ★このファイル（公開）に中身を書かない
*/
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tx(t) { return esc(t).replace(/ ([／→]) /g, '\u00a0$1 ').replace(/\*\*(.+?)\*\*/g, function (_, b) { return '<b' + (wid(b) < 21 ? ' class="nw"' : '') + '>' + b + '</b>'; }); }   // 短い太字は、途中で折らない。区切りの ／ → は行の頭に置かない
  function list(k, L) { return '<' + k + '>' + L.map(function (t) { return '<li><span>' + tx(t) + '</span></li>'; }).join('') + '</' + k + '>'; }
  function wid(t) { return String(t).replace(/\*\*/g, '').split('').reduce(function (n, c) { return n + (c.charCodeAt(0) > 255 ? 2 : 1); }, 0); }
  function table(b) {
    var h = b.h, short = b.r.every(function (r) { return r.slice(1).every(function (c) { return wid(c) < 13; }); }) && h.slice(1).every(function (c) { return wid(c) < 17; });
    if (short) return (h.length > 5 ? '<p class="n">表は、横に動かせます</p>' : '') + '<div class="yo-ts" tabindex="0"><table><thead><tr>' + h.map(function (c) { return '<th scope="col">' + tx(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + b.r.map(function (r) { return '<tr>' + r.map(function (c, i) { return i ? '<td>' + tx(c) + '</td>' : '<th scope="row"' + (wid(c) < 21 ? ' class="nw"' : '') + '>' + tx(c) + '</th>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    return '<div class="yo-tc">' + b.r.map(function (r) { return '<section><h4>' + (wid(r[0]) < 7 && h[0] ? '<small>' + tx(h[0]) + '</small>' : '') + tx(r[0]) + '</h4>' + (h.length === 2 ? '<p>' + tx(r[1]) + '</p>' : '<dl>' + r.slice(1).map(function (c, i) { return c === '' || c === '—' ? '' : '<div' + (wid(c) < 13 && wid(h[i + 1]) < 17 ? ' class="s"' : '') + '><dt>' + tx(h[i + 1]) + '</dt><dd>' + tx(c) + '</dd></div>'; }).join('') + '</dl>') + '</section>'; }).join('') + '</div>';
  }
  function html(L) {
    return L.map(function (b) {
      return b.h ? '<h2>' + tx(b.h) + '</h2>' : b.s ? '<h3>' + tx(b.s) + '</h3>' : b.p ? '<p>' + tx(b.p) + '</p>' : b.n ? '<p class="n">' + tx(b.n) + '</p>' : b.ul ? list('ul', b.ul) : b.ol ? list('ol', b.ol)
        : b.st ? '<dl class="yo-st">' + b.st.map(function (x) { return '<div><dd>' + tx(x[0]) + '</dd><dt>' + tx(x[1]) + '</dt></div>'; }).join('') + '</dl>' : b.tb ? table(b.tb) : b.b ? '<aside>' + (b.box ? '<h3>' + tx(b.box) + '</h3>' : '') + html(b.b) + '</aside>' : ''; }).join('');
  }
  function row(R, u, i, n) { var ok = R.count(i).d >= u.n, q = u.n > 1; return '<button type="button" data-u="' + i + '"' + (ok ? ' class="ok"' : '') + '><i class="t-num">' + (ok ? R.ic(R.I.check) : n) + '</i><span>' + esc(u.t) + '</span><em>' + (ok ? (q ? 'できた' : '読んだ') : q ? R.count(i).d + ' / ' + u.n + '問' : '') + '</em></button>'; }

  /* もくじ */
  function home(R) {
    var us = R.home.units, ok = us.filter(function (u, i) { return R.count(i).d >= u.n; }).length, nx = -1, p = us.length ? Math.round(ok / us.length * 100) : 0;
    us.forEach(function (u, i) { if (nx < 0 && R.count(i).d < u.n) nx = i; });
    var t = R.top + '<section class="rm-hero"><div class="rm-hero-t"><div class="rm-hero-m"><h1>' + esc(R.c.name) + '</h1><p class="yo-p"><span>読んだ章</span><b class="t-num">' + ok + '</b><span>/ ' + us.length + '章</span></p></div><img class="t-ou" src="' + (nx < 0 ? '/app/img/962a635b18.webp' : R.c.art) + '" alt=""></div><div class="rm-goal"><span class="rm-bar" role="img" aria-label="' + us.length + '章のうち' + ok + '章 読んだ"><i style="width:' + p + '%"></i></span></div></section>' +
      '<div class="rm-cta">' + (nx < 0 ? '<p class="yo-fin">全部の章を読みました。直前にも、もう一度開きましょう</p>' : '<button type="button" class="t-btn" data-u="' + nx + '"><span>' + (ok ? 'つづき：' : 'はじめから：') + esc(us[nx].t) + '</span></button>') + '</div>' +
      '<h2 class="t-sec"><span>もくじ</span></h2><div class="yo-ls">' + us.map(function (u, i) { return row(R, u, i, i + 1); }).join('') + '</div><p class="rm-keep">この講座は、これからもずっと見られます。</p>' + R.rule;
    var s = R.show(t); R.on(s, '[data-back]', R.leave); R.on(s, '[data-u]', function (b) { R.open(+b.dataset.u); });
  }
  /* 1章 */
  function unit(R) {
    var us = R.home.units, u = R.u, pt = /（読む）$/.test(us[u].part || '') ? us[u].part : null, mine = us.filter(function (x) { return pt === null || x.part === pt; }), same = !!us[u + 1] && (pt === null || us[u + 1].part === pt), it = R.v.items[0], was = R.count(u).d > 0, nx = u + 1 < us.length;
    var s = R.show(R.top + '<header class="rm-uh"><p>' + (mine.indexOf(us[u]) + 1) + ' / ' + mine.length + '章</p><h1>' + esc(R.v.t) + '</h1></header><article class="yo">' + html(it.m.y) + '</article><div id="yoN"></div>' +
      '<div class="rm-cta"><button type="button" class="t-btn" data-nx><span>' + (was ? '' : '読んだ。') + (nx ? (same ? '次の章：' : '次：') + esc(us[u + 1].t) : 'もくじへもどる') + '</span></button><button type="button" class="t-btn ghost" data-pdf="q">' + R.ic(R.I.doc) + '<span>この章を印刷する</span></button></div>' + R.rule, 'yo-u');
    R.on(s, '[data-back]', R.drawHome); R.on(s, '[data-pdf]', function (b) { R.pdf(b, 'q'); });
    R.on(s, '[data-nx]', function () { if (!was) R.mark(); if (nx) R.open(u + 1); else R.drawHome(); });
    if (R.naoshi) R.naoshi(s.querySelector('#yoN'), '');
  }
  window.KouzaYomi = { is: function (id) { return /-senryaku$/.test(id || ''); }, home: home, unit: unit, html: html };
})();
