/*
 * 塾生が、塾生ポータル（/app/）の中で開いた合宿・講座の画面。2026/12/23 塾長。?in=portal の時だけ動く（ほかの人には何もしない）
 *
 * ポータルに重ねた枠（iframe）の中で動き、ポータルの部品 parent.__FY（元は preview/frgm5syfp9/_src/portal.html）とだけ話す：
 *   __FY.pass(at) … 合宿・講座の通行証と中身（LINE のログインは通らない） ／ join(答え) … 参加 ／ ready() … 幕を上げる ／ exit(行き先, camp) … 通常メニューへ
 *   room() … いつもの塾のリンクで自習室へ ／ todo() … 塾のやることの残りと小テスト ／ out(URL) … 外で開く ／ inLine()
 * 受け口は ippan.mjs の juku_…（netlify/lib/juku.mjs）。見た目は juku.css。
 * ほかの合宿生と画面がちがう所は、camp-shell.js の JK と、ここだけ。
 */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), P = null;
  if (Q.get('in') !== 'portal') return;
  try { P = window.parent !== window && window.parent.__FY; } catch (e) {}
  if (!P) { location.replace('/app/'); return; }   // アドレスを直に開いた時は、ポータルから
  /* 端末に残す物は、家勉部の物と混ぜない（先生の端末では、自分の家勉部のログイン・記録と、見本の生徒の分が同じ場所に入るため）。この枠の中だけ、名前の頭に印を付ける */
  var SP = Storage.prototype, G = SP.getItem, W = SP.setItem, R = SP.removeItem, KEY = 'jk:' + (P.view || '-') + ':', N = function (k) { return k === 'ip_print_demo' ? k : KEY + k; };   // ip_print_demo は、印刷ページ（別の枠）が読む
  SP.getItem = function (k) { return G.call(this, N(k)); }; SP.setItem = function (k, v) { return W.call(this, N(k), v); }; SP.removeItem = function (k) { return R.call(this, N(k)); };
  document.documentElement.classList.add('jk');
  var css = document.createElement('link'), cssOk = new Promise(function (ok) { css.onload = css.onerror = ok; setTimeout(ok, 2500); });
  css.rel = 'stylesheet'; css.href = '/app/ippan/juku.css'; document.head.appendChild(css);

  var X = null, AT = Q.get('at') === 'kouza' ? 'kouza' : 'fuyu', $ = function (id) { return document.getElementById(id); };
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var CHEV = svg('<path d="M9 6l6 6-6 6"/>'), BACK = svg('<path d="M15 5l-7 7 7 7"/>'), CK = svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>');
  function todo() { try { return P.todo() || {}; } catch (e) { return {}; } }
  function scr(id, cls) { var s = $(id); if (!s) { s = document.createElement('div'); s.id = id; s.className = 't-wrap ip-scr ' + (cls || ''); document.body.insertBefore(s, $('tabbar')); } return s; }
  function ready() { var o = AT === 'fuyu' && P.intro && P.intro() ? mount() : null; cssOk.then(function () { requestAnimationFrame(function () { P.ready(); if (o) play(o); }); }); }

  function take(d) { X.st.session = d.session || X.st.session; if (d.me) X.st.me = d.me; if (d.camp) X.st.camp = d.camp; }
  function start(x) {
    X = x;
    return P.pass(AT).then(function (d) {
      if (AT === 'kouza') { take(d); kouza(); }
      else if (d.state === 'in') { take(d); X.showTab('win'); }
      else join(d);
      ready();
    }).catch(function () { X.fail('うまく開けませんでした', '通信を確かめて、もう一度開いてください'); ready(); });
  }

  /* ---------- はじめの演出（1回だけ。塾長 2026/12/23：認知されないと意味がない・LPと同じ仕上がりに） ----------
     東西の王様がぶつかる → 開催中 → 全国の王様が集まって「全員で追い込むぞ」→ 参加の画面。約6秒・押すと次へ。動きを減らす設定では、最後の1枚だけを止めて見せる */
  var OP = 6200, CROWD = [['青森', '宮城', '長野', '石川', '香川'], ['北海道', '京都', '福岡', '新潟'], ['広島', '東京', '沖縄']];
  function rm() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function mount() {
    var o = document.createElement('div'), n = 0; o.id = 'jkOp'; o.className = 'jo'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', '冬休み合宿、開催中');
    o.innerHTML = '<section class="jo-1"><i class="w"></i><i class="e"></i><h2><span>全国対抗！</span></h2><div class="jo-tz">' + Tozai.html(50).replace(' go"', '"') + '</div><p><span>冬休み</span><span>追い込み合宿</span></p></section>' +
      '<section class="jo-2"><b aria-hidden="true" data-t="12/23"></b><b aria-hidden="true" data-t="→1/6"></b><h2><span>現在、</span><span>開催中！</span></h2></section>' +
      '<section class="jo-3"><h2><small><span>今年の冬休み、</span></small><span>全員で</span><span>追い込むぞ！</span></h2><div class="jo-g" aria-hidden="true">' + CROWD.map(function (r, k) { return '<div class="r' + k + '">' + r.map(function (p) { return '<div style="--i:' + (n++) + '">' + Gotochi.king(p, 430) + '</div>'; }).join('') + '</div>'; }).join('') + '</div></section>' +
      '<button type="button" class="jo-x">とばす</button>';
    document.body.appendChild(o); return o;
  }
  function play(o) {
    o = o || mount(); var end = false, t = 0;
    var go = function () { if (end) return; end = true; clearTimeout(t); o.classList.add('out'); setTimeout(function () { o.remove(); }, 460); };
    requestAnimationFrame(function () { requestAnimationFrame(function () { o.classList.add('go'); var z = o.querySelector('.tz'); if (z) z.classList.add('go'); }); });
    t = setTimeout(go, rm() ? 2600 : OP); o.onclick = go;
  }

  /* ---------- はじめの1回：わかっている物は入れておき、足りない物だけを聞く。県を選ぶと、その県の王様が名物をのせて現れる ---------- */
  function nw(a) { return a.map(function (t) { return '<span class="t-nw">' + t + '</span>'; }).join(''); }
  function kata(p, cls) { var d = window.KenKata && KenKata[p]; return d ? '<svg class="mc-kt ' + cls + '" viewBox="0 0 100 100" aria-hidden="true"><path d="' + d + '" fill-rule="evenodd"/></svg>' : ''; }
  function join(d) {
    var p = d.pre || {}, s = scr('s-jjoin'), lv = p.level && X.CLV.filter(function (l) { return l[1] === p.level; })[0], tm = 0;
    var opt = function (L) { return L.map(function (v) { return '<option>' + v + '</option>'; }).join(''); }, V = { pen: p.pen || '', level: p.level || null, pref: p.pref || '' };
    var step = function (n, h, t, img, alt) { return '<li><div class="mc-n" aria-hidden="true" data-t="' + n + '"></div><div class="mc-st"><h3>' + nw(h) + '</h3><p>' + t + '</p></div><div class="sk-ph"><img src="/app/img/shoukai/' + img + '.webp" alt="' + alt + '" width="560" height="900" loading="lazy"></div></li>'; };
    s.innerHTML = '<section class="mc-top jj-top"><button class="jk-back" type="button" data-x>' + BACK + '通常メニュー</button><div id="jjBg"></div>' +
      '<h2>' + nw(['塾生は、']) + '<br>' + nw(['申し込みなし。']) + '</h2><p class="mc-dai" id="jjDai"></p><div class="mc-king" id="jjK"></div></section>' +
      '<section class="mc-tk jj-tk" aria-label="参加証"><div class="mc-tk-a"><span>参加証</span><b>全国対抗！冬休み追い込み合宿</b></div><dl>' +
      '<div class="w jj-p"><dt>代表する都道府県</dt><dd>' + (p.pref ? esc(p.pref) : '<select id="jkPref" aria-label="代表する都道府県"><option value="">ここを押して、えらぶ</option>' + X.REGIONS.map(function (r) { return '<optgroup label="' + r[0] + '">' + opt(X.CPREFS.slice(r[1], r[2])) + '</optgroup>'; }).join('') + '<optgroup label="そのほか"><option>海外</option></optgroup></select>') + '</dd></div>' +
      '<div class="w"><dt>ペンネーム</dt><dd>' + (p.pen ? esc(p.pen) : '<input id="jkPen" maxlength="12" autocomplete="off" placeholder="12文字まで" aria-label="ペンネーム">') + '</dd></div>' +
      '<div><dt>学年</dt><dd>' + (lv ? lv[0] : '<select id="jkLv" aria-label="学年"><option value="">えらぶ</option>' + X.CLV.map(function (l) { return '<option value="' + l[1] + '">' + l[0] + '</option>'; }).join('') + '</select>') + '</dd></div><div><dt>期間</dt><dd class="num">12/23–1/6</dd></div></dl></section>' +
      '<section class="mc-san jj-san"><h2>' + nw(['いつもの勉強が、', '全国戦になる。']) + '</h2><ol>' +
        step(1, ['いつもの', '自習室に、', '入るだけ'], '勉強した時間が、そのまま王冠になる。', 'room-juku', '合宿の自習室の画面') +
        step(2, ['君の1時間で、', '県の名物が', '育つ'], '同じ県の全国の仲間と、順位を上げていく。', 'ken', '都道府県の対決の画面') +
        step(3, ['計画の印刷も、', '塾生は無料'], '教材を入れると、15日分の予定ができる。', 'plan', '計画の画面') + '</ol></section>' +
      '<section class="jj-note"><p>' + CK + '<span>ランキングに出るのは、ペンネームと学年だけ。本名は出ません</span></p><p>' + CK + '<span>塾の宿題や小テストは、いままでどおり。下の右はしの「通常メニュー」で、いつでも戻れます</span></p></section>' +
      '<div class="jj-foot"><p class="jk-er" id="jkEr" role="alert"></p><button class="t-btn go" type="button" id="jkGo"></button></div>';
    var hero = function (pf, pop) {
      var k = Gotochi.K[pf], en = k ? k[0].toUpperCase() : 'WINTER CAMP';
      $('jjBg').innerHTML = '<div class="mc-yoko" aria-hidden="true"><span data-t="' + en + '"></span><span data-t="' + en + '"></span></div>' + kata(pf, 'far') + kata(pf, 'near');
      $('jjK').innerHTML = Gotochi.king(pf, k ? 470 : 0); $('jjK').classList.remove('pop'); if (pop) { void $('jjK').offsetWidth; $('jjK').classList.add('pop'); }
    };
    var dai = function () { $('jjDai').innerHTML = V.pref === '海外' ? nw(['君は、', '<b>海外</b>から参戦。']) : V.pref ? nw(['君は、', '<b>' + esc(V.pref) + '</b>代表。']) : nw(['君は、', 'どこの代表？']); };
    var tease = function () {   // 選ぶ前：いろいろな県の王様が、かわるがわる出る（6つで止まる）
      var L = ['北海道', '大阪', '福井', '福岡', '青森', '東京'], i = 0; hero(L[0], false); if (rm()) return;
      tm = setInterval(function () { if (V.pref || ++i >= L.length) return clearInterval(tm); hero(L[i], true); }, 1100);
    };
    var ck = function () {
      if ($('jkLv')) V.level = +$('jkLv').value || null; if ($('jkPen')) V.pen = $('jkPen').value.trim();
      if ($('jkPref') && V.pref !== $('jkPref').value) { V.pref = $('jkPref').value; clearInterval(tm); if (V.pref) { hero(V.pref, true); scrollTo({ top: 0, behavior: rm() ? 'auto' : 'smooth' }); } dai(); }
      var left = !V.pref ? '都道府県をえらぶと、参加できます' : !V.pen ? 'ペンネームを入れると、参加できます' : !V.level ? '学年をえらぶと、参加できます' : '';
      $('jkGo').dataset.left = left ? '1' : ''; $('jkGo').textContent = left || (V.pref === '海外' ? '参加する' : V.pref + '代表で、参加する');
    };
    ['jkLv', 'jkPen', 'jkPref'].forEach(function (id) { if ($(id)) $(id).oninput = $(id).onchange = ck; }); ck(); dai(); if (V.pref) hero(V.pref, false); else tease();
    s.querySelector('[data-x]').onclick = exit;
    $('jkGo').onclick = function () {
      if (this.dataset.left) {   // まだの物がある時：その欄まで動いて、開く
        var q = $(!V.pref ? 'jkPref' : !V.pen ? 'jkPen' : 'jkLv'); q.scrollIntoView({ block: 'center' }); q.focus({ preventScroll: true }); try { if (q.showPicker) q.showPicker(); } catch (e) {} return;
      }
      var b = this, was = b.textContent; b.disabled = true; b.textContent = '準備しています…'; $('jkEr').textContent = '';
      P.join(V).then(function (r) { clearInterval(tm); take(r); X.st.campFx = true; X.showTab('win'); }).catch(function (e) {
        b.disabled = false; b.textContent = was;
        $('jkEr').textContent = e && e.message === 'same_name' ? '同じ名前で、もう合宿に申し込んでいる人がいます。あなたなら、1つにまとめるので先生に知らせてください' : '参加できませんでした。もう一度押してください';
      });
    };
    X.go('jjoin');
  }

  /* ---------- 講座（塾生に開いている物だけ） ---------- */
  function kouza() {
    var s = scr('s-jkz', 'kz kz-paper');
    s.innerHTML = (AT === 'kouza' ? '' : '<button class="jk-back" type="button" data-x>' + BACK + '合宿へもどる</button>') + '<header class="jk-kh"><h1>講座</h1><p>1問ずつ解いて、進み具合が残ります</p></header><div id="jkKz"></div>';
    if (s.querySelector('[data-x]')) s.querySelector('[data-x]').onclick = function () { CampShell.tab('room'); };
    Kouza.jukuShelf($('jkKz'), X.st.me); X.go('jkz');
  }

  /* ---------- camp-shell.js から使う所 ---------- */
  function exit(to) { P.exit(typeof to === 'string' ? to : 'home', X && X.st.camp); }
  function badge() { var n = todo().left; return n ? '<span class="jk-bd" aria-label="塾のやること のこり' + n + 'こ">' + (n > 99 ? '99+' : n) + '</span>' : ''; }
  function todoRow() {
    var t = todo(); if (t.left == null) return '';
    var sub = t.test ? '小テスト ' + t.test : '';
    return '<button class="jk-todo" type="button" data-jktodo><span><small>塾の今日のやること</small><b>' + (t.left ? '通常メニューで確かめる' : '今日の分は、全部終わり') + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><em>' + (t.left ? 'のこり<b>' + t.left + '</b>こ' : '') + '</em>' + CHEV + '</button>';
  }
  function room(go) {
    return '<div class="c-go"><button class="t-btn go" type="button" data-jkroom>' + svg('<rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="M15.5 10.5l6-3.5v10l-6-3.5z"/>') + '自習室に入る</button><p>いつもの塾の自習室です。入っている時間が、塾の記録と合宿の両方に入ります（数分おくれて出ます）</p>' + (go && window.RoomLink ? RoomLink.copy(go) + '<p class="rl-n">パソコンやタブレットは、このリンクから。ほかの人には送らないでください</p>' : '') + '</div>';
  }
  function menu(row) {
    var t = todo();
    return '<div class="t-list">' + row('exit', '<path d="M4 9h13a3.5 3.5 0 0 1 0 7H9"/><path d="M8 5L4 9l4 4"/>', '通常メニュー', t.left ? '塾の今日のやること のこり' + t.left + 'こ' : 'やること・小テスト・記録') +
      (Object.keys((X.st.me && X.st.me.kouza) || {}).length ? row('plus', '<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5V16c1.4 1.3 3.3 2 5.5 2s4.1-.7 5.5-2v-4.5"/>', '講座', '1問ずつ解いて進める') : '') + '</div><p class="cs-back">下の右はしの<b>「通常メニュー」</b>で、いつでも戻れます</p>';
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-jkroom], [data-jktodo], a[href]'); if (!t) return;
    if (t.hasAttribute('data-jkroom')) return P.room();
    if (t.hasAttribute('data-jktodo')) return exit('todo');
    if (/^https?:$/.test(t.protocol) && t.host !== location.host) { e.preventDefault(); P.out(t.href); }   // よそのサイトは、枠の中では開けない
  }, true);

  window.Juku = {
    on: true, asleep: false, start: start, exit: exit, kouza: kouza, badge: badge, todo: todoRow, room: room, menu: menu,
    home: function () { if (AT === 'kouza' || !CampShell.back()) kouza(); },   // 講座の部屋から戻る
    play: function () { window.Juku.asleep = false; play(); },   // 先生用：はじめの演出をもう一度
    renew: function () { return P.pass(AT, true).then(function (d) { if (!d.session) throw new Error('relogin'); X.st.session = d.session; }); },
    inLine: function () { return !!P.inLine(); }, out: function (u) { P.out(u); },
    wake: function () { window.Juku.asleep = false; var b = document.querySelector('#campbar [data-ct="exit"]'); if (b) { var o = b.querySelector('.jk-bd'); if (o) o.remove(); b.insertAdjacentHTML('beforeend', badge()); } if (X && X.st.camp && CampShell.live()) { CampShell.paint(true); if (!Q.get('pv')) window.ipCamp.load().then(function () { if (CampShell.live()) CampShell.paint(true); }).catch(function () {}); } },
    pv: function (x) {   // 見本のポータルの中（ログイン・データベースなし）：&day=・&plan=1・&at=kouza・&new=1
      X = x; var c = x.camp, st = x.st;
      st.me = { nickname: 'みほん', lineName: '', grade: '高3', role: '高校生', level: 12, target: '', onboarded: true, juku: true, camp: { can: true, open: true, joined: true, code: '' } };
      Kouza.sample('many', st.me); Object.keys(st.me.kouza).slice(3).forEach(function (k) { Kouza.prog[k].at = ''; Kouza.prog[k].d = Kouza.prog[k].fin = Kouza.prog[k].due = 0; });
      (window.DAIGAKU || { sets: [] }).sets.forEach(function (t) { if (['mhou', 'wsho', 'azen'].indexOf(t.id) >= 0) { st.me.kouza[t.id] = t.id === 'wsho' ? 'juku2' : 'juku'; t.rooms.forEach(function (r) { st.me.kouza[r.id] = 'juku'; }); } });   // 大学・学部別（塾生に開いている学部の見本。早稲田商が志望校の人）
      var mk = function (a) { var v = c(a); v.me.lv = (a && a.level) || 12; v.me.link = null; v.me.juku = true; if (Q.get('plan')) v.plan = IPPlan.sample(v); v.print = { paid: true, free: true, url: '', yen: 300 }; return v; };
      if (AT === 'kouza') { kouza(); return ready(); }
      window.__jkCamp = mk;
      if (P.isNew && P.isNew()) join({ pre: { level: 12, pen: 'みほん' } }); else { st.camp = mk(); X.showTab('win'); if (Q.get('tab')) CampShell.deep(); }
      ready();
    }
  };
})();
