/*
  家勉部の本入部の管理と解約（2026/12/21）。画面 s-honbu（紺の紙面。形は kouza.css の .kz- と .hb-）。
  入口：マイページの「本入部の管理」（Honbu.entry）。サーバーは ippan.mjs の honbu・honbu_cancel・honbu_uncancel（netlify/lib/honbu.mjs）。
  流れ：管理（プラン・次の更新日・家勉部で積み上げたもの）→ やめる理由 → 理由ごとの一言 → 最終確認（鍵がかかる物）→ 済んだ（取り消せる）。
  考え方（塾長）：1人ずつ手でやりとりしない。すぐには押させないが、やめられない作りにはしない（「やめる」はいつも見える）。
  返金はなく、払った期間の終わりまで使える。記録は消さない。引き止めの特典・お休みは塾長の答え待ち（まだ出さない）。
  見本：?pv=honbu&step=home|reason|keep|confirm|done（&reason=番号・&cancel=1・&zero=1・&plan=year）
*/
(function () {
  'use strict';
  var K = window.Kouza; if (!K) return;
  var X = function () { return K.ctx; };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { return Number(n || 0).toLocaleString('ja-JP'); }
  function day(iso) { if (!iso) return ''; var d = new Date(Date.parse(iso) + 9 * 3600e3); return (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日'; }
  function ymd(iso) { if (!iso) return ''; var d = new Date(Date.parse(iso) + 9 * 3600e3); return d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日'; }
  var SV = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  var IC = {
    back: '<path d="M15 5l-7 7 7 7"/>', chev: '<path d="M9 6l6 6-6 6"/>', lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    room: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>', crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    words: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>', plan: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>'
  };
  function ic(n) { return '<svg ' + SV + '>' + IC[n] + '</svg>'; }
  function top(label) { return '<div class="kz-top"><button class="kz-back" type="button" data-hb="back">' + ic('back') + esc(label) + '</button><img class="kz-logo" src="/app/img/854d3e1439.webp" alt="家勉部"></div>'; }
  function hero(eye, h1, lead, art) { return (art ? '<div class="kz-stage item"><img class="kz-stage-art" src="' + art + '" alt=""></div>' : '') + '<section class="kz-hero hb-hero"><h1><span>' + h1 + '</span></h1>' + (lead ? '<p class="kz-lead">' + lead + '</p>' : '') + '</section>'; }
  function chap(no, en, t) { return '<header class="kz-ch"><h2>' + esc(t) + '</h2></header>'; }

  /* 時間：○時間○分（数字と単位を分ける） */
  function hm(min) {
    var h = Math.floor(min / 60), m = min % 60;
    return (h ? '<b class="t-num" data-h>' + num(h) + '</b><span>時間</span>' : '') + (m || !h ? '<b class="t-num" data-mi>' + m + '</b><span>分</span>' : '');
  }

  /* ---------- 家勉部で積み上げたもの ---------- */
  function recordHTML(r) {
    var w = r.words || {}, size = (w.books || 1) * (w.size || 1000);
    var any = r.studyMin || w.mastered || w.unsure || w.tested;
    if (!any) return '<div class="hb-empty"><i>' + ic('crown') + '</i><div><b>記録は、ここに積み上がっていきます</b><span>自習室に入った時間・英単語・メダルが、毎日ここに増えていきます</span></div></div>';
    var h = '';
    // 1. 勉強に変えた時間（いちばん大きく）
    if (r.studyMin) {
      var movies = Math.floor(r.studyMin / 120), per = r.studyDays ? Math.round(r.studyMin / r.studyDays) : 0;
      h += '<div class="hb-big"><p class="hb-big-k">勉強に変えた時間</p><p class="hb-big-v ts-t" data-min="' + r.studyMin + '">' + hm(r.studyMin) + '</p>' +
        '<p class="hb-big-d">スマホや動画に消えていたかもしれない時間を、家で勉強に変えました</p>' +
        '<p class="hb-eq">' + [movies ? '<span>映画 <b class="t-num">' + num(movies) + '</b> 本分</span>' : '', per ? '<span>1日あたり <b class="t-num">' + per + '</b> 分</span>' : ''].filter(Boolean).join('<i></i>') + '</p>' + (window.Tsumi && r.mins && r.start ? Tsumi.html(r) : '') + '</div>';
    }
    // 2. 4つの数字
    var tiles = [['勉強した日', r.studyDays, '日'], ['いちばん長い連続', r.best, '日'], ['王冠', r.crowns, '個'], ['メダル', r.medals, '個']].filter(function (t) { return t[1]; });
    if (tiles.length) h += '<div class="hb-tiles">' + tiles.map(function (t) { return '<div class="hb-tile ts-pop"><span class="k">' + t[0] + '</span><span class="v"><b class="t-num ts-n" data-n="' + t[1] + '">' + num(t[1]) + '</b><span>' + t[2] + '</span></span></div>'; }).join('') + '</div>';
    // 3. 英単語（覚えた・うろ覚え・まだ の帯と、この2週間の棒）
    if (w.mastered || w.unsure || w.tested) {
      var m = w.mastered || 0, u = w.unsure || 0, rest = Math.max(0, size - m - u), pc = function (x) { return (x / size * 100).toFixed(2) + '%'; };
      var acc = w.tested ? Math.round(w.correct / w.tested * 100) : 0, ser = w.series || [], mx = Math.max.apply(null, ser.concat([1]));
      h += '<div class="hb-words"><div class="hb-words-h"><span class="k">英単語</span><span class="v"><b class="t-num">' + num(m) + '</b><span>語 覚えた</span><em>／' + num(size) + '語</em></span></div>' +
        '<div class="hb-bar ts-w" role="img" aria-label="覚えた ' + m + '語・うろ覚え ' + u + '語・まだ ' + rest + '語"><i class="m" style="width:' + pc(m) + '"></i><i class="u" style="width:' + pc(u) + '"></i></div>' +
        '<ul class="hb-legend"><li><i class="m"></i>覚えた <b class="t-num">' + num(m) + '</b></li><li><i class="u"></i>うろ覚え <b class="t-num">' + num(u) + '</b></li><li><i></i>まだ <b class="t-num">' + num(rest) + '</b></li></ul>' +
        (w.tested ? '<div class="hb-tiles two"><div class="hb-tile"><span class="k">テストの正答率</span><span class="v"><b class="t-num">' + acc + '</b><span>%</span></span></div><div class="hb-tile"><span class="k">単語をやった日</span><span class="v"><b class="t-num">' + num(w.days) + '</b><span>日</span></span></div></div>' : '') +
        (ser.some(function (x) { return x; }) ? '<div class="hb-spark"><p class="k">この2週間 覚えた語の数</p><div class="hb-bars ts-h">' + ser.map(function (x, i) { return '<i style="--i:' + i + ';height:' + Math.max(4, Math.round(x / mx * 100)) + '%"' + (i === ser.length - 1 ? ' class="now"' : '') + ' title="' + x + '語"></i>'; }).join('') + '</div><div class="hb-bars-k"><span>2週間前</span><span>今日</span></div></div>' : '') +
        '</div>';
    }
    return h;
  }

  /* ---------- 理由ごとの一言（引き止めの特典はまだ出さない：塾長の答え待ち） ---------- */
  var KEEP = {
    '忙しくなった': ['忙しい時こそ、1日10分。', '自習室に10分入るだけ、単語を10語やるだけでも、続けた日の記録はつながります。'],
    '使いきれていない': ['まずは、1日1つだけ。', 'ホームの「今日のメニュー」を1つやるだけで十分です。部長の王様が、毎日用意しています。'],
    '値段が合わない': ['1日あたり、約33円。', '24時間の自習室と、ここまで積み上げた記録が使えます。'],
    '目標を達成した': ['おめでとうございます！', 'ここまでの記録は、がんばった証です。次の目標に向けて、記録をつなげませんか。'],
    'ほかの勉強に切りかえる': ['家勉部は、ほかの勉強と一緒に使えます。', '自習室は、どの教材の勉強にも使えます。勉強時間の記録だけでも残しませんか。'],
    'その他': ['教えてくださって、ありがとうございます。', 'よければ、ひとこと聞かせてください。これからの家勉部づくりに使います。']
  };

  function H(v, step, st) {
    var c = v || {}, r = c.record || {}, h = '';
    if (step === 'reason') {
      h += top('もどる') + hero('CANCEL ／ 本入部', 'やめる理由を<br>教えてください', '1つ選んでください。これからの家勉部づくりに使います');
      h += '<div class="hb-reasons" role="group" aria-label="やめる理由">' + (c.reasons || []).map(function (x, i) { return '<button type="button" class="hb-reason" data-hb-reason="' + i + '"><span>' + esc(x) + '</span>' + ic('chev') + '</button>'; }).join('') + '</div>';
      return h;
    }
    if (step === 'keep') {
      var k = KEEP[st.reason] || KEEP['その他'], yr = st.reason === '値段が合わない' && c.plan !== 'year';
      h += top('もどる') + '<div class="hb-keep"><img class="t-ou" src="/app/img/0ec1a7d67f.webp" alt=""><p class="h">' + (yr ? '年払いなら、月817円。' : esc(k[0])) + '</p><p class="d">' + (yr ? '月払いより、1年で1,960円おトクです。今の月払いが終わる時に、年払いで本入部し直せます。' : esc(k[1])) + '</p>' +
        (st.reason === 'その他' ? '<label class="t-sr" for="hbNote">ひとこと</label><textarea class="t-input hb-note" id="hbNote" maxlength="200" rows="3" placeholder="ひとこと（なくても大丈夫です）">' + esc(st.note || '') + '</textarea>' : '') + '</div>';
      h += '<div class="kz-after"><button class="t-btn go" type="button" data-hb="keep">本入部を続ける</button><button class="t-btn line" type="button" data-hb="confirm">それでもやめる</button></div>';
      return h;
    }
    if (step === 'confirm') {
      var end = day(c.renewAt);
      h += top('もどる') + hero('CANCEL ／ 本入部', '本当に<br>やめますか？', '');
      h += '<div class="kz-close hb-confirm"><p class="k">' + (end ? esc(end) + 'から' : 'やめると') + '、鍵がかかる物</p><ul class="hb-lose">' +
        '<li>' + ic('room') + '<span><b>24時間の自習室</b>専用リンクで入れなくなります</span></li>' +
        '<li>' + ic('crown') + '<span><b>合宿の記録</b>' + (r.crowns || r.medals ? '王冠 ' + num(r.crowns) + '個・メダル ' + num(r.medals) + '個' : '王冠・メダル・スタンプ') + '</span></li>' +
        '<li>' + ic('words') + '<span><b>英単語帳の続き</b>' + (r.words && r.words.mastered ? '覚えた ' + num(r.words.mastered) + '語の続きと復習' : '覚えた語の続きと復習') + '</span></li>' +
        '<li>' + ic('plan') + '<span><b>勉強の計画</b>見るだけになります</span></li></ul>' +
        '<p class="hb-keepnote">' + ic('heart') + '<span>記録は消えません。もう一度本入部すれば、続きから使えます</span></p>' +
        '<button class="t-btn" type="button" data-hb="keep">本入部を続ける</button>' +
        '<button class="hb-quit" type="button" data-hb="cancel">' + (end ? esc(end) + 'で' : '') + 'やめる</button>' +
        '<small>返金はありません。' + (end ? esc(end) + 'までは' : '払った期間の終わりまでは') + '今までどおり使えます</small></div>';
      if (st.err) h += '<p class="kz-err">' + (st.err === 'busy' ? 'いま手続きをしています。少し待ってから、この画面を開き直してください' : 'うまく進めませんでした。通信を確かめて、もう一度押してください') + '</p>';
      return h;
    }
    // home（本入部の管理）・done（済んだ）
    var cc = c.cancel, done = step === 'done', wait = !!(cc && cc.state === 'needs_admin');   // wait：自動の確かめが通らず、スタッフが確かめて手続きする
    h += top('もどる') + hero('MEMBERSHIP ／ 本入部', done ? (wait ? '申し出を<br>受け付けました' : '手続きが<br>済みました') : '本入部の管理', done ? (wait ? 'スタッフが手続きします' : esc(day(cc && cc.at)) + 'までは、今までどおり使えます') : '', done ? '' : (K.find('honnyubu') || {}).item);
    if (!c.paid && !done) {
      h += '<div class="kz-close"><p class="h">本入部していません</p><small>本入部すると、自習室と記録の続きが使えます</small><button class="t-btn" type="button" data-hb="join">本入部の申込へ</button></div>';
      return h;
    }
    h += '<div class="hb-card">' +
      '<div class="hb-row"><span class="k">プラン</span><span class="v">' + (c.plan === 'year' ? '年払い' : '月払い') + '<span class="kz-price sm"><b class="t-num">' + (c.plan === 'year' ? '9,800' : '980') + '</b><span class="u">円<em>／' + (c.plan === 'year' ? '年' : '月') + '</em></span></span></span></div>' +
      (cc ? '<div class="hb-row warn"><span class="k">' + (wait ? '解約' : '終わる日') + '</span><span class="v">' + (wait ? '確認中' : esc(ymd(cc.at))) + '</span></div>'
        : c.renewAt ? '<div class="hb-row"><span class="k">次の更新日</span><span class="v">' + esc(ymd(c.renewAt)) + '</span></div>' : '') +
      (cc ? '<p class="hb-cnote">' + (wait ? '解約の申し出を受け付けました。スタッフが確かめて手続きし、終わる日をここに出します。それまでは今までどおり使えます。' : esc(day(cc.at)) + 'に本入部が終わります。それまでは今までどおり使えます。') + '</p><button class="t-btn" type="button" data-hb="uncancel">' + (wait ? '申し出を取り下げる' : 'やめるのを取り消す') + '</button>' : '') +
      '</div>';
    if (done) h += '<div class="hb-keep sm"><img class="t-ou" src="/app/img/aad78bcbbc.webp" alt=""><p class="d">ここまで、ありがとうございました。記録はそのまま残しておきます。いつでも戻ってきてください。</p></div>';
    h += '<section class="kz-sec">' + chap('01', 'RECORD', '家勉部で積み上げたもの') + recordHTML(r) + '</section>';
    if (!cc && !done) h += '<div class="hb-out"><button type="button" data-hb="reason">本入部をやめる</button></div>';
    else h += '<div class="kz-after"><button class="t-btn ghost" type="button" data-hb="back">' + ((X() && X().homeLabel && X().homeLabel()) || 'ホームへもどる') + '</button></div>';
    return h;
  }

  /* ---------- 画面を開く ---------- */
  var S = { v: null, step: 'home', reason: '', note: '' };
  function scr() {
    var s = document.getElementById('s-honbu');
    if (!s) { s = document.createElement('div'); s.className = 't-wrap ip-scr kz kz-paper'; s.id = 's-honbu'; var tb = document.getElementById('tabbar'); document.body.insertBefore(s, tb || null); }
    return s;
  }
  function draw() {
    var s = scr();
    s.innerHTML = S.v ? H(S.v, S.step, S) : top('もどる') + hero('MEMBERSHIP ／ 本入部', '本入部の管理', '読みこんでいます…');
    if (S.v && window.Tsumi) Tsumi.play(s);   // 積み上げた本の山・数字（見えた時に1回）
    window.scrollTo(0, 0);
    s.querySelectorAll('[data-hb-reason]').forEach(function (b) { b.onclick = function () { S.reason = S.v.reasons[+b.dataset.hbReason]; S.step = 'keep'; draw(); }; });
    s.querySelectorAll('[data-hb]').forEach(function (b) { b.onclick = function () { act(b.dataset.hb, b); }; });
  }
  function act(a, b) {
    var x = X(); if (!x) return;
    var n = document.getElementById('hbNote'); if (n) S.note = n.value;
    if (a === 'back') { if (S.step === 'home' || S.step === 'done') { x.home(); return; } S.step = S.step === 'confirm' ? 'keep' : S.step === 'keep' ? 'reason' : 'home'; return draw(); }
    if (a === 'keep') { S.step = 'home'; draw(); if (x.toast) x.toast('本入部を続けます。今日もいっしょにがんばりましょう'); return; }
    if (a === 'reason' || a === 'confirm') { S.step = a; S.err = ''; return draw(); }
    if (a === 'join') return K.open('honnyubu');
    if (a === 'cancel' || a === 'uncancel') {
      b.disabled = true;
      if (!x.api) { S.v.cancel = a === 'cancel' ? { at: S.v.renewAt, reason: S.reason } : null; S.step = a === 'cancel' ? 'done' : 'home'; return draw(); }   // 見本
      if (S.sending) return; S.sending = true;   // 二重送信を止める（サーバーにも鍵がある）
      // 最終確認の画面から押した時だけ送る印（confirm）。だれの購読かはサーバーが台帳と Stripe で決める（番号は送らない）
      x.api(a === 'cancel' ? 'honbu_cancel' : 'honbu_uncancel', { reason: S.reason, note: S.note, confirm: a === 'cancel' ? 'honnyubu-cancel' : 'honnyubu-uncancel' }).then(function (r) {
        S.sending = false; S.err = false; S.v = r.honbu; S.step = a === 'cancel' ? 'done' : 'home'; draw();
        if (a === 'uncancel' && x.toast) x.toast('取り消しました。これからも本入部が続きます');
      }).catch(function (e) {
        S.sending = false; b.disabled = false;
        if (a === 'uncancel' && e && e.message === 'needs_admin') { if (x.toast) x.toast('取り消しの申し出を受け付けました。スタッフが手続きします'); return; }
        S.err = (e && e.message) || 'err'; draw();
      });
    }
  }
  var Honbu = {
    /* マイページの入口。本入部している人は「本入部の管理」、していない人は「本入部する」 */
    entry: function (el, me) {
      if (!el) return;
      var on = !!(me && me.kouza && me.kouza.honnyubu), early = !on && !K.buShow();
      if (early && !(me && me.tester)) { el.innerHTML = ''; return; }   // 1/7 までは案内しない（確かめる人だけ、申込と解約を試せるように出す）
      el.innerHTML = '<h2 class="t-sec"><span>本入部' + (early ? '<span class="t-badge gold ip-sec-badge">確かめる人だけ</span>' : '') + '</span></h2><div class="t-list"><button class="t-row" type="button" data-hb-open="' + (on ? 'manage' : 'join') + '">' +
        K.thumb(K.find('honnyubu'), true) + '<div class="t-main"><div class="t-title">' + (on ? '本入部の管理' : '本入部する') + '</div><div class="t-meta">' + (on ? 'プラン・更新日・積み上げた記録' : '自習室と記録の続きが使えます') + '</div></div><div class="t-end"><span class="kz-chev">' + ic('chev') + '</span></div></button></div>';
      el.querySelector('[data-hb-open]').onclick = function () { if (on) Honbu.open(); else K.open('honnyubu'); };
    },
    open: function (pv) {
      var x = X(); if (!x) return false;
      S = { v: null, step: (pv && pv.step) || 'home', reason: (pv && pv.reason) || '', note: '' };
      scr(); x.go('honbu'); draw();
      if (pv) { S.v = pv.v; draw(); return true; }
      x.api('honbu').then(function (r) { S.v = r.honbu; draw(); }).catch(function () { S.v = { paid: false, reasons: [], record: {} }; draw(); });
      return true;
    }
  };
  window.Honbu = Honbu;
})();
