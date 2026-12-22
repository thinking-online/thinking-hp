/* 学年別 英単語1000語（家勉部・冬休み合宿）— 画面だけ。index.html から読みこむ（入口は合宿の画面の「英単語」）
 *
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21「学年別 英単語帳」）。見た目は tango.css。
 * - 単語：/app/ippan/words/<冊>.json（{ book, name, v, words: [[英語, 品詞, 意味, 例文, 例文の訳], …] }）。並びの順が語の番号。
 * - 記録：受け口 ippan.mjs の op words（読む）・words_save（印を直して今日の数を足す）。サーバーは netlify/lib/words.mjs、表は 0056_words.sql。
 * - 印：'0' まだ（灰）・'1' うろ覚え（黄）・'2' 定着（緑）。
 *     カード：「わかる」でうろ覚え以上・「まだ」で1つ下がる。時間内テスト：正解で定着・まちがい／時間切れで1つ下がる。
 * - 1マス＝10語（100マス）。無料は合宿の申込の学年の1冊。ほかは500円（準備中＝鍵で見せるだけ）。1/7 からは本入部していない人は鍵。
 * - index.html の window.IPB（api・go・st・PV・params・toast・showTab）を使う。見本は ?pv=tango（&book=h3・&zero=1・&lock=1・&cell=3）。
 */
