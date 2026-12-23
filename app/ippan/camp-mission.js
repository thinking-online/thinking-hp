/*
 * 冬休み合宿：ミッション（次々に届く）・メダル・シェアするメダルの画像 — 家勉部（/app/ippan/）の合宿の画面から使う
 *
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21 ミッションとメダル）・見た目は docs/DESIGN.md の 7.
 * 数え方はサーバー（netlify/lib/camp-mission.mjs）。ここは見せ方だけ。ミッションの id はサーバーの MISSIONS とそろえる。
 * index.html の paintCamp が CampM.missions(c)・CampM.medals(c) を呼ぶ。index.html からは window.ipCamp（api・toast・st・paint・lvName・PV）を受け取る。
 *
 * 見本（?pv=camp）は CampM.pv(c) で中身を足す（ログインもデータベースも使わない）。
 * 画像は 1080×1920（Instagram のストーリーの大きさ）。本名・W番号は出さない。ペンネーム・学年・メダル・王冠・連続・家勉部のロゴ。
 * 画像は1本のまん中の線にそろえる（ロゴ・メダル・数字・名前）。上 220px と下 250px は Instagram の文字が重なるので空ける。
 */
(function () {
  'use strict';
  var IG = 'king_of_juken';   // 受験の王様の Instagram（メンションしてもらう先）
  var START = Date.parse('2026-12-23T00:00:00+09:00'), DOW = ['日', '月', '火', '水', '木', '金', '土'];
  var IMG = { thanks: '/app/img/80a0d810d3.webp', logo: '/app/img/854d3e1439.webp', medal: '/app/img/5a94c9ff5e.webp' };
  /* 達成の絵（王様が、その達成をしている絵）。docs/OUSAMA_CHARA.md の「I. 合宿の達成の絵」で作る。
     絵が入ったら ART に '/app/img/<名前>.webp' を書くだけで、メダルの画像のまん中が絵になる（メダルは右下の小さな印に）。空の間はメダル */
  var ART = { study: '/app/img/77e4baaf32.webp', streak: '/app/img/754e3e60f2.webp', goal: '/app/img/17c6e5a31e.webp', friends: '/app/img/65a105c399.webp', words: '/app/img/28349c4c37.webp', share: '/app/img/1c306263ee.webp', task: '/app/img/96fc0e7715.webp', newyear: '/app/img/13d544234f.webp', finish: '/app/img/a7fe7fb155.webp' };
  function artOf(id) {
    var k = /^h\d+$|^m_(first|h3|week)$/.test(id) ? 'study' : /^s\d+$|^m_last3$/.test(id) ? 'streak' : /^r\d+$/.test(id) ? 'friends' : /^(goal|m_decl|m_half)$/.test(id) ? 'goal'
      : { m_invite: 'friends', m_words: 'words', m_insta: 'share', m_task: 'task', m_nye: 'newyear', m_review: 'finish' }[id];
    return k && ART[k] || '';
  }

  /* ミッションの言葉（id はサーバーと同じ）。t：題・d：説明・how：クリアの仕方の種類 */
  var MS = {
    first: { t: '自習室で、30分勉強する', d: '自習室（Zoom）に入るだけ。時間は自動で記録されます。' },
    decl: { t: '15日間の目標時間を宣言する', d: '15日間で何時間勉強するか決めよう。全部できたら「目標達成」のメダルも。' },
    invite: { t: '友だちを合宿に誘う', d: '紹介コードで友だちが申し込んだらクリア。1人誘うごとに王冠10個（5人分まで）。5人・10人誘うと、特別なメダルも。' },
    words: { t: '英単語を50語覚える', d: '下のタブの「英単語」で、覚えた語が50語になったらクリア。' },
    h3: { t: '1日で3時間勉強する', d: 'どの日でもOK。1日の自習が3時間になったらクリア。' },
    insta: { t: 'メダルをストーリーに載せる', d: 'メダルの画像をストーリーに載せて、@' + IG + ' をメンション。公開のアカウント（鍵なし）で、24時間消さずに載せておくのが条件です。' },
    week: { t: '1週目で15時間勉強する', d: '12/23〜12/29 の7日間で、自習の合計が15時間になったらクリア。' },
    task: { t: '年内の課題をやり切る', d: '12/31 までにやり切る物を1つ決めて、やり切ったら報告。' },
    nye: { t: '大みそかと元日に30分ずつ', d: '12/31 と 1/1 に、それぞれ30分以上。勉強で年越し。' },
    half: { t: '宣言した時間の半分まで', d: 'ミッション02 で宣言した時間の、半分まで来たらクリア。' },
    last3: { t: '最後の3日間、毎日スタンプ', d: '1/4・1/5・1/6 の3日とも、30分以上勉強してスタンプ。' },
    review: { t: '合宿の感想を書く', d: '15日間をふり返って、感想を書こう（20字から）。部長の王様が全部読みます。' },
  };
  var ORDER = ['first', 'decl', 'invite', 'words', 'h3', 'insta', 'week', 'task', 'nye', 'half', 'last3', 'review'];
  /* メダル：名前・面に出す大きな字・小さな字 */
  var MD = {
    m_first: ['はじめの一歩'], m_decl: ['宣言'], m_invite: ['仲間を誘った'], m_words: ['単語50語'], m_h3: ['1日3時間'], m_insta: ['シェア'],
    m_week: ['1週目15時間'], m_task: ['やり切った'], m_nye: ['年越し'], m_half: ['折り返し'], m_last3: ['ラスト3日'], m_review: ['感想'],
    goal: ['目標達成', 'GOAL', '目標達成'],
    h15: ['15時間', '15', '時間'], h30: ['30時間', '30', '時間'], h50: ['50時間', '50', '時間'], h100: ['100時間', '100', '時間'], h150: ['150時間', '150', '時間'], h200: ['200時間', '200', '時間'],
    s3: ['3日連続', '3', '日連続'], s7: ['7日連続', '7', '日連続'], s15: ['皆勤', '15', '皆勤'],
    r5: ['仲間5人', '5', '人の仲間'], r10: ['仲間10人', '10', '人の仲間'],
  };
  ORDER.forEach(function (id, i) { MD['m_' + id].push(('0' + (i + 1)).slice(-2), 'MISSION'); });   // ミッションのメダルの面は、番号と MISSION（どれも同じ形）
  /* メダルの画像の見出し：何を達成したかを1目で（前の一言・大きな言葉・後ろの一言） */
  function headline(id, me) {
    var dv = ((me.missions || []).filter(function (s) { return s.id === 'decl'; })[0] || {}).value || {};
    var mm = /^m_(.+)$/.exec(id), lead = mm ? 'ミッション' + no(mm[1]) + ' クリア' : '冬休み合宿で';
    var H = {
      m_first: ['30分', '自習室で勉強しました'], m_decl: [(dv.hours || '') + '時間', '勉強すると宣言しました'], m_invite: [(me.refs || 1) + '人', '友だちを合宿に誘いました'],
      m_words: ['50語', '英単語を覚えました'], m_h3: ['3時間', '1日で勉強しました'], m_insta: ['シェア', '合宿のメダルを載せました'],
      m_week: ['15時間', '1週目で勉強しました'], m_task: ['完遂', '年内の課題をやり切りました'], m_nye: ['年越し', '大みそかと元日も勉強しました'],
      m_half: ['折り返し', '宣言した時間の半分を突破'], m_last3: ['ラスト3日', '最後まで毎日勉強しました'], m_review: ['完走', '15日間の合宿を走りきりました'],
      goal: [(dv.hours || '') + '時間', '宣言した目標を達成しました'], s15: ['15日皆勤', '毎日勉強しました'],
    }[id];
    if (!H && /^h\d+$/.test(id)) H = [id.slice(1) + '時間', '勉強しました'];
    if (!H && /^s\d+$/.test(id)) H = [id.slice(1) + '日連続', '勉強しました'];
    if (!H && /^r\d+$/.test(id)) H = [id.slice(1) + '人', '友だちを合宿に誘いました'];
    if (id === 'goal') lead = '冬休み合宿で';
    return { lead: lead, hero: H ? H[0] : '', tail: H ? H[1] : '' };
  }
  var CROWN = '<svg class="c-crown" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2.5 8.2l5 4.3L12 4.5l4.5 8 5-4.3-1.9 10.3H4.4z"/><rect x="4.4" y="19.6" width="15.2" height="2" rx="1"/></svg>';
  var LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7.5 7.5L12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  function B() { return window.ipCamp || {}; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function comma(n) { return Number(n || 0).toLocaleString('ja-JP'); }
  function no(id) { return ('0' + (ORDER.indexOf(id) + 1)).slice(-2); }
  function dayLabel(i) { var d = new Date(START + Math.max(0, i) * 86400e3 + 9 * 3600e3); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '（' + DOW[d.getUTCDay()] + '）'; }
  function dayShort(i) { var d = new Date(START + Math.max(0, i) * 86400e3 + 9 * 3600e3); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate(); }
  function hrs(min) { return (Math.floor(min / 6) / 10).toFixed(1); }
  function done(s) { return s.state === 'done' || s.state === 'check'; }

  function medalHtml(id, got, cls) {
    var m = MD[id] || [id, '?', ''];
    return '<span class="c-md' + (got ? ' got' : '') + (cls ? ' ' + cls : '') + '"><b>' + esc(m[1]) + '</b>' + (m[2] ? '<small>' + esc(m[2]) + '</small>' : '') + '</span>';
  }

  /* ---------- ミッション ---------- */
  function progress(s) {
    if (s.need == null || s.noGoal) return '';
    var pct = Math.min(100, s.need ? s.cur / s.need * 100 : 0), txt;
    if (s.id === 'first' || s.id === 'h3' || s.id === 'week' || s.id === 'half') txt = (s.need >= 120 ? hrs(s.cur) + ' / ' + hrs(s.need) + '時間' : s.cur + ' / ' + s.need + '分');
    else if (s.id === 'nye' || s.id === 'last3') txt = s.cur + ' / ' + s.need + '日';
    else if (s.id === 'words') txt = s.cur + ' / ' + s.need + '語';
    else if (s.id === 'invite') txt = s.cur + '人が申し込み';
    return '<div class="cm-pg"><div class="c-bar"><i style="width:' + pct.toFixed(0) + '%"></i></div><span>' + txt + '</span></div>';
  }
  function action(s, c) {
    var me = c.me, v = s.value || {};
    if (s.id === 'decl') return v.hours ? '<p class="cm-v">宣言：<b>' + v.hours + '時間</b>（いま ' + hrs(me.total) + '時間）</p>' + (c.today <= 2 ? '<button class="t-btn ghost cm-b" type="button" data-cm="decl">宣言を直す</button>' : '')
      : '<button class="t-btn cm-b" type="button" data-cm="decl">目標を宣言する</button>';
    if (s.id === 'invite') return '<div class="cm-code"><span>あなたの紹介コード</span><b>' + esc(me.invite || '------') + '</b></div>' +
      '<div class="cm-2"><button class="t-btn cm-b" type="button" data-cm="invite">友だちに送る</button><button class="t-btn ghost cm-b" type="button" data-cm="copy">コピー</button></div>';
    if (s.id === 'insta') return s.state === 'check' ? '<p class="cm-v">報告しました（@' + esc(v.ig) + '）。運営が確かめます</p>'
      : '<div class="cm-2"><button class="t-btn cm-b" type="button" data-cm="share">画像をつくる</button><button class="t-btn ghost cm-b" type="button" data-cm="insta">載せたら報告</button></div>';
    if (s.id === 'task') return v.plan ? '<p class="cm-v">課題：<b>' + esc(v.plan) + '</b></p>' + (s.state === 'done' ? '' : '<button class="t-btn cm-b" type="button" data-cm="taskdone">やり切った！</button>')
      : '<button class="t-btn cm-b" type="button" data-cm="task">課題を決める</button>';
    if (s.id === 'review') return '<button class="t-btn cm-b" type="button" data-cm="review">' + (v.text ? '感想を直す' : '感想を書く') + '</button>';
    if (s.id === 'half' && s.noGoal) return '<p class="cm-v">先にミッション02 で、目標の時間を宣言してください</p>';
    return '';
  }
  function card(s, c) {
    var isNew = s.day === c.today || (c.today < 0 && s.day < 0);
    var status = s.state === 'done' ? 'クリア！ メダル「' + MD['m_' + s.id][0] + '」と' + CROWN + (s.id === 'invite' ? c.mission.bonus * (c.mission.refMax ? Math.min(s.cur, c.mission.refMax) : s.cur) : c.mission.bonus) + '個'
      : s.state === 'check' ? 'クリア！（確かめ中）' : s.state === 'miss' ? '締め切りを過ぎました' : s.state === 'ng' ? '確かめられなかったため、取り消しました'
      : s.until != null ? '締め切り ' + dayLabel(s.until) : c.today < 0 && s.id === 'first' ? '12/23 から数えます' : '';
    return '<div class="c-ms cm-card' + (done(s) ? ' done' : '') + (s.state === 'miss' || s.state === 'ng' ? ' off' : '') + '" id="cm-' + s.id + '">' + medalHtml('m_' + s.id, done(s)) +
      '<div><span class="c-ms-k">MISSION ' + no(s.id) + (isNew && !done(s) ? ' <em class="cm-new">NEW</em>' : '') + '</span><h4>' + esc(MS[s.id].t) + '</h4>' +
      '<p class="cm-d">' + esc(MS[s.id].d) + '</p>' + progress(s) + (status ? '<p class="cm-st">' + status + '</p>' : '') +
      (s.state === 'miss' || s.state === 'ng' || (done(s) && s.id !== 'invite' && s.id !== 'decl' && s.id !== 'review') ? '' : action(s, c)) + '</div></div>';
  }
  /* いま挑戦できるミッションのあらまし（合宿の「今日」に1行で出す。camp-shell.js）：いちばん新しい物と、のこりの数 */
  function brief(c) {
    var o = (c.me.missions || []).filter(function (s) { return s.state !== 'lock' && s.state !== 'miss' && s.state !== 'ng' && !done(s); }).sort(function (a, b) { return b.day - a.day; });
    return o.length ? { id: o[0].id, no: no(o[0].id), t: MS[o[0].id].t, n: o.length, isNew: o[0].day === c.today || (c.today < 0 && o[0].day < 0) } : null;
  }
  var finOpen = false;
  function missions(c) {
    var me = c.me, ss = me.missions || [];
    if (!ss.length) return '';
    var by = {}; ss.forEach(function (s) { by[s.id] = s; });
    var list = ORDER.map(function (id) { return by[id]; }).filter(Boolean);
    var got = list.filter(done).length, opened = list.filter(function (s) { return s.state !== 'lock'; });
    // 届いた日の帯（12こ）
    var tl = list.map(function (s) {
      var cls = done(s) ? 'got' : s.state === 'lock' ? 'lock' : s.state === 'miss' || s.state === 'ng' ? 'off' : 'open';
      return '<li class="' + cls + '"><a href="#cm-' + s.id + '"' + (s.state === 'lock' ? ' tabindex="-1"' : '') + '><span class="n">' + (done(s) ? CROWN : s.state === 'lock' ? LOCK : no(s.id)) + '</span><span class="d">' + (s.day < 0 ? '申込' : dayShort(s.day)) + '</span></a></li>';
    }).join('');
    // いま挑戦できる物（新しい順）→ 次に届く物 → クリアした物
    var open = opened.filter(function (s) { return !done(s) && s.state !== 'miss' && s.state !== 'ng'; }).sort(function (a, b) { return b.day - a.day; });
    var keep = opened.filter(function (s) { return done(s) && (s.id === 'invite' || s.id === 'decl'); });   // クリアしても、続けて使う物（紹介・宣言）
    var next = list.filter(function (s) { return s.state === 'lock'; })[0];
    var fin = opened.filter(function (s) { return (done(s) && keep.indexOf(s) < 0) || s.state === 'miss' || s.state === 'ng'; });
    var html = '<section class="w-ch" id="cMission"><header><span class="w-no">MISSION</span><h3>ミッション</h3></header>' +
      '<p>合宿のあいだ、次々に届きます。クリアでメダル1つと' + CROWN + c.mission.bonus + '個。王冠はランキングに入ります。</p>' +
      '<div class="c-mdhead"><span>クリアしたミッション</span><span><b>' + got + '</b> / ' + list.length + '</span></div>' +
      '<ol class="cm-tl">' + tl + '</ol>' +
      (me.bonus ? '<p class="cm-bonus">ミッションでもらった王冠 <b>' + CROWN + comma(me.bonus) + '個</b></p>' : '');
    html += open.concat(keep).map(function (s) { return card(s, c); }).join('');
    if (next) html += '<div class="cm-next"><img src="/app/img/573ad535ba.webp" alt="" width="64" height="64"><div><span class="c-ms-k">NEXT ・ MISSION ' + no(next.id) + '</span><b>' + dayLabel(next.day) + ' に届きます</b><small>何が届くかは、その日のお楽しみ</small></div></div>';
    if (fin.length) html += '<div class="cm-fin"><button type="button" data-cm="fin" aria-expanded="' + finOpen + '">' + (finOpen ? 'たたむ' : '終わったミッションを見る（' + fin.length + '）') + '</button><div' + (finOpen ? '' : ' hidden') + '>' + fin.map(function (s) { return card(s, c); }).join('') + '</div></div>';
    if (me.tester) html += '<div class="cm-adm"><button class="t-btn ghost" type="button" data-cm="checks">Instagram の報告を確かめる（運営だけ）</button></div>';
    return html + '</section>';
  }

  /* ---------- メダル ---------- */
  function medals(c) {
    var me = c.me, have = me.medals || [], all = (c.medals || []).map(function (m) { return m.id; });
    var mis = all.filter(function (id) { return /^m_|^goal$/.test(id); }), rest = all.filter(function (id) { return mis.indexOf(id) < 0; });
    var li = function (id) { var g = have.indexOf(id) >= 0; return '<li class="' + (g ? 'got' : '') + '">' + (g ? '<button type="button" data-cmmd="' + id + '" aria-label="' + esc(MD[id] ? MD[id][0] : id) + 'の画像をつくる">' + medalHtml(id, true) + '</button>' : medalHtml(id, false)) + '<span>' + esc(MD[id] ? MD[id][0] : id) + '</span></li>'; };
    var nextH = [15, 30, 50, 100, 150, 200].filter(function (h) { return me.total < h * 60; })[0];
    return '<section class="w-ch" id="cMedal"><header><span class="w-no">MEDAL</span><h3>メダル</h3></header>' +
      '<div class="c-mdhead"><span>集めたメダル</span><span><b>' + have.length + '</b> / ' + all.length + '</span></div>' +
      (have.length ? '<button class="t-btn go cm-share" type="button" data-cm="share">' + SHARE + 'メダルの画像をつくる</button><p class="cm-hint">取ったメダルを押すと、そのメダルの画像になります</p>' : '') +
      '<h4 class="cm-h">自習・連続</h4><ul class="c-mds">' + rest.map(li).join('') + '</ul>' +
      '<h4 class="cm-h">ミッション</h4><ul class="c-mds">' + mis.map(li).join('') + '</ul>' +
      (nextH ? '<p class="c-next">次は <b>' + nextH + '時間</b> のメダル。あと ' + hrs(nextH * 60 - me.total) + '時間</p>' : '') + '</section>';
  }

  /* ---------- 下から出る画面 ---------- */
  var sheet, scrim;
  function open(html) {
    if (!sheet) {
      scrim = document.createElement('div'); scrim.className = 't-scrim'; scrim.onclick = close;
      sheet = document.createElement('div'); sheet.className = 't-sheet cm-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
      document.body.appendChild(scrim); document.body.appendChild(sheet);
    }
    sheet.innerHTML = '<div class="t-grab"></div>' + html;
    requestAnimationFrame(function () { scrim.classList.add('on'); sheet.classList.add('on'); });
    var x = sheet.querySelector('[data-close]'); if (x) x.onclick = close;
    return sheet;
  }
  function close() { if (sheet) { sheet.classList.remove('on'); scrim.classList.remove('on'); } }

  function send(id, body, btn) {
    var b = B();
    if (btn) { btn.disabled = true; btn.dataset.t = btn.textContent; btn.textContent = '送っています…'; }
    var fin = function () { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.t; } };
    if (b.PV) {   // 見本：画面の中だけで進める
      var s = b.st.camp.me.missions.filter(function (x) { return x.id === id; })[0];
      if (id === 'task' && !body.done) { s.state = 'wip'; s.value = { plan: body.plan }; }
      else { s.state = id === 'insta' ? 'check' : 'done'; s.value = Object.assign({}, s.value, body); if (b.st.camp.me.medals.indexOf('m_' + id) < 0) { b.st.camp.me.medals.push('m_' + id); b.st.camp.me.bonus += 10; b.st.camp.me.crowns += 10; } }
      fin(); close(); b.paint(true); return Promise.resolve();
    }
    return b.api('camp_mission', Object.assign({ id: id }, body)).then(function (d) {
      b.st.camp = d.camp; fin(); close(); b.paint(true);
      var s = (d.camp.me.missions || []).filter(function (x) { return x.id === id; })[0];
      if (s && done(s)) b.toast('ミッション' + no(id) + ' クリア！ メダルと王冠' + c0().mission.bonus + '個');
    }).catch(function (e) {
      fin(); b.toast(e.message === 'bad_input' ? '入力を確かめてください' : 'うまく送れませんでした。もう一度押してください');
    });
  }
  function c0() { return B().st.camp; }

  function openDecl() {
    var cur = (mission('decl').value || {}).hours || 0, pick = [20, 30, 50, 80, 100, 150];
    var s = open('<h3>15日間の目標時間</h3><p class="cm-sp">1日に数えるのは12時間まで（15日で180時間まで）。少し背のびするくらいがおすすめ。</p>' +
      '<div class="cm-pick">' + pick.map(function (h) { return '<button type="button" data-h="' + h + '" aria-pressed="' + (cur === h) + '"><span><b>' + h + '</b><small>時間</small></span></button>'; }).join('') + '</div>' +
      '<div class="t-field"><label for="cmHours">自分で入れる（10〜180時間）</label><input class="t-input" id="cmHours" type="number" inputmode="numeric" min="10" max="180" value="' + (cur || '') + '" placeholder="例：60"></div>' +
      '<p class="cm-sp" id="cmPer"></p><button class="t-btn go cm-full" type="button" id="cmOk">この時間で宣言する</button><button class="t-btn ghost cm-full" type="button" data-close>やめる</button>');
    var inp = s.querySelector('#cmHours'), ok = s.querySelector('#cmOk');
    var upd = function () { var h = +inp.value; ok.disabled = !(h >= 10 && h <= 180); s.querySelector('#cmPer').textContent = ok.disabled ? '' : '1日あたり 約' + (Math.round(h / 15 * 10) / 10) + '時間'; s.querySelectorAll('[data-h]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.h === h)); }); };
    s.querySelectorAll('[data-h]').forEach(function (b) { b.onclick = function () { inp.value = b.dataset.h; upd(); }; });
    inp.oninput = upd; upd();
    ok.onclick = function () { send('decl', { hours: +inp.value }, ok); };
  }
  function openText(id) {
    var v = mission(id).value || {};
    var conf = id === 'insta' ? { h: 'ストーリーに載せたら報告', p: 'あなたの Instagram の名前（@ のあと）を入れてください。運営がメンションを確かめます。条件に合わない時・確かめられなかった時は、取り消します。', label: 'Instagram の名前', ph: '例：mikan_study', max: 30, btn: '報告する', key: 'ig' }
      : id === 'task' ? { h: '年内にやり切る課題', p: '12/31 までにやり切る物を1つ。具体的に書くほど、やり切れます。', label: 'やり切る課題', ph: '例：数学の問題集 3章まで', max: 60, btn: 'この課題でいく', key: 'plan' }
      : { h: '合宿の感想', p: '15日間でできたこと・続けられた理由・来年の自分へ、など。20字から。', label: '感想', ph: '例：毎日自習室に入ったら、家でも集中できるようになった', max: 400, btn: '送る', key: 'text', area: true };
    var s = open('<h3>' + conf.h + '</h3><p class="cm-sp">' + conf.p + '</p><div class="t-field"><label for="cmTx">' + conf.label + '</label>' +
      (conf.area ? '<textarea class="t-input" id="cmTx" maxlength="' + conf.max + '" placeholder="' + conf.ph + '">' + esc(v.text || '') + '</textarea>' : '<input class="t-input" id="cmTx" maxlength="' + conf.max + '" autocomplete="off" placeholder="' + conf.ph + '" value="' + esc(v[conf.key] || '') + '">') + '</div>' +
      (id === 'insta' ? '<label class="cm-ok"><input type="checkbox" id="cmPub"><span>公開のアカウント（鍵なし）で載せて、24時間消さない</span></label>' : '') +
      (id === 'review' ? '<label class="cm-ok"><input type="checkbox" id="cmPub"' + (v.ok ? ' checked' : '') + '><span>ペンネームで、家勉部の紹介に使ってもよい</span></label>' : '') +
      '<button class="t-btn go cm-full" type="button" id="cmOk">' + conf.btn + '</button><button class="t-btn ghost cm-full" type="button" data-close>やめる</button>');
    var t = s.querySelector('#cmTx'), ok = s.querySelector('#cmOk');
    var upd = function () { var x = t.value.trim(); ok.disabled = id === 'insta' ? !/^@?[A-Za-z0-9._]{1,30}$/.test(x) || !s.querySelector('#cmPub').checked : id === 'review' ? Array.from(x).length < 20 : !x; };
    t.oninput = upd; if (id === 'insta') s.querySelector('#cmPub').onchange = upd; upd();
    ok.onclick = function () { var body = {}; body[conf.key] = t.value.trim(); if (id === 'review') body.ok = s.querySelector('#cmPub').checked; send(id, body, ok); };
  }
  function mission(id) { return (c0().me.missions || []).filter(function (x) { return x.id === id; })[0] || {}; }

  function inviteText(c) {   // c … 合宿の画面が開く前（machi.js）は、紹介コードを渡してもらう
    var code = typeof c === 'string' ? c : c0().me.invite || '';
    return { text: '冬休み、いっしょに勉強しよう！ 家勉部の「全国対抗！冬休み追い込み合宿」（無料・12/23〜1/6）。' + (code ? '申し込む時に、紹介コード ' + code + ' を入れてね' : ''), url: location.origin + '/app/ippan/camp/' + (code ? '?ref=' + code : '') };   // 紹介の入口（LINE で送ると、合宿の絵と題が出る）
  }
  function invite(c) {
    var t = inviteText(c);
    if (navigator.share) return navigator.share({ text: t.text, url: t.url }).catch(function () {});
    if (window.Juku && Juku.on) return Juku.out('https://line.me/R/share?text=' + encodeURIComponent(t.text + '\n' + t.url));   // ポータルの中（iframe）では、LINE の画面は開けない
    location.href = 'https://line.me/R/share?text=' + encodeURIComponent(t.text + '\n' + t.url);
  }
  function copy() {
    var code = c0().me.invite || '';
    (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(function () { B().toast('紹介コード ' + code + ' をコピーしました'); }, function () { B().toast('紹介コードは ' + code + ' です'); });
  }

  /* 運営だけ：Instagram の報告を確かめる */
  function openChecks(list) {
    var b = B();
    var go = list ? Promise.resolve({ checks: list }) : b.PV ? Promise.resolve({ checks: [{ code: 'W12345', pen: 'みかん', lv: 11, ig: 'mikan_study', status: 'check', at: new Date().toISOString() }] }) : b.api('camp_checks');
    go.then(function (d) {
      var rows = d.checks || [];
      var s = open('<h3>Instagram の報告</h3><p class="cm-sp">@' + IG + ' のメンションのお知らせと見比べて、見つからない人は「取り消す」。ストーリーは24時間で消えるので、毎日見てください。</p>' +
        (rows.length ? '<ul class="cm-chk">' + rows.map(function (r) {
          return '<li><div><b>@' + esc(r.ig) + '</b><small>' + esc(r.pen) + '・' + esc(b.lvName ? b.lvName(r.lv) : '') + '・' + esc(r.code) + '</small></div>' +
            (r.status === 'check' ? '<span class="cm-2"><button class="t-btn cm-b" type="button" data-j="ok" data-code="' + esc(r.code) + '">確かめた</button><button class="t-btn ghost cm-b" type="button" data-j="ng" data-code="' + esc(r.code) + '">取り消す</button></span>'
              : '<span class="cm-2"><em class="cm-tag ' + r.status + '">' + (r.status === 'ok' ? '確かめた' : '取り消した') + '</em><button class="t-btn ghost cm-b" type="button" data-j="check" data-code="' + esc(r.code) + '">戻す</button></span>') + '</li>';
        }).join('') + '</ul>' : '<p class="c-empty">まだ報告はありません</p>') + '<button class="t-btn ghost cm-full" type="button" data-close>閉じる</button>');
      s.querySelectorAll('[data-j]').forEach(function (x) {
        x.onclick = function () {
          if (b.PV) return b.toast('見本では変わりません');
          x.disabled = true;
          b.api('camp_judge', { code: x.dataset.code, mission: 'insta', status: x.dataset.j }).then(function (d) { openChecks(d.checks); }).catch(function () { x.disabled = false; b.toast('うまく送れませんでした'); });
        };
      });
    }).catch(function () { b.toast('読みこめませんでした'); });
  }


  /* ---------- ランキングの人の詳細（個人のランキングで名前を押す） ---------- */
  function pvPerson(k) {   // 見本の中身
    var c = c0(), me = c.me, r = c.top.concat(c.near).filter(function (x) { return x.k === k; })[0] || {};
    if (k === 'pvme') return { k: k, pen: me.pen, lv: me.lv, r: me.rank, n: c.n, crowns: me.crowns, study: me.study, bonus: me.bonus, min: me.total, mins: me.mins, today: c.today, start: c.start, stamps: me.stamps, streak: me.streak, best: me.best, words: 45, medals: me.medals };
    var seed = (r.r || 3) * 7, w = [], days = Math.max(c.today, 0) + 1, bonus = 60 + (r.r || 1) % 3 * 10, study = Math.min(Math.max(0, (r.crowns || 0) - bonus), days * 38);
    for (var i = 0; i < 15; i++) { seed = (seed * 9301 + 49297) % 233280; w.push(i < days ? .25 + seed / 233280 * 1.2 : 0); }
    var ws = w.reduce(function (a, b) { return a + b; }, 0) || 1;
    var mins = w.map(function (x) { return Math.min(720, Math.round(study * 6 * x / ws)); }), tot = mins.reduce(function (a, b) { return a + b; }, 0);
    return { k: k, pen: r.pen, lv: r.lv, r: r.r, n: c.n, crowns: Math.floor(tot / 6) + bonus, study: Math.floor(tot / 6), bonus: bonus, min: tot, mins: mins, today: c.today, start: c.start,
      stamps: Math.max(c.today, 0) + 1, streak: Math.max(c.today, 0) + 1, best: Math.max(c.today, 0) + 1, words: 320 - (r.r || 1) * 11, medals: ['m_first', 'm_decl', 'm_h3', 'h15', 'h30', 's3'] };
  }
  function hm(min) { min = Math.max(0, Math.round(min || 0)); return Math.floor(min / 60) + ':' + ('0' + min % 60).slice(-2); }
  function openPerson(k) {
    var b = B(), go = b.PV ? Promise.resolve({ person: pvPerson(k) }) : b.api('camp_person', { k: k });
    var s = open('<div class="cm-pp"><div class="ip-skel"></div><div class="ip-skel"></div></div>');
    go.then(function (d) {
      var p = d.person; if (!p) throw new Error('none');
      var max = Math.max(180, Math.max.apply(null, p.mins)), t = Math.min(Math.max(p.today, 0), 14), pick = p.today < 0 ? 0 : t;
      var bars = p.mins.map(function (m, i) {
        var dd = new Date(Date.parse(p.start) + i * 86400e3 + 9 * 3600e3), lab = (dd.getUTCMonth() + 1) + '/' + dd.getUTCDate(), fut = i > p.today;
        return '<button type="button" class="' + (fut ? 'fut' : '') + (i === pick ? ' on' : '') + '" data-i="' + i + '" aria-label="' + lab + ' ' + (fut ? 'まだ' : hm(m)) + '"' + (fut ? ' disabled' : '') + '>' +
          '<span class="bar"><i style="height:' + (fut || !m ? 0 : Math.max(4, m / max * 100)).toFixed(1) + '%"></i></span><span class="d">' + dd.getUTCDate() + '</span></button>';
      }).join('');
      var md = (p.medals || []).map(function (id) { return medalHtml(id, true); }).join('');
      s.innerHTML = '<div class="t-grab"></div>' +
        Dan.card(p, b.lvName ? b.lvName(p.lv) : '') +
        '<dl class="cm-ps"><div><dt>勉強した時間</dt><dd>' + hrs(p.min) + '<small>時間</small></dd></div><div><dt>連続記録</dt><dd>' + (p.best || 0) + '<small>日</small></dd></div><div><dt>覚えた英単語</dt><dd>' + comma(p.words) + '<small>語</small></dd></div></dl>' +
        '<div class="cm-chart"><div class="cm-ch-h"><span>日ごとの自習</span><b id="cmDay"></b></div><div class="cm-bars" role="group" aria-label="日ごとの自習の時間">' + bars + '</div></div>' +
        '<div class="cm-pm"><div class="cm-ch-h"><span>集めたメダル</span><b>' + (p.medals || []).length + '<small>個</small></b></div>' + (md ? '<div class="cm-pmd">' + md + '</div>' : '<p class="cm-sp">まだメダルはありません</p>') + '</div>' +
        '<button class="t-btn ghost cm-full" type="button" data-close>閉じる</button>';
      s.querySelector('[data-close]').onclick = close;
      var show = function (i) {
        var dd = new Date(Date.parse(p.start) + i * 86400e3 + 9 * 3600e3);
        s.querySelector('#cmDay').innerHTML = (dd.getUTCMonth() + 1) + '/' + dd.getUTCDate() + '（' + DOW[dd.getUTCDay()] + '） <strong>' + hm(p.mins[i]) + '</strong>';
        s.querySelectorAll('.cm-bars button').forEach(function (x) { x.classList.toggle('on', +x.dataset.i === i); });
      };
      s.querySelectorAll('.cm-bars button:not([disabled])').forEach(function (x) { x.onclick = function () { show(+x.dataset.i); }; });
      show(pick);
    }).catch(function () { s.innerHTML = '<div class="t-grab"></div><p class="c-empty">うまく読みこめませんでした</p><button class="t-btn ghost cm-full" type="button" data-close>閉じる</button>'; s.querySelector('[data-close]').onclick = close; });
  }

  /* ---------- シェアする画像（1080×1920） ---------- */
  var imgs = {};
  function img(src) {
    if (!imgs[src]) imgs[src] = new Promise(function (ok, ng) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = ng; i.src = src; });
    return imgs[src];
  }
  function cssv(n) { return getComputedStyle(document.body).getPropertyValue(n).trim(); }
  function bestMedal(have) {   // いちばん「すごい」メダル（時間 → 連続 → 目標 → ミッションの順）
    var rank = ['h200', 'h150', 'h100', 's15', 'h50', 'goal', 's7', 'h30', 'h15', 's3'];
    for (var i = 0; i < rank.length; i++) if (have.indexOf(rank[i]) >= 0) return rank[i];
    return have[have.length - 1];
  }
  function draw(cv, id) {
    var c = c0(), me = c.me, b = B();
    var C = { brand: cssv('--brand'), brand2: cssv('--brand2'), on: cssv('--on-brand'), on2: cssv('--on-brand2'), gold: cssv('--yellow'), onGold: cssv('--on-yellow'), wood: cssv('--wood'), e: cssv('--east'), w: cssv('--west') };
    var F = { disp: '"Zen Maru Gothic", "Hiragino Maru Gothic ProN", sans-serif', num: cssv('--f-num') || 'Inter, sans-serif', ja: '"Zen Kaku Gothic New", "Hiragino Sans", sans-serif' };
    var fonts = document.fonts ? Promise.all(['900 120px "Zen Maru Gothic"', '700 40px "Zen Maru Gothic"', '700 40px "Zen Kaku Gothic New"', '800 80px Inter'].map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
    var art = artOf(id);
    return Promise.all([img(IMG.logo), img(IMG.medal), fonts, art ? img(art).catch(function () { return null; }) : null]).then(function (r) {
      var logo = r[0], medal = r[1], pic = r[3], x = cv.getContext('2d'), W = 1080, H = 1920, CX = W / 2, m = MD[id] || ['', '', ''];
      cv.width = W; cv.height = H;
      // 地：夜空の紺。メダルのまわりだけ少し明るく、細い金の輪を重ねる（賞状の地紋のように）
      x.fillStyle = C.brand; x.fillRect(0, 0, W, H);
      var MY = 640, g = x.createRadialGradient(CX, MY, 0, CX, MY, 620); g.addColorStop(0, C.brand2); g.addColorStop(1, C.brand);
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.strokeStyle = C.gold; x.lineWidth = 2;
      [250, 310, 370].forEach(function (rr, i) { x.globalAlpha = .14 - i * .035; x.beginPath(); x.arc(CX, MY, rr, 0, 7); x.stroke(); });
      x.globalAlpha = 1;
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      // 上：ロゴ（上の 220px は Instagram の名前が重なるので空ける）・合宿の名前を細い線ではさむ
      var lw = 200, lh = lw * logo.height / logo.width; x.drawImage(logo, CX - lw / 2, 236, lw, lh);
      x.fillStyle = C.gold; x.font = '800 24px ' + F.num; var tw = spaced(x, 'WINTER CAMP 2026', CX, 236 + lh + 52, 9);
      x.fillRect(CX - tw / 2 - 80, 236 + lh + 43, 56, 2); x.fillRect(CX + tw / 2 + 24, 236 + lh + 43, 56, 2);
      // メダル（あかし）。円の中心（絵の 49.2%・44.5%）に、数字と単位のかたまりの中心を合わせる
      var ms = 380, MX = CX;
      if (pic) {   // 達成の絵があれば、まん中は絵。メダルは右下に小さく重ねる
        var as = 480; x.save(); x.shadowColor = 'rgba(214, 224, 240, .32)'; x.shadowBlur = 3;   // 紺の地で濃い灰がとけないよう、ふちを薄く明るく（--ou-rim と同じ考え）
        x.drawImage(pic, CX - as / 2, 408, as, as); x.restore();   // 408〜888（題の線と見出しの間）。絵は 1024 の正方形で、まわりに余白がある前提
        ms = 170; MX = CX + 165; MY = 790;
      }
      x.drawImage(medal, MX - ms * .492, MY - ms * .445, ms, ms);
      var inner = ms * .2 * 2 * .8, big = m[1], small = m[2], isNum = /^\d+$/.test(big);
      var bf = (isNum ? 108 : 76) * ms / 380; x.font = '800 ' + bf + 'px ' + F.num;
      while (x.measureText(big).width > inner && bf > 20) { bf -= 4; x.font = '800 ' + bf + 'px ' + F.num; }
      var bm = x.measureText(big), bh = bm.actualBoundingBoxAscent + bm.actualBoundingBoxDescent;
      var sf = '800 ' + Math.round(22 * ms / 380) + 'px ' + (/^[A-Z]+$/.test(small) ? F.num : F.disp); x.font = sf; var sm = x.measureText(small), sh = small ? sm.actualBoundingBoxAscent + sm.actualBoundingBoxDescent : 0, gap = small ? 10 * ms / 380 : 0;
      var top = MY - (bh + gap + sh) / 2;
      x.fillStyle = C.onGold; x.font = '800 ' + bf + 'px ' + F.num; x.fillText(big, MX, top + bm.actualBoundingBoxAscent);
      if (small) { x.font = sf; x.globalAlpha = .78; x.fillText(small, MX, top + bh + gap + sm.actualBoundingBoxAscent); x.globalAlpha = 1; }
      // 見出し：何を達成したか（前の一言 → 大きな言葉 → 後ろの一言）
      var hd = headline(id, me);
      x.fillStyle = C.gold; x.font = '700 40px ' + F.disp; x.fillText(hd.lead, CX, 936);
      var hf = 168; x.font = '900 ' + hf + 'px ' + F.disp;
      while (x.measureText(hd.hero).width > 940) { hf -= 6; x.font = '900 ' + hf + 'px ' + F.disp; }
      x.fillStyle = C.on; x.fillText(hd.hero, CX, 1112);
      var tf = 50; x.font = '700 ' + tf + 'px ' + F.disp; while (x.measureText(hd.tail).width > 940) { tf -= 2; x.font = '700 ' + tf + 'px ' + F.disp; }
      x.fillText(hd.tail, CX, 1196);
      x.fillStyle = C.gold; x.fillRect(CX - 40, 1240, 80, 3);
      // ペンネームと学年（2つで1つのかたまりとして、まん中に）
      var pen = Array.from(me.pen || '').slice(0, 12).join(''), lv = b.lvName ? b.lvName(me.lv) : '';
      var pf = 56; x.font = '900 ' + pf + 'px ' + F.disp; while (x.measureText(pen).width > 640) { pf -= 4; x.font = '900 ' + pf + 'px ' + F.disp; }
      var pw = x.measureText(pen).width; x.font = '700 30px ' + F.ja; var lvw = lv ? x.measureText(lv).width + 40 : 0, all = pw + (lv ? 20 + lvw : 0), sx = CX - all / 2;
      x.textAlign = 'left'; x.fillStyle = C.on; x.font = '900 ' + pf + 'px ' + F.disp; x.fillText(pen, sx, 1352);
      if (lv) { round(x, sx + pw + 20, 1307, lvw, 52, 26); x.fillStyle = C.gold; x.fill(); x.fillStyle = C.onGold; x.font = '700 30px ' + F.ja; x.textAlign = 'center'; x.fillText(lv, sx + pw + 20 + lvw / 2, 1343); }
      // 3つの数字（箱にせず、細い縦線で区切る）
      var cols = [['王冠', comma(me.crowns), '個'], ['勉強した時間', hrs(me.total), '時間'], ['連続記録', String(me.best || 0), '日']], cw = 320;
      x.fillStyle = C.on; x.globalAlpha = .18; x.fillRect(CX - cw / 2, 1420, 2, 150); x.fillRect(CX + cw / 2, 1420, 2, 150); x.globalAlpha = 1;
      cols.forEach(function (k, j) {
        var cx = CX + (j - 1) * cw;
        x.textAlign = 'center'; x.fillStyle = C.on2; x.font = '700 28px ' + F.ja; x.fillText(k[0], cx, 1456);
        x.font = '800 76px ' + F.num; var nw = x.measureText(k[1]).width; x.font = '700 28px ' + F.ja; var uw = x.measureText(k[2]).width;
        var tx = cx - (nw + 8 + uw) / 2; x.textAlign = 'left';
        x.fillStyle = j === 0 ? C.gold : C.on; x.font = '800 76px ' + F.num; x.fillText(k[1], tx, 1550);
        x.fillStyle = C.on2; x.font = '700 28px ' + F.ja; x.fillText(k[2], tx + nw + 8, 1550);
      });
      // 下：合宿の名前とメンション先
      x.textAlign = 'center'; x.fillStyle = C.on2; x.font = '700 28px ' + F.ja; x.fillText('全国対抗！冬休み追い込み合宿 ・ メダル ' + me.medals.length + '個', CX, 1640);
      x.fillStyle = C.gold; x.font = '800 28px ' + F.num; x.fillText('@' + IG, CX, 1690);
      return cv;
    });
  }
  function spaced(x, t, cx, y, sp) { var w = 0, ch = Array.from(t); ch.forEach(function (c) { w += x.measureText(c).width + sp; }); w -= sp; var px = cx - w / 2; x.textAlign = 'left'; ch.forEach(function (c) { x.fillText(c, px, y); px += x.measureText(c).width + sp; }); x.textAlign = 'center'; return w; }
  function round(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

  var shareId = null, blob = null;
  function openShare(id) {
    var me = c0().me, have = me.medals || [];
    if (!have.length) return B().toast('メダルを1つ取ると、画像をつくれます');
    shareId = id && have.indexOf(id) >= 0 ? id : bestMedal(have);
    var s = open('<h3 class="cm-ct">メダルの画像</h3><div class="cm-prev"><img id="cmImg" alt="メダルの画像"><span class="cm-load" id="cmLoad">つくっています…</span></div>' +
      '<div class="cm-pickmd" role="group" aria-label="のせるメダル">' + have.map(function (m) { return '<button type="button" data-pm="' + m + '" aria-pressed="' + (m === shareId) + '">' + medalHtml(m, true) + '</button>'; }).join('') + '</div>' +
      '<button class="t-btn go cm-full" type="button" id="cmSave">' + SHARE + '保存・シェアする</button>' +
      '<ul class="cm-notes"><li><span>ストーリーでは <b class="t-nw">@' + IG + '</b> をメンション</span></li><li><span>保存できない時は、画像を長押し</span></li><li><span>本名と合宿番号は、画像に出ません</span></li></ul>' +
      '<button class="t-btn ghost cm-full" type="button" data-close>閉じる</button>');
    var paintImg = function () {
      var cv = document.createElement('canvas'), im = s.querySelector('#cmImg'); s.querySelector('#cmLoad').hidden = false;
      draw(cv, shareId).then(function () {
        cv.toBlob(function (bl) { blob = bl; if (im.src) URL.revokeObjectURL(im.src); im.src = URL.createObjectURL(bl); s.querySelector('#cmLoad').hidden = true; }, 'image/png');
      }).catch(function () { s.querySelector('#cmLoad').textContent = 'うまくつくれませんでした'; });
    };
    s.querySelectorAll('[data-pm]').forEach(function (x) { x.onclick = function () { shareId = x.dataset.pm; s.querySelectorAll('[data-pm]').forEach(function (y) { y.setAttribute('aria-pressed', String(y === x)); }); paintImg(); }; });
    s.querySelector('#cmSave').onclick = function () {
      if (!blob) return;
      var name = 'iebenbu-medal-' + shareId + '.png', file = window.File ? new File([blob], name, { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).catch(function () {});
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
      B().toast('画像を保存しました（保存できない時は、画像を長押し）');
    };
    paintImg();
    var sel = s.querySelector('[data-pm][aria-pressed="true"]'); if (sel) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  /* 押した時 */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-cm], [data-cmmd], [data-cmp]'); if (!t || !c0() || !c0().me) return;
    if (t.dataset.cmmd) return openShare(t.dataset.cmmd);
    if (t.dataset.cmp) return openPerson(t.dataset.cmp);
    var k = t.dataset.cm;
    if (k === 'decl') openDecl();
    else if (k === 'invite') invite();
    else if (k === 'copy') copy();
    else if (k === 'share') openShare();
    else if (k === 'insta' || k === 'task' || k === 'review') openText(k);
    else if (k === 'taskdone') send('task', { done: true }, t);
    else if (k === 'checks') openChecks();
    else if (k === 'fin') { finOpen = !finOpen; B().paint(true); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  /* 紹介のリンク（?ref=）から来た時は、申込のフォームに入れるため覚えておく */
  var REF_K = 'ip_camp_ref';
  try { var q = new URLSearchParams(location.search).get('ref'); if (q && /^[A-Za-z2-9]{6}$/.test(q)) localStorage.setItem(REF_K, q.toUpperCase()); } catch (e) {}
  function ref() { try { return localStorage.getItem(REF_K) || ''; } catch (e) { return ''; } }

  /* 見本（?pv=camp）の中身：ミッションの状態を足す */
  function pv(c, params) {
    var t = c.today, me = c.me, mins = me.mins, tot = me.total;
    var marks = { decl: t >= 0 ? { hours: 60 } : null, insta: t >= 5 ? { ig: 'mikan_study' } : null, task: t >= 6 ? { plan: '数学の問題集 3章まで' } : null };
    if (params && params.get('zero')) marks = {};
    var day = { first: -1, decl: -1, invite: -1, words: 1, h3: 2, insta: 3, week: 4, task: 5, nye: 8, half: 10, last3: 12, review: 13 };
    var sum = function (i, j) { return mins.slice(i, j + 1).reduce(function (a, b) { return a + b; }, 0); };
    me.invite = 'K7M2QX'; me.refs = params && params.get('zero') ? 0 : 2; me.tester = params && params.get('tester') ? true : undefined;
    me.missions = ORDER.map(function (id) {
      var s = { id: id, day: day[id], state: 'open' };
      if (id === 'week') s.until = 6; if (id === 'nye') s.until = 9; if (id === 'last3') s.until = 14;
      if (t < s.day) { s.state = 'lock'; return s; }
      var d = false;
      if (id === 'first') { s.cur = Math.min(tot, 30); s.need = 30; d = tot >= 30; }
      if (id === 'h3') { s.cur = Math.min(Math.max.apply(null, mins), 180); s.need = 180; d = s.cur >= 180; }
      if (id === 'week') { s.cur = Math.min(sum(0, 6), 900); s.need = 900; d = s.cur >= 900; }
      if (id === 'nye') { s.cur = (mins[8] >= 30) + (mins[9] >= 30); s.need = 2; d = s.cur >= 2; }
      if (id === 'last3') { s.cur = [12, 13, 14].filter(function (i) { return mins[i] >= 30; }).length; s.need = 3; d = s.cur >= 3; }
      if (id === 'half') { if (marks.decl) { s.need = 1800; s.cur = Math.min(tot, 1800); d = tot >= 1800; } else s.noGoal = true; }
      if (id === 'invite') { s.cur = me.refs; s.need = 1; d = me.refs >= 1; }
      if (id === 'words') { s.cur = Math.min(t * 9, 50); s.need = 50; d = s.cur >= 50; }
      if (marks[id]) { s.value = marks[id]; d = id !== 'task'; if (id === 'task') s.state = 'wip'; }
      if (id === 'insta' && marks.insta) s.state = 'check';
      else if (d) s.state = 'done';
      if (s.state === 'open' && s.until != null && t > s.until) s.state = 'miss';
      return s;
    });
    var got = me.missions.filter(done);
    me.bonus = got.reduce(function (a, s) { return a + (s.id === 'invite' ? 10 * me.refs : 10); }, 0);
    me.study = Math.floor(tot / 6); me.crowns = me.study + me.bonus;
    me.medals = got.map(function (s) { return 'm_' + s.id; }).concat(['h15', 'h30', 'h50'].filter(function (h) { return tot >= +h.slice(1) * 60; })).concat(me.best >= 3 ? ['s3'] : []);
    c.medals = ORDER.map(function (id) { return { id: 'm_' + id }; }).concat(['goal', 'h15', 'h30', 'h50', 'h100', 'h150', 'h200', 's3', 's7', 's15'].map(function (id) { return { id: id }; }));
    c.mission = { bonus: 10, refMax: 5, words: 50 };
    c.near.forEach(function (r, i) { r.crowns = c.me.crowns + [3, 0, -2][i]; });   // となりの人は、自分の王冠（ミッションの分も足した数）のすぐ上と下
    c.top.concat(c.near).forEach(function (r, i) { r.k = r.me ? 'pvme' : 'pv' + i; });
    return c;
  }

  window.CampM = { invite: invite, brief: brief, thanks: IMG.thanks, person: openPerson, missions: missions, medals: medals, pv: pv, ref: ref, share: openShare, draw: draw, MD: MD };
})();
