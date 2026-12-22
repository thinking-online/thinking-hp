/*
 * 冬休み合宿：合宿生（申し込んだ人）専用の画面 — 家勉部（/app/ippan/）の中。2026/12/22 作（塾長）
 *
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/22 合宿生専用の画面）・見た目は docs/DESIGN.md の 7.・手引きは docs/IEBENBU.md「冬休み合宿」。
 * 下の5つのタブ（#campbar）：自習室（s-win）・英単語（s-tango）・ランキング（s-crank）・計画（s-planv か s-cplan）・＋α強化（s-cplus）。
 *   自習室の中は「今日・ミッション・メダル」の切りかえ。家勉部のほかのページ（マイページ・ホーム・解説）へは、右上の「メニュー」から。
 *   家勉部の側では今までの下のタブが出て、まん中の「合宿」で戻る。合宿の画面かどうかは「今どの画面か」だけで決まる（別の印は持たない）。
 * 中身は今ある物を呼ぶだけ：camp-mission.js（CampM）・tango.js（Tango）・plan.js（IPPlan）・kouza.js（Kouza）・honbu.js（Honbu）。
 * 申し込んでいない人には何もしない（on() が false）。index.html とのつなぎは window.ipCamp と、go() の終わりの CampShell.onGo(名前)。
 * 見本：?pv=camp（&day=0〜14）＋ &tab=words・rank・plan・plus・ms（ミッション）・md（メダル）。
 */