(function () {
  'use strict';
  var BOOKS = [['c1', '中1'], ['c2', '中2'], ['c3', '中3'], ['h1', '高1'], ['h2', '高2'], ['h3', '高3・既卒']];
  var SIZE = 1000, PER = 10, SEC = 6;   // 1マス10語・テストは1問6秒
  var POS = { '名': '名詞', '動': '動詞', '形': '形容詞', '副': '副詞', '前': '前置詞', '接': '接続詞', '代': '代名詞', '助': '助動詞', '冠': '冠詞', '間': '間投詞', '数': '数詞' };
  var LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>';
  var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var NEXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  var X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var CK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
  var DN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var DOTC = ['tg-dot-c', 'tg-dot-b', 'tg-dot-a'];
  var STN = ['まだ', 'うろ覚え', '定着'];

  var T = { sum: null, at: 0, book: '', data: {}, cell: 0, mode: 'card', ci: 0, flip: false, pend: null, busy: false };
  var $ = function (id) { return document.getElementById(id); };
  function P() { return window.IPB; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function comma(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function ls(k, v) { try { if (arguments.length === 1) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function nameOf(b) { var x = BOOKS.filter(function (y) { return y[0] === b; })[0]; return x ? x[1] : ''; }
  function bookOfLevel(lv) { lv = +lv; return lv <= 7 ? 'c1' : lv === 8 ? 'c2' : lv === 9 ? 'c3' : lv === 10 ? 'h1' : lv === 11 ? 'h2' : 'h3'; }

  /* ---------- 記録（印） ---------- */
  function marks(b) { var x = T.sum && T.sum.books[b]; var m = (x && x.marks) || ''; while (m.length < SIZE) m += '0'; return m; }
  function st(b, i) { return +marks(b).charAt(i); }
  function counts(b) { var m = marks(b), a = 0, u = 0; for (var i = 0; i < SIZE; i++) { var c = m.charAt(i); if (c === '2') a++; else if (c === '1') u++; } return { a: a, b: u, c: SIZE - a - u }; }
  function dueOf(b) { var x = T.sum && T.sum.books[b]; return (x && x.due) || 0; }
  /* ---------- 記憶の階段（見本：?pv=tango&kaidan=1。塾長が見て決めるまで、本物の画面は今のまま） ----------
   * 段は復習の段（word_reviews.step 0〜6）から：0 まだ・1〜2 覚えたて・3 3日後もOK・4〜5 1週間後もOK・6 1か月後もOK。
   * 合宿の15日では、いちばん早くて11日目に「1週間後もOK」まで。「1か月後もOK」は合宿のあとの段。 */
  var LV = [['まだ', ''], ['覚えたて', '1回正解'], ['3日後もOK', '3日たっても正解'], ['1週間後もOK', '1週間たっても正解'], ['1か月後もOK', '完全に覚えた']];
  var CROWN = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-2 10H5z"/></svg>';
  function kd() { return !!(P().PV && P().params.get('kaidan')); }
  function steps(b) { var x = T.sum && T.sum.books[b]; var m = (x && x.steps) || ''; while (m.length < SIZE) m += '-'; return m; }
  function lvOf(ch) { return ch === '6' ? 4 : ch === '4' || ch === '5' ? 3 : ch === '3' ? 2 : ch === '1' || ch === '2' ? 1 : 0; }
  function lvCounts(b, from, to) { var m = steps(b), n = [0, 0, 0, 0, 0]; for (var i = from || 0; i < (to || SIZE); i++) n[lvOf(m.charAt(i))]++; return n; }
  function dotCls(b, i) { if (!kd()) return DOTC[st(b, i)]; var v = lvOf(steps(b).charAt(i)); return v ? 'tg-lv' + v : 'tg-dot-c'; }
  function canUse(b) { var s = T.sum; if (!s || s.locked) return false; return b === s.free || !!(s.books[b] && s.books[b].paid); }
  function setMark(b, i, v) {
    var m = marks(b), old = +m.charAt(i); if (old === v) return;
    m = m.slice(0, i) + v + m.slice(i + 1);
    T.sum.books[b] = Object.assign({}, T.sum.books[b] || {}, { marks: m });
    if (v === 2 && old !== 2) T.sum.today.learned++;
    if (!T.pend || T.pend.book !== b) { flush(); T.pend = { book: b, ch: {}, cards: 0, secs: 0, t0: Date.now() }; }
    T.pend.ch[i] = String(v);
  }
  function pendFor(b) { if (!T.pend || T.pend.book !== b) { flush(); T.pend = { book: b, ch: {}, cards: 0, secs: 0, t0: Date.now() }; } return T.pend; }
  /* たまった変更をサーバーへ（テストの後・カードを1周した後・画面を出る時） */
  function flush(test) {
    var p = T.pend; T.pend = null;
    if (!p && !test) return Promise.resolve();
    p = p || { book: T.book, ch: {}, cards: 0, t0: Date.now() };
    var body = { book: p.book, changes: Object.keys(p.ch).map(function (k) { return [+k, p.ch[k]]; }), cards: p.cards, secs: Math.round((Date.now() - p.t0) / 1000) };
    if (test) { body.tested = test.n; body.correct = test.ok; body.answers = test.answers; }
    if (!body.changes.length && !body.cards && !test) return Promise.resolve();
    if (P().PV) { if (test && test.answers) pvReview(p.book, test.answers); return Promise.resolve(); }
    return P().api('words_save', body).then(function (d) { if (d.words) { T.sum = d.words; T.at = Date.now(); } }).catch(function () {
      P().toast('記録を保存できませんでした。通信を確かめてください');
    });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });

  function load(force) {
    if (!force && T.sum && Date.now() - T.at < 60e3) return Promise.resolve(T.sum);
    if (P().PV) { if (!T.sum) T.sum = pvSum(); return Promise.resolve(T.sum); }
    return P().api('words').then(function (d) { T.sum = d.words; T.at = Date.now(); return T.sum; });
  }
  function book(b) {
    if (T.data[b]) return Promise.resolve(T.data[b]);
    return fetch('/app/ippan/words/' + b + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('nobook'); return r.json(); })
      .then(function (d) { if (!d || !d.words || !d.words.length) throw new Error('nobook'); T.data[b] = d; return d; });
  }

  /* ---------- 見本（?pv=tango） ---------- */
  function pvSum() {
    var q = P().params, zero = q.get('zero'), m = '';
    for (var i = 0; i < SIZE; i++) m += zero ? '0' : i < 236 ? (i % 23 === 7 ? '1' : '2') : i < 300 ? (i % 3 ? '1' : '0') : i < 330 && i % 4 === 0 ? '1' : '0';
    var free = q.get('free') || 'h2', books = {}; books[free] = { marks: m.replace(/0+$/, ''), paid: false };
    var st = zero ? { days: 0, streak: 0, first: '', learned: 0, tested: 0, correct: 0, secs: 0, series: [] } : { days: 9, streak: 5, first: '2026-12-23', learned: 236, tested: 410, correct: 338, secs: 18600, series: [] };
    for (var k = 13; k >= 0; k--) { var dd = new Date(Date.now() - k * 864e5 + 9 * 36e5).toISOString().slice(0, 10); st.series.push({ d: dd, learned: zero || k > 8 ? 0 : [12, 30, 0, 18, 26, 41, 22, 35, 18][8 - k] || 0, correct: 0 }); }
    if (!zero) { books[free].due = 23; books[free].dueNext = 12; books[free].studied = 320; }
    if (q.get('kaidan')) {   // 見本の段：合宿9日目ごろ（&after=1 で合宿のあと＝1か月後もOK がある時）
      var sp = '', after = q.get('after');
      for (var j = 0; j < SIZE; j++) sp += zero ? '-' : after && j < 48 ? '6' : j < 70 ? (j % 5 ? '4' : '5') : j < 150 ? (j % 9 === 4 ? '1' : '3') : j < 260 ? (j % 3 ? '1' : '2') : j < 330 ? (j % 4 === 0 ? '0' : j % 2 ? '1' : '-') : j >= 500 && j < 530 && j % 3 === 0 ? '1' : '-';
      books[free].steps = sp;
    }
    return { stats: st, honbu: false, end: '2027-01-07T00:00:00+09:00', free: free, books: books, today: zero ? { learned: 0, tested: 0, correct: 0, tests: 0, cards: 0, secs: 0 } : { learned: 18, tested: 30, correct: 24, tests: 3, cards: 40, secs: 900 }, locked: !!q.get('lock'), size: SIZE, yen: 500, buy: q.get('lock') ? {} : { c1: '#', c2: '#', c3: '#', h1: '#', h2: '#', h3: '#' } };
  }

  function pvReview(b, answers) {   // 見本：復習の数をそれらしく減らす
    var x = T.sum.books[b]; if (!x) return;
    x.due = Math.max(0, (x.due || 0) - answers.filter(function (a) { return a[1]; }).length);
    if (x.steps) { var m = steps(b); answers.forEach(function (a) { var c = m.charAt(a[0]), n = a[1] ? Math.min(6, (c === '-' ? 0 : +c) + 1) : 0; m = m.slice(0, a[0]) + n + m.slice(a[0] + 1); }); x.steps = m; }
  }
  function pvList(kind) {
    var m = marks(T.book), out = [];
    for (var i = 0; i < SIZE && out.length < (kind === 'weak' ? 8 : (T.sum.books[T.book] || {}).due || 0); i++) if (m.charAt(i) === (kind === 'weak' ? '1' : '2') && (kind === 'weak' || i % 7 === 3)) out.push({ i: i, ok: 2, ng: kind === 'weak' ? 3 - (out.length % 3) : 0, step: 1 });
    return out;
  }

  /* ---------- 合宿の画面の入口（index.html の paintCamp から） ---------- */
  function section(lv) {
    var b = (T.sum && T.sum.free) || bookOfLevel(lv), c = T.sum ? counts(b) : { a: 0, b: 0, c: SIZE }, t = T.sum ? T.sum.today : { learned: 0, correct: 0, tested: 0 };
    return '<section class="w-ch" id="tgCamp"><header><span class="w-no">ENGLISH</span><h3>学年別 英単語1000語</h3></header>' +
      '<p>あなたの学年（' + esc(nameOf(b)) + '）の1冊は無料。カード・赤シート・時間内テストで、定着マップを緑にしていきます。</p>' +
      '<div class="c-card tg-cc"><div class="tg-cc-h"><b>' + esc(nameOf(b)) + ' 英単語1000語</b><span>定着<em id="tgCcN">' + comma(c.a) + '</em>/ 1,000語</span></div>' +
      '<div class="tg-bar"><i class="a" id="tgCcA" style="width:' + (c.a / 10) + '%"></i><i class="b" id="tgCcB" style="width:' + (c.b / 10) + '%"></i></div>' +
      '<div class="tg-cc-f"><span>今日の復習 <b id="tgCcR">' + dueOf(b) + '</b>語</span><span>今日 覚えた <b id="tgCcL">+' + t.learned + '</b>語</span></div>' +
      '<button class="t-btn" type="button" data-tango="1">単語帳をひらく</button></div></section>';
  }
  function mount() {
    load().then(function () {
      var b = T.sum.free, c = counts(b), t = T.sum.today;
      if (!$('tgCamp')) return;
      $('tgCcN').textContent = comma(c.a); $('tgCcA').style.width = c.a / 10 + '%'; $('tgCcB').style.width = c.b / 10 + '%';
      $('tgCcL').textContent = '+' + t.learned; $('tgCcR').textContent = dueOf(b);
    }).catch(function () {});
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-tango]'); if (b) { e.preventDefault(); open(); } });

  /* ---------- 単語帳の画面 ---------- */
  function shell() {
    if ($('s-tango')) return;
    var d = document.createElement('div');
    d.className = 't-wrap ip-scr'; d.id = 's-tango';
    d.innerHTML = '<header class="t-band ap-band tg-band"><div class="t-brandline"><button class="ap-back" type="button" id="tgBack">' + BACK + '合宿</button><img class="t-logo" src="/app/img/854d3e1439.webp" alt="家勉部"></div>' +
      '<p class="tg-eye">WINTER CAMP ・ ENGLISH</p><h1 id="tgTitle">英単語1000語</h1><p class="t-sub" id="tgSub">&nbsp;</p></header>' +
      '<div class="tg-books" id="tgBooks" role="group" aria-label="学年"></div><div id="tgBody"></div>';
    var tab = document.getElementById('tabbar');
    if (tab && tab.parentNode) tab.parentNode.insertBefore(d, tab); else document.body.appendChild(d);
    var q = document.createElement('div'); q.className = 'tg-quiz'; q.id = 'tgQuiz'; q.hidden = true; q.setAttribute('role', 'dialog'); q.setAttribute('aria-label', '時間内テスト');
    document.body.appendChild(q);
    $('tgBack').onclick = function () { flush(); P().showTab('win'); };
  }
  function open(b) {
    shell();
    P().go('tango');
    $('tgBody').innerHTML = '<div class="ip-skel tall"></div><div class="ip-skel"></div>';
    load(true).then(function () {
      var want = b || (P().params.get('book')) || T.book || T.sum.free;
      choose(want);
    }).catch(function () { $('tgBody').innerHTML = '<p class="tg-empty">うまく読みこめませんでした。少し時間をおいて、もう一度開いてください</p>'; });
  }
  function choose(b) {
    if (BOOKS.every(function (x) { return x[0] !== b; })) b = T.sum.free;
    if (T.book && T.book !== b) flush();
    T.book = b; T.mode = 'card'; T.ci = 0; T.flip = false;
    $('tgBooks').innerHTML = BOOKS.map(function (x) {
      var mine = x[0] === T.sum.free, own = mine || (T.sum.books[x[0]] && T.sum.books[x[0]].paid);
      return '<button type="button" data-tgbk="' + x[0] + '" aria-pressed="' + (x[0] === b) + '">' + (own ? '' : LOCK) + x[1] + (mine ? '<span class="free">無料</span>' : '') + '</button>';
    }).join('');
    $('tgBooks').querySelectorAll('[data-tgbk]').forEach(function (x) { x.onclick = function () { choose(x.dataset.tgbk); }; });
    var on = $('tgBooks').querySelector('[aria-pressed="true"]'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    $('tgTitle').textContent = nameOf(b) + ' 英単語1000語';
    sub();
    if (b !== T.sum.free && !canUse(b)) return paintBuy(b);
    book(b).then(function () {
      if (T.book !== b) return;
      var q = P().PV ? P().params.get('cell') : null, mem = ls('tg_cell_' + b);
      var saved = q != null ? +q - 1 : mem != null ? +mem : NaN;
      T.cell = saved >= 0 && saved < SIZE / PER ? saved : nextCell(b, -1);
      paint();
    }).catch(function () {
      if (T.book !== b) return;
      $('tgBody').innerHTML = paintSummary(b) + '<div class="tg-h"><b>01</b><h2>覚える</h2></div><div class="tg-study"><p class="tg-empty">この学年の単語帳は、いま仕上げています。<br>できしだい、ここに出ます</p></div>';
    });
  }
  function sub() {
    var t = T.sum.today;
    $('tgSub').innerHTML = '今日 覚えた <b>+' + t.learned + '</b>語 ・ テスト正解 <b>' + t.correct + '</b>語';
  }
  /* つぎに覚えるマス（定着していない語がある、いちばん前のマス） */
  function nextCell(b, from) {
    var m = marks(b), N = SIZE / PER;
    for (var k = 1; k <= N; k++) { var c = (from + k + N) % N; if (/[01]/.test(m.slice(c * PER, c * PER + PER))) return c; }
    return 0;
  }


  function ring(c) {
    var R = 44, L = 2 * Math.PI * R, a = L * c.a / SIZE, u = L * c.b / SIZE;
    return '<div class="tg-ring"><svg viewBox="0 0 104 104" aria-hidden="true"><circle class="bg" cx="52" cy="52" r="' + R + '"/>' +
      '<circle class="b" cx="52" cy="52" r="' + R + '" stroke-dasharray="' + (c.b ? (a + u).toFixed(1) : 0) + ' ' + L.toFixed(1) + '" style="opacity:' + (c.b ? 1 : 0) + '"/>' +
      '<circle class="a" cx="52" cy="52" r="' + R + '" stroke-dasharray="' + a.toFixed(1) + ' ' + L.toFixed(1) + '" style="opacity:' + (c.a ? 1 : 0) + '"/></svg>' +
      '<div><b>' + Math.floor(c.a / 10) + '<small>%</small></b><small>定着</small></div></div>';
  }
  function paintSummary(b) {
    var c = counts(b), t = T.sum.today;
    return '<div class="tg-sum">' + ring(c) + '<ul class="tg-leg">' +
      '<li><i class="tg-dot-a"></i><span>定着</span><em>' + comma(c.a) + '<small>語</small></em></li>' +
      '<li><i class="tg-dot-b"></i><span>うろ覚え</span><em>' + comma(c.b) + '<small>語</small></em></li>' +
      '<li><i class="tg-dot-c"></i><span>まだ</span><em>' + comma(c.c) + '<small>語</small></em></li></ul></div>' +
      '<dl class="tg-today"><div><dt>今日 覚えた</dt><dd class="up">+' + t.learned + '<small>語</small></dd></div>' +
      '<div><dt>今日のテスト</dt><dd>' + t.correct + '<small>/' + t.tested + '問</small></dd></div>' +
      '<div><dt>のこり</dt><dd>' + comma(SIZE - c.a) + '<small>語</small></dd></div></dl>';
  }
  function paintMap(b, live) {
    var m = marks(b), h = '';
    for (var c = 0; c < SIZE / PER; c++) {
      var s = m.slice(c * PER, c * PER + PER), a = (s.match(/2/g) || []).length, u = (s.match(/1/g) || []).length;
      h += '<button type="button" ' + (live ? 'data-cell="' + c + '" ' : 'tabindex="-1" ') + 'class="' + (a === PER ? 'full' : '') + (live && c === T.cell ? ' cur' : '') + '" aria-label="' + (c * PER + 1) + '〜' + (c * PER + PER) + '語目 定着' + a + '語">' +
        (a ? '<i class="a" style="height:' + a * 10 + '%"></i>' : '') + (u ? '<i class="b" style="height:' + u * 10 + '%"></i>' : '') + '</button>';
    }
    return '<div class="tg-map" id="tgMap">' + h + '</div>' +
      '<div class="tg-map-k"><span><i class="tg-dot-a"></i>定着</span><span><i class="tg-dot-b"></i>うろ覚え</span><span><i class="tg-dot-c"></i>まだ</span><span>1マス＝10語</span></div>';
  }
  function paintStair(b) {
    var n = lvCounts(b), got = SIZE - n[0], t = T.sum.today, camp = !T.sum.honbu && Date.now() < Date.parse(T.sum.end || '2027-01-07T00:00:00+09:00');
    var cols = [1, 2, 3, 4].map(function (k) {
      var wait = k === 4 && !n[4] && camp;
      return '<li class="s' + k + (wait ? ' wait' : !n[k] ? ' none' : '') + '"><em>' + (wait ? '' : comma(n[k]) + '<small>語</small>') + '</em>' +
        '<i>' + (k === 4 ? '<span class="cr">' + CROWN + '</span>' : '') + (wait ? '<span class="w">合宿の<br>あとで</span>' : '') + '</i>' +
        '<b>' + LV[k][0] + '</b></li>';
    }).join('');
    return '<div class="tg-st"><div class="tg-st-h"><div><span>覚えた語</span><b>' + comma(got) + '<small>/ 1,000語</small></b></div>' +
      '<p>今日 <b>+' + t.learned + '</b>語</p></div>' +
      '<ol class="tg-stair" aria-label="記憶の階段">' + cols + '</ol>' +
      '<p class="tg-st-f">忘れかけた日に正解すると、1段上がります。まちがえると、いちばん下へ。いちばん上は「1か月たっても答えられた」語です。</p></div>';
  }
  function paintRows(b, live) {
    var h = '', cur = Math.floor(T.cell / 10);
    for (var r = 0; r < 10; r++) {
      var n = lvCounts(b, r * 100, r * 100 + 100), got = 100 - n[0];
      var seg = [4, 3, 2, 1].map(function (k) { return n[k] ? '<i class="tg-lv' + k + '" style="width:' + n[k] + '%"></i>' : ''; }).join('');
      h += '<button type="button" ' + (live ? 'data-row="' + r + '" ' : 'tabindex="-1" ') + 'class="' + (live && r === cur ? 'cur' : '') + '" aria-label="' + (r * 100 + 1) + '〜' + (r * 100 + 100) + '語目 覚えた' + got + '語">' +
        '<span class="k">' + (r * 100 + 1) + '<small>〜</small>' + (r * 100 + 100) + '</span><span class="bar">' + seg + '</span>' +
        '<span class="v">' + got + '<small>/100</small></span></button>';
    }
    return '<div class="tg-rows" id="tgRows">' + h + '</div>' +
      '<div class="tg-map-k">' + [1, 2, 3, 4].map(function (k) { return '<span><i class="tg-lv' + k + '"></i>' + LV[k][0] + '</span>'; }).join('') + '<span><i class="tg-dot-c"></i>まだ</span></div>';
  }
  function pickRow(r) {   // その100語の中で、まだ1段目に乗っていない語があるマス
    var m = steps(T.book);
    for (var c = r * 10; c < r * 10 + 10; c++) if (/[-0]/.test(m.slice(c * PER, c * PER + PER))) return pick(c, true);
    pick(r * 10, true);
  }
  /* 今日の復習（忘れる前にもう一度。1・3・7・14・30・60日後に戻ってくる） */
  function paintReview(b) {
    var x = T.sum.books[b] || {}, due = x.due || 0, next = x.dueNext || 0, studied = x.studied || 0;
    if (T.sum.locked) {
      var all = 0; Object.keys(T.sum.books).forEach(function (k) { all += T.sum.books[k].due || 0; });
      return '<div class="tg-rev lock"><span class="k">' + LOCK + 'REVIEW</span><b class="h">復習待ちの語</b>' +
        '<span class="n">' + comma(all) + '<small>語</small></span>' +
        '<p>復習の日が来た語は、毎日ふえていきます。定着した語も、復習しないと少しずつ忘れていきます。</p>' +
        '<button class="t-btn go" type="button" data-honnyubu="1">本入部して、続きから復習する</button>' +
        '<small class="f">ためた記録は、消えずに残っています</small></div>';
    }
    if (!studied) return '<div class="tg-rev zero"><span class="k">REVIEW</span><b class="h">今日の復習</b>' +
      '<p>テストで正解した語は、忘れかけるころ（1日・3日・1週間…後）に、ここへ戻ってきます。</p></div>';
    if (!due) return '<div class="tg-rev done"><span class="k">REVIEW</span><b class="h">今日の復習は、ぜんぶ終わり</b>' +
      '<p>明日の復習は <b>' + next + '語</b>。忘れかけるころに、また出します。</p></div>';
    return '<div class="tg-rev"><span class="k">REVIEW</span><b class="h">今日の復習</b>' +
      '<span class="n">' + comma(due) + '<small>語</small></span>' +
      '<p>忘れかけた語を、ちょうどいい日にもう一度。正解すると、次はもっと先の日に戻ってきます。</p>' +
      '<button class="t-btn go" type="button" id="tgRev">復習テスト（' + Math.min(PER, due) + '語）</button></div>';
  }
  /* あなたの記録（積み上げ） */
  function paintRecord() {
    var r = T.sum.stats || { days: 0, streak: 0, correct: 0, secs: 0, series: [] }, all = 0;
    Object.keys(T.sum.books).forEach(function (k) { var m = T.sum.books[k].marks || ''; all += (m.match(/2/g) || []).length; });
    var ser = r.series || [], mx = Math.max.apply(null, ser.map(function (d) { return d.learned; }).concat([1]));
    var bars = ser.map(function (d, k) {
      var h = d.learned ? Math.max(8, Math.round(d.learned / mx * 100)) : 0;
      return '<span class="' + (k === ser.length - 1 ? 'today' : '') + '"><i style="height:' + h + '%"></i></span>';
    }).join('');
    var md = function (iso) { return iso ? +iso.slice(5, 7) + '/' + +iso.slice(8, 10) : ''; };
    var hrs = (Math.floor((r.secs || 0) / 360) / 10).toFixed(1);
    var h = '<div class="tg-rec"><dl class="tg-kpis">' +
      '<div><dt>勉強した日</dt><dd>' + r.days + '<small>日</small></dd></div>' +
      '<div><dt>連続</dt><dd>' + r.streak + '<small>日</small></dd></div>' +
      '<div><dt>テストの正解</dt><dd>' + comma(r.correct || 0) + '<small>問</small></dd></div>' +
      '<div><dt>勉強した時間</dt><dd>' + hrs + '<small>時間</small></dd></div></dl>' +
      '<div class="tg-chart-h"><span>この14日 ' + (kd() ? '覚えた語' : '定着した語') + '</span><span>いちばん多い日 <b>' + (mx > 1 || ser.some(function (d) { return d.learned; }) ? mx : 0) + '</b>語</span></div>' +
      '<div class="tg-chart" aria-hidden="true">' + bars + '</div>' +
      '<div class="tg-chart-x"><span>' + md(ser[0] && ser[0].d) + '</span><span>今日</span></div>' +
      '<p class="tg-rec-f">' + (r.first ? md(r.first) + ' から続けて、' : '') + 'これまでに' + (kd() ? '覚えた語' : '定着した語') + ' <b>' + comma(all) + '語</b></p>';
    if (!T.sum.locked && !T.sum.honbu && Date.now() < Date.parse(T.sum.end || '2027-01-07T00:00:00+09:00'))
      h += '<div class="tg-keep"><p><b>1/7 からは、本入部の人だけ</b>がこの記録と復習を続けられます。記録は消えません。</p><button class="t-btn sm line" type="button" data-honnyubu="1">本入部について</button></div>';
    return h + '</div>';
  }
  function paint() {
    var b = T.book;
    var K = kd(), html = paintReview(b) + (K ? paintStair(b) : paintSummary(b));
    if (T.sum.locked) {
      html += '<div class="tg-h"><b>REC</b><h2>あなたの記録</h2></div>' + paintRecord();
      html += K ? '<div class="tg-h"><b>MAP</b><h2>1000語の地図</h2></div>' + paintRows(b, false) : '<div class="tg-h"><b>MAP</b><h2>定着マップ</h2></div>' + paintMap(b, false);
      $('tgBody').innerHTML = html; return;
    }
    html += '<div class="tg-h"><b>01</b><h2>覚える</h2><span>カードと赤シートで覚えて、テスト</span></div><div class="tg-study" id="tgStudy"></div>';
    html += K ? '<div class="tg-h"><b>02</b><h2>1000語の地図</h2><span>押すと、そこから覚える</span></div>' + paintRows(b, true)
      : '<div class="tg-h"><b>02</b><h2>定着マップ</h2><span>マスを押すと、そこから覚える</span></div>' + paintMap(b, true);
    html += '<div class="tg-h"><b>03</b><h2>あなたの記録</h2><span>ぜんぶの学年を合わせて</span></div>' + paintRecord();
    html += '<div id="tgWeak"></div>';
    html += '<p class="tg-note">' + (K ? 'テストで正解すると、階段の1段目に乗ります。' : 'テストで正解した語が「定着」になります。') + '<br>ほかの学年の単語帳は、1冊500円で買えます</p>';
    $('tgBody').innerHTML = html;
    if ($('tgMap')) $('tgMap').querySelectorAll('[data-cell]').forEach(function (x) { x.onclick = function () { pick(+x.dataset.cell, true); }; });
    if ($('tgRows')) $('tgRows').querySelectorAll('[data-row]').forEach(function (x) { x.onclick = function () { pickRow(+x.dataset.row); }; });
    if ($('tgRev')) $('tgRev').onclick = function () { listTest('due'); };
    study();
    paintWeak();
  }
  /* 苦手な語（まちがえた回数が多い語） */
  function getList(kind) {
    if (P().PV) return Promise.resolve(pvList(kind));
    return P().api('words', { book: T.book, list: kind }).then(function (d) { if (d.words) { var l = d.words.list; delete d.words.list; T.sum = d.words; T.at = Date.now(); return l ? l.items : []; } return []; });
  }
  function paintWeak() {
    var b = T.book;
    getList('weak').then(function (items) {
      if (T.book !== b || !$('tgWeak') || !items.length) return;
      var ws = wordsAt(items.slice(0, 5).map(function (x) { return x.i; }));
      $('tgWeak').innerHTML = '<div class="tg-h"><b>04</b><h2>苦手な語</h2><span>まちがえた回数が多い順</span></div>' +
        '<ul class="tg-weak">' + ws.map(function (w, k) { return '<li><b>' + esc(w.en) + '</b><span>' + esc(w.ja) + '</span><em>' + items[k].ng + '<small>回まちがい</small></em></li>'; }).join('') + '</ul>' +
        '<div class="tg-go"><button class="t-btn ghost" type="button" id="tgWeakT">苦手な語をテストする（' + Math.min(PER, items.length) + '語）</button></div>';
      $('tgWeakT').onclick = function () { listTest('weak', items); };
    }).catch(function () {});
  }
  function wordsAt(idxs) {
    var all = T.data[T.book].words;
    return idxs.filter(function (i) { return all[i]; }).map(function (i) { var w = all[i]; return { i: i, en: w[0], pos: w[1], ja: w[2], ex: w[3], exj: w[4], tip: w[5] || '' }; });
  }
  function listTest(kind, items) {
    var go = function (its) {
      if (!its.length) { P().toast(kind === 'due' ? '今日の復習は終わりました' : '苦手な語はありません'); return; }
      startTest(wordsAt(its.slice(0, PER).map(function (x) { return x.i; })), kind);
    };
    if (items) return go(items);
    flush().then(function () { return getList(kind); }).then(go).catch(function () { P().toast('読みこめませんでした。もう一度押してください'); });
  }
  function pick(c, scroll) {
    flush();
    T.cell = Math.max(0, Math.min(SIZE / PER - 1, c)); T.ci = 0; T.flip = false;
    ls('tg_cell_' + T.book, String(T.cell));
    if ($('tgMap')) $('tgMap').querySelectorAll('[data-cell]').forEach(function (x) { x.classList.toggle('cur', +x.dataset.cell === T.cell); });
    if ($('tgRows')) $('tgRows').querySelectorAll('[data-row]').forEach(function (x) { x.classList.toggle('cur', +x.dataset.row === Math.floor(T.cell / 10)); });
    study();
    if (scroll) { var s = $('tgStudy'); if (s) window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' }); }
  }
  function words() { var d = T.data[T.book]; return d.words.slice(T.cell * PER, T.cell * PER + PER).map(function (w, k) { return { i: T.cell * PER + k, en: w[0], pos: w[1], ja: w[2], ex: w[3], exj: w[4], tip: w[5] || '' }; }); }
  function study() {
    var el = $('tgStudy'); if (!el) return;
    var ws = words(), b = T.book;
    el.innerHTML = '<div class="tg-cell-h"><button type="button" id="tgPrev" aria-label="前のマス"' + (T.cell ? '' : ' disabled') + '>' + BACK + '</button>' +
      '<div><b>マス ' + (T.cell + 1) + '<small>' + (T.cell * PER + 1) + '〜' + (T.cell * PER + PER) + '語目</small></b><span class="tg-dots">' + ws.map(function (w) { return '<i class="' + dotCls(b, w.i) + '"></i>'; }).join('') + '</span></div>' +
      '<button type="button" id="tgNext" aria-label="次のマス"' + (T.cell < SIZE / PER - 1 ? '' : ' disabled') + '>' + NEXT + '</button></div>' +
      '<div class="tg-seg" role="tablist">' + [['card', 'カード'], ['sheet', '赤シート'], ['test', 'テスト']].map(function (x) { return '<button type="button" role="tab" data-md="' + x[0] + '" aria-selected="' + (T.mode === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="tg-pane" id="tgPane"></div>';
    $('tgPrev').onclick = function () { pick(T.cell - 1); };
    $('tgNext').onclick = function () { pick(T.cell + 1); };
    el.querySelectorAll('[data-md]').forEach(function (x) { x.onclick = function () { T.mode = x.dataset.md; T.ci = 0; T.flip = false; study(); }; });
    if (T.mode === 'card') paintCard(); else if (T.mode === 'sheet') paintSheet(); else paintTestIntro();
  }
  function refresh() {   // 印が変わったあと（まとめ・マップ・点）
    var y = window.scrollY; sub(); paint(); window.scrollTo(0, y);
  }

  /* カード */

  function hi(ex, en) {   // 例文の中の見出し語（活用形も）を太く
    var stem = en.length > 4 ? en.replace(/(e|y)$/, '') : en;
    var re = new RegExp('\\b(' + stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-z]*)', 'i');
    return esc(ex).replace(re, '<b>$1</b>');
  }
  function paintCard() {
    var ws = words(), pane = $('tgPane');
    if (T.ci >= ws.length) {
      pane.innerHTML = '<div class="tg-done"><b>このマスの10語を見ました</b><p>次は時間内テスト。正解した語が「定着」になります</p>' +
        '<div class="tg-two" style="width:100%"><button class="t-btn ghost" type="button" id="tgAgain">もう一度</button><button class="t-btn" type="button" id="tgToTest">テストへ</button></div></div>';
      $('tgAgain').onclick = function () { T.ci = 0; T.flip = false; paintCard(); };
      $('tgToTest').onclick = function () { T.mode = 'test'; study(); };
      return;
    }
    var w = ws[T.ci], s = st(T.book, w.i), long = w.en.length > 11 ? ' long' : '';
    pane.innerHTML = '<button class="tg-flash' + (T.flip ? ' flip' : '') + '" type="button" id="tgFlash" aria-label="カードをめくる">' +
      '<span class="n">' + (T.ci + 1) + ' / ' + ws.length + '</span><span class="st"><i class="' + dotCls(T.book, w.i) + '"></i>' + (kd() ? LV[lvOf(steps(T.book).charAt(w.i))][0] : STN[s]) + '</span>' +
      '<span class="tg-en' + long + '">' + esc(w.en) + '</span><span class="tg-pos">' + esc(posName(w.pos)) + '</span>' +
      (T.flip ? '<span class="tg-ja">' + esc(w.ja) + '</span>' + (w.tip ? '<span class="tg-tip"><b>覚え方</b>' + esc(w.tip) + '</span>' : '') + (w.ex ? '<span class="tg-ex">' + hi(w.ex, w.en) + '</span><span class="tg-exj">' + esc(w.exj) + '</span>' : '')
        : '<span class="tg-tap">押すと、意味が出ます</span>') + '</button>' +
      (T.flip ? '<div class="tg-two"><button class="t-btn ghost" type="button" id="tgNo">まだ</button><button class="t-btn" type="button" id="tgYes">わかる</button></div>'
        : '<div class="tg-go"><button class="t-btn" type="button" id="tgShow">意味を見る</button></div>');
    fitEn(document.querySelector('#tgFlash .tg-en'), 34);
    var flipIt = function () { T.flip = true; paintCard(); };
    $('tgFlash').onclick = function () { if (!T.flip) flipIt(); };
    if ($('tgShow')) $('tgShow').onclick = flipIt;
    var mark = function (ok) {
      var cur = st(T.book, w.i), v = ok ? Math.max(cur, 1) : Math.max(cur - 1, 0);
      pendFor(T.book).cards++;
      setMark(T.book, w.i, v);
      T.ci++; T.flip = false;
      if (T.ci >= ws.length) { flush(); refresh(); } else { studyDots(); paintCard(); }
    };
    if ($('tgYes')) { $('tgYes').onclick = function () { mark(true); }; $('tgNo').onclick = function () { mark(false); }; }
  }
  function studyDots() { var d = document.querySelector('#tgStudy .tg-dots'); if (d) d.innerHTML = words().map(function (w) { return '<i class="' + dotCls(T.book, w.i) + '"></i>'; }).join(''); }
  /* 英語を1行に収める（長い語・狭い画面でも途中で折り返さない） */
  function fitEn(el, max) {
    if (!el) return;
    el.style.fontSize = max + 'px';
    var w = el.parentNode.clientWidth - 8, n = max;
    while (el.scrollWidth > w && n > 18) { n -= 2; el.style.fontSize = n + 'px'; }
  }
  function posName(p) { return String(p || '').split('・').map(function (x) { return POS[x] || x; }).join('・'); }

  /* 赤シート */
  function paintSheet() {
    var ws = words(), pane = $('tgPane');
    pane.innerHTML = '<ul class="tg-sheet" id="tgSheet">' + ws.map(function (w) {
      return '<li data-i="' + w.i + '"><i class="' + DOTC[st(T.book, w.i)] + '"></i><span class="w"><b>' + esc(w.en) + '</b><small>' + esc(posName(w.pos)) + '</small></span><span class="m">' + esc(w.ja) + '</span></li>';
    }).join('') + '<div class="tg-red" id="tgRed" role="slider" aria-label="赤シート" aria-valuemin="0" aria-valuemax="10" aria-valuenow="0" tabindex="0"></div></ul>' +
      '<div class="tg-sheet-ctl"><button type="button" id="tgRUp" aria-label="赤シートを1行もどす">' + UP + 'もどす</button><button type="button" id="tgRDn">' + DN + '1行ずらす</button><button type="button" id="tgRAll">全部見る</button></div>' +
      '<p class="tg-hint">赤い板を指で下に引くか、行を押すと意味が見えます</p>' +
      '<div class="tg-go"><button class="t-btn" type="button" id="tgSheetTest">この10語をテストする</button></div>';
    var ul = $('tgSheet'), red = $('tgRed');
    ul.querySelectorAll('li').forEach(function (li) { li.onclick = function () { li.classList.toggle('peek'); }; });
    var rowH = function () { return ul.clientHeight / ws.length; };
    var setTop = function (t, snap) {
      t = Math.max(0, Math.min(ul.clientHeight, t));
      if (snap) t = Math.round(t / rowH()) * rowH();
      red.style.top = t + 'px';
      red.setAttribute('aria-valuenow', String(Math.round(t / rowH())));
      $('tgRUp').disabled = t < 2; $('tgRDn').disabled = $('tgRAll').disabled = t > ul.clientHeight - 2;
    };
    // 指で引く：赤い板は touch-action: none（画面のスクロールに指を取られない）。少し動いたらドラッグ、動かなければ「1行ずらす」
    var y0 = 0, t0 = 0, drag = false, moved = false;
    red.addEventListener('pointerdown', function (e) { drag = true; moved = false; y0 = e.clientY; t0 = red.offsetTop; red.classList.add('drag'); try { red.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); });
    red.addEventListener('pointermove', function (e) { if (!drag) return; if (Math.abs(e.clientY - y0) > 6) moved = true; if (moved) setTop(t0 + e.clientY - y0); e.preventDefault(); });
    var end = function () { if (!drag) return; drag = false; red.classList.remove('drag'); if (moved) setTop(red.offsetTop, true); else setTop(t0 + rowH(), true); };
    red.addEventListener('pointerup', end); red.addEventListener('pointercancel', end);
    red.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { setTop(red.offsetTop + rowH(), true); e.preventDefault(); } if (e.key === 'ArrowUp') { setTop(red.offsetTop - rowH(), true); e.preventDefault(); } });
    $('tgRDn').onclick = function () { setTop(red.offsetTop + rowH(), true); };
    $('tgRUp').onclick = function () { setTop(red.offsetTop - rowH(), true); };
    $('tgRAll').onclick = function () { setTop(ul.clientHeight); };
    setTop(0);
    $('tgSheetTest').onclick = function () { startTest(); };
  }

  /* 時間内テスト */
  function paintTestIntro() {
    var ws = words(), a = ws.filter(function (w) { return st(T.book, w.i) === 2; }).length;
    $('tgPane').innerHTML = '<ul class="tg-rules">' +
      '<li>' + CK + '<span>英語を見て、<b>4つから意味</b>を選ぶ（10問）</span></li>' +
      '<li>' + CK + '<span>1問 <b>' + SEC + '秒</b>。すぐ出てくる語だけが「定着」です</span></li>' +
      '<li>' + CK + '<span>正解で<b>定着（緑）</b>。まちがい・時間切れは1つ下がります</span></li></ul>' +
      '<div class="tg-go"><button class="t-btn" type="button" id="tgStart">テストを始める</button></div>' +
      '<p class="tg-hint">このマスは いま 定着 ' + a + ' / 10語</p>';
    $('tgStart').onclick = function () { startTest(); };
  }
  var Q = null;
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // 意味を「、」で分けた言葉（かっこと〜を取る）。正解と1つでも同じ言葉がある訳は、選択肢に入れない（正解が2つに見えないように）
  function senses(ja) {
    return String(ja).replace(/（[^）]*）|\([^)]*\)/g, '').split(/[、,・；;]/).map(function (s) { return s.replace(/^〜|〜$/g, '').trim(); }).filter(Boolean);
  }
  function choicesFor(w) {
    var all = T.data[T.book].words, used = {}, out = [w.ja], mine = {}; used[w.ja] = 1;
    senses(w.ja).forEach(function (s) { mine[s] = 1; });
    var near = function (x) { return senses(x[2]).some(function (s) { return mine[s]; }); };
    var p1 = String(w.pos).charAt(0), tries = 0;
    while (out.length < 4 && tries < 400) {
      tries++;
      var x = all[Math.floor(Math.random() * all.length)];
      if (!x || used[x[2]] || x[0] === w.en || near(x)) continue;
      if (tries < 200 && String(x[1]).charAt(0) !== p1) continue;   // はじめは同じ品詞から選ぶ
      used[x[2]] = 1; out.push(x[2]);
    }
    for (var i = 0; out.length < 4 && i < all.length; i++) if (!used[all[i][2]] && all[i][0] !== w.en && !near(all[i])) { used[all[i][2]] = 1; out.push(all[i][2]); }
    return shuffle(out);
  }
  function startTest(list, mode) {
    var ws = shuffle((list || words()).slice());
    Q = { ws: ws, k: 0, res: [], t0: Date.now(), timer: 0, lock: false, newly: 0, book: T.book, cell: T.cell, mode: mode || 'cell', list: list };
    var q = $('tgQuiz'); q.hidden = false; document.documentElement.style.overflow = 'hidden';
    askQ();
  }
  function closeQuiz() { clearTimeout(Q && Q.timer); $('tgQuiz').hidden = true; document.documentElement.style.overflow = ''; Q = null; }
  function progHtml() { return Q.ws.map(function (w, k) { var r = Q.res[k]; return '<i class="' + (r == null ? (k === Q.k ? 'now' : '') : r ? 'ok' : 'ng') + '"></i>'; }).join(''); }
  function askQ() {
    var w = Q.ws[Q.k], ch = choicesFor(w); Q.ch = ch; Q.lock = false;
    var long = w.en.length > 11 ? ' long' : '';
    var combo = 0; for (var c = Q.k - 1; c >= 0 && Q.res[c]; c--) combo++;
    $('tgQuiz').innerHTML = '<div class="tg-q-in"><div class="tg-q-top"><button type="button" id="tgQx" aria-label="テストをやめる">' + X + '</button><div class="tg-q-prog">' + progHtml() + '</div><span class="tg-q-n">' + (Q.k + 1) + '/' + Q.ws.length + '</span></div>' +
      '<div class="tg-q-stage" id="tgStage"><div class="tg-q-eye"><span>QUESTION ' + (Q.k + 1) + '</span>' + (combo >= 2 ? '<span class="tg-combo">' + combo + '問 連続正解</span>' : '') + '</div>' +
      '<div class="tg-q-w"><span class="tg-en' + long + '">' + esc(w.en) + '</span><span class="tg-pos">' + esc(posName(w.pos)) + '</span></div>' +
      '<div class="tg-q-tm"><div class="tg-timer"><i id="tgTm"></i></div><b id="tgTs">' + SEC + '</b><small>秒</small></div></div>' +
      '<p class="tg-q-ask">意味を選んでください</p>' +
      '<div class="tg-opts" id="tgOpts">' + ch.map(function (c, k) { return '<button type="button" data-k="' + k + '"><span class="k">' + (k + 1) + '</span><span class="t">' + esc(c) + '</span></button>'; }).join('') + '</div>' +
      '<p class="tg-q-fb" id="tgFb" aria-live="polite"></p></div>';
    fitEn(document.querySelector('#tgStage .tg-en'), 44);
    $('tgQx').onclick = function () { closeQuiz(); };
    $('tgOpts').querySelectorAll('button').forEach(function (b) { b.onclick = function () { answer(+b.dataset.k); }; });
    var tm = $('tgTm'), t0 = Date.now();
    tm.style.transition = 'none'; tm.style.transform = 'scaleX(1)';
    requestAnimationFrame(function () { requestAnimationFrame(function () { tm.style.transition = 'transform ' + SEC + 's linear'; tm.style.transform = 'scaleX(0)'; }); });
    var tick = function () {
      if (!Q || Q.lock) return;
      var left = SEC - (Date.now() - t0) / 1000;
      if (left <= 0) return answer(-1);
      $('tgTs').textContent = Math.ceil(left); if (left < 2) tm.classList.add('low');
      Q.timer = setTimeout(tick, 200);
    };
    Q.timer = setTimeout(tick, 200);
  }
  function answer(k) {
    if (!Q || Q.lock) return; Q.lock = true; clearTimeout(Q.timer);
    var w = Q.ws[Q.k], right = Q.ch.indexOf(w.ja), ok = k === right;
    var tm = $('tgTm'); tm.style.transition = 'none'; tm.style.transform = getComputedStyle(tm).transform;
    $('tgOpts').querySelectorAll('button').forEach(function (b, j) {
      b.disabled = true;
      if (j === right) { b.classList.add('ok'); b.querySelector('.k').innerHTML = CK; } else if (j === k) { b.classList.add('ng'); b.querySelector('.k').innerHTML = X; } else b.classList.add('dim');
    });
    $('tgStage').classList.add(ok ? 'ok' : 'ng');
    var fb = $('tgFb'); fb.className = 'tg-q-fb ' + (ok ? 'ok' : 'ng'); fb.innerHTML = ok ? '正解！' : esc((k < 0 ? '時間切れ　' : '') + w.en + ' ＝ ' + w.ja) + (w.tip ? '<small>' + esc(w.tip) + '</small>' : '');
    Q.res[Q.k] = ok;
    var cur = st(Q.book, w.i); if (ok && cur !== 2) Q.newly++; setMark(Q.book, w.i, ok ? 2 : Math.max(cur - 1, 0));
    var next = function () { if (!Q) return; document.removeEventListener('keydown', key); Q.k++; if (Q.k < Q.ws.length) askQ(); else result(); };
    var key = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } };
    if (ok) return setTimeout(next, 650);
    // まちがえた時は自動で進まない。解説を読んで、自分で「次へ」（塾長 2026/12/21：待たされるのはストレス）
    var last = Q.k + 1 >= Q.ws.length;
    fb.insertAdjacentHTML('afterend', '<button class="t-btn go tg-q-next" type="button" id="tgQNext">' + (last ? '結果を見る' : '次へ') + NEXT + '</button>');
    $('tgQNext').onclick = next; $('tgQNext').focus({ preventScroll: true });
    var qz = $('tgQuiz'); qz.scrollTo({ top: qz.scrollHeight, behavior: 'smooth' });   // 解説と「次へ」が見えるように
    document.addEventListener('keydown', key);
  }
  function result() {
    var n = Q.ws.length, okN = Q.res.filter(Boolean).length, before = T.sum.today.learned;
    T.sum.today.tested += n; T.sum.today.correct += okN; T.sum.today.tests++;
    var miss = Q.ws.filter(function (w, k) { return !Q.res[k]; });
    var newly = Q.newly;
    var msg = okN === n ? 'パーフェクト！' : okN >= 8 ? 'あと少しで全部定着' : okN >= 5 ? 'まちがえた語を、もう一度' : 'カードで覚えてから、もう一度';
    var dots = '<span class="tg-res-dots">' + Q.res.map(function (r) { return '<i class="' + (r ? 'ok' : 'ng') + '"></i>'; }).join('') + '</span>';
    var face = okN === n ? '/app/img/0c0cc18e59.webp' : '';
    var mode = Q.mode, label = mode === 'due' ? '今日の復習' : mode === 'weak' ? '苦手な語' : 'マス ' + (Q.cell + 1);
    $('tgQuiz').innerHTML = '<div class="tg-q-in"><div class="tg-res">' + (face ? '<img class="tg-king t-pop" src="' + face + '" alt="">' : '') + '<span class="k">RESULT ・ ' + label + '</span>' +
      '<span class="sc">' + okN + '<small>/ ' + n + '問 正解</small></span>' + dots + '<h2>' + msg + '</h2>' +
      '<dl class="tg-res-kpi"><div><dt>新しく定着した語</dt><dd class="up">' + newly + '<small>語</small></dd></div><div><dt>今日 覚えた（合計）</dt><dd>+' + before + '<small>語</small></dd></div></dl>' +
      (miss.length ? '<ul class="tg-miss"><p>まちがえた語</p>' + miss.map(function (w) { return '<li><b>' + esc(w.en) + '</b><span>' + esc(w.ja) + '</span>' + (w.tip ? '<small>' + esc(w.tip) + '</small>' : '') + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="tg-res-btns">' + (mode !== 'cell' ? '<button class="t-btn go" type="button" id="tgRMore">' + (mode === 'due' ? '続けて復習する' : 'もう一度テスト') + '</button>' : okN === n && Q.cell < SIZE / PER - 1 ? '<button class="t-btn go" type="button" id="tgRNext">次のマスへ</button><button class="t-btn ghost" type="button" id="tgRAgain">もう一度テスト</button>'
        : '<button class="t-btn go" type="button" id="tgRAgain">もう一度テスト</button>' + (Q.cell < SIZE / PER - 1 ? '<button class="t-btn ghost" type="button" id="tgRNext">次のマスへ</button>' : '')) +
      '<button class="t-btn ghost" type="button" id="tgRClose">単語帳にもどる</button></div></div></div>';
    var answers = Q.ws.map(function (w, k) { return [w.i, !!Q.res[k]]; });
    flush({ n: n, ok: okN, answers: answers }).then(function () { sub(); });
    var cell = Q.cell, again = Q.list;
    if ($('tgRMore')) $('tgRMore').onclick = function () { if (mode === 'due') { closeQuiz(); refresh(); listTest('due'); } else startTest(again, mode); };
    if ($('tgRAgain')) $('tgRAgain').onclick = function () { startTest(); };
    if ($('tgRNext')) $('tgRNext').onclick = function () { closeQuiz(); refresh(); pick(cell + 1, true); };
    $('tgRClose').onclick = function () { closeQuiz(); refresh(); };
  }

  /* ほかの学年（500円・準備中） */
  function paintBuy(b) {
    var fake = '';
    for (var c = 0; c < 100; c++) fake += '<button type="button" tabindex="-1">' + (c < 34 ? '<i class="a" style="height:' + (c < 26 ? 100 : 60) + '%"></i>' : c < 44 ? '<i class="b" style="height:40%"></i>' : '') + '</button>';
    $('tgBody').innerHTML = '<div class="tg-lock"><span>' + LOCK.replace('<svg ', '<svg class="k" ') + '</span><b>' + esc(nameOf(b)) + ' 英単語1000語</b>' +
      '<p>あなたの学年（' + esc(nameOf(T.sum.free)) + '）の1冊は無料です。<br>ほかの学年の単語帳は、1冊ずつ買えます</p>' +
      '<span class="pr">' + (T.sum.yen || 500) + '<small>円</small></span>' + (T.sum.buy && T.sum.buy[b]
        ? '<button class="t-btn go" type="button" id="tgBuy">' + (T.sum.yen || 500) + '円で買う</button><p class="tg-buy-n">カードで払う画面（Stripe）が開きます。<br>払い終わったら、合宿の画面から単語帳をひらくと使えます</p>'
        : '<button class="t-btn go" type="button" disabled>準備中</button>') + '</div>' +
      '<div class="tg-h"><b>MAP</b><h2>定着マップ</h2><span>買うと使えます</span></div><div class="tg-ghost" aria-hidden="true"><div class="tg-map">' + fake + '</div></div>' +
      '<p class="tg-note"><button class="t-btn line" type="button" id="tgMine">' + esc(nameOf(T.sum.free)) + 'の単語帳にもどる</button></p>';
    $('tgMine').onclick = function () { choose(T.sum.free); };
    if ($('tgBuy')) $('tgBuy').onclick = function () {
      if (P().PV) return P().toast('見本では買えません');
      var u = T.sum.buy[b]; this.disabled = true; this.textContent = '支払いの画面を開いています…';
      flush().then(function () { location.href = u; });   // 払い終わると Stripe が家勉部へ戻す
    };
  }

  window.Tango = { section: section, mount: mount, open: open, flush: flush };
})();
