/*
 * 見え方の切りかえ（塾長 2026/12/22）：確かめる人（台帳の tester。塾長の LINE）だけに、画面のいちばん上へ
 *   「いまの画面」（自分の LINE の本物）／「生徒の見本」（日にち・人ごとの見本）の切りかえを出す。
 * - 見本は、もとからある ?pv=…（ログインもデータベースも使わない）を開くだけ。本物の記録・申込・お金にはさわらない。
 * - 見本を足す・直す時は、下の SCENES に1行。&mikata=1 が付いたアドレスで切りかえが出る。
 * - ふつうの生徒には出ない（me.tester はサーバーが決める）。
 */
(function () {
  'use strict';
  var SCENES = [   // [id, だれの画面か, 何が見えるか, ?pv=…]
    ['home', '申込を開ける前の一般生（ホーム）', 'いま、合宿に申し込んでいない人に見えている形', 'home'],
    ['win', '申込を開ける前の一般生（冬イベ）', '合宿の紹介。申込のボタンはまだ出ない', 'win'],
    ['join', '申込を開けた後の一般生', '「合宿に申し込む」から、番号が出るまで', 'campjoin'],
    ['d0', '合宿生：はじめての日', '申し込んだばかりで、記録も計画もまだ', 'camp&day=0&zero=1'],
    ['d5', '合宿生：6日目', '記録・計画・ミッション・メダルがある', 'camp&day=5&plan=1'],
    ['kn', '合宿生：その日の最初に開いた時', 'きのうのがんばり。貯めた王冠が降って積もる', 'camp&day=3&plan=1&kinou=1'],
    ['kn0', '合宿生：きのうお休みした人が開いた時', '責めずに、今日の30分にさそう', 'camp&day=4&plan=1&kinou=1'],
    ['kz1', '合宿生：講座を買った人', '＋α強化に「あなたの講座」。完成度と、つづきから', 'camp&day=5&plan=1&tab=plus&own=one'],
    ['kz2', '合宿生：講座を一部だけ買った人', 'ひらいている科目と、まだの科目が見分けられる', 'camp&day=5&plan=1&tab=plus&own=part'],
    ['kz3', '合宿生：支払いが終わった直後', '鍵がひらいて「あなたの講座」に加わる', 'kouza&c=sugaku1a&st=paid&back=1&own=part'],
    ['d14', '合宿生：最終日', '1/6 の画面', 'camp&day=14&plan=1'],
    ['lock', '1/7 から：本入部していない人', '鍵がかかり、ここではじめて本入部の案内が出る', 'camp&day=14&plan=1&lock=1'],
    ['tsumi', '1/7 から：積み上げた物（本入部の管理）', '勉強した日が本になって、どんどん積み上がる', 'honbu'],
    ['hon', '1/7 から：本入部した人', '次の計画を作って続けている', 'hplan&at=home']
  ];
  var KEY = 'ip_mikata', X = null, HIDE = ['load', 'login', 'ob', 'q'], bar = null, sheet = null, scrim = null, inPv = false, cur = null;
  function find(id) { return SCENES.filter(function (s) { return s[0] === id; })[0]; }
  function kept() { try { return find(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function open(s) { try { localStorage.setItem(KEY, s[0]); } catch (e) {} location.href = '/app/ippan/?pv=' + s[3] + '&mikata=1&mk=' + s[0]; }

  function build() {
    bar = document.createElement('div'); bar.className = 'mk'; bar.id = 'mikata';
    bar.innerHTML = '<div class="mk-in"><div class="t-tabs mk-tabs" role="tablist" aria-label="見え方（確かめる人だけ）">' +
      '<button type="button" role="tab" data-mk="now" aria-selected="' + !inPv + '">いまの画面</button>' +
      '<button type="button" role="tab" data-mk="pv" aria-selected="' + !!inPv + '">生徒の見本</button></div>' +
      (inPv ? '<button class="mk-who" type="button" data-mk="who" aria-haspopup="dialog"><span>' + cur[1] + '</span><b>変える</b></button>' : '<button class="mk-who" type="button" data-mk="room" aria-haspopup="dialog"><span>講座の中身（買った人が見る本物）</span><b>開く</b></button>') + '</div>';
    document.body.insertBefore(bar, document.body.firstChild);
    bar.querySelector('[data-mk="now"]').onclick = function () { if (inPv) location.href = '/app/ippan/'; };
    bar.querySelector('[data-mk="pv"]').onclick = function () { if (!inPv) open(kept() || find('d5')); };
    if (inPv) bar.querySelector('[data-mk="who"]').onclick = pick; else bar.querySelector('[data-mk="room"]').onclick = rooms;
  }
  function rooms() {   // いまの画面の時：講座の部屋へまっすぐ（買わなくても入れるのは、サーバーが tester と認めた人だけ）
    if (!sheet) {
      var by = {}, tags = []; (window.Kouza && Kouza.testRooms ? Kouza.testRooms() : []).forEach(function (r) { if (!by[r.tag]) { by[r.tag] = []; tags.push(r.tag); } by[r.tag].push(r); });
      make('講座の中身', '<h3>どの講座の中身を見る？</h3>' + tags.map(function (t) {
        return '<p class="mk-tag">' + t + '</p><div class="mk-rooms">' + by[t].map(function (r) { return '<button type="button" class="t-btn ghost sm" data-mkr="' + r.id + '">' + r.name + '</button>'; }).join('') + '</div>';
      }).join('') + '<p class="mk-note">買った人と同じ画面で、本物の問題と解説が出ます。解いた記録は、あなたの記録として残ります</p>');
      sheet.querySelectorAll('[data-mkr]').forEach(function (b) { b.onclick = function () { shut(); KouzaRoom.open(b.dataset.mkr); }; });
    }
    show();
  }
  function make(label, html) {
    scrim = document.createElement('div'); scrim.className = 't-scrim'; scrim.onclick = shut;
    sheet = document.createElement('section'); sheet.className = 't-sheet mk-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', label);
    sheet.innerHTML = '<div class="t-grab"></div>' + html + '<button class="t-btn ghost" type="button" data-mkx>閉じる</button>';
    document.body.appendChild(scrim); document.body.appendChild(sheet);
    sheet.querySelector('[data-mkx]').onclick = shut;
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
  }
  function show() { void sheet.offsetWidth; scrim.classList.add('on'); sheet.classList.add('on'); }
  function pick() {
    if (!sheet) {
      make('だれの画面を見るか', '<h3>だれの画面を見る？</h3><div class="t-list">' + SCENES.map(function (s) {
        return '<button class="t-row" type="button" data-mks="' + s[0] + '"' + (s === cur ? ' aria-current="true"' : '') + '><div class="t-main"><div class="t-title">' + s[1] + '</div><div class="t-meta">' + s[2] + '</div></div>' + (s === cur ? '<div class="t-end"><span class="t-badge accent t-nw">いまここ</span></div>' : '') + '</button>';
      }).join('') + '</div><p class="mk-note">見本の数字と名前は作り物です。押しても、本物の記録は変わりません</p>');
      sheet.querySelectorAll('[data-mks]').forEach(function (b) { b.onclick = function () { open(find(b.dataset.mks)); }; });
    }
    show();
  }
  function shut() { sheet.classList.remove('on'); scrim.classList.remove('on'); }

  window.Mikata = {
    onGo: function (name) {   // 画面が変わるたび（index.html の go）
      if (!X && window.IPB) { X = window.IPB; inPv = !!X.PV && X.params.get('mikata') === '1'; cur = inPv ? find(X.params.get('mk')) || find('d5') : null; }
      var me = X && X.st.me, on = X && (X.PV ? inPv : !!(me && me.tester)) && HIDE.indexOf(name) < 0;
      if (on && !bar) build();
      if (bar) bar.hidden = !on;
    }
  };
})();