(function () {
  'use strict';
  var X = null;   // window.ipCamp（index.html が CampShell.init で渡す）
  var $ = function (id) { return document.getElementById(id); };
  function svg(d, w) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var CROWN = '<svg class="c-crown" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2.5 8.2l5 4.3L12 4.5l4.5 8 5-4.3-1.9 10.3H4.4z"/><rect x="4.4" y="19.6" width="15.2" height="2" rx="1"/></svg>';
  var DOT = svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.4), CHEV = svg('<path d="M9 6l6 6-6 6"/>'), LOGO = '<img class="t-logo" src="/app/img/854d3e1439.webp" alt="家勉部">';
  var TABS = [
    ['room', '自習室', '<path d="M5 20h14"/><path d="M12 20v-7"/><path d="M6.5 13h11L15 5H9z"/>'],
    ['words', '英単語', '<path d="M5 19V5.5A2.5 2.5 0 0 1 7.5 3H19v18H7a2 2 0 0 1 0-4h12"/><path d="M9.5 12.5L12 7l2.5 5.5M10.4 10.6h3.2"/>'],
    ['rank', 'ランキング', '<path d="M9 21V9h6v12"/><path d="M3 21v-7h6M15 12h6v9"/><path d="M2 21h20"/><path d="M12 3v2.5"/>'],
    ['plan', '計画', '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8.5 15.3l2.3 2.2 4.4-4.4"/>'],
    ['plus', '＋α強化', '<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5V16c1.4 1.3 3.3 2 5.5 2s4.1-.7 5.5-2v-4.5"/><path d="M21.5 9.5V15"/>']
  ];
  var OF = { win: 'room', tango: 'words', crank: 'rank', cplan: 'plan', planv: 'plan', cplus: 'plus' };   // 画面の名前 → 合宿のタブ
  var cur = '', last = '', pane = 'today', rkTab = /[?&]pv=/.test(location.search) && (/[?&]rk=(pref|ew)/.exec(location.search) || [])[1] || 'me', KEY = 'ip_ctab', saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {}   // 開いた時の、さっきのタブ（すぐ上書きされるので先に読む）
  function on() { var c = X && X.st.me && X.st.me.camp; return !!(c && c.joined); }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n2(n) { return ('0' + n).slice(-2); }
  function hm(min) { min = Math.max(0, Math.round(min)); return Math.floor(min / 60) + ':' + n2(min % 60); }
  function hrs(min) { return (Math.floor(min / 6) / 10).toFixed(1); }
  function buOn() { return !!(window.Kouza && Kouza.buShow()); }   // 本入部の案内を出してよいか（1/7 から。塾長 2026/12/22）
  function honbu() { var c = X.st.camp, m = X.st.me; return !!((c && c.me && c.me.honbu) || (m && m.kouza && m.kouza.honnyubu)); }   // 本入部した人は、1/7 からも鍵なし

  /* ---------- 画面の入れもの ---------- */
  var MENU = '<button class="cs-menu" type="button" data-csmenu aria-haspopup="dialog">' + svg('<path d="M4 7h16M4 12h16M4 17h16"/>', 2.4) + 'メニュー</button>';
  function band(id, t) { return '<header class="t-band cs-band"><div class="t-brandline">' + LOGO + MENU + '</div><h1>' + t + '</h1><p class="t-sub" id="' + id + '">&nbsp;</p></header>'; }
  function build() {
    if ($('campbar')) return;
    var bar = $('tabbar'), d = document.createElement('div');
    d.innerHTML =
      '<div class="t-wrap ip-scr cs-navy" id="s-crank">' + band('csRankSub', 'ランキング') + '<div id="csRank"></div></div>' +
      '<div class="t-wrap ip-scr cs-navy" id="s-cplan">' + band('csPlanSub', '冬休みの計画') + '<div id="csPlan"></div></div>' +
      '<div class="t-wrap ip-scr cs-navy kz kz-paper" id="s-cplus">' + band('csPlusSub', '＋α強化') + '<div id="csHonbu"></div><div id="csPlus"></div></div>' +
      '<nav class="t-tabbar ip-tabbar cs-bar" id="campbar" aria-label="合宿のタブ" hidden>' + TABS.map(function (t) { return '<button type="button" data-ct="' + t[0] + '">' + svg(t[2]) + '<span>' + t[1] + '</span></button>'; }).join('') + '</nav>';
    while (d.firstChild) bar.parentNode.insertBefore(d.firstChild, bar);
    var w = document.createElement('div'); w.innerHTML = band('csRoomSub', '自習室');
    $('s-win').insertBefore(w.firstChild, $('winBody'));
    $('csPlusSub').textContent = '合宿の勉強に、もう一歩。' + (buOn() ? '本入部と講座' : '教科ごとの講座');
    $('csPlanSub').textContent = '12/23（水）〜1/6（水）の15日間';
    $('campbar').querySelectorAll('[data-ct]').forEach(function (b) {
      b.onclick = function () { if (b.dataset.ct === cur) return window.scrollTo({ top: 0, behavior: 'smooth' }); tab(b.dataset.ct); };   // 今いるタブをもう一度押したら、いちばん上へ
    });
  }
  /* 英単語帳・計画の帯を、ほかのタブとそろえる（「合宿へ」は下のタブがあるので出さない・右上にメニュー） */
  function dress(id) {
    var l = document.querySelector('#' + id + ' .t-brandline');
    if (l && !l.querySelector('.cs-menu')) l.insertAdjacentHTML('beforeend', MENU);
  }

  /* ---------- 画面が切りかわった時（index.html の go() の終わりから） ---------- */
  function onGo(name) {
    var t = on() ? OF[name] : '', tb = $('tabbar');
    if (cur === 'words' && t !== 'words' && window.Tango) Tango.flush();   // 単語帳を出る時に、たまった記録を送る
    if (t) build();
    cur = t || '';
    document.body.classList.toggle('cs-on', !!t);
    if ($('campbar')) $('campbar').hidden = !t;
    if (t) {
      last = t; tb.hidden = true;
      if (name === 'tango' || name === 'planv') dress('s-' + name);
      $('campbar').querySelectorAll('[data-ct]').forEach(function (b) { if (b.dataset.ct === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: t, at: Date.now() })); } catch (e) {}
    } else if (!tb.hidden) { last = ''; try { sessionStorage.removeItem(KEY); } catch (e) {} }
    var wb = tb.querySelector('[data-tab="win"]'); if (wb) wb.lastChild.textContent = on() ? '合宿' : '冬イベ';   // 家勉部の側から合宿へ戻るタブ
  }

  /* ---------- タブを開く ---------- */
  function need(name, box) {   // 合宿の記録がまだ読めていない時：先に画面を出して、読めたら中身を入れる
    if (X.st.camp) return true;
    var sk = '<div class="ip-gap"></div><div class="ip-skel tall"></div><div class="ip-skel"></div>', t = OF[name];
    build(); $(box).innerHTML = sk; X.go(name);
    X.load().then(function () { if (cur === t && X.st.camp) tab(t); }).catch(function () { $(box).innerHTML = '<p class="c-empty">うまく読みこめませんでした。少し時間をおいて、もう一度開いてください</p>'; });
    return false;
  }
  function tab(t) {
    if (!on()) return;
    if (t === 'words' && window.Tango) return Tango.open();
    if (t === 'rank') { if (!need('crank', 'csRank')) return; X.go('crank'); return paintRankTab(); }
    if (t === 'plan' && window.IPPlan) { if (need('cplan', 'csPlan')) planTab(); return; }
    if (t === 'plus') { build(); X.go('cplus'); return plusTab(); }
    X.showTab('win');
  }
  function planTab() {
    if (IPPlan.honOn()) return IPPlan.openHon();   // 1/7 から：本入部の計画
    var c = X.st.camp, html = c.plan ? IPPlan.section(c) : '', bx = html ? /data-plan="lock"/.test(html) : true;
    if (c.plan && !bx) return IPPlan.view();   // できた計画（s-planv）
    build();
    if (!c.plan) html = Date.now() >= Date.parse(c.end)
      ? '<p class="c-empty">合宿は終わりました。<br>計画は、作られていません</p>'
      : '<div class="cs-start"><img class="t-ou" src="/app/img/17c6e5a31e.webp" alt="" width="176" height="176"><h2>15日間の計画を立てよう</h2><p>教材を入れると、毎日の「ここからここまで」が決まります。</p>' +
        '<ol><li><b>1</b><span>目標の時間を決める</span></li><li><b>2</b><span>休む日を決める</span></li><li><b>3</b><span>使う教材を選ぶ</span></li></ol>' +
        '<button class="t-btn go" type="button" data-plan="make">計画を立てる（2分）</button></div>';
    if (c.plan && bx && !honbu()) html += IPPlan.tease();   // 1/7 から・本入部の前の人：その人の「次の2週間」の見本
    $('csPlan').innerHTML = html; IPPlan.bind($('csPlan')); X.go('cplan');
  }
  function plusTab() {
    var have = (X.st.me && X.st.me.kouza) || {};
    if (honbu()) have = Object.assign({}, have, { honnyubu: true });
    $('csHonbu').innerHTML = '';
    if (have.honnyubu && window.Honbu) Honbu.entry($('csHonbu'), { kouza: have });   // 本入部ずみの人は、管理の入口
    if (window.Kouza) Kouza.shelf($('csPlus'), have);
  }

  /* ---------- 自習室（合宿のホーム） ---------- */
  function paint(quiet) {
    if (!X.st.camp || !on()) return;
    build();
    if (cur === 'rank') paintRankTab();
    paintRoom(quiet);
  }
  function paintRoom(quiet) {
    var c = X.st.camp, me = c.me, now = Date.now(), t = c.today, pre = t < 0, over = now >= Date.parse(c.end) || !!(X.PV && X.params.get('over'));
    var ti = Math.min(Math.max(t, 0), c.days - 1), todayMin = pre ? 0 : me.mins[ti] || 0;
    $('csRoomSub').textContent = me.code + ' ' + me.pen;
    var fx = X.st.campFx; X.st.campFx = false;
    var pg = window.IPPlan && IPPlan.goal(c);   // 計画ツール（plan.js）があれば、輪の目標は今日の計画の時間
    var ring = 2 * Math.PI * 58, goal = pg && pg.min ? pg.min : 180;
    var html = '';
    // 1. 今日
    html += '<div class="c-top"><span class="c-day">' + (pre ? '<b>READY</b><span>12/23 スタート</span>' : over ? '<b>FINISH</b><span>15日間おつかれさまでした</span>' : '<b>DAY ' + (t + 1) + '</b><span>' + X.md(Date.parse(c.start) + t * 86400e3) + '</span>') + '</span>' +
      '<span class="c-live"><i></i>いま<b>' + X.comma(c.live && c.live.all || 0) + '</b>人が自習中</span></div>';
    html += '<div class="c-hero"><div class="c-ring"><svg viewBox="0 0 132 132" aria-hidden="true"><circle class="bg" cx="66" cy="66" r="58"/><circle class="fg" id="cRing" cx="66" cy="66" r="58" stroke-dasharray="0 ' + ring.toFixed(1) + '"/></svg>' +
      '<div><small>今日の自習</small><b>' + hm(todayMin) + '</b><small>' + (pg ? pg.label : '目標 3時間') + '</small></div></div>' +
      '<dl class="c-kpi"><div><dt>' + X.unit + '</dt><dd>' + CROWN + X.comma(me.crowns) + '<small>個</small></dd></div>' +
      '<div><dt>合計</dt><dd>' + hrs(me.total) + '<small>時間</small></dd></div>' +
      '<div><dt>連続</dt><dd>' + me.streak + '<small>日</small></dd></div>' +
      '<div><dt>全国</dt><dd>' + (me.total ? me.rank : '-') + '<small>位／' + X.comma(c.n) + '人</small></dd></div></dl></div>';
    html += '<div class="c-go">' + (me.link
      ? '<a class="t-btn go" href="' + esc(me.link) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="M15.5 10.5l6-3.5v10l-6-3.5z"/></svg>自習室に入る</a>'
      : '<button class="t-btn go" type="button" disabled>' + (me.full ? 'いま満員です。空いたら入れます' : '自習室のリンクを準備しています') + '</button>') +
      '<p>Zoom の名前は <b>' + esc(me.code + ' ' + (me.given || '')) + '</b>。入っている時間が、自動でここに記録されます（数分おくれて出ます）</p></div>';
    if (pre) html += '<p class="c-pre">記録は <b>12/23（水）0:00</b> から始まります。自習室には、いまも入れます（試しに入ってみてください）</p>';
    // 2. 切りかえ（今日・ミッション・メダル）
    var br = window.CampM ? CampM.brief(c) : null;
    html += '<div id="csSegAt"></div><div class="cs-seg"><div class="c-seg" role="tablist">' + [['today', '今日'], ['ms', 'ミッション'], ['md', 'メダル']].map(function (x) { return '<button type="button" role="tab" data-cspane="' + x[0] + '" aria-selected="' + (pane === x[0]) + '">' + x[1] + (x[0] === 'ms' && br && br.isNew ? '<i class="cs-dot" role="img" aria-label="新しく届いています"></i>' : '') + '</button>'; }).join('') + '</div></div>';
    html += '<div id="csP-today">';
    if (br) html += '<button class="cs-ms" type="button" data-csgo="ms"><img src="/app/img/573ad535ba.webp" alt="" width="48" height="48"><span><small>' + (br.isNew ? '<em>NEW</em>ミッション' : '挑戦中のミッション') + (br.n > 1 ? '・ほか' + (br.n - 1) + 'こ' : '') + '</small><b>' + esc(br.t) + '</b></span>' + CHEV + '</button>';
    var kc = window.Gotochi && !over ? Gotochi.card(c) : null;   // 県の順位と、次の県まで（gotochi.js）
    if (kc) html += '<button class="cs-ms cs-ken" type="button" data-csken="1"><img src="' + kc.img + '" alt="" width="48" height="48"><span><small>' + (kc.up ? '<em>UP</em>' : '') + kc.a + '</small><b>' + kc.b + '</b></span>' + CHEV + '</button>';
    if (window.IPPlan) html += IPPlan.section(c);   // 今日の計画（plan.js）
    // 3. スタンプカード
    var cells = '';
    for (var i = 0; i < c.days; i++) {
      var at = Date.parse(c.start) + i * 86400e3, d = new Date(at + 9 * 3600e3), on = me.stamp[i], cls = on ? 'on' : i === t ? 'today' : i > t ? 'fut' : '';
      cells += '<li class="' + cls + (on && i === t && fx ? ' pop' : '') + '">' + (on ? CROWN + '<span class="d">' + (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '</span>' : '<span class="d">' + (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '</span><span class="w">' + X.DOW[d.getUTCDay()] + '</span>') + '</li>';
    }
    var need = Math.max(0, c.rules.stampMin - todayMin);
    html += '<section class="w-ch"><header><h3>スタンプカード</h3></header><p>1日に' + c.rules.stampMin + '分勉強すると、スタンプが1つ。3日・7日続けると、メダルがもらえます。</p>' +
      '<div class="c-card"><div class="c-card-h"><b>連続 ' + me.streak + '日</b><span>スタンプ<em>' + me.stamps + '</em>/ ' + c.days + '</span></div><ol class="c-stamps">' + cells + '</ol>' +
      '<div class="c-card-f"><span>最高 <b>' + me.best + '日</b> 連続</span><span>' + (pre || over ? '' : me.stamp[ti] ? '<b>今日のスタンプ GET</b>' : '今日のスタンプまで <b>あと' + need + '分</b>') + '</span></div></div></section>';
    // 4. 決まり（ランキングの決まりは、ランキングのタブ）
    html += '<section class="w-ch"><header><h3>合宿の決まり</h3></header><ul class="c-rules">' +
      '<li>' + DOT + '<span><b>自習室に入っている時間</b>が、自動で記録されます。Zoom の名前は変えないでください（番号で見分けています）</span></li>' +
      '<li>' + DOT + '<span>' + X.unit + 'は、自習' + c.rules.minPerCrown + '分で1個。<b>1日に数えるのは' + (c.rules.capMin / 60) + '時間まで</b>です</span></li>' +
      '</ul></section></div>';
    // 5. ミッション・メダル（camp-mission.js。取ったメダルを押すと、シェアする画像）
    if (window.CampM) html += '<div class="cs-p" id="csP-ms">' + CampM.missions(c) + '</div><div class="cs-p" id="csP-md">' + CampM.medals(c) + '</div>';
    else html += '<div id="csP-ms"></div><div id="csP-md"></div>';
    if (over) html = '<div class="c-lockbar' + (window.CampM ? ' cm-thxbar"><img class="cm-thx" src="' + CampM.thanks + '" alt="" width="120" height="120">' : '">') + '<b>15日間、おつかれさまでした</b>ためた' + X.unit + '・メダル・スタンプは、消えずに残っています。' +
      (honbu() ? '本入部しているので、計画も英単語帳も、このまま続きから使えます。' : '自習室は、1/7 からは本入部した人が使えます。計画も英単語帳も、このまま続きから。<button class="t-btn brand" type="button" data-honnyubu="1" style="margin-top:12px">本入部について</button>') + '</div>' + (window.Tsumi && me.total ? '<section class="w-ch"><header><h3>15日間で積み上げたもの</h3></header><p class="cs-sum ts-t" data-min="' + me.total + '"><b data-h>' + Math.floor(me.total / 60) + '</b>時間<b data-mi>' + me.total % 60 + '</b>分</p>' + Tsumi.html({ mins: me.mins, start: c.start }) + '</section>' : '') + html;
    if (over && honbu()) html = '<div class="ip-gap"></div><div id="csHRoom"></div>' + html;   // 1/7 から：本入部した人の自習室（hroom.js）
    html += '<div class="w-end"></div>';
    var y = window.scrollY;
    $('winBody').innerHTML = html;
    if (over && honbu() && window.HRoom) HRoom.draw($('csHRoom'));
    if (quiet) window.scrollTo(0, y);
    requestAnimationFrame(function () { var r = $('cRing'); if (r) { r.style.opacity = todayMin ? 1 : 0; r.setAttribute('stroke-dasharray', (ring * Math.min(1, todayMin / goal)).toFixed(1) + ' ' + ring.toFixed(1)); } });
    $('winBody').querySelectorAll('[data-cspane]').forEach(function (b) { b.onclick = function () { toPane(b.dataset.cspane); }; });
    showPane(pane);
    if (window.IPPlan) IPPlan.bind($('winBody'));
    if (over && window.Tsumi) Tsumi.play($('winBody'), 'over');   // 積み上げた本の山（tsumi.js）。1分ごとのかき直しでは動かさない
    if (window.Kinou && cur === 'room') Kinou.maybe(X);   // その日の最初だけ：きのうのがんばり（kinou.js）
    X.stopWin();   // 冬イベの右下の予約のボタンは、合宿生には出さない
  }
  function showPane(p) {
    pane = p;
    $('winBody').querySelectorAll('[data-cspane]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.cspane === p)); });
    ['today', 'ms', 'md'].forEach(function (k) { $('csP-' + k).hidden = k !== p; });
  }
  function toPane(p) {   // 切りかえたら、その中身のはじめから見せる（切りかえの帯は上にとまる）
    showPane(p);
    var top = $('csSegAt').getBoundingClientRect().top + window.scrollY;
    if (window.scrollY > top) window.scrollTo(0, top);
  }

  /* ---------- ランキング ---------- */
  function paintRankTab() {
    var c = X.st.camp, me = c.me;
    $('csRankSub').textContent = me.total ? '全国 ' + X.comma(c.n) + '人の中で、いま ' + X.comma(me.rank) + '位' : '全国 ' + X.comma(c.n) + '人で競います';
    $('csRank').innerHTML = '<section class="w-ch cs-first" id="cRank">' +
      '<div class="c-seg" role="tablist">' + [['me', '個人'], ['pref', '都道府県'], ['ew', '東西']].map(function (x) { return '<button type="button" role="tab" data-rk="' + x[0] + '" aria-selected="' + (rkTab === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<p><span class="t-nw">' + X.unit + 'の数で競います。</span><span class="t-nw">自習' + c.rules.minPerCrown + '分で1個（1時間で10個）</span></p>' +
      '<div id="cRkBody"></div></section>' +
      '<section class="w-ch"><header><h3>ランキングの決まり</h3></header><ul class="c-rules">' +
      '<li>' + DOT + '<span>都道府県は、<b>1人あたりの' + X.unit + '</b>で競います。' + c.rules.prefMin + '人以上の都道府県から順位が出ます</span></li>' +
      '<li>' + DOT + '<span>東西は、申し込んだ人数がほぼ半分ずつになる所で分け、<b>1人あたりの' + X.unit + '</b>で競います</span></li>' +
      '<li>' + DOT + '<span>ランキングに出るのは、ペンネームと学年だけです</span></li></ul></section>';
    $('csRank').querySelectorAll('[data-rk]').forEach(function (b) { b.onclick = function () { rkTab = b.dataset.rk; $('csRank').querySelectorAll('[data-rk]').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); }); paintRank(); }; });
    paintRank();
  }
  function paintRank() {
    var c = X.st.camp, me = c.me, el = $('cRkBody'); if (!el) return;
    if (rkTab === 'me') {
      var top = c.top.filter(function (r) { return r.crowns > 0; });
      if (!top.length) { el.innerHTML = '<p class="c-empty">まだだれも記録がありません。<br>最初に自習室に入った人が、1位です</p>'; return; }
      var pod = [top[1], top[0], top[2]].map(function (r, k) {
        if (!r) return '<div></div>';
        var p = ['p2', 'p1', 'p3'][k];
        return '<div class="' + p + (r.me ? ' me' : '') + '"' + (r.k ? ' data-cmp="' + r.k + '" role="button" tabindex="0"' : '') + '><span class="av">' + esc(Array.from(r.pen)[0] || '') + '</span><span class="nm">' + esc(r.pen) + '</span><span class="lv">' + X.lvName(r.lv) + '</span>' +
          '<span class="v">' + CROWN + X.comma(r.crowns) + '</span><span class="st">' + r.r + '</span></div>';
      }).join('');
      var row = function (r) { return '<li class="' + (r.me ? 'me' : '') + '"' + (r.k ? ' data-cmp="' + r.k + '" role="button" tabindex="0"' : '') + '><i>' + r.r + '</i><span class="nm"><b>' + esc(r.pen) + '</b><small>' + X.lvName(r.lv) + '</small></span><span class="v">' + CROWN + X.comma(r.crowns) + '<small>個</small></span></li>'; };
      var list = top.slice(3).map(row).join('');
      if (c.near.length) list += '<li class="gap">・・・</li>' + c.near.map(row).join('');
      else if (!me.total) list += '<li class="gap">・・・</li><li class="me off"><i>-</i><span class="nm"><b>' + esc(me.pen) + '</b><small>' + X.lvName(me.lv) + '</small></span><span class="v">' + CROWN + '0<small>個</small></span></li>';
      el.innerHTML = '<div class="c-pod">' + pod + '</div><ol class="c-rk">' + list + '</ol><p class="c-rk-k">名前を押すと、くわしく見られます ・ 全国 ' + X.comma(c.n) + '人</p>';
      return;
    }
    if (rkTab === 'pref') {
      var by = {}; c.prefs.forEach(function (p) { by[p.p] = p; });
      var mx = Math.max.apply(null, c.prefs.map(function (p) { return p.r ? p.avg : 0; }).concat([1]));
      var map = '<svg class="w-map c-map" viewBox="0 0 312 340">' + X.PREF.map(function (p) {
        var full = X.FULL[p[0]] || p[0], d = by[full] || { n: 0, avg: 0 }, x = p[1] * 24, y = p[2] * 24, team = X.CPREFS.indexOf(full) < c.ew.split ? 'e' : 'w';
        var op = d.r ? (.3 + .7 * d.avg / mx).toFixed(2) : 1;
        return '<rect class="' + (d.r ? team : 'no') + (full === me.pref ? ' mine' : '') + '" x="' + x + '" y="' + y + '" width="22" height="22" style="opacity:' + op + '"/><text x="' + (x + 11) + '" y="' + (y + 14) + '">' + p[0] + '</text>';
      }).join('') + '</svg>';
      var ranked = c.prefs.filter(function (p) { return p.r; }).sort(function (a, b) { return a.r - b.r; });
      var row2 = function (p) { return '<li class="' + (p.p === me.pref ? 'me' : '') + '"><i>' + p.r + '</i><span class="nm"><b>' + p.p + '</b><small>' + p.n + '人</small></span><span class="v">' + CROWN + p.avg.toFixed(1) + '<small>個／人</small></span></li>'; };
      var mine = by[me.pref], list2 = ranked.slice(0, 10).map(row2).join('');
      if (mine && mine.r > 10) list2 += '<li class="gap">・・・</li>' + row2(mine);
      var note = me.pref === '海外' ? '海外から参加の人は、個人戦で競います'
        : mine && mine.r ? '<b>' + me.pref + '</b>は <b>' + mine.r + '位</b>（' + mine.n + '人・1人あたり ' + mine.avg.toFixed(1) + '個）'
        : '<b>' + me.pref + '</b>は、いま ' + (mine ? mine.n : 1) + '人。<b>あと' + Math.max(1, c.rules.prefMin - (mine ? mine.n : 1)) + '人</b>で順位に入ります。友だちを誘おう';
      if (window.Gotochi) {   // ご当地の王様（gotochi.js）。順位が上がっていたら、抜いた瞬間を1回だけ見せる
        el.innerHTML = Gotochi.view(c, { unit: X.unit, map: map });
        if (cur === 'rank') Gotochi.after(c, X.PV ? +X.params.get('up') : 0);
        if (X.PV) X.params.delete('up');
        return;
      }
      el.innerHTML = map + '<p class="c-mine">' + note + '</p>' + (ranked.length ? '<ol class="c-rk" style="margin-top:14px">' + list2 + '</ol>' : '<p class="c-empty">' + c.rules.prefMin + '人以上の都道府県が出ると、順位が出ます</p>') +
        '<p class="c-rk-k">1人あたりの' + X.unit + 'の数 ・ ' + c.rules.prefMin + '人以上の都道府県</p>';
      return;
    }
    var e = c.ew.e, w = c.ew.w, sum = e.avg + w.avg, eP = sum ? e.avg / sum * 100 : 50, mS = e.medalAvg + w.medalAvg, mP = mS ? e.medalAvg / mS * 100 : 50;
    var mt = X.teamOf(me.pref, c.ew), lead = e.avg === w.avg ? '同点' : (e.avg > w.avg ? '東日本' : '西日本') + 'がリード';
    el.innerHTML = '<div class="c-vs"><div class="w-tug-h"><span class="w">西日本</span><span class="vs">VS</span><span class="e">東日本</span></div>' + (window.Tozai ? Tozai.html(eP) : '') +
      '<div class="w-tug-bar"><i style="width:' + eP.toFixed(1) + '%"></i><u></u></div>' +
      '<div class="w-tug-n"><span><b>' + w.avg.toFixed(1) + '</b><small>個</small></span><span class="c-vs-l">1人あたりの' + X.unit + '<b>' + lead + '</b></span><span><b>' + e.avg.toFixed(1) + '</b><small>個</small></span></div></div>' +
      '<div class="c-vs"><div class="c-vs-k"><span>メダルの数（1人あたり）</span><span>合計 ' + X.comma(w.medals) + ' 対 ' + X.comma(e.medals) + '</span></div>' +
      '<div class="w-tug-bar" style="margin-top:0"><i style="width:' + mP.toFixed(1) + '%"></i><u></u></div>' +
      '<div class="w-tug-n"><span><b>' + w.medalAvg.toFixed(2) + '</b><small>個</small></span><span><b>' + e.medalAvg.toFixed(2) + '</b><small>個</small></span></div></div>' +
      '<div class="c-vs"><div class="c-vs-k"><span>申し込んだ人数</span><span></span></div><div class="w-tug-n"><span><b>' + X.comma(w.n) + '</b><small>人</small></span><span><b>' + X.comma(e.n) + '</b><small>人</small></span></div></div>' +
      '<p class="c-mine">' + (mt ? 'あなたは <span class="c-team ' + mt + '">' + (mt === 'e' ? '東日本' : '西日本') + '</span> チーム。' : '') +
      '東日本は北海道〜' + esc(c.ew.eastLast) + '、西日本は' + esc(c.ew.westFirst) + '〜沖縄' + (c.ew.fixed ? '' : '（人数がほぼ半分ずつになる所で分けています。12/24 0時に決まります）') + '</p>';
  }

  /* ---------- メニュー（家勉部のほかのページ） ---------- */
  var sheet, scrim;
  function menu() {
    if (!sheet) {
      scrim = document.createElement('div'); scrim.className = 't-scrim'; scrim.onclick = shut;
      sheet = document.createElement('section'); sheet.className = 't-sheet cs-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'メニュー');
      document.body.appendChild(scrim); document.body.appendChild(sheet);
    }
    var me = X.st.camp && X.st.camp.me;
    var row = function (t, ic, a, b) { return '<button class="t-row" type="button" data-cstab="' + t + '"><span class="ip-ic">' + svg(ic) + '</span><div class="t-main"><div class="t-title">' + a + '</div><div class="t-meta">' + b + '</div></div><div class="t-end"><span class="ip-chev">' + CHEV + '</span></div></button>'; };
    sheet.innerHTML = '<div class="t-grab"></div>' + (me ? '<div class="cs-who"><span class="av">' + esc(Array.from(me.pen || '')[0] || '') + '</span><div><b>' + esc(me.pen) + '</b><small>' + esc([X.lvName(me.lv), me.pref].filter(Boolean).join('・')) + '</small></div><div class="no"><small>合宿番号</small><b>' + esc(me.code) + '</b></div></div>' : '') +
      '<div class="t-list">' +
      row('me', '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', 'マイページ', buOn() || honbu() ? '学年・志望校・本入部' : '学年・志望校') +
      row('home', '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', '家勉部のホーム', 'イベント・特典の本棚') +
      row('kai', '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>', '過去問の解説', '大学・学部・年度別') +
      '</div><p class="cs-back">合宿には、下のまん中の<b>「合宿」</b>でいつでも戻れます</p><button class="t-btn ghost" type="button" data-csx>閉じる</button>';
    sheet.querySelectorAll('[data-cstab]').forEach(function (b) { b.onclick = function () { shut(); X.showTab(b.dataset.cstab); }; });
    sheet.querySelector('[data-csx]').onclick = shut;
    void sheet.offsetWidth; scrim.classList.add('on'); sheet.classList.add('on');
  }
  function shut() { if (sheet) { sheet.classList.remove('on'); scrim.classList.remove('on'); } }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-csmenu], [data-csgo], [data-csken]'); if (!t) return;
    if (t.dataset.csken) { rkTab = 'pref'; return tab('rank'); }
    if (t.hasAttribute('data-csmenu')) menu(); else if (t.dataset.csgo === 'ms') toPane('ms'); else tab(t.dataset.csgo);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });

  function deep() {   // ?tab=… と #cMission・#cMedal・#cRank（確認用リンク）
    var t = X.params.get('tab') || { '#cMission': 'ms', '#cMedal': 'md', '#cRank': 'rank' }[location.hash] || '';
    if (t === 'ms' || t === 'md') toPane(t); else if (t) tab(t);
  }

  window.CampShell = {
    needLink: function () { return Date.now() < Date.parse('2027-01-07T00:00:00+09:00'); },   // 冬休みの間だけ、リンクの準備を待って読み直す（1/7 からは hroom.js）
    init: function (x) { X = x; }, onGo: onGo, paint: paint, tab: tab, deep: deep,
    live: function () { return cur === 'room' || cur === 'rank'; },   // 1分ごとに新しくする画面
    land: function (enter) {   // 家勉部を開いた時：講座のページ・支払いから戻った時や開き直した時は、さっきのタブへ（30分以内）。その日の最初は自習室
      if (!on() || enter) return false;
      var s = saved; saved = null;
      if (!s || !s.t || s.t === 'room' || Date.now() - s.at > 1800e3 || Date.now() >= Date.parse('2027-01-07T00:00:00+09:00')) return false;
      tab(s.t); return true;
    },
    from: function (t) { if (on()) last = t; },   // 講座のページから申込へ来た時：もどる先を＋α強化にする
    back: function () { if (!on() || !last) return false; tab(last); return true; },   // 申込の画面などから戻る：来たタブへ
    backLabel: function () { return on() && last ? '合宿へもどる' : ''; }
  };
})();
