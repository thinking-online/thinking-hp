/*
  大学・学部別講座（買った後の画面）：学部のホームと、学部別の部屋だけの見た目。2026/12/28 作（塾長が見本で決めた形）。形は gakubu.css の .gk
  ・学部のホーム（KouzaRoom.open('wsho') など学部の id で開く）：大学の絵・試験まで何日・日にちの目もり → 今日やること → いまの自分（大問の柱）→ 問題集。押すと中身が下から出る
  ・1冊のホーム（room()）：kouza-room.js の drawHome から呼ばれる。ほかの講座のホームは変えない
  ・長文（kouza-eigo.js の naga() から3か所だけ呼ばれる）：
      begin() 始まる時（本文だけを見せて始める）／ para() 本文の文を押すと線が引ける ／ after() 答え合わせの後、1問ずつじっくり読む画面に組みかえる
  学部別の部屋（daigaku.js にある id）でない時は、何もしない。問題のデータの形は変えない・有料の中身は書かない
  学部の表・部屋の表は daigaku.js だけ。ここに持つのは見せ方（色・絵）と、試験日・大問の時間（HON）だけ
*/
(function () {
  'use strict';
  var X = function () { return window.IPB; }, KR = function () { return window.KouzaRoom._; }, D = window.DAIGAKU || { sets: [], open: '' };

  /* 試験日・英語の時間：【過去問ポータル】DB「入試の基本情報」の 2027年度で「確認済み」の行だけ（2026/12/28 に写した）。日が複数ある学部は、本人が受ける日を選ぶ
     大問：[番号, 名前, 目安の分, { 巻の番号: 問いの数 }]。できている総合模試 第1回の数。模試がまだの学部は書かない（柱は巻ごとになる） */
  var HON = {
    wsho: { d: '2/21', min: 90, q: [['I', '会話文', 8, { 1: 11 }], ['II', '長文', 20, { 4: 10, 2: 3, 5: 1 }], ['III', '長文', 21, { 3: 7, 2: 5, 4: 4, 5: 1 }], ['IV', '長文', 13, { 4: 4, 2: 4, 3: 3, 5: 2 }], ['V', '長文', 21, { 3: 5, 2: 4, 4: 4, 5: 2 }]] },
    kbun: { d: '2/15', min: 120, q: [['A', '長文（選択・和訳・説明）', 85, { 6: 3, 1: 2, 2: 2 }], ['B', '自由英作文', 25, { 3: 1 }]] },
    ksho: { d: '2/14', min: 90, q: [['I', '長文', 20, { 1: 5, 2: 5 }], ['II', '長文', 18, { 1: 5, 2: 4 }], ['III', '長文', 19, { 1: 5, 2: 5 }], ['IV', '文法・語法', 5, { 3: 7 }], ['V', '中文の空所', 6, { 4: 6 }], ['VI', '短文4題', 8, { 4: 4 }], ['VII', '語形変化', 5, { 5: 6 }], ['VIII', '名詞化', 4, { 5: 5 }]] },
    mhou: { d: '2/14', min: 70, q: [['I', '長文', 30, { 1: 9, 2: 8, 3: 1 }], ['II', '長文（随筆）', 32, { 1: 7, 2: 5, 3: 2 }]] }, mseikei: { d: '2/11', min: 60, q: [['I', '長文', 23, { 1: 23, 2: 4, 3: 1 }], ['II', '長文', 23, { 1: 21, 2: 1, 3: 1 }], ['III', '会話文', 8, { 4: 15 }]] }, msho: { d: '2/16', min: 80, q: [['I', '文法・語法', 8, { 1: 9 }], ['II', '会話文', 8, { 2: 6 }], ['III', '長文', 28, { 3: 11, 4: 4 }], ['IV', '長文', 24, { 3: 9, 4: 4 }]] }, mbun: { d: '2/13', min: 60, q: [['I', '共通の1語', 3, { 1: 3 }], ['II', '活用形・派生語', 5, { 2: 7 }], ['III', '長文', 18, { 3: 15 }], ['IV', '長文', 18, { 3: 15 }], ['V', '会話・物語', 8, { 4: 5 }]] }, mkeiei: { d: '2/10', min: 70, q: [['I', '長文（和文英訳の空所あり）', 22, { 1: 15, 2: 1 }], ['II', 'グラフ・図表', 13, { 3: 10 }], ['III', '掲示・案内・Eメール', 20, { 4: 15 }], ['IV', '会話文', 8, { 5: 5 }]] }, mjoho: { d: '2/8', min: 60, q: [['I', '長文・空所・語形', 22, { 1: 4, 2: 4, 3: 4 }], ['II', '長文', 20, { 1: 8 }], ['III', '会話文', 13, { 4: 5 }]] }, mkokusai: { d: '2/9', min: 80, q: [['I', '長文', 24, { 1: 4, 2: 6, 3: 5 }], ['II', '長文', 24, { 1: 4, 2: 8, 3: 5 }], ['III', '文法・語法', 7, { 4: 10 }], ['IV', 'インタビュー記事', 18, { 5: 10 }]] },
    azen: { d: '2/7', min: 80, q: [['I', '長文読解', 35, { 1: 10 }], ['II', '長文の空所補充', 20, { 2: 15 }], ['III', '文法', 12, { 3: 10 }], ['IV', '対話イディオム', 6, { 4: 5 }]] },
    rbun: { d: '2/11', min: 75, q: [['I', '長文', 20, { 1: 10 }], ['II', '長文・和訳', 22, { 1: 9, 2: 1 }], ['III', '誤り指摘', 8, { 3: 8 }], ['IV', '会話文', 7, { 4: 6 }], ['V', '1語補充', 10, { 5: 5 }]] }, ckyotsu: { d: '2/9', min: 80, q: [['I', '文法・語法', 8, { 1: 15 }], ['II', '会話文', 4, { 3: 5 }], ['III', '誤り指摘', 8, { 2: 5 }], ['IV', '長文の空所補充', 15, { 4: 10 }], ['V', '長文の内容理解', 17, { 5: 10 }], ['VI', '長文の総合', 20, { 4: 10, 5: 5 }]] }, cbun: { d: '2/10', min: 80, q: [['I', '対話文', 8, { 1: 10 }], ['II', '語句整序', 8, { 2: 5 }], ['III', '誤り指摘', 16, { 3: 5 }], ['IV', '長文', 40, { 4: 19 }]] }, chou: { d: '2/12', min: 90, q: [['I', '英文和訳', 15, { 1: 2 }], ['II', '和文英訳', 12, { 2: 2 }], ['III', '共通語補充', 4, { 3: 5 }], ['IV', '語句整序', 6, { 4: 5 }], ['V', '空所選択', 6, { 4: 10 }], ['VI', '誤り指摘', 10, { 5: 10 }], ['VII', '長文の空所補充', 12, { 6: 10 }], ['VIII', '長文読解', 20, { 6: 10 }]] }, hteitei: { d: '2/5', min: 90, q: [['I', '長文（科学）', 18, { 2: 6, 1: 4, 3: 1 }], ['II', '長文（社会）', 22, { 1: 7, 2: 5 }], ['III', '長文（経済）', 18, { 1: 5, 2: 3, 3: 1 }], ['IV', '長文（歴史）', 24, { 1: 9, 2: 2 }]] },
    kdai: { ds: ['2/1', '2/2', '2/3', '2/5', '2/6', '2/7'], min: 90, q: [['I A', '会話文', 4, { 1: 5 }], ['I B', '段落整序', 9, { 1: 6 }], ['II', '長文（空所補充）', 31, { 2: 22 }], ['III', '長文（下線部）', 31, { 3: 17 }]] },
    kgaku: { ds: ['2/1', '2/2'], min: 90, q: [['I', '長文', 25, { 2: 11, 1: 3 }], ['II', '長文', 17, { 2: 8, 1: 2 }], ['III', '長文', 17, { 1: 9 }], ['IV', '文法・語法・語彙', 6, { 3: 10 }], ['V', '整序', 10, { 4: 5 }], ['VI', '会話文', 10, { 5: 10 }]] }, dshi: { d: '2/5', min: 100, q: [['I', '長文', 35, { 2: 8, 3: 6, 1: 6 }], ['II', '長文（和訳あり）', 38, { 2: 8, 1: 7, 3: 6, 4: 1 }], ['III', '会話文（英作文あり）', 22, { 5: 8, 4: 1 }]] },
    rits: { ds: ['2/1', '2/2', '2/3', '2/4', '2/7', '2/8', '2/9', '3/7'], min: 80, q: [['I', '長文（内容一致）', 22, { 1: 10 }], ['II', '長文（空所・指示内容）', 24, { 2: 13 }], ['III', '会話文', 10, { 3: 8 }], ['IV', '文法・慣用句', 7, { 4: 8 }], ['V', '語彙', 8, { 5: 10 }]] }
  };
  var UNI = D.uni || {};   // 大学の絵と校色の名前（daigaku.js）
  var by = {}; D.sets.forEach(function (s) { by[s.id] = s; s.rooms.forEach(function (r) { by[r.id] = s; }); });
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function isSet(id) { return !!(by[id] && by[id].id === id); }
  function roomOf(id) { return by[id].rooms.filter(function (r) { return r.id === id; })[0]; }
  function short(s) { var i = s.name.indexOf(' '); return i > 0 ? s.name.slice(i + 1) : s.name; }   // 「早稲田 商学部」→「商学部」
  function volName(s, k) { var r = s.rooms.filter(function (x) { return x.vols.indexOf(k) >= 0; })[0]; return r && r.vols.length === 1 ? r.name : s.vols[k][1]; }
  function nm(t) { return esc(t).replace(/([・＋の] ?)(?=.)/g, '$1<wbr>').replace(/（[^）]*）/g, '<wbr><span class="ka">$&</span>').replace(/([一-龠々])(?=[ァ-ヶ])|([ァ-ヶー]{4})(?=[一-龠])/g, '$&<wbr>'); }   // 名前は、・＋の のあと・（ の前・漢字と長いカタカナの間でだけ折る（CSS は keep-all。短い言葉の途中では折らない）
  var NOTE = '<p class="gk-nt">大学が運営・監修するものではありません</p>';   // 表紙がならぶ所の近くに、画面の文字で必ず出す
  function hy(id, k, c) { return '<img class="gk-hy' + (c ? ' ' + c : '') + '" src="/app/img/hyoshi/' + id + '/s' + k + '.webp" width="320" height="452" alt="" loading="lazy">'; }   // 問題集の表紙（夜明けのシリーズ。scripts/kouza-room/hyoshi/）
  function num(n, u, c) { return '<span class="gk-n' + (c ? ' ' + c : '') + '"><b>' + n + '</b><small>' + u + '</small></span>'; }
  function bar(p) { return '<i class="gk-b" role="img" aria-label="できた割合 ' + Math.round(p) + '％"><i style="width:' + p + '%"></i></i>'; }
  function pc(p, none) { return '<span class="gk-p">' + (none || p == null ? none || '' : p > 0 ? '<b>' + Math.max(1, p >= 100 ? 100 : Math.min(99, Math.round(p))) + '</b><small>％</small>' : 'まだ') + '</span>'; }

  /* ---------- 着せかえ：学部別の部屋の時だけ .gk を付ける ---------- */
  function skin(el, id) {
    var s = by[id]; el.classList.toggle('gk', !!s); if (!s) { delete el.dataset.uni; return; }
    el.dataset.uni = UNI[s.uni] || '';
    if (!document.getElementById('gkFont')) { var l = document.createElement('link'); l.id = 'gkFont'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@700;800&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&display=swap'; document.head.appendChild(l); }
  }

  /* ---------- 進み具合（部屋ごとの記録から数える） ---------- */
  function cnt(h, us) {   // us … 数える単元（無ければ全部）
    var T = KR().day(), c = { n: 0, d: 0, x: 0, due: 0, a: 0 };
    h.units.forEach(function (u, i) { if (us && us.indexOf(i) < 0) return; c.n += u.n; var my = h.my[i] || {}; for (var q in my) { var m = my[q]; c.a++; if (m[2]) c.d++; else c.x++; if (m[2] && m[2] < 4 && m[3] && m[3] <= T) c.due++; } });
    c.p = c.n ? c.d / c.n * 100 : 0; return c;
  }
  function split(r, h) {   // 1つの部屋に巻が2つ以上ある時（総合模試）：単元を巻の数で分ける
    var o = {}, n = h.units.length / r.vols.length, all = h.units.map(function (_, i) { return i; });
    r.vols.forEach(function (v, k) { o[v] = n % 1 ? all : all.slice(k * n, k * n + n); }); return o;
  }
  function next(h) {   // その部屋で次にやる単元：最後の単元の続き → まだの単元
    var us = h.units, a = us.map(function (_, i) { return cnt(h, [i]); }), l = h.last;
    if (l && us[l.u] && a[l.u].a < us[l.u].n) return { u: l.u, c: a[l.u] };
    for (var i = 0; i < us.length; i++) { var k = l ? (l.u + 1 + i) % us.length : i; if (a[k].a < us[k].n) return { u: k, c: a[k] }; }
    return null;
  }

  /* ---------- 学部のホーム ---------- */
  var H = null, pick = -1, keep = null, mem = {};   // H … いま開いている学部 { id, back, homes: { 部屋の id: 中身 } }
  function open(id, back) {
    var s = by[id], K = KR(), my = {}; H = my; my.id = id; my.back = back; my.homes = {}; my.wait = 0; ls('gk_last', id);
    K.wait(); skin(K.el(), id); var t = K.tok();
    var rs = s.rooms.filter(function (r) { return r.ready !== false || X().look || X().PV; });
    if (X().PV && !X().look && X().params.get('mae')) { my.early = 1; home(); return true; }   // 見本：1/4 より前（&mae=1）
    if (X().PV && !X().look) { rs.forEach(function (r) { my.homes[r.id] = Gakubu.mihon(r.id); }); home(); return true; }
    var ks = s.kaisetsu && s.kaisetsu[0], before = Date.now() < Date.parse(D.open) && !X().look && ks;
    /* 1/4 より前：先に1回だけ聞く。払った人は not_ready（→ 待っている間の画面）、確かめる人は通る、払っていない人は not_paid */
    (before ? K.api('room_kaisetsu', { kouza: id, y: ks[0] + (ks[1] ? '-' + ks[1] : '') }).then(function () { rs = s.rooms; }, function (e) { if (code(e) !== 'not_ready') throw e; my.early = 1; rs = []; }) : Promise.resolve()).then(function () {
      return Promise.all(rs.map(function (r) { return K.api('room', { kouza: r.id }).then(function (x) { my.homes[r.id] = K.mix(r.id, x.room); }, function (e) { my.err = e; }); })); }).then(function () {
      if (H !== my || t !== K.tok()) return;   // 待っている間に、ほかへ移った
      if (!my.early && my.err && !Object.keys(my.homes).length && code(my.err) !== 'not_ready') return bad(my.err);
      home(); }).catch(function (e) { if (H === my && t === K.tok()) bad(e); });
    function code(e) { return String(e && (e.code || e.error || e.message)); }
    function bad(e) { K.fail(e, function () { open(id, back); }); }
    return true;
  }
  function leave() { H = null; KR().leave(); }
  function mdp(x) { return +x.slice(0, 2) + '/' + +x.slice(2); }
  /* 過去問の徹底解説：大学の色の表紙に、大学の絵。上に出ている付箋1枚＝大問1つ（日が2つ以上ある年度は、付箋1枚＝1日分）。その解説を開くと黄色くなる。
     本の右の紙の厚み＝ページ数。開いた記録はこの端末だけ：gk_kako { 学部: { '2026' か '2026-0201': [開いた大問の番号…] } }（はじめから開いた時は空の並び） */
  function pages(s, id) { return ((window.GAKUBU_PAGES || {})[s.id] || {})[id] || [[], 0]; }
  function bid(k) { return k[0] + (k[1] ? '-' + k[1] : ''); }
  function seenK(s) {
    if (X().PV && !X().look) { if (X().params.get('prog') === 'zero' || X().params.get('mae')) return {}; var o = {}; (s.kaisetsu || []).forEach(function (k, i, L) { var a = L[L.length - 1][0], n = pages(s, bid(k))[0].map(function (_, z) { return z; }); if (k[0] === a) o[bid(k)] = n; else if (k[0] === a + 1) o[bid(k)] = n.slice(0, 2); }); if (s.kaisetsu && s.kaisetsu[0][1]) delete o[bid(s.kaisetsu[s.kaisetsu.length - 1])]; return o; }   // 見本の進み具合
    var v = (ls('gk_kako') || {})[s.id] || {}; Object.keys(v).forEach(function (k) { if (!Array.isArray(v[k])) v[k] = []; }); return v;
  }
  function tabs(s, L, op) { return L.length > 1 ? L.map(function (k) { return !!op[bid(k)]; }) : pages(s, bid(L[0]))[0].map(function (_, i) { return (op[bid(L[0])] || []).indexOf(i) >= 0; }); }
  function book(s, L, op, big) {   // L … その年度の本（日ごと）
    var t = tabs(s, L, op), p = Math.max.apply(null, L.map(function (k) { return k[2]; })), mk = L.every(function (k) { return k[3]; });
    return '<span class="gk-bk' + (big ? ' big' : '') + (L.length > 1 ? ' pile' : '') + '" style="--t:' + (3 + Math.min(4, Math.round(p / 40))) + 'px"><span class="tab">' + t.map(function (x) { return '<i' + (x ? ' class="on"' : '') + '></i>'; }).join('') + '</span><span class="cov"><b>' + L[0][0] + '</b><img src="/app/img/uni/' + UNI[s.uni] + '.webp" alt="" loading="lazy"><small>' + (mk ? '確認中' : '徹底解説') + '</small></span></span>';
  }
  function shelf(s, off) {
    var L = s.kaisetsu || [], Y = [], op = seenK(s); if (!L.length) return ''; L.forEach(function (k) { if (Y.indexOf(k[0]) < 0) Y.push(k[0]); });
    var days = L.length > Y.length;
    return '<section class="gk-o"><h2>過去問 徹底解説<span>' + Y.length + '年度分' + (days ? '・' + L.length + '冊' : '') + '</span></h2><ul>' + Y.map(function (y) {
      var B = L.filter(function (k) { return k[0] === y; }), t = tabs(s, B, op), n = t.filter(Boolean).length, any = B.some(function (k) { return op[bid(k)]; }), w = off ? (B.length > 1 ? B.length + '日分' : B[0][2] + 'ページ') : n ? (B.length > 1 ? n + '/' + t.length + '日分' : '大問 ' + n + '/' + t.length) : any ? '開いた' : B.length > 1 ? B.length + '日分' : 'まだ';
      return '<li><button type="button" data-o="' + y + '"' + (off ? ' disabled' : '') + ' aria-label="' + y + '年度の徹底解説 ' + w + (B.every(function (k) { return k[3]; }) ? '（答えを確認中）' : '') + '">' + book(s, B, op) + '<em' + (n || any ? ' class="on"' : '') + '>' + w + '</em></button></li>'; }).join('') + '</ul>' + (off ? '' : '<p class="gk-k"><span><i class="y"></i>付箋1枚が、' + (days ? '1日分' : '大問1つ') + '。解説を開くと黄色くなります</span></p>') + '</section>';
  }
  function md(x) { var a = x.split('/'); return new Date(Date.UTC(2027, a[0] - 1, +a[1])).toISOString().slice(0, 10); }
  function gap(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }
  function home() {
    var K = KR(), s = by[H.id], hon = HON[s.id] || {}, T = K.day(), V = {}, room = {}, today = 0, seen = {};
    s.rooms.forEach(function (r) { var h = H.homes[r.id]; if (!h) return; var o = split(r, h); r.vols.forEach(function (v) { V[v] = cnt(h, o[v]); room[v] = r.id; }); (h.days || []).forEach(function (d) { seen[d[0]] = 1; if (d[0] === T) today += d[1]; }); });
    /* 試験日 */
    var ds = hon.ds || (hon.d ? [hon.d] : []), ch = ls('gk_date') || {}, dx = hon.ds ? (hon.ds.indexOf(ch[s.id]) >= 0 ? ch[s.id] : '') : hon.d || '', ex = dx && md(dx), left = ex ? gap(T, ex) : null, S0 = (D.open || '2027-01-04').slice(0, 10);
    var t = K.top(X().look ? '確認ページ' : H.back || 'もどる', '') + '<div class="gk-l"><header class="gk-h"><div class="gk-a"><img src="/app/img/uni/' + UNI[s.uni] + '.webp" alt=""><p class="u">' + esc(s.uni) + '</p><h1' + (short(s).length > 8 ? ' class="l"' : '') + '>' + esc(short(s)).replace(/(コミュニケーション|共通|（)/, function (x) { return x === '（' ? '<wbr>（' : x + '<wbr>'; }) + '<small>英語</small></h1>' +
      (ex ? left > 0 ? '<p class="c"><small>試験まで</small>' + num(left, '日', 'xl') + '</p>' : left === 0 ? '<p class="c"><b class="on">今日が試験日</b></p>' : '<p class="c"><b class="on">おつかれさまでした</b></p>' : '<p class="c"><button type="button" data-date>受ける日を選ぶ</button></p>') + '</div>';
    if (ex) {
      var n = Math.max(1, gap(S0, ex)), g = '', cur = Math.max(0, Math.min(n, gap(S0, T)));
      for (var i = 0; i <= n; i++) { var dd = new Date(Date.parse(S0) + i * 864e5).toISOString().slice(0, 10); g += '<i class="' + (i === n ? 'ex' : i === cur && !H.early ? 'now' : i < cur ? seen[dd] ? 'ok' : 'no' : '') + '"></i>'; }
      t += '<div class="gk-m"><div class="r" role="img" aria-label="はじまりの日から試験日までの' + (n + 1) + '日' + (H.early ? '' : 'のうち、今日は' + (cur + 1) + '日目') + '">' + g + '</div><p><span>' + (+S0.slice(5, 7)) + '/' + (+S0.slice(8)) + ' はじまり</span><span>' + dx + ' 試験' + (hon.min ? '・英語' + hon.min + '分' : '') + '</span></p></div>';
    }
    t += '</header>';
    if (H.early) {   // 払ってから、ひらくまで。中身は見えないが、何が入っていて、どの順に始めるかは分かる
      var ld = gap(T, S0), fd = s.vols.map(function (v, k) { return [v[0], k]; }), pk = function (z) { var f = fd.filter(function (x) { return x[0] === z; })[0]; return f && f[1]; }, st = [pk('s'), pk('d'), pk('t')].filter(function (k) { return k != null; });
      t += '<section class="gk-t gk-w"><p class="d"><small>ひらく日</small><b>1月4日（月）</b>' + (ld > 0 ? '<span>あと' + num(ld, '日') + '</span>' : '') + '</p><p class="x">お支払いは済んでいます。この日の0時から、ここで始められます。</p>' + '</section></div><div class="gk-r"><section><h2>ひらいたら、この順に</h2><ol class="gk-st">' + st.map(function (k, i) { return '<li><i>' + (i + 1) + '</i><span><b>' + nm(volName(s, k)) + '</b><small>' + ['時間の使い方と、解く順番を先に知る', 'まず1単元。解いて、解説まで読む', '毎日すこしずつ'][['s', 'd', 't'].indexOf(s.vols[k][0])] + '</small></span></li>'; }).join('') + '</ol></section>' +
        '<section class="gk-v"><h2>問題集<span>' + s.vols.length + '冊</span></h2><ul class="gk-hs" style="--n:' + s.vols.length + '">' + s.vols.map(function (v, k) { return '<li><div><span class="h">' + hy(s.id, k) + '</span><b>' + nm(volName(s, k).replace(/^総合模試 /, '模試 ')) + '</b></div></li>'; }).join('') + '</ul>' + NOTE + '</section>' + shelf(s, true) + '<p class="gk-z">困った時は、公式LINE「受験の王様｜THINKING」へ、申込番号をそえてお知らせください。</p></div><dialog class="gk-s" id="gkS"></dialog>';
      var e = K.show(t, 'gk-home gk-mae', H.id); K.on(e, '[data-back]', leave); K.on(e, '[data-date]', dates); again(); return;
    }
    /* 今日やること：復習 → つづき → 単語帳。数はどれも本物の記録から */
    var L = [], rv = null, due = 0, tan = null, go = null, ord = s.rooms.filter(function (r) { return H.homes[r.id]; });
    ord.forEach(function (r) { var c = cnt(H.homes[r.id]), kind = s.vols[r.vols[0]][0]; due += c.due; if (c.due && (!rv || c.due > rv.c.due)) rv = { id: r.id, c: c }; if (kind === 't') tan = r; });
    var lr = ls('gk_room') || {}, main = ord.filter(function (r) { return r !== tan && s.vols[r.vols[0]][0] !== 'm'; }), at = main.map(function (r) { return r.id; }).indexOf(lr[s.id]);
    for (i = 0; i < main.length && !go; i++) { var r0 = main[(Math.max(0, at) + i) % main.length], nx = next(H.homes[r0.id]); if (nx) go = { r: r0, nx: nx }; }
    if (!go) ord.forEach(function (r) { if (!go && r !== tan) { var z = next(H.homes[r.id]); if (z) go = { r: r, nx: z }; } });
    if (due) L.push([rv.id, 'rev', '今日の復習', '忘れかけたころに、もう一度', due, '問']);
    function unit(o) { var u = H.homes[o.r.id].units[o.nx.u], k = u.n - o.nx.c.a, w = s.vols[o.r.vols[0]][0]; return [o.r.id, 'next', u.t, 'Vol.' + o.r.vols[0] + ' ' + o.r.name, k, w === 't' ? '語' : w === 's' ? '章' : '問']; }
    var nw = !ord.some(function (r) { return cnt(H.homes[r.id]).a; }) && !Object.keys(seen).length;   // 初めてひらいた日
    if (go) L.push(unit(go));
    if (nw && go && s.vols[go.r.vols[0]][0] === 's') { var d1 = main.filter(function (r) { return s.vols[r.vols[0]][0] === 'd'; })[0], n1 = d1 && next(H.homes[d1.id]); if (n1) L.push(unit({ r: d1, nx: n1 })); }
    if (tan) { var tn = next(H.homes[tan.id]); if (tn) L.push(unit({ r: tan, nx: tn })); }
    t += '<section class="gk-t"><h2>' + (nw && L.length ? 'はじめの日は、この' + L.length + 'つ' : '今日やること') + (nw ? '' : '<span>今日 解いた数 ' + num(today, '問') + '</span>') + '</h2>' + (L.length ? '<ol>' + L.map(function (x, k) { return '<li' + (k ? '' : ' class="now"') + '><button type="button" data-r="' + x[0] + '" data-g="' + x[1] + '"><i>' + (k + 1) + '</i><span><b>' + esc(x[2]) + '</b><small>' + esc(x[3]) + '</small></span>' + num(x[4], x[5]) + '</button></li>'; }).join('') + '</ol><button type="button" class="t-btn" data-r="' + L[0][0] + '" data-g="' + L[0][1] + '">' + (L[0][1] === 'rev' ? '復習から始める' : today || Object.keys(seen).length ? 'つづきから解く' : 'はじめる') + '</button>' : '<p class="gk-z">' + (ord.length ? 'いまある問題は、全部できました。日をおくと、ここに復習が出ます。' : '問題集は、いま準備中です。') + '</p>') + '</section></div>';

    /* いまの自分：大問の柱（模試がまだの学部は、大問別の巻の柱） */
    var P = hon.q ? hon.q.map(function (q) { var w = 0, a = 0, vs = Object.keys(q[3]); vs.forEach(function (v) { w += q[3][v]; a += q[3][v] * (V[v] ? V[v].p : 0); }); return { k: q[0], t: q[1], m: q[2], w: w, p: a / w, vs: vs.map(function (v) { return [+v, q[3][v]]; }).sort(function (x, y) { return y[1] - x[1]; }) }; })
      : s.vols.map(function (v, k) { return v[0] === 'd' ? { k: String(k), t: volName(s, k), m: 0, w: V[k] ? V[k].n : 0, p: V[k] ? V[k].p : 0, vs: [[k, 0]] } : null; }).filter(Boolean);
    var W = 0, A = 0; P.forEach(function (p) { var w = hon.q ? p.w : 1; W += w; A += w * p.p; }); var all = W ? A / W : 0;
    /* 前の自分：この端末に1日1回残しておき、いちばん7日前に近い日とくらべる */
    var sn = ls('gk_snap_' + s.id) || {}, old = null, od = 0; if (!X().PV || X().look) { sn[T] = P.map(function (p) { return Math.round(p.p * 10) / 10; }).concat(Math.round(all * 10) / 10); Object.keys(sn).sort().slice(0, -40).forEach(function (k) { delete sn[k]; }); ls('gk_snap_' + s.id, sn); } else sn = keep || {};
    Object.keys(sn).forEach(function (k) { var g = gap(k, T); if (g >= 1 && sn[k].length === P.length + 1 && (!old || Math.abs(g - 7) < Math.abs(od - 7))) { old = sn[k]; od = g; } });
    if (pick < 0 || pick >= P.length) { var lo = -1; P.forEach(function (p, k) { if (p.vs.some(function (x) { return V[x[0]]; }) && (lo < 0 || p.p < P[lo].p)) lo = k; }); pick = Math.max(0, lo); }
    var ra = Math.round(all), ro = old ? Math.round(old[P.length]) : 0, od7 = od === 7 ? '1週間前' : od + '日前';
    t += '<div class="gk-r"><section class="gk-g"><h2>いまの自分</h2><div class="gk-gt">' + num(all > 0 && ra < 1 ? 1 : ra, '％', 'xl') + '<p><b>問題集で、できた問題の割合</b><small>' + (old ? od7 + 'は ' + ro + '％' + (ra > ro ? '。＋' + (ra - ro) + '％ 進んだ' : '') : 'できた問題がふえると、柱がのびます') + '</small></p></div>' +
      '<div class="gk-c' + (P.length > 6 ? ' many' : '') + '" role="group" aria-label="' + (hon.q ? '本番の大問' : '大問別の巻') + 'ごとの、できた割合">' + P.map(function (p, k) { return '<button type="button" style="--m:' + (p.m || 1) + ';--v:' + p.p + '%;--o:' + (old ? Math.min(old[k], p.p) : 0) + '%" data-c="' + k + '" aria-label="' + (hon.q ? '大問' : 'Vol.') + p.k + ' ' + esc(p.t) + ' ' + Math.round(p.p) + '％"><span class="col"><i class="nw"></i><i class="od"></i><em>' + (p.p > 0 ? Math.max(1, Math.round(p.p)) : 0) + '<small>％</small></em></span><b>' + (hon.q ? '' : '<small>Vol.</small>') + p.k + '</b>' + (p.m ? '<small>' + p.m + '分</small>' : '') + '</button>'; }).join('') + '</div>' +
      '<p class="gk-k"><span><i></i>今</span>' + (old ? '<span><i class="o"></i>' + od7 + '</span>' : '') + (hon.q ? '<span>幅が広い大問ほど、時間がかかる</span>' : '') + '</p><div class="gk-d" id="gkD" aria-live="polite"></div></section>';
    function wh(k) { var q = (hon.q || []).filter(function (x) { return x[3][k]; }).map(function (x) { return x[0]; }), z = s.vols[k][0]; return z === 's' ? '最初に読む' : z === 't' ? '全部の大問に' : z === 'm' ? '本番と同じ時間で' : q.length ? '大問 ' + q.join('・') : ''; }
    var cv = go && go.r.vols[0];
    t += '<section class="gk-v"><h2>問題集<span>' + s.vols.length + '冊</span></h2><ul class="gk-hs" style="--n:' + s.vols.length + '">' + s.vols.map(function (v, k) { var c = V[k]; return '<li><button type="button" data-v="' + k + '"' + (k === cv ? ' class="now"' : '') + (c ? '' : ' disabled') + ' aria-label="Vol.' + k + ' ' + esc(volName(s, k)) + (c ? ' ' + Math.round(c.p) + '％' : ' 準備中') + '"><span class="h">' + hy(s.id, k) + (k === cv ? '<em>つぎ</em>' : '') + '</span>' + bar(c ? c.p : 0) + pc(c && c.p, c ? '' : '準備中') + '<b>' + nm(volName(s, k).replace(/^総合模試 /, '模試 ')) + '</b></button></li>'; }).join('') + '</ul>' + NOTE + '</section>' + shelf(s) + K.rule + '</div><dialog class="gk-s" id="gkS"></dialog>';
    e = K.show(t, 'gk-home', H.id); K.on(e, '[data-back]', leave);
    function to(b) { enter(b.dataset.r, b.dataset.g); }
    K.on(e, '[data-r]', to); K.on(e, '[data-v]', function (b) { vol(+b.dataset.v); }); K.on(e, '[data-c]', function (b) { pick = +b.dataset.c; det(); }); K.on(e, '[data-date]', dates); K.on(e, '[data-o]', function (b) { hon1(+b.dataset.o); });
    det();
    function det() {
      var p = P[pick], rd = function (x) { return x.vs.some(function (y) { return V[y[0]]; }); }, lo = rd(p) && P.every(function (x) { return !rd(x) || x.p >= p.p; }) && P.some(function (x) { return x.p > p.p; }), d = e.querySelector('#gkD');
      d.innerHTML = '<h3><b>' + (hon.q ? '大問 ' : 'Vol.') + p.k + '</b><span>' + esc(p.t) + (hon.q ? '・' + p.w + '問' : '') + '</span>' + (lo ? '<em>いちばん伸ばせる</em>' : '') + '</h3><ul>' + p.vs.map(function (x) { var c = V[x[0]]; return '<li><button type="button" data-v="' + x[0] + '"' + (c ? '' : ' disabled') + '><b>' + nm(volName(s, x[0])) + '</b><small>' + (x[1] ? x[1] + '問' : '') + '</small>' + bar(c ? c.p : 0) + pc(c && c.p, c ? '' : '準備中') + K.ic(K.I.chev) + '</button></li>'; }).join('') + '</ul>';
      e.querySelectorAll('[data-c]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.c === pick)); }); K.on(d, '[data-v]', function (b) { vol(+b.dataset.v); });
    }
    function sheet(h) { var x = e.querySelector('#gkS'); x.innerHTML = '<div class="in" tabindex="-1" autofocus><button type="button" class="cl" data-x aria-label="とじる">' + K.ic(K.I.x) + '</button>' + h + '</div>'; if (!x.open) x.showModal(); x.onclick = function (v) { if (v.target === x) x.close(); }; K.on(x, '[data-x]', function () { x.close(); }); return x; }
    function vol(k) {
      var id = room[k], h = H.homes[id], r = roomOf(id), us = split(r, h)[k], c = V[k], pt = '', w = s.vols[k][0] === 't' ? '語' : s.vols[k][0] === 's' ? '章' : '問', q = next({ units: h.units, my: h.my, last: h.last && us.indexOf(h.last.u) >= 0 ? h.last : null });
      if (q && us.indexOf(q.u) < 0) q = us.map(function (u) { return { u: u, c: cnt(h, [u]) }; }).filter(function (o) { return o.c.a < h.units[o.u].n; })[0];
      var x = sheet('<div class="cv">' + hy(s.id, k, 'bk') + '<div class="m"><p class="k">Vol.' + k + (wh(k) ? '　' + esc(wh(k)) : '') + '</p><h2>' + nm(volName(s, k)) + '</h2><div class="g">' + bar(c.p) + pc(c.p) + '</div></div></div>' + '<div class="ls"><ol>' + us.map(function (u, i) {
        var U = h.units[u], z = cnt(h, [u]), st = z.d >= U.n ? 'ok' : z.a ? 'ha' : '', hd = U.part && U.part !== pt ? '<li class="pt">' + esc(pt = U.part) + '</li>' : '';
        return hd + '<li><button type="button" data-u="' + u + '"><i class="' + st + '">' + (st === 'ok' ? K.ic(K.I.check) : i + 1) + '</i><b>' + esc(U.t) + '</b><small>' + (z.x ? '<em>やり直し ' + z.x + '</em>' : w === '章' || /（読む）$/.test(U.part || '') ? st === 'ok' ? '読んだ' : 'まだ' : st === 'ok' ? '完成' : z.a ? z.d + ' / ' + U.n + w : U.n + w) + '</small>' + K.ic(K.I.chev) + '</button></li>'; }).join('') + '</ol></div>' +
        '<div class="ft"><button type="button" class="t-btn" data-go>' + (q ? c.a ? 'つづきから' : 'はじめから' : 'この1冊をひらく') + '</button><button type="button" class="t-btn ghost" data-all>この1冊の記録</button></div>');
      K.on(x, '[data-u]', function (b) { x.close(); enter(id, 'u:' + b.dataset.u); }); K.on(x, '[data-go]', function () { x.close(); enter(id, q ? 'go:' + q.u : ''); }); K.on(x, '[data-all]', function () { x.close(); enter(id, ''); });
      var f = x.querySelector('i.ha') || x.querySelector('li button i:not(.ok)'); if (f && c.d) { var li = f.closest('li'); x.querySelector('.ls').scrollTop = Math.max(0, li.offsetTop - 60); }
    }
    function hon1(y) {   // 過去問の年度の本。日程が2つ以上ある年は、上で選ぶ
      var L = s.kaisetsu.filter(function (k) { return k[0] === y; }), at = 0; if (dx) L.forEach(function (k, i) { if (k[1] && mdp(k[1]) === dx) at = i; });
      function draw1() {
        var k = L[at], id = bid(k), pg = pages(s, id), op = seenK(s), on = op[id] || [];
        var x = sheet('<div class="cv">' + book(s, [k], op, 1) + '<div class="m"><p class="k">過去問 徹底解説</p><h2>' + y + '年度</h2><p class="ds">' + esc(s.name) + (k[1] ? '　' + mdp(k[1]) + 'の問題' : '') + '<br>' + k[2] + 'ページ' + (k[3] ? '・<b>答えを確認中</b>' : '') + '</p></div></div>' +
          (L.length > 1 ? '<div class="dy" role="group" aria-label="問題の日を選ぶ">' + L.map(function (z, i) { return '<button type="button" data-i="' + i + '" aria-pressed="' + (i === at) + '">' + mdp(z[1]) + (z[3] ? '<small>答えを確認中</small>' : '') + '</button>'; }).join('') + '</div>' : '') +
          '<div class="ls"><ol>' + pg[0].map(function (q, i) { return '<li><button type="button" data-pg="' + q[1] + '" data-q="' + i + '"><i class="ro' + (on.indexOf(i) >= 0 ? ' hi' : '') + '">' + esc(q[0].replace(/ /g, '')) + '</i><b>大問 ' + esc(q[0]) + ' の解説</b><small>' + q[1] + 'ページから</small>' + K.ic(K.I.chev) + '</button></li>'; }).join('') + (pg[1] ? '<li><button type="button" data-pg="' + pg[1] + '"><i>' + K.ic(K.I.check) + '</i><b>答えの一覧</b><small>' + pg[1] + 'ページ</small>' + K.ic(K.I.chev) + '</button></li>' : '') + '</ol></div>' +
          (pg[0].length ? '<p class="nt">スマホによっては、1ページ目から開きます。右のページの数まで進んでください。</p>' : '') + (k[3] ? '<p class="nt">「答えを確認中」は、解答がほかの資料と合っているかを、まだ確かめている途中の年度です。</p>' : '') + '<div class="ft one"><button type="button" class="t-btn" data-pg="1">' + (op[id] ? 'もう一度ひらく' : 'はじめから読む') + '</button></div>');
        K.on(x, '[data-i]', function (b) { at = +b.dataset.i; draw1(); }); K.on(x, '[data-pg]', function (b) { read(b, id, +b.dataset.pg, b.dataset.q, draw1); });
      }
      draw1();
    }
    function read(b, id, pg, q, re) {   // PDF を開く。先に空の窓を開けておく（通信を待ってから開くと、iPhone が止める）
      if (X().PV && !X().look) return X().toast('見本なので、開きません');
      var jl = window.Juku && Juku.on && Juku.inLine(), w = jl ? null : window.open('', '_blank'); b.disabled = true;
      K.api('room_kaisetsu', { kouza: s.id, y: id }).then(function (r) { b.disabled = false; var u = r.pdf.url + (pg > 1 ? '#page=' + pg : ''), o = ls('gk_kako') || {}, a = seenK(s), z = a[id] || (a[id] = []); if (q != null && z.indexOf(+q) < 0) z.push(+q); o[s.id] = a; ls('gk_kako', o); re(); var se = e.querySelector('.gk-o'); if (se) { se.outerHTML = shelf(s); K.on(e, '[data-o]', function (c) { hon1(+c.dataset.o); }); } if (jl) return Juku.out(u); if (w) w.location.href = u; else location.href = u; }, function () { b.disabled = false; if (w) w.close(); X().toast('開けませんでした。もう一度押してください'); });
    }
    function dates() { var x = sheet('<p class="k">' + esc(s.name) + '</p><h2>受ける日はいつですか</h2><p class="ds">いちばん最初に受ける日を選ぶと、「試験まで何日」が出ます。あとで変えられます。</p><div class="dt">' + ds.map(function (d) { return '<button type="button" data-d="' + d + '">' + d + '</button>'; }).join('') + '</div>'); K.on(x, '[data-d]', function (b) { var c = ls('gk_date') || {}; c[s.id] = b.dataset.d; ls('gk_date', c); x.close(); home(); }); }
    again();
    function again() { if (!hon.ds || !ex) return; var cb = document.createElement('button'); cb.type = 'button'; cb.className = 'ch'; cb.textContent = '受ける日を変える'; cb.onclick = dates; e.querySelector('.gk-a').appendChild(cb); }
  }
  function enter(id, go) { var l = ls('gk_room') || {}, s = by[id], k = s.vols[roomOf(id).vols[0]][0]; if (go !== 'rev' && k !== 't') { l[s.id] = id; ls('gk_room', l); } window.KouzaRoom.open(id, short(s), go); }

  /* ---------- 1冊のホーム（部屋のホーム）。R … kouza-room.js から { id, home, look（スタッフの帯）, next, total, row, stair, record, rate } ---------- */
  function room(R) {
    var s = by[R.id], K = KR(), r = roomOf(R.id), h = R.home, T = R.total, p = R.rate(T.d, T.n), pt = null, nx = R.next, t;
    t = K.top(short(s), '') + R.look + '<header class="gk-rh">' + (nx && r.vols.length > 1 ? hy(s.id, r.vols[Math.min(r.vols.length - 1, Math.floor(nx.u / Math.max(1, h.units.length / r.vols.length)))]) : hy(s.id, r.vols[0])) + '<div class="m"><p>Vol.' + r.vols.join('・') + '</p><h1>' + esc(r.vols.length > 1 ? r.name : volName(s, r.vols[0])) + '</h1><div class="g">' + bar(p) + pc(p) + '</div><p class="s">' + (T.fin ? '完成した単元 ' + T.fin + ' / ' + h.units.length : h.units.length + '単元・' + T.n + (s.vols[r.vols[0]][0] === 't' ? '語' : '問')) + '</p></div></header><div class="gk-ra">' +
      (nx ? '<button type="button" class="t-btn" data-next><span>' + (nx.kind === 'redo' ? 'やり直し' : T.a ? 'つづきから' : 'はじめから') + '<small>' + esc(h.units[nx.u].t) + '</small></span></button>' : '<p class="gk-z">この1冊は、全部できました。</p>') +
      (T.due ? '<button type="button" class="t-btn ghost" data-rev>今日の復習 ' + T.due + '問</button>' : '') + (T.x && nx && nx.kind !== 'redo' ? '<button type="button" class="t-btn ghost" data-redo>×の ' + T.x + '問をやり直す</button>' : '') + '</div><div class="gk-ru">';
    h.units.forEach(function (u, i) { if (u.part !== pt) { t += (pt === null ? '' : '</div>') + (u.part ? '<h2>' + esc(u.part) + '</h2>' : '') + '<div class="rm-maps">'; pt = u.part; } t += R.row(i); });
    return t + '</div></div><details class="gk-rc"><summary>記録' + K.ic(K.I.chev) + '</summary>' + R.stair + R.record + '</details>' + K.rule;
  }

  /* ---------- 長文：解いている間 ---------- */
  var L = null;   // いまの長文 { s 画面, li 引いた線 { '段落-文': 1 }, v 'why' 解説 | 'txt' 本文と訳, was }
  function on() { var e = document.getElementById('s-room'); return !!e && e.classList.contains('gk'); }
  function begin(m) { L = { li: {}, v: 'why', was: false }; if (!on() || innerWidth >= 960) return false; return m.p.reduce(function (n, p) { return n + String(p.t || p.h || p).split(' ').length; }, 0) > 90; }   // 長い本文は、選択肢を閉じて始める
  function cut(t, hl) {   // 段落を文に分ける。下線・空所の印や、根拠の語句の途中では切らない
    var P = String(t).replace(/([.!?][”’"')]*) +(?=[A-Z“‘"'(⟦【])/g, '$1\u0003').split('\u0003'), o = [];
    P.forEach(function (x) { var l = o.length - 1, y = l < 0 ? '' : o[l]; if (l >= 0 && (/(^|[\s(“])(Mr|Mrs|Ms|Dr|Prof|St|No|vs|[A-Z])\.$/.test(y) || (y.match(/⟦/g) || []).length > (y.match(/⟧/g) || []).length)) o[l] += ' ' + x; else o.push(x); });
    (hl || []).forEach(function (h) { for (var i = 0; i < o.length; i++) { if (o[i].indexOf(h) >= 0) return; for (var j = i + 1, a = o[i]; j < o.length; j++) { a += ' ' + o[j]; if (a.indexOf(h) >= 0) { if (a.slice(o[i].length + 1).indexOf(h) >= 0) break; o.splice(i, j - i + 1, a); return; } } } });
    return o;
  }
  function para(t, k, f, hl) {   // f … kouza-eigo.js の1段落の組み方
    if (!L || !on() || !k) return f(t, k);
    var n = 0; return cut(t, hl).map(function (x) { var id = k + '-' + n; n += x.split(' ').length; return '<span class="gk-se' + (L.li[id] ? ' li' : '') + '" data-se="' + id + '">' + f(x, k) + '</span>'; }).join(' ');
  }
  /* 答え合わせの後（1回描くたびに呼ばれる）。o … { s, D 本文, B 解説の箱, foot, m, r いまの設問, cur, n 設問の数, done, pn, go } */
  function after(o) {
    if (!L || !on()) return; var s = o.s;
    if (L.s !== s) {   // はじめての時：線を引く・切りかえ
      L.s = s; s.classList.add('gk-y');
      s.addEventListener('click', function (e) {
        if (!L || L.s !== s) return; var a = e.target.closest('[data-n], #ynP [data-go], .gk-q'), j = e.target.closest('.yn-l'), l = e.target.closest('.gk-se');
        if (s.classList.contains('gk-done')) { if (j) { L.v = 'txt'; s.dataset.v = 'txt'; mark(); } else if (a && a.dataset.sum == null) { L.v = 'why'; L.up = 1; } }
        else if (l && !e.target.closest('[data-go]') && !String(getSelection())) { var k = l.dataset.se; if (L.li[k]) delete L.li[k]; else L.li[k] = 1; l.classList.toggle('li', !!L.li[k]); }
      }, true);
    }
    function mark() { s.querySelectorAll('[data-w]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.w === L.v)); }); }
    s.classList.toggle('gk-done', !!o.done); if (!o.done) { L.was = false; if (window.GakubuTan && GakubuTan.is(KR().id()) && !o.ex && !o.m.no) GakubuTan.solve(o); return; }
    var K = KR(), first = !L.was; L.was = true; s.dataset.v = L.v; o.B.hidden = false; o.foot.hidden = false;
    if (!s.querySelector('.gk-sg')) {
      var g = document.createElement('div'); g.className = 'gk-sg'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', '見る物の切りかえ'); g.innerHTML = '<button type="button" data-w="why">解説</button><button type="button" data-w="txt">本文と訳</button>'; s.insertBefore(g, s.querySelector('.rm-qh'));
      K.on(g, '[data-w]', function (b) { L.v = b.dataset.w; s.dataset.v = L.v; mark(); var e = L.v === 'txt' && (o.D.querySelector('.yn-g.ev') || o.D.querySelector('.cur')); window.scrollTo(0, 0); if (e) window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top - 130)); });
    }
    mark();
    /* 根拠の段落を、解説の中でも読めるようにする（本文の写し。訳・自分の線・この段落の語句も） */
    var ev = [].slice.call(o.D.querySelectorAll('.yn-g.ev')), art = o.B.querySelector('.yn-r'), bx = document.createElement('div'), h = '';
    var my = art && art.querySelector(':scope > .ke-my:not(.yj-my)'), cv = art && art.querySelector(':scope > .ke-v'); if (my && cv && my.firstChild.textContent === 'あなたの答え') art.insertBefore(my, cv);   // 自分の答え → 正解 の順に読む
    if (cv) { var ok = document.createElement('div'), z = cv.nextElementSibling; ok.className = 'gk-ok'; ok.innerHTML = '<small>正解</small>'; art.insertBefore(ok, cv); ok.appendChild(cv); while (z && z.tagName === 'P' && z.className !== 'yn-self') { var y = z.nextElementSibling; ok.appendChild(z); z = y; } }
    if (art && ev.length) {
      var tx = '', any = Object.keys(L.li).length;
      h = ev.map(function (g) {
        var k = +g.dataset.p, i = o.pn.indexOf(k), p = g.querySelector('p[lang]').cloneNode(true), ja = Array.isArray(o.m.ja) && o.m.ja.length === o.m.p.length && o.m.ja[i];
        p.querySelectorAll('[data-go]').forEach(function (x) { x.removeAttribute('role'); x.removeAttribute('tabindex'); x.removeAttribute('data-go'); x.removeAttribute('aria-label'); }); tx += ' ' + p.textContent;
        return '<h3>根拠はここ<span>第' + k + '段落</span></h3><p class="tx" lang="en">' + p.innerHTML + '</p>' + (ja ? '<details class="ja"><summary>この段落の訳</summary><p>' + esc(ja) + '</p></details>' : ''); }).join('') +
        (any ? '<p class="ln"><i></i>' + (ev.some(function (g) { return g.querySelector('.gk-se.li mark'); }) ? 'あなたの線と、同じ文です' : 'あなたの線は、別の文でした') + '</p>' : '');
      var wd = (Array.isArray(o.m.wd) ? o.m.wd : []).filter(function (w) { return Array.isArray(w) && w[0] && tx.toLowerCase().indexOf(String(w[0]).toLowerCase()) >= 0; });
      if (wd.length) h += '<h3>この段落の語句</h3><dl class="wd">' + wd.map(function (w) { return '<div><dt lang="en">' + esc(w[0]) + '</dt><dd>' + esc(w[1]) + '</dd></div>'; }).join('') + '</dl>';
      bx.className = 'gk-ev'; bx.innerHTML = h; var ref = art.querySelector('.yn-pa, .ke-ex, details.ke-more'); if (ref && ref.parentNode === art) art.insertBefore(bx, ref); else art.appendChild(bx);
    }
    if (o.n > 1 && o.cur < o.n - 1 && !o.foot.querySelector('.gk-q')) { var nx = o.foot.querySelector('[data-nx]'); if (nx) { nx.classList.add('ghost'); nx.insertAdjacentHTML('beforebegin', '<button type="button" class="t-btn gk-q">次の問の解説へ</button>'); o.foot.querySelector('.gk-q').onclick = function () { o.go(o.cur + 1, true); }; } }
    if (window.GakubuTan && GakubuTan.is(KR().id()) && !o.ex && !o.m.no) GakubuTan.solve(o);
    if (first || L.up) { L.up = 0; requestAnimationFrame(function () { window.scrollTo(0, 0); if (innerWidth >= 960) { var e = o.D.querySelector('.yn-g.ev'); if (e) o.D.scrollTop = Math.max(0, e.offsetTop - 60); o.s.querySelector('#ynS').scrollTop = 0; } }); }
  }

  /* 見本（?pv=room&c=wsho）：部屋の名前だけ本物。単元と進み具合は見本 */
  function mihon(s, r) {
    var w = s.vols[r.vols[0]][0], n = w === 'm' ? r.vols.length : w === 's' ? 3 : 8, z = X().params.get('prog') === 'zero', i = r.vols[0], K = KR(), h = { units: [], my: {}, days: [], last: null, words: 0 }, dn = z ? 0 : w === 's' ? 3 : w === 'm' ? 0 : [0, 5, 3, 2, 2, 0, 1][i] || 0;
    for (var u = 0; u < n; u++) { h.units.push({ t: w === 'm' ? '総合模試 第' + (u + 1) + '回' : '見本の単元 ' + (u + 1), part: w === 'm' ? '' : u < 5 ? '型のドリル' : '本番形式', n: w === 't' ? 100 : w === 's' ? 4 : w === 'd' && u > 4 ? 1 : 10 }); if (u < dn) { h.my[u] = {}; for (var q = 1; q <= (w === 'd' && u && u === dn - 1 && h.units[u].n > 1 ? 6 : h.units[u].n); q++) h.my[u][q] = [1, 1, q % 9 === 4 && u === dn - 1 ? 0 : 1 + q % 3, q === 3 && u < 2 ? K.day() : K.day(4)]; h.last = { u: u, q: 1 }; } }
    if (dn) for (var k = 1; k < 9; k++) if (k !== 3) h.days.push([K.day(-k), 20, 15]);
    if (i === 1 && dn) h.days.push([K.day(), 8, 7]);
    if (!z) { keep = {}; var np = (HON[s.id] && HON[s.id].q || s.vols.filter(function (v) { return v[0] === 'd'; })).length, a = []; for (k = 0; k <= np; k++) a.push(k ? 12 : 40); keep[K.day(-7)] = a; } else keep = null;
    return h;
  }

  /* 見本の1単元。英文と設問は、この見本のために書いた物（講座の中身ではない） */
  var MI = {"eigo": 1, "min": 7, "go": 4, "p": ["When Rosa Delgado took over her uncle’s laundromat in 2019, she planned to sell it within a year. The machines were old, the rent was rising, and most of her customers paid in coins. “I thought of it as a problem I had inherited,” she says.", "What changed her mind was the waiting. A wash takes about forty minutes, and people had nothing to do ( A ) sit. Delgado put in two shelves of used books and a long table. Within a few months, students were coming to study even when they had no clothes to wash.", "Not everyone approved. Her uncle warned that people who stayed without paying would ⟦イ|drive away⟧ those who did. Delgado tracked the numbers for six weeks. Sales had not fallen; they had risen by 12 percent, mostly on weekday afternoons, when the shop had once been empty.", "Economists call places like this “third places,” neither home nor work. Martin Hale, who studies small businesses at a state university, says their value is easy to miss because it rarely appears on a receipt. “Owners see a person who is not buying,” he says. “They do not see the three friends that person brings next month.”", "Delgado still calls her business a laundromat, and she has turned down two offers to make it a café. The machines, she says, are the reason people come in. The table is the reason they come back."], "ja": ["ローザ・デルガドは2019年におじのコインランドリーを引きついだ時、1年以内に売るつもりだった。機械は古く、家賃は上がり、客のほとんどは小銭で払っていた。「引きついでしまった問題だと思っていました」と彼女は言う。", "彼女の考えを変えたのは、待ち時間だった。洗濯には約40分かかり、人々はすわっている以外にすることがなかった。デルガドは古本の棚を2つと、長いテーブルを置いた。数か月のうちに、学生たちは洗う服がない時でも勉強しに来るようになった。", "全員が賛成したわけではない。おじは、お金を払わずに居すわる人が、払う人を追い出してしまうと忠告した。デルガドは6週間、数字を記録した。売上は減っていなかった。12％増えていて、その多くは、以前は客がいなかった平日の午後だった。", "経済学者はこのような場所を、家でも職場でもない「第三の場所」と呼ぶ。州立大学で小さな事業を研究するマーティン・ヘイルは、その価値は見落とされやすい、レシートにはめったに出てこないからだ、と言う。「店主には、買っていない人が見えます。その人が来月連れてくる3人の友だちは、見えないのです」", "デルガドは今も自分の店をコインランドリーと呼び、カフェにしないかという話を2度断った。機械は人が入ってくる理由で、テーブルは人がもどってくる理由だ、と彼女は言う。"], "q": [{"k": "M", "kind": "text", "n": "1", "s": "What did Delgado intend to do when she took over the laundromat?", "o": {"a": "Turn it into a café", "b": "Sell it before long", "c": "Replace the old machines", "d": "Return it to her uncle"}, "v": "b", "p": [1], "hl": [[1, "planned to sell it within a year"]], "x": "第1段落の within a year（1年以内に）を before long（まもなく）と言い換えています。", "pa": [["within a year", "before long"]], "w": {"a": ["流用", "第5段落の café は、断った話です。"], "c": ["記述なし", "機械が古いとは書いてありますが、替える話はありません。"], "d": ["記述なし", "おじに返す話は、本文にありません。"]}}, {"k": "M", "kind": "hole", "n": "A", "i": "空所 (A) に入る語は？", "o": {"a": "than", "b": "but", "c": "from", "d": "like"}, "v": "b", "p": [2], "hl": [[2, "nothing to do ( A ) sit"]], "x": "nothing to do but sit で「すわる以外にすることがない」。この but は「〜以外」の意味です。", "w": {"a": ["語法", "than は、前に比べる語（other や more）が要ります。"], "c": ["文法", "from の後に動詞の原形は置けません。"], "d": ["文法", "like の後に動詞の原形は置けません。"]}}, {"k": "M", "kind": "word", "n": "イ", "i": "下線部の意味に、いちばん近い物は？", "o": {"a": "give a ride to", "b": "attract", "c": "cause to leave", "d": "delay"}, "v": "c", "p": [3], "hl": [[3, "people who stayed without paying would ⟦イ|drive away⟧ those who did"]], "x": "おじは反対の立場です。お金を払わない人が、払う人を「追い出してしまう」と心配しています。", "w": {"a": ["連想", "「車で送る」は、drive の字面からの連想です。"], "b": ["反意", "「引きつける」は、反対の意味です。"], "d": ["意味", "「遅らせる」では、心配の中身と合いません。"]}}, {"k": "M", "kind": "text", "n": "2", "s": "What did Delgado learn from the numbers she tracked?", "o": {"a": "Sales dropped on weekday afternoons.", "b": "Her uncle’s warning was correct.", "c": "Students spent more than other customers.", "d": "Sales rose, chiefly at times that used to be quiet."}, "v": "d", "p": [3], "hl": [[3, "they had risen by 12 percent, mostly on weekday afternoons, when the shop had once been empty"]], "x": "when the shop had once been empty を times that used to be quiet と言い換えています。", "pa": [["once been empty", "used to be quiet"]], "w": {"a": ["逆", "平日の午後は、売上が増えた時間です。"], "b": ["逆", "売上は減っていないので、心配は外れました。"], "c": ["記述なし", "学生が使った額の話は、本文にありません。"]}}, {"k": "M", "kind": "text", "n": "3", "s": "According to Hale, why is the value of such places easy to overlook?", "o": {"a": "Owners seldom keep receipts.", "b": "It is not directly shown in sales.", "c": "Visitors rarely bring their friends.", "d": "Economists disagree about it."}, "v": "b", "p": [4], "hl": [[4, "it rarely appears on a receipt"]], "x": "it rarely appears on a receipt（レシートに出てこない）の言い換えです。", "pa": [["rarely appears on a receipt", "not directly shown in sales"]], "w": {"a": ["流用", "receipt という語を、別の話に使っています。"], "c": ["逆", "友だちを連れてくる、と書いてあります。"], "d": ["記述なし", "経済学者の意見が分かれる話はありません。"]}}], "wd": [["took over", "引きついだ"], ["inherited", "受けついだ"], ["put in", "置いた・取りつけた"], ["warned", "忠告した"], ["tracked", "記録して追った"], ["rarely", "めったに〜ない"], ["turned down", "断った"]], "fl": [["第1段落", "売るつもりで引きついだ"], ["第2段落", "待ち時間に本とテーブルを置いた"], ["第3段落", "心配は外れ、売上は増えた"], ["第4段落", "価値は見えにくい"], ["第5段落", "テーブルが、もどってくる理由"]]},
    MV = [{"n": 1, "w": "economy", "pos": "名", "s": [{"m": "経済", "y": "the system of trade and money", "e": "The local economy depends on small shops.", "j": "地域の経済は、小さな店に支えられている。"}], "x": "economic 経済の", "hi": ["economy"]}, {"n": 2, "w": "inherit", "pos": "動", "s": [{"m": "〜を受けつぐ", "y": "receive from family", "e": "She inherited the shop from her uncle.", "j": "彼女は、おじから店を受けついだ。"}], "x": "inheritance 遺産", "hi": ["inherited"]}];
  function sample(id, U) { if (window.GakubuTan && by[id].vols[roomOf(id).vols[0]][0] === 'd') return GakubuTan.sample(U); var t = by[id].vols[roomOf(id).vols[0]][0] === 't', o = [], i; for (i = 0; i < U.n; i++) o.push(t ? { t: '見本', lv: '単語', b: [], m: { eigo: 1, v: Object.assign({}, MV[i % 2], { n: i + 1 }) } } : { t: 'The Table by the Window', lv: '見本', b: [], m: MI }); return { t: U.t, part: U.part, items: o }; }

  /* ---------- 部屋の外に出る、学部のカード（家勉部・塾生の「あなたの講座」、払った後の画面） ----------
     大学の色はこの中だけ（.gk と data-uni）。kouza.js の ownBig・ownRow、kouza-dai.js の got から呼ぶ。学部別でない講座は '' を返す（元のカードのまま） */
  function face(s) { return '<img src="/app/img/uni/' + UNI[s.uni] + '.webp" alt="">'; }
  function att(s) { return '" data-uni="' + UNI[s.uni] + '"'; }
  function pg(v) { return '<span class="pg">' + bar(v) + '<small>できた <b class="t-num">' + v + '</b>％</small></span>'; }
  function top(s, more) { return '<span class="hd">' + face(s) + '<span class="t"><small>' + esc(s.uni) + '</small><b' + (short(s).length > 8 ? ' class="l"' : '') + '>' + nm(short(s)).replace(/コミュニケーション/, '$&<wbr>') + '</b><small>英語</small></span>' + (more || '') + '</span>'; }
  /* o … { p 進み具合, n 次にやる所（kouza.js の nextOf）, v ％, wait 読みこみ中, note ひらく前の文 } */
  function card(id, o) {
    var s = by[id], K = KR(), p = o.p, n = o.n; if (!isSet(id)) return '';
    var h = '<article class="gk gk-own' + att(s) + '><button type="button" class="hb" data-kz-mine="' + id + '" aria-label="' + esc(s.name) + ' 英語 をひらく">' + top(s, K.ic(K.I.chev)) + '</button><div class="bd">';
    if (o.note) return h + '<p>' + o.note + '</p></div></article>';
    var r = p && p.rm && roomOf(p.rm), k = r ? r.vols[0] : 0;
    h += o.wait ? '<p>進み具合を読んでいます</p>' : pg(o.v) + (p ? '<p>完成した単元 <b class="t-num">' + p.fin + '</b> / ' + p.un + '</p>' : '');
    h += '<button type="button" class="go" data-kz-mine="' + id + '" data-go="next"' + (o.wait ? ' disabled' : '') + '>' + hy(id, k) + '<span><small>' + n.k + '</small><b>' + esc(n.t) + '</b>' + (n.m ? '<small>' + n.m + '</small>' : '') + '</span>' + K.ic(K.I.chev) + '</button>';
    if (p && p.due) h += '<button type="button" class="rv" data-kz-mine="' + id + '" data-go="rev"><span>今日の復習</span>' + num(p.due, '問') + K.ic(K.I.chev) + '</button>';
    return h + '</div></article>';
  }
  function row(id, o) {
    var s = by[id], K = KR(); if (!isSet(id)) return '';
    return '<button type="button" class="kz-ownr gk gk-ownr' + att(s) + ' data-kz-mine="' + id + '">' + face(s) + '<span class="m"><b>' + nm(s.name).replace(/コミュニケーション/, '$&<wbr>') + ' 英語</b><span>' + o.note + '</span>' + (o.v == null ? '' : pg(o.v)) + '</span>' + (o.p && o.p.due ? '<em>復習 <b class="t-num">' + o.p.due + '</b>問</em>' : '') + K.ic(K.I.chev) + '</button>';
  }
  /* 払った後の画面の入口：表紙を全部ならべて、学部のホームへ（大学の絵は、画面の上の帯 KouzaDai.hero が出す）。徹底解説も部屋の一覧も、学部のホームの中にある */
  function gate(id, o) {
    var s = by[id], Y = {}; if (!isSet(id)) return ''; (s.kaisetsu || []).forEach(function (k) { Y[k[0]] = 1; });
    return '<div class="gk gk-own gk-gate' + att(s) + '><div class="bd">' + (o.open ? '' : '<p class="d"><small>ひらく日</small><b>1/4（月）</b></p>') + '<div class="cs" aria-hidden="true" style="--n:' + Math.ceil(s.vols.length / 2) + '">' + s.vols.map(function (v, k) { return hy(id, k); }).join('') + '</div>' + NOTE +
      '<p>問題集 <b class="t-num">' + s.vols.length + '</b>冊・過去問の徹底解説 <b class="t-num">' + Object.keys(Y).length + '</b><span class="t-nw">年度分</span></p>' + (o.left && o.open ? '<p>問題集は、できた物から加わります</p>' : '') +
      '<button type="button" class="t-btn" data-gk-open="' + id + '">' + (o.open ? 'この講座をひらく' : '入っている物を見ておく') + '</button>' + (o.open ? '' : '<p>1/4になったら、ホームの「あなたの講座」からも入れます。<span class="t-nw">もう一度の</span>お支払いはいりません</p>') + '</div></div>';
  }

  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-gk-open]'); if (b && by[b.dataset.gkOpen]) window.KouzaRoom.open(b.dataset.gkOpen); });   // ほかの画面から学部のホームへ（data-gk-open="学部の id"）
  window.Gakubu = { short: function (id) { return short(by[id]); }, sample: sample, mihon: function (id) { if (!mem[id]) mem[id] = mihon(by[id], roomOf(id)); return mem[id]; }, isSet: isSet, of: function (id) { return by[id] || null; }, open: open, room: room, skin: skin, begin: begin, para: para, after: after, HON: HON, card: card, row: row, _mi: MI, vol: function (id) { var s = by[id], r = roomOf(id); return r.vols.length > 1 ? r.name : volName(s, r.vols[0]); }, kind: function (id) { return by[id].vols[roomOf(id).vols[0]][0]; }, hy: hy,
    rh: function (id, T, n, u) { var s = by[id], r = roomOf(id), p = T.n ? T.d / T.n * 100 : 0; return '<header class="gk-rh">' + hy(s.id, r.vols[r.vols.length > 1 && u ? Math.min(r.vols.length - 1, Math.floor(u / Math.max(1, n / r.vols.length))) : 0]) + '<div class="m"><p>Vol.' + r.vols.join('・') + '</p><h1>' + nm(r.vols.length > 1 ? r.name : volName(s, r.vols[0])) + '</h1>' + (T.a ? '<div class="g">' + bar(p) + pc(p) + '</div><p class="s">完成した単元 ' + T.fin + ' / ' + n + '</p>' : '<p class="s">' + n + '単元</p>') + '</div></header>'; }, gate: gate, uni: function (id) { return UNI[by[id].uni]; }, _cut: cut };
})();
