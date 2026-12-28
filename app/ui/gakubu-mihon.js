/* 学部別講座の画面の案（見本）。説明は gakubu-mihon.html の先頭。形は gakubu-mihon.css の .gk */
(function () {
  'use strict';
  var U = new URLSearchParams(location.search), $ = function (q, e) { return (e || document).querySelector(q); }, $$ = function (q, e) { return [].slice.call((e || document).querySelectorAll(q)); };
  var V = { an: U.get('an') || 'd', s: U.get('s') || 'home', iro: /^(keio|shikon|midori|rikkyo|chuo|hosei|kansai|kwansei|doshisha|ritsu)$/.test(U.get('iro')) ? U.get('iro') : 'enji', t: U.get('t') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') };
  var AN = { d: '3つを1つに', a: '本番の90分', b: '日めくり', c: '10冊の束' }, IRO = { enji: '早稲田 商', keio: '慶應 文', shikon: '明治 法', midori: '青学 全学部', rikkyo: '立教 文', chuo: '中央 法', hosei: '法政 T日程', kansai: '関大', kwansei: '関学', doshisha: '同志社', ritsu: '立命館' };
  /* 大学の絵：塾生の過去問ポータルの絵から、空に入っていた大学名を消した物（gakubu-uni/）。公式に見えないように、名前は画面の文字で出す */
  var UNI = { enji: ['waseda', '早稲田大学', '商学部'], keio: ['keio', '慶應義塾大学', '文学部'], shikon: ['meiji', '明治大学', '法学部'], midori: ['aoyama', '青山学院大学', '全学部日程'], rikkyo: ['rikkyo', '立教大学', '文学部'], chuo: ['chuo', '中央大学', '法学部'], hosei: ['hosei', '法政大学', 'T日程'], kansai: ['kansai', '関西大学', '全学部日程'], kwansei: ['kwansei', '関西学院大学', '全学部日程'], doshisha: ['doshisha', '同志社大学', '全学部日程'], ritsu: ['ritsumeikan', '立命館大学', '全日程'] };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function n(v, u, c) { return '<span class="nu' + (c ? ' ' + c : '') + '"><b>' + v + '</b>' + (u ? '<small>' + u + '</small>' : '') + '</span>'; }
  function ic(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + p + '"/></svg>'; }
  var I = { back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', ok: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6' };

  /* ---------- 見本の中身 ---------- */
  var LEFT = 40, TODAY = '1月12日（火）', EXAM = '2月21日（日）';
  var VOL = [['戦略編', 100, 0, 's'], ['会話文', 62, 245, 'd'], ['内容一致', 34, 80, 'd'], ['語彙', 21, 360, 'd'], ['空所補充', 28, 381, 'd'], ['記述', 0, 294, 'd'], ['単語帳', 18, 2580, 't'], ['模試 第1回', 0, 70, 'm'], ['模試 第2回', 0, 70, 'm'], ['模試 第3回', 0, 70, 'm']];
  var DAI = [['I', '会話文', 8, [[1, 11]]], ['II', '長文', 20, [[4, 10], [2, 3], [5, 1]]], ['III', '長文', 21, [[3, 7], [2, 5], [4, 4], [5, 1]]], ['IV', '長文', 13, [[4, 4], [2, 4], [3, 3], [5, 2]]], ['V', '長文', 21, [[3, 5], [2, 4], [4, 4], [5, 2]]]];
  /* 過去問の徹底解説：1年度＝1冊。[年度, ページ数, 解説まで読んだ大問の数]（どれも仮） */
  var KA = [[2026, 142, 0], [2025, 138, 0], [2024, 126, 2], [2023, 131, 5], [2022, 118, 5], [2021, 112, 0], [2020, 96, 0]], tab = U.get('tab') || 'mon';
  function kst(k) { return k[2] === 5 ? 'すんだ' : k[2] ? '途中' : 'まだ'; }
  var TASK = [['きのうまでの復習', '8問', 10, 1], ['空所補充　つなぎ言葉 2', 'Vol.4・20問', 25, 0], ['単語帳　経済の基本', 'Vol.6・100語', 10, 0]];
  var P = [
    'When Rosa Delgado took over her uncle’s laundromat in 2019, she planned to sell it within a year. The machines were old, the rent was rising, and most of her customers paid in coins. “I thought of it as a problem I had inherited,” she says.',
    'What changed her mind was the waiting. A wash takes about forty minutes, and people had nothing to do ( A ) sit. Delgado put in two shelves of used books and a long table. Within a few months, students were coming to study even when they had no clothes to wash.',
    'Not everyone approved. Her uncle warned that people who stayed without paying would ⟦drive away⟧ those who did. Delgado tracked the numbers for six weeks. Sales had not fallen; they had risen by 12 percent, mostly on weekday afternoons, when the shop had once been empty.',
    'Economists call places like this “third places,” neither home nor work. Martin Hale, who studies small businesses at a state university, says their value is easy to miss because it rarely appears on a receipt. “Owners see a person who is not buying,” he says. “They do not see the three friends that person brings next month.”',
    'Delgado still calls her business a laundromat, and she has turned down two offers to make it a café. The machines, she says, are the reason people come in. The table is the reason they come back.'];
  var Q = [
    { t: '内容一致', s: 'What did Delgado intend to do when she took over the laundromat?', o: ['Turn it into a café', 'Sell it before long', 'Replace the old machines', 'Return it to her uncle'], v: 1, p: 1, e: 0, x: 'within a year（1年以内に）を before long（まもなく）と言い換えています。', w: { 0: '第5段落の café は、断った話です。', 2: '機械が古いとは書いてありますが、替える話はありません。', 3: 'おじに返す話は、本文にありません。' } },
    { t: '空所補充', s: '空所 ( A ) に入る語は？', o: ['than', 'but', 'from', 'like'], v: 1, p: 2, e: 1, x: 'nothing to do but sit で「すわる以外にすることがない」。この but は「〜以外」の意味です。', w: { 0: 'than は、前に比べる語（other や more）が要ります。', 2: 'from の後に動詞の原形は置けません。', 3: 'like の後に動詞の原形は置けません。' } },
    { t: '語彙', s: 'drive away の意味に、いちばん近い物は？', o: ['give a ride to', 'attract', 'cause to leave', 'delay'], v: 2, p: 3, e: 1, x: 'おじは反対の立場です。お金を払わない人が、払う人を「追い出してしまう」と心配しています。', w: { 0: '「車で送る」は、drive の字面からの連想です。', 1: '「引きつける」は、反対の意味です。', 3: '「遅らせる」では、心配の中身と合いません。' } },
    { t: '内容一致', s: 'What did Delgado learn from the numbers she tracked?', o: ['Sales dropped on weekday afternoons.', 'Her uncle’s warning was correct.', 'Students spent more than other customers.', 'Sales rose, chiefly at times that used to be quiet.'], v: 3, p: 3, e: 3, x: 'when the shop had once been empty を times that used to be quiet と言い換えています。', w: { 0: '平日の午後は、売上が増えた時間です。', 1: '売上は減っていないので、心配は外れました。', 2: '学生が使った額の話は、本文にありません。' } },
    { t: '内容一致', s: 'According to Hale, why is the value of such places easy to overlook?', o: ['Owners seldom keep receipts.', 'It is not directly shown in sales.', 'Visitors rarely bring their friends.', 'Economists disagree about it.'], v: 1, p: 4, e: 1, x: 'it rarely appears on a receipt（レシートに出てこない）の言い換えです。', w: { 0: 'receipt という語を、別の話に使っています。', 2: '友だちを連れてくる、と書いてあります。', 3: '経済学者の意見が分かれる話はありません。' } }];
  var SEN = P.map(function (t) { return t.match(/[^.]+(?:[.][”’]?(?=\s|$)|$)\s*/g); });
  var A = Q.map(function () { return -1; }), L = {}, cur = 0, done = false, open = true, pos = { p: 0, q: 0 };
  if (U.get('done')) { A = [1, 1, 0, 3, 1]; L = { '1-0': 1, '3-1': 1, '3-3': 1 }; done = true; cur = 2; }

  /* ---------- 切りかえ ---------- */
  function seg(k, o) { return '<div role="group">' + Object.keys(o).map(function (x) { return '<button type="button" data-v="' + k + '" data-x="' + x + '" aria-pressed="' + (V[k] === x) + '">' + o[x] + '</button>'; }).join('') + '</div>'; }
  function bar() {
    $('#mh').innerHTML = seg('an', { d: '新しい案', a: 'A', b: 'B', c: 'C' }) + seg('s', { home: 'ホーム', yomu: '長文' }) + '<label>大学<select id="iro">' + Object.keys(IRO).map(function (k) { return '<option value="' + k + '"' + (V.iro === k ? ' selected' : '') + '>' + IRO[k] + '</option>'; }).join('') + '</select></label>' + seg('t', { light: '昼', dark: '夜' }) + '<p>' + (V.an === 'd' ? '大学を切りかえると、絵と色が変わります' : '前の案' + V.an.toUpperCase() + '「' + AN[V.an] + '」') + '。日数・大問・進み具合は早稲田商の仮の物</p>';
    $$('[data-v]', $('#mh')).forEach(function (b) { b.onclick = function () { V[b.dataset.v] = b.dataset.x; draw(true); }; });
    $('#iro').onchange = function () { V.iro = this.value; draw(); };
  }
  function draw(top) {
    if (top) open = done;   // 長文をひらいた時は、本文だけ（選択肢は閉じておく）
    document.documentElement.dataset.theme = V.t; document.body.dataset.an = V.an; document.body.dataset.iro = V.iro; document.body.dataset.s = V.s;
    history.replaceState(null, '', '?an=' + V.an + '&s=' + V.s + '&iro=' + V.iro + '&t=' + V.t);
    bar(); document.documentElement.style.setProperty('--mh', $('#mh').offsetHeight + 'px');
    $('#scr').className = 'g' + V.an + ' ' + V.s; (V.s === 'home' ? HOME : YOMU)[V.an]($('#scr'));
    $$('[data-yomu]').forEach(function (b) { b.onclick = function () { V.s = 'yomu'; draw(true); }; });
    $$('[data-home]').forEach(function (b) { b.onclick = function () { V.s = 'home'; draw(true); }; });
    if (top) scrollTo(0, 0);
  }
  function pct(v) { return '<span class="pc">' + (v ? v + '<small>％</small>' : 'まだ') + '</span>'; }
  function gauge(v) { return '<i class="gx" role="img" aria-label="できた割合 ' + v + '％"><i style="width:' + v + '%"></i></i>'; }
  function tasks() { return '<ol class="ta">' + TASK.map(function (t, i) { var now = i === 1; return '<li class="' + (t[3] ? 'ok' : now ? 'now' : '') + '"><button type="button"' + (now ? ' data-yomu' : '') + '><i class="ck">' + (t[3] ? ic(I.ok) : i + 1) + '</i><span><b>' + t[0] + '</b><small>' + t[1] + '</small></span>' + (t[3] ? '<em>すんだ</em>' : n(t[2], '分')) + '</button></li>'; }).join('') + '</ol>'; }

  /* ---------- 学部のホーム ---------- */
  var HOME = {
    /* A：本番の問題冊子と同じ順。大問の高さ（PC は幅）＝かける時間。その中に、効く巻を置く */
    a: function (e) {
      var m = 0, h = '<header class="hd"><p>早稲田大学 商学部<span>英語</span></p><div class="hd-n"><div><small>試験まで</small>' + n(LEFT, '日', 'xl') + '</div><p>' + EXAM + '</p></div></header>' +
        '<section class="td"><h2>今日やること<span>のこり ' + n(35, '分') + '</span></h2>' + tasks() + '<button type="button" class="go" data-yomu>つづきから<span>空所補充　つなぎ言葉 2</span></button></section>' +
        '<div class="tw"><div class="tb" role="group" aria-label="教材の切りかえ"><button type="button" data-tab="mon" aria-pressed="' + (tab === 'mon') + '"><b>問題集</b><small>10冊</small></button><button type="button" data-tab="ka" aria-pressed="' + (tab === 'ka') + '"><b>過去問 徹底解説</b><small>7年分</small></button></div>' +
        (tab === 'ka' ? kako() : '') + '<section class="ex"' + (tab === 'ka' ? ' hidden' : '') + '><h2>本番の90分<span>どの巻が、どの大問に効くか</span></h2><div class="ru">';
      DAI.forEach(function (d) {
        var sum = 0, w = 0; d[3].forEach(function (x) { sum += VOL[x[0]][1] * x[1]; w += x[1]; });
        h += '<div class="rw" style="--m:' + d[2] + '"><span class="mi">' + m + '<small>分</small></span><div class="rw-b"><h3><b>' + d[0] + '</b><span>' + d[1] + '</span><small>' + d[2] + '分・' + w + '問</small></h3><div class="vs">' +
          d[3].map(function (x) { var v = VOL[x[0]]; return '<button type="button" data-yomu class="' + (x[0] === 4 ? 'now' : '') + '"><span><b>' + v[0] + '</b><small>' + x[1] + '問</small></span>' + gauge(v[1]) + '</button>'; }).join('') + '</div></div></div>'; m += d[2];
      });
      h += '<div class="rw end" style="--m:7"><span class="mi">' + m + '<small>分</small></span><div class="rw-b"><h3><span>見直し</span><small>7分</small></h3></div></div></div></section>' +
        '<section class="ot"' + (tab === 'ka' ? ' hidden' : '') + '><h2>大問をまたぐ巻</h2><ul>' + [[0, '最初に読む。時間の使い方と解く順番'], [6, '全部の大問に出る語'], [7, '90分を通しで。1月24日にやる予定'], [8, '2月7日にやる予定'], [9, '2月14日にやる予定']].map(function (x) { var v = VOL[x[0]]; return '<li><button type="button"><span><b>' + v[0] + '</b><small>' + x[1] + '</small></span>' + pct(v[1]) + ic(I.next) + '</button></li>'; }).join('') + '</ul></section></div>';
      e.innerHTML = h; $$('[data-tab]', e).forEach(function (b) { b.onclick = function () { var y = scrollY; tab = b.dataset.tab; draw(); scrollTo(0, y); }; });
      function kako() {   // 年度×大問。幅＝かける時間（本番の90分と同じ割合）
        return '<section class="kk"><h2>年度ごとの本<span>押すと、その大問の解説から開く</span></h2><div class="kk-h" aria-hidden="true"><span></span><div>' + DAI.map(function (d) { return '<i style="--m:' + d[2] + '">' + d[0] + '</i>'; }).join('') + '</div><span></span></div><ul>' + KA.map(function (k) { return '<li><b class="y">' + k[0] + '</b><div>' + DAI.map(function (d, i) { return '<button type="button" style="--m:' + d[2] + '" class="' + (i < k[2] ? 'ok' : '') + '" aria-label="' + k[0] + '年度 大問' + d[0] + (i < k[2] ? '（解説まで読んだ）' : '（まだ）') + '">' + (i < k[2] ? ic(I.ok) : '') + '</button>'; }).join('') + '</div><small>' + kst(k) + '</small></li>'; }).join('') + '</ul><p class="kk-n"><i></i>解説まで読んだ大問</p></section>';
      }
    },
    /* B：今日の1枚が主役。1/4 から試験日までが1本の道になっていて、いまどこかが分かる */
    b: function (e) {
      var d = '', i; for (i = 0; i < 49; i++) d += '<i class="' + (i < 8 ? (i === 5 ? 'no' : 'ok') : i === 8 ? 'now' : i === 48 ? 'ex' : i === 20 || i === 34 || i === 41 ? 'mo' : '') + '"></i>';
      var W = [['今週', '1/12 – 1/17', '空所補充', '型のドリルを終える', ''], ['', '1/18 – 1/24', '語彙・内容一致', '24日に模試 第1回', 'mo', 2024], ['', '1/25 – 1/31', '記述', '整序と抜き出し', '', 2021], ['', '2/1 – 2/7', '長文を通しで', '7日に模試 第2回', 'mo', 2025], ['', '2/8 – 2/14', '×だった問題だけ', '14日に模試 第3回', 'mo', 2026], ['', '2/15 – 2/20', '単語と見直し', '新しい問題は足さない', '']];
      e.innerHTML = '<section class="dy"><header><span>早稲田大学 商学部　英語</span></header><p class="dy-d">' + TODAY + '</p><p class="dy-n"><small>試験まで</small><b>' + LEFT + '</b><small>日</small></p><div class="dy-r" role="img" aria-label="1月4日から2月21日まで49日のうち、9日目">' + d + '</div><p class="dy-l"><span>1/4 はじまり</span><span>2/21 試験</span></p></section>' +
        '<div class="bb"><section class="td"><h2>今日の3つ<span>のこり ' + n(35, '分') + '</span></h2>' + tasks() + '<button type="button" class="go" data-yomu>つづきから解く</button></section>' +
        '<section class="wk"><h2>試験日までの予定</h2><ol>' + W.map(function (w, k) { return '<li class="' + (k ? '' : 'now ') + w[4] + '"><span class="wk-d">' + w[1] + (w[0] ? '<em>' + w[0] + '</em>' : '') + '</span><span><b>' + w[2] + '</b><small>' + w[3] + '</small></span>' + (w[5] ? '<button type="button" class="wk-k"><small>過去問</small><b>' + w[5] + '</b></button>' : '<span></span>') + '</li>'; }).join('') + '</ol></section>' +
        '<section class="al"><h2>問題集<span>10冊の進み具合</span></h2><ul>' + VOL.map(function (v, k) { var to = DAI.filter(function (x) { return x[3].some(function (y) { return y[0] === k; }); }).map(function (x) { return x[0]; }); return '<li><button type="button"><small class="vn">Vol.' + k + '</small><b>' + v[0] + '</b><small>' + (to.length ? '大問 ' + to.join('・') : k === 0 ? '最初に' : k === 6 ? '全部' : '通し') + '</small>' + pct(v[1]) + '</button></li>'; }).join('') + '</ul></section>' +
        '<section class="al"><h2>過去問 徹底解説<span>7年分</span></h2><ul>' + KA.map(function (k) { return '<li><button type="button"><b>' + k[0] + '年度</b><span class="pc">' + kst(k) + '</span><small>解説 ' + k[1] + 'ページ</small></button></li>'; }).join('') + '</ul></section></div>';
    },
    /* C：手もとの10冊。厚み＝問題の量、紙の色がついた所＝終わった所。いま使う1冊だけ引き出してある */
    c: function (e) {
      e.innerHTML = '<header class="hd"><p>早稲田大学 商学部<span>英語</span></p><p class="hd-s">試験まで ' + n(LEFT, '日') + '</p></header>' +
        '<section class="op"><p class="op-k">いま使う1冊　Vol.4</p><h1>空所補充</h1><p class="op-w">大問 II・III・IV・V に出る</p><div class="op-u"><span><b>つなぎ言葉 2</b><small>20問・25分</small></span></div><button type="button" class="go" data-yomu>つづきをひらく</button><p class="op-n">このあと　単語帳 100語・10分</p></section>' +
        '<div class="de"><section class="ta2"><h2>過去問 徹底解説<span>7年分。1年度で1冊</span></h2><ul>' + KA.map(function (k) { return '<li style="--h:' + Math.round(96 + (k[1] - 96) * .75) + 'px;--p:' + k[2] * 20 + '%" class="' + (k[2] && k[2] < 5 ? 'now' : '') + '"><button type="button" aria-label="' + k[0] + '年度の徹底解説（' + kst(k) + '）"><b>' + k[0] + '</b><small>' + kst(k) + '</small></button></li>'; }).join('') + '</ul></section>' +
        '<section class="pi"><h2>問題集<span>色のついた所まで終わった</span></h2><ul>' + VOL.map(function (v, k) { var to = DAI.filter(function (x) { return x[3].some(function (y) { return y[0] === k; }); }).map(function (x) { return x[0]; });
          return '<li class="k-' + v[3] + (k === 4 ? ' now' : '') + '" style="--p:' + v[1] + '%;--h:' + (v[3] === 't' ? 66 : 48 + Math.round(v[2] / 381 * 22)) + 'px"><button type="button"' + (k === 4 ? ' data-yomu' : '') + '><small class="vn">' + k + '</small><b>' + v[0] + '</b><small>' + (to.length ? '大問 ' + to.join('・') : k === 0 ? '最初に読む' : k === 6 ? '全部の大問に' : '90分を通しで') + '</small>' + pct(v[1]) + '</button></li>'; }).join('') + '</ul></section></div>';
    }
  };

  /* ---------- 長文を解く画面 ---------- */
  function hit(i) { return A[i] === Q[i].v; }
  function body() {   // 本文。文を押すと線が引ける（A だけ）。答え合わせの後は、根拠の文に色
    var ev = done ? Q[cur] : null;
    return '<div class="pp" lang="en"><p class="pp-t">The Table by the Window</p>' + SEN.map(function (S, i) {
      return '<div class="pg' + (ev && ev.p === i + 1 ? ' ev' : '') + '" data-pg="' + (i + 1) + '"><span class="no">' + (i + 1) + '</span><p>' + S.map(function (t, j) {
        var k = (i + 1) + '-' + j, x = esc(t.trim()).replace('( A )', '<button type="button" class="ho' + (cur === 1 ? ' cur' : '') + '" data-q="1">' + (A[1] >= 0 ? Q[1].o[done ? Q[1].v : A[1]] : '( A )') + '</button>').replace(/⟦(.+)⟧/, '<button type="button" class="un' + (cur === 2 ? ' cur' : '') + '" data-q="2">$1</button>');
        return '<span class="se' + (L[k] ? ' li' : '') + (ev && ev.p === i + 1 && ev.e === j ? ' hl' : '') + '" data-se="' + k + '">' + x + '</span> '; }).join('') + '</p></div>'; }).join('') + '</div>';
  }
  function opts(i) { return '<div class="os' + (Q[i].o.every(function (o) { return o.length < 16; }) ? ' two' : '') + '">' + Q[i].o.map(function (o, k) { var c = done ? (k === Q[i].v ? ' ok' : k === A[i] ? ' ng' : ' of') : ''; return '<button type="button" class="o' + c + '" data-i="' + i + '" data-k="' + k + '" aria-pressed="' + (A[i] === k) + '"' + (done ? ' disabled' : '') + '><i>' + (done && k === Q[i].v ? ic(I.ok) : done && k === A[i] ? ic(I.x) : 'abcd'[k]) + '</i><span lang="en">' + esc(o) + '</span></button>'; }).join('') + '</div>'; }
  function quote(i) { return '<blockquote lang="en"><small lang="ja">根拠　第' + Q[i].p + '段落</small>' + esc(SEN[Q[i].p - 1][Q[i].e].trim()).replace('( A )', 'but').replace(/[⟦⟧]/g, '') + '</blockquote>'; }
  function why(i, q) {
    var mine = Object.keys(L).some(function (k) { return k === Q[i].p + '-' + Q[i].e; });
    return '<div class="wy">' + (hit(i) || A[i] < 0 ? '' : '<p class="no-w"><b>選んだ ' + 'abcd'[A[i]] + ' がちがう理由</b>' + Q[i].w[A[i]] + '</p>') + (q ? quote(i) : '') + '<p>' + Q[i].x + '</p>' + (V.an === 'a' && Object.keys(L).length ? '<p class="ln"><i></i>' + (mine ? 'あなたの線は、根拠の文に引けています' : '根拠は第' + Q[i].p + '段落の、色のついた文です') + '</p>' : '') + '</div>';
  }
  function qh(i) { return '<p class="qh"><b>問' + (i + 1) + '</b><span>' + Q[i].t + '</span>' + (done ? '<em class="' + (hit(i) ? 'ok' : 'ng') + '">' + (hit(i) ? '正解' : '不正解') + '</em>' : '') + '</p><p class="qs"' + (/[ぁ-ん]/.test(Q[i].s) ? '' : ' lang="en"') + '>' + esc(Q[i].s) + '</p>'; }
  function nums() { return '<div class="nm" role="group" aria-label="設問の番号">' + Q.map(function (_, i) { return '<button type="button" data-q="' + i + '" class="' + (done ? hit(i) ? 'ok' : 'ng' : A[i] >= 0 ? 'in' : '') + '" aria-pressed="' + (i === cur && (!/[ad]/.test(V.an) || open)) + '"><small>問' + (i + 1) + '</small><b>' + (A[i] >= 0 ? 'abcd'[A[i]] : '・') + '</b></button>'; }).join('') + '</div>'; }
  function head(r) { return '<header class="yh"><button type="button" class="bk" data-home aria-label="やめてホームへ">' + ic(I.x) + '</button><p><b>長文 1</b><span>' + (done ? '5問中 ' + Q.filter(function (_, i) { return hit(i); }).length + '問 正解' : '目安 7分') + '</span></p>' + (r || '') + '</header>'; }
  function act() { var l = A.filter(function (x) { return x < 0; }).length; return done ? '<button type="button" class="go" data-re>もう一度解く</button>' : '<button type="button" class="go" data-ck' + (l ? ' disabled' : '') + '>' + (l ? 'あと' + l + '問で答え合わせ' : '答え合わせ') + '</button>'; }
  function pc() { return innerWidth >= 960; }
  function see(q, box) { var e = $(q); if (!e) return; var r = e.getBoundingClientRect(), s = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'; if (box) { var b = box.getBoundingClientRect(); box.scrollTo({ top: box.scrollTop + r.top - b.top - 40, behavior: s }); } else scrollTo({ top: scrollY + r.top - 90, behavior: s }); }
  function wire(re, box) {
    var e = $('#scr');
    $$('[data-q]', e).forEach(function (b) { b.onclick = function (v) { v.stopPropagation(); var i = +b.dataset.q; if ((V.an === 'a' || V.an === 'd') && i === cur && open && !done && b.closest('.nm')) open = false; else open = true; cur = i; re(); if (done) see('.pg.ev', box && box()); else if (V.an === 'c') see('#q' + i); }; });
    $$('[data-k]', e).forEach(function (b) { b.onclick = function () { cur = +b.dataset.i; A[cur] = +b.dataset.k; re(); }; });
    $$('[data-ck]', e).forEach(function (b) { b.onclick = function () { done = true; cur = Math.max(0, Q.findIndex(function (_, i) { return !hit(i); })); open = true; re(); see(V.an === 'c' ? '#q0' : '.pg.ev', box && box()); }; });
    $$('[data-re]', e).forEach(function (b) { b.onclick = function () { done = false; A = A.map(function () { return -1; }); L = {}; cur = 0; re(); if (box && box()) box().scrollTop = 0; else scrollTo(0, 0); }; });
    $$('[data-home]', e).forEach(function (b) { b.onclick = function () { V.s = 'home'; draw(true); }; });
  }
  var YOMU = {
    /* A：本文が画面の主役。下は答えの帯だけ。問の番号を押した時だけ、選択肢が上がる。文を押すと根拠の線が引ける */
    a: function re(e) {
      e = $('#scr'); var w = pc();
      e.innerHTML = head('<span class="tp">' + (done ? '<i class="m-e"></i>根拠の文' : '<i class="m-l"></i>文を押すと線') + '</span>') + '<div class="ya">' + body() + (w ? '<aside class="qa">' + Q.map(function (_, i) { return '<section class="q' + (i === cur ? ' cur' : '') + '">' + qh(i) + opts(i) + (done ? why(i) : '') + '</section>'; }).join('') + act() + '</aside>' : '') + '</div>' +
        (w ? '' : '<div class="ab' + (open ? ' up' : '') + '">' + (open ? '<div class="ab-q"><button type="button" class="cl" aria-label="選択肢をしまう">' + ic(I.down) + '</button>' + qh(cur) + opts(cur) + (done ? why(cur) : '') + '</div>' : '') + nums() + (open && !done && A.some(function (x) { return x < 0; }) ? '' : act()) + '</div>');
      var ab = $('.ab', e); if (ab) $('.ya', e).style.paddingBottom = ab.offsetHeight + 24 + 'px';
      var cl = $('.cl', e); if (cl) cl.onclick = function () { open = false; re(); };
      $$('[data-se]', e).forEach(function (s) { s.onclick = function () { if (done) return; var k = s.dataset.se; if (L[k]) delete L[k]; else L[k] = 1; s.classList.toggle('li'); }; });
      if (w) $$('.q', e).forEach(function (q, i) { q.addEventListener('mouseenter', function () { if (done && cur !== i) { cur = i; $$('.pg,.se', e).forEach(function (x) { x.classList.remove('ev', 'hl'); }); $('[data-pg="' + Q[i].p + '"]', e).classList.add('ev'); $('[data-se="' + Q[i].p + '-' + Q[i].e + '"]', e).classList.add('hl'); } }); });
      wire(re);
    },
    /* B：上が本文、下が設問1つ。いつも両方が見える。境目を上下に動かせる。PC は左右 */
    b: function re(e) {
      e = $('#scr'); var o = $('.sp-t', e), y = o ? o.scrollTop : 0, h = e.style.getPropertyValue('--sp');
      e.innerHTML = head('<span class="tp">' + n(cur + 1, '/ 5問') + '</span>') + '<div class="sp"><div class="sp-t" tabindex="0">' + body() + '</div><button type="button" class="sp-g" aria-label="本文の広さを変える"><i></i></button><div class="sp-b"><div class="sp-q">' + qh(cur) + opts(cur) + (done ? why(cur, true) : '') + '</div><footer>' + nums() + (done || A.every(function (x) { return x >= 0; }) ? act() : '<button type="button" class="go" data-nx' + (A[cur] < 0 ? ' disabled' : '') + '>次の問へ</button>') + '</footer></div></div>';
      var T = $('.sp-t', e), g = $('.sp-g', e); T.scrollTop = y; if (h) e.style.setProperty('--sp', h);
      var nx = $('[data-nx]', e); if (nx) nx.onclick = function () { for (var i = 1; i < 6; i++) if (A[(cur + i) % 5] < 0) { cur = (cur + i) % 5; break; } re(); };
      var mv = 0; g.onpointerdown = function (v) { mv = 0; g.setPointerCapture(v.pointerId); g.onpointermove = function (m) { mv = 1; var b = $('.sp', e).getBoundingClientRect(); e.style.setProperty('--sp', Math.max(18, Math.min(78, (m.clientY - b.top) / b.height * 100)) + '%'); }; }; g.onpointerup = function () { g.onpointermove = null; };
      g.onclick = function () { if (!mv) e.style.setProperty('--sp', parseFloat(e.style.getPropertyValue('--sp') || 46) > 60 ? '30%' : '72%'); };
      wire(re, function () { return $('.sp-t', e); });
    },
    /* C：紙の冊子と同じ。本文のあとに設問が続く1枚。ボタン1つで、読んでいた所と設問を行き来する */
    c: function re(e) {
      e = $('#scr'); var w = pc();
      e.innerHTML = head() + '<div class="bk2"><div class="pa">' + body() + '</div><div class="pa qa" id="qa">' + Q.map(function (_, i) { return '<section class="q" id="q' + i + '">' + qh(i) + opts(i) + (done ? why(i, true) : '') + '</section>'; }).join('') + act() + '</div></div>' + (w ? '' : '<button type="button" class="jp"></button>');
      var j = $('.jp', e), inQ = function () { return $('#qa').getBoundingClientRect().top < innerHeight * .6; }, lb = function () { if (!j || !j.isConnected) return; var q = inQ(); pos[q ? 'q' : 'p'] = scrollY; j.innerHTML = ic(q ? I.up : I.down) + '<span>' + (q ? '読んでいた所へ' : '設問へ') + '</span>'; };
      if (j) { lb(); onscroll = lb; j.onclick = function () { var q = inQ(), qy = scrollY + $('#qa').getBoundingClientRect().top - 70; scrollTo(0, q ? pos.p : Math.max(pos.q, qy)); }; }
      wire(re);
    }
  };

  /* ═════════ 新しい案（塾長 2026/12/28：A の幅感＋B の目もり・B のように全部開ける・現状がぱっと分かるグラフ・長文は A、答えはじっくり見られる形） ═════════ */
  var JA = ['ローザ・デルガドは2019年におじのコインランドリーを引きついだ時、1年以内に売るつもりだった。機械は古く、家賃は上がり、客のほとんどは小銭で払っていた。「引きついでしまった問題だと思っていました」と彼女は言う。',
    '彼女の考えを変えたのは、待ち時間だった。洗濯には約40分かかり、人々はすわっている以外にすることがなかった。デルガドは古本の棚を2つと、長いテーブルを置いた。数か月のうちに、学生たちは洗う服がない時でも勉強しに来るようになった。',
    '全員が賛成したわけではない。おじは、お金を払わずに居すわる人が、払う人を追い出してしまうと忠告した。デルガドは6週間、数字を記録した。売上は減っていなかった。12％増えていて、その多くは、以前は客がいなかった平日の午後だった。',
    '経済学者はこのような場所を、家でも職場でもない「第三の場所」と呼ぶ。州立大学で小さな事業を研究するマーティン・ヘイルは、その価値は見落とされやすい、レシートにはめったに出てこないからだ、と言う。「店主には、買っていない人が見えます。その人が来月連れてくる3人の友だちは、見えないのです」',
    'デルガドは今も自分の店をコインランドリーと呼び、カフェにしないかという話を2度断った。機械は人が入ってくる理由で、テーブルは人がもどってくる理由だ、と彼女は言う。'];
  var MO = [{ pa: ['within a year', 'before long'], wd: [['take over', '引きつぐ'], ['inherit', '受けつぐ']] }, { pa: null, wd: [['have nothing to do but …', '…する以外にすることがない'], ['put in', '置く・取りつける']] }, { pa: ['drive away', 'cause to leave'], wd: [['approve', '賛成する'], ['warn', '忠告する']] }, { pa: ['once been empty', 'used to be quiet'], wd: [['track', '記録して追う'], ['mostly', '多くは・主に']] }, { pa: ['rarely appears on a receipt', 'not directly shown in sales'], wd: [['neither A nor B', 'A でも B でもない'], ['rarely', 'めったに〜ない']] }];
  var UN = { 0: ['時間の使い方', '解く順番', '大問ごとの目標'], 1: ['前置詞・副詞', '決まり文句', '下線部の言い換え', '整序', '本番形式'], 2: ['人物のすり替え', '本文と逆', '書いていない', '一部だけ', '本番形式'], 3: ['多義語', '句動詞', '文脈で決める語', '本番形式'], 4: ['つなぎ言葉 1', 'つなぎ言葉 2', '前置詞', '動詞の形', '本番形式'], 5: ['形式目的語 it', '関係詞', '比較', '和文英訳'], 6: ['経済の基本', '仕事と会社', '社会と暮らし', '熟語'], 7: ['大問 I', '大問 II', '大問 III', '大問 IV', '大問 V'] };
  var OLD = [44, 15, 14, 12, 12], pick = 4, view = 'why', sav = {}, trn = {};
  function rate(d) { var s = 0, w = 0; d[3].forEach(function (x) { s += VOL[x[0]][1] * x[1]; w += x[1]; }); return s / w; }
  function cntQ(d) { return d[3].reduce(function (a, x) { return a + x[1]; }, 0); }
  function where(k) { var t = DAI.filter(function (x) { return x[3].some(function (y) { return y[0] === k; }); }).map(function (x) { return x[0]; }); return t.length ? '大問 ' + t.join('・') : k === 0 ? '最初に読む' : k === 6 ? '全部の大問' : '90分を通しで'; }

  HOME.d = function (e) {
    var R = DAI.map(rate), all = Math.round(DAI.reduce(function (a, d, i) { return a + R[i] * cntQ(d); }, 0) / 70), old = Math.round(DAI.reduce(function (a, d, i) { return a + OLD[i] * cntQ(d); }, 0) / 70);
    var t = ''; for (var i = 0; i < 49; i++) t += '<i class="' + (i < 8 ? (i === 5 ? 'no' : 'ok') : i === 8 ? 'now' : i === 48 ? 'ex' : i === 20 || i === 34 || i === 41 ? 'mo' : '') + '"></i>';
    e.innerHTML = '<div class="d-l"><header class="d-h"><div class="d-a"><img src="/app/ui/gakubu-uni/' + UNI[V.iro][0] + '.webp" alt=""><p class="d-n">' + UNI[V.iro][1] + '</p><p class="d-f">' + UNI[V.iro][2] + '<span>英語</span></p><p class="d-c"><small>試験まで</small>' + n(LEFT, '日', 'xl') + '</p></div>' +
      '<div class="d-b"><div class="d-r" role="img" aria-label="1月4日から2月21日までの49日のうち、今日は9日目。模試は1月24日・2月7日・2月14日">' + t + '</div><p class="d-rl"><span>1/4</span><span style="left:41.8%">模試</span><span style="left:70.4%">模試</span><span style="left:84.7%">模試</span><span>2/21 試験</span></p></div></header>' +
      '<section class="td"><h2>今日やること<small class="d-t">' + TODAY + '</small><span>のこり ' + n(35, '分') + '</span></h2>' + tasks() + '<button type="button" class="go" data-yomu>つづきから解く</button></section></div>' +
      '<div class="d-m"><section class="d-g"><h2>いまの自分</h2><div class="d-gt"><p>' + n(all, '％', 'xl') + '</p><p><b>問題集で、できた問題の割合</b><small>1週間前は ' + old + '％。＋' + (all - old) + '％ 進んだ</small></p></div>' +
      '<div class="bars" role="group" aria-label="本番の大問ごとの、できた割合">' + DAI.map(function (d, i) { return '<button type="button" style="--m:' + d[2] + ';--v:' + R[i] + '%;--o:' + OLD[i] + '%" data-b="' + i + '" aria-pressed="' + (i === pick) + '" aria-label="大問' + d[0] + ' ' + d[1] + ' ' + Math.round(R[i]) + '％"><span class="col"><i class="nw"></i><i class="od"></i><em>' + Math.round(R[i]) + '<small>％</small></em></span><b>' + d[0] + '</b><small>' + d[2] + '分</small></button>'; }).join('') + '</div>' +
      '<p class="d-k"><span><i class="k1"></i>今</span><span><i class="k2"></i>1週間前</span><span>幅が広い大問ほど、時間がかかる</span></p><div class="d-d" id="dd" aria-live="polite"></div></section>' +
      '<section class="d-v"><h2>問題集<span>10冊</span></h2><ul>' + VOL.map(function (v, k) { return '<li><button type="button" data-vol="' + k + '"' + (k === 4 ? ' class="now"' : '') + '><small>Vol.' + k + (k === 4 ? '<em>つづき</em>' : '') + '</small><span><b>' + v[0] + '</b>' + pct(v[1]) + '</span>' + gauge(v[1]) + '<small>' + where(k) + '</small></button></li>'; }).join('') + '</ul></section>' +
      '<section class="ta2"><h2>過去問 徹底解説<span>7年分。1年度で1冊</span></h2><ul>' + KA.map(function (k, i) { return '<li style="--h:' + Math.round(104 + (k[1] - 96) * .75) + 'px;--p:' + k[2] * 20 + '%"><button type="button" data-ka="' + i + '" aria-label="' + k[0] + '年度の徹底解説（' + kst(k) + '）"><b>' + k[0] + '</b><small>' + kst(k) + '</small></button></li>'; }).join('') + '</ul></section></div><dialog class="sh" id="sh"></dialog>';
    function det() {
      var d = DAI[pick], low = R.indexOf(Math.min.apply(null, R)) === pick;
      $('#dd').innerHTML = '<h3><b>大問 ' + d[0] + '</b><span>' + d[1] + '・' + cntQ(d) + '問</span>' + (low ? '<em>いちばん伸ばせる</em>' : '') + '</h3><ul>' + d[3].map(function (x) { var v = VOL[x[0]]; return '<li><button type="button" data-vol="' + x[0] + '"><b>' + v[0] + '</b><small>' + x[1] + '問</small>' + gauge(v[1]) + pct(v[1]) + ic(I.next) + '</button></li>'; }).join('') + '</ul>';
      $$('[data-b]', e).forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.b === pick); }); opens();
    }
    function opens() { $$('[data-vol]', e).forEach(function (b) { b.onclick = function () { vol(+b.dataset.vol); }; }); $$('[data-ka]', e).forEach(function (b) { b.onclick = function () { ka(+b.dataset.ka); }; }); }
    function sheet(h) { var s = $('#sh'); s.innerHTML = '<div class="sh-i" tabindex="-1" autofocus><button type="button" class="cl" aria-label="とじる">' + ic(I.x) + '</button>' + h + '</div>'; s.showModal(); s.onclick = function (v) { if (v.target === s) s.close(); }; $('.cl', s).onclick = function () { s.close(); }; $$('[data-yomu]', s).forEach(function (b) { b.onclick = function () { s.close(); V.s = 'yomu'; draw(true); }; }); }
    function vol(k) {
      var v = VOL[k], u = UN[k] || UN[7], f = v[1] / 100 * u.length;
      sheet('<p class="sh-k">Vol.' + k + '　' + where(k) + '</p><h2>' + v[0] + '</h2><div class="sh-g">' + gauge(v[1]) + pct(v[1]) + '</div><ol>' + u.map(function (x, i) { var g = Math.max(0, Math.min(1, f - i)); return '<li><button type="button" data-yomu><i class="ck' + (g === 1 ? ' ok' : g ? ' ha' : '') + '">' + (g === 1 ? ic(I.ok) : i + 1) + '</i><b>' + x + '</b><small>' + (g === 1 ? 'できた' : g ? '途中' : 'まだ') + '</small>' + ic(I.next) + '</button></li>'; }).join('') + '</ol><button type="button" class="go" data-yomu>' + (v[1] === 100 ? 'もう一度ひらく' : v[1] ? 'つづきから' : 'はじめから') + '</button>');
    }
    function ka(i) {
      var k = KA[i]; sheet('<div class="cv"><div class="cv-b"><img src="/app/ui/gakubu-uni/' + UNI[V.iro][0] + '.webp" alt=""><b>' + k[0] + '</b></div><div><p class="sh-k">過去問 徹底解説</p><h2>' + k[0] + '年度</h2><p class="cv-t">' + UNI[V.iro][1] + ' ' + UNI[V.iro][2] + '<br>解説 ' + k[1] + 'ページ</p></div></div><ol>' + DAI.map(function (d, j) { return '<li><button type="button"><i class="ck rm' + (j < k[2] ? ' ok' : '') + '">' + d[0] + '</i><b>' + d[1] + '</b><small>' + (j < k[2] ? '読んだ' : 'まだ') + '</small>' + ic(I.next) + '</button></li>'; }).join('') + '</ol><button type="button" class="go">' + (k[2] && k[2] < 5 ? '大問 ' + DAI[k[2]][0] + ' のつづきから' : 'はじめから読む') + '</button>');
    }
    $$('[data-b]', e).forEach(function (b) { b.onclick = function () { pick = +b.dataset.b; det(); }; });
    det(); var op = U.get('sh'); if (op) { (op[0] === 'k' ? ka : vol)(+op.slice(1)); U.delete('sh'); }
  };

  /* 解いている間は案A。答え合わせの後は、半分のシートをやめて、1問ずつじっくり読む画面に替わる */
  YOMU.d = function re() {
    var e = $('#scr'), w = pc();
    if (!done) {
      YOMU.a(); wire(re);
      $$('[data-se]', e).forEach(function (s) { s.onclick = function () { var k = s.dataset.se; if (L[k]) delete L[k]; else L[k] = 1; s.classList.toggle('li'); }; });
      var ab = $('.ab', e), cl = $('.cl', e), go = function () { open = false; re(); }; if (cl) cl.onclick = go;
      if (ab && open && A[cur] >= 0 && A.some(function (x) { return x < 0; })) { ab.insertAdjacentHTML('beforeend', '<button type="button" class="go">次の問へ</button>'); ab.lastChild.onclick = function () { for (var i = 1; i < 5; i++) if (A[(cur + i) % 5] < 0) { cur = (cur + i) % 5; break; } re(); }; }
      var c0 = $('[data-ck]', e); if (c0) c0.onclick = function () { done = true; view = 'why'; cur = Math.max(0, Q.findIndex(function (_, i) { return !hit(i); })); re(); scrollTo(0, $('#mh').offsetHeight); };
      return;
    }
    var ok = Q.filter(function (_, i) { return hit(i); }).length;
    e.innerHTML = '<header class="yh"><button type="button" class="bk" data-home aria-label="おわってホームへ">' + ic(I.x) + '</button>' + (w ? '<p><b>長文 1</b><span>答えと解説</span></p>' : '<div class="sg" role="group" aria-label="見る物の切りかえ"><button type="button" data-w="why" aria-pressed="' + (view === 'why') + '">解説</button><button type="button" data-w="txt" aria-pressed="' + (view === 'txt') + '">本文と訳</button></div>') + '</header>' +
      '<div class="rv"><div class="rv-n"><p class="rv-s"><b>' + ok + '</b><span>/ 5問 正解</span></p><div class="nm" role="group" aria-label="設問の番号">' + Q.map(function (_, i) { return '<button type="button" data-g="' + i + '" class="' + (hit(i) ? 'ok' : 'ng') + '" aria-pressed="' + (i === cur) + '" aria-label="問' + (i + 1) + (hit(i) ? ' 正解' : ' 不正解') + '"><small>問' + (i + 1) + '</small>' + ic(hit(i) ? I.ok : I.x) + '</button>'; }).join('') + '</div></div>' +
      (w || view === 'txt' ? '<div class="rv-t">' + text() + '</div>' : '') + (w || view === 'why' ? '<article class="rv-w">' + card(cur) + '</article>' : '') + '</div>';
    $$('[data-g]', e).forEach(function (b) { b.onclick = function () { to(+b.dataset.g); }; });
    $$('[data-w]', e).forEach(function (b) { b.onclick = function () { view = b.dataset.w; re(); scrollTo(0, $('#mh').offsetHeight); if (view === 'txt') see('[data-pg="' + Q[cur].p + '"]'); }; });
    $$('[data-tr]', e).forEach(function (b) { b.onclick = function () { var i = b.dataset.tr, y = scrollY; trn[i] = !trn[i]; re(); scrollTo(0, y); }; });
    $$('[data-sv]', e).forEach(function (b) { b.onclick = function () { var y = scrollY; sav[b.dataset.sv] = !sav[b.dataset.sv]; re(); scrollTo(0, y); }; });
    $$('[data-home]', e).forEach(function (b) { b.onclick = function () { V.s = 'home'; draw(true); }; });
    var a = $('[data-re]', e); if (a) a.onclick = function () { done = false; open = false; A = A.map(function () { return -1; }); L = {}; cur = 0; re(); scrollTo(0, $('#mh').offsetHeight); };
    var W = $('.rv-w', e), X = 0, Y = 0; if (W && !w) { W.ontouchstart = function (v) { X = v.touches[0].clientX; Y = v.touches[0].clientY; }; W.ontouchend = function (v) { var x = v.changedTouches[0].clientX - X, y = Math.abs(v.changedTouches[0].clientY - Y); if (Math.abs(x) > 70 && y < 40) { var k = cur + (x < 0 ? 1 : -1); if (Q[k]) to(k); } }; }
    function to(i) { cur = i; if (!w) view = 'why'; re(); scrollTo(0, $('#mh').offsetHeight); if (w) see('[data-pg="' + Q[i].p + '"]', $('.rv-t')); }
    function mark(i, k) { return SEN[i - 1].map(function (t, j) { var x = esc(t.trim()).replace('( A )', '<b class="fi">but</b>').replace(/⟦(.+)⟧/, '<b class="fi">$1</b>'), h = k != null && Q[k].p === i && Q[k].e === j; if (h && MO[k].pa) x = x.replace(MO[k].pa[0], '<u>' + MO[k].pa[0] + '</u>'); return '<span class="' + (h ? 'hl' : '') + (L[i + '-' + j] ? ' li' : '') + '">' + x + '</span>'; }).join(' '); }
    function tr(i) { return trn[i] ? '<p class="ja" lang="ja">' + JA[i - 1] + '</p>' : ''; }
    function text() { return '<div class="pp" lang="en"><p class="pp-t">The Table by the Window</p>' + P.map(function (_, i) { i++; return '<div class="pg" data-pg="' + i + '"><span class="no">' + i + '</span><p>' + mark(i, w ? cur : null) + '</p>' + tr(i) + '<div class="pb" lang="ja"><button type="button" data-tr="' + i + '" aria-pressed="' + !!trn[i] + '">' + (trn[i] ? '訳をしまう' : 'この段落の訳') + '</button>' + Q.map(function (q, k) { return q.p === i ? '<button type="button" class="qk ' + (hit(k) ? 'ok' : 'ng') + '" data-g="' + k + '">問' + (k + 1) + 'の根拠</button>' : ''; }).join('') + '</div></div>'; }).join('') + '</div>'; }
    function op(i, k) { return '<b class="lt">' + 'abcd'[k] + '</b><span lang="en">' + esc(Q[i].o[k]) + '</span>'; }
    function card(i) {
      var q = Q[i], g = hit(i), m = MO[i], line = L[q.p + '-' + q.e], any = Object.keys(L).length, nx = i < 4 ? i + 1 : -1;
      return '<p class="qh"><b>問' + (i + 1) + '</b><span>' + q.t + '</span></p><p class="qs"' + (/[ぁ-ん]/.test(q.s) ? '' : ' lang="en"') + '>' + esc(q.s) + '</p>' +
        '<div class="an">' + (g ? '' : '<div class="ng"><p class="an-l">' + ic(I.x) + 'あなたの答え</p><p class="an-o">' + op(i, A[i]) + '</p><p class="an-w">' + q.w[A[i]] + '</p></div>') + '<div class="ok"><p class="an-l">' + ic(I.ok) + (g ? '正解。あなたの答え' : '正解') + '</p><p class="an-o">' + op(i, q.v) + '</p><p class="an-w">' + q.x + '</p></div></div>' +
        '<section><h3>根拠はここ<span>第' + q.p + '段落</span></h3><p class="ev-t" lang="en">' + mark(q.p, i) + '</p>' + tr(q.p) + '<button type="button" class="tb1" data-tr="' + q.p + '" aria-pressed="' + !!trn[q.p] + '">' + (trn[q.p] ? '訳をしまう' : 'この段落の訳を見る') + '</button>' + (any ? '<p class="ln"><i></i>' + (line ? 'あなたの線と、同じ文です' : 'あなたの線は、別の文でした') + '</p>' : '') + '</section>' +
        (m.pa ? '<section><h3>言い換え</h3><p class="pa" lang="en"><span><small lang="ja">本文</small>' + m.pa[0] + '</span>' + ic(I.next) + '<span><small lang="ja">選択肢</small>' + m.pa[1] + '</span></p></section>' : '') +
        '<section><h3>この段落の語句</h3><ul class="wd">' + m.wd.map(function (x, k) { var id = i + '-' + k; return '<li><p><b lang="en">' + x[0] + '</b><small>' + x[1] + '</small></p><button type="button" data-sv="' + id + '" aria-pressed="' + !!sav[id] + '">' + (sav[id] ? '入れた' : '単語帳へ') + '</button></li>'; }).join('') + '</ul></section>' +
        '<details><summary>ほかの選択肢がちがう理由' + ic(I.down) + '</summary>' + q.o.map(function (_, k) { return k === q.v || k === A[i] ? '' : '<div class="ot2"><p class="an-o">' + op(i, k) + '</p><p>' + q.w[k] + '</p></div>'; }).join('') + '</details>' +
        '<div class="rv-b">' + (nx > 0 ? '<button type="button" class="go" data-g="' + nx + '">問' + (nx + 1) + 'の解説へ</button>' : '<button type="button" class="go" data-home>おわる</button><button type="button" class="go gh" data-re>もう一度解く</button>') + '</div>';
    }
  };
  var ww = pc(); addEventListener('resize', function () { document.documentElement.style.setProperty('--mh', $('#mh').offsetHeight + 'px'); if (pc() !== ww) { ww = pc(); draw(); } });
  if (V.s === 'yomu' && /[ad]/.test(V.an) && !done) open = false;
  draw(); if (U.get('q')) { open = true; cur = +U.get('q') - 1; draw(); }
})();
