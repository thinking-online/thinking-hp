/*
 * 本入部した人の自習室（塾長 2026/12/22：冬休みは合宿の人に開放、1/7 からは本入部した人が使える）。
 * 出す所：①合宿に申し込んでいない人 … 家勉部のホームのいちばん上（index.html の #hmRoom）
 *         ②合宿に申し込んだ人 … 1/7 からの自習室のタブのいちばん上（camp-shell.js の paintRoom）
 * リンク・時間は受け口の op hroom（netlify/lib/honbu-room.mjs）。本入部しているかはサーバーが確かめる。見本は ?pv=hplan&at=home・?pv=camp&over=1&honbu=1
 */
(function () {
  'use strict';
  var D = null, at = 0, wait = null;
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function hm(m) { var h = Math.floor(m / 60), n = m % 60; return (h ? '<b>' + h + '</b><small>時間</small>' : '') + (n || !h ? '<b>' + n + '</b><small>分</small>' : ''); }
  function card(d, err, camp) {   // camp … 合宿の画面（紺）の中。色は合宿の札（c-card）にそろえる
    var h = '<div class="' + (camp ? 'c-card' : 't-card') + ' hr-c">';
    if (err) return h + '<p class="hr-n">うまく読みこめませんでした</p><button class="t-btn line" type="button" data-hr="again">もう一度 読みこむ</button></div>';
    if (!d) return h + '<div class="ip-skel"></div></div>';
    h += '<div class="hr-h"><b>24時間の自習室</b>' + (d.live != null ? '<span>いま <b class="t-num">' + d.live + '</b>人が自習中</span>' : '') + '</div>' +
      (d.full ? '<button class="t-btn line" type="button" data-hr="again">いま満員です（もう一度 確かめる）</button>' : d.link ? '<a class="t-btn go" href="' + esc(d.link) + '" target="_blank" rel="noopener">自習室に入る</a>' : '<button class="t-btn line" type="button" data-hr="again">リンクを準備しています（もう一度 確かめる）</button>') +
      '<p class="hr-n">Zoom の名前は <b>' + esc(d.name) + '</b>。変えないでください（この番号で、時間を記録します）</p>';
    if (d.today != null) h += '<dl class="hr-t"><div><dt>今日の自習</dt><dd>' + hm(d.today) + '</dd></div><div><dt>この7日の合計</dt><dd>' + hm(d.week) + '</dd></div></dl>';
    return h + '</div>';
  }
  function load(force) {
    if (IPB.PV) return Promise.resolve(D = { link: 'https://zoom.us/', name: 'W38271 みほん', live: 42, today: 85, week: 610 });
    if (!force && D && Date.now() - at < 60e3) return Promise.resolve(D);
    if (!wait) wait = IPB.api('hroom').then(function (r) { D = r.hroom; at = Date.now(); wait = null; return D; }, function (e) { wait = null; throw e; });
    return wait;
  }
  function draw(el, force) {   // el に出す（読みこみ中 → 中身）
    if (!el) return; var camp = el.id === 'csHRoom';
    var put = function (d, err) { el.innerHTML = (camp ? '' : '<h2 class="t-sec">自習室</h2>') + card(d, err, camp); var b = el.querySelector('[data-hr]'); if (b) b.onclick = function () { D = null; draw(el, true); }; };
    put(D);
    load(force).then(function (d) { put(d); }).catch(function () { if (!D) put(null, true); });
  }
  window.HRoom = {
    draw: draw,
    home: function (el, me) {   // 家勉部のホーム：本入部していて、合宿に申し込んでいない人だけ
      if (!el) return;
      if (me && me.kouza && me.kouza.honnyubu && !(me.camp && me.camp.joined)) draw(el); else el.innerHTML = '';
    }
  };
})();
