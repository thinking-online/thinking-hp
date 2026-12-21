/*
 * 冬休み合宿の計画ツール（家勉部 /app/ippan/ の中）。2026/12/21 作。
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21 計画ツール）、見た目は docs/DESIGN.md の 7.、置き場所は docs/IEBENBU.md の「冬休み合宿」。
 *
 * 流れ：目標の時間（30・50・100・150時間・自分で）→ 休む日 → 教科の割り振り（多め・少なめ）と教材 → 15日間の予定を自動で作る
 *      → 1日ずつ直せる。合宿の画面の「今日の計画」（今日やること・やった印）と、輪の目標（今日の計画の時間）につながる。
 * 画面：s-plan（作る・3つの問い。はじめのアンケートと同じ形）と s-planv（15日間の計画）。合宿の画面には section() を差しこむ。
 * サーバー：受け口 ippan.mjs の plan_save・plan_done（netlify/lib/camp-plan.mjs）。計画は camp.plan に入って届く。
 * 印刷（きれいな1枚のPDF・カレンダーの形）は300円。お金の処理はまだ作らない（「準備中」の鍵だけ）。
 * 1/7 からは本入部していない人は鍵（消さない・見える・直せない）。サーバーが locked を返す。
 * index.html とのつなぎ：IPPlan.init({ api, go, toast, st, PV, params, showTab }) を呼んでもらう。部品は thinking-ui.css、この画面だけの形は .pl-（plan.css）。
 */
(function () {
  'use strict';
  var IP = null;
  var START = Date.parse('2026-12-23T00:00:00+09:00'), END = Date.parse('2027-01-07T00:00:00+09:00'), DAYS = 15, CAP = 720, DAYMAX = 1440;   // CAP … 自習室で1日に数える上限（12時間）。DAYMAX … 計画に置ける上限（24時間）
  var DOW = ['日', '月', '火', '水', '木', '金', '土'];
  // 教科（受け口の SUBJ と同じ）。色は教科の色（--s-en など）
  var SUBJ = [
    { k: 'en', n: '英語', ex: '例：ターゲット1900・長文の問題集' },
    { k: 'ma', n: '数学', ex: '例：青チャート・学校の問題集' },
    { k: 'ja', n: '国語', ex: '例：古文単語・現代文の問題集' },
    { k: 'sc', n: '理科', ex: '例：セミナー物理・リードα' },
    { k: 'so', n: '社会', ex: '例：一問一答・教科書' },
    { k: 'ot', n: 'その他', ex: '例：情報・小論文・英検' }
  ];
  var SN = {}; SUBJ.forEach(function (s) { SN[s.k] = s; });
  var GOALS = [[30, '毎日の習慣に'], [50, 'しっかり続ける'], [100, '本気で追い込む'], [150, '限界に挑む']];
  var LEVEL = ['', 'ちょっと', '少なめ', 'ふつう', '多め', 'いちばん'];
  var FACE = { calm: '/app/img/aad78bcbbc.webp', cheer: '/app/img/8b62c44ecf.webp', smile: '/app/img/0ec1a7d67f.webp' };
  var LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';
  var CK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12.5l4 4L18 8"/></svg>';
  var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  function $(id) { return document.getElementById(id); }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function jt(min) {   // 6時間40分・45分・2時間
    min = Math.max(0, Math.round(min)); var h = Math.floor(min / 60), m = min % 60;
    return h ? h + '時間' + (m ? m + '分' : '') : m + '分';
  }
  function hm(min) { return Math.floor(min / 60) + ':' + ('0' + min % 60).slice(-2); }
  function jtH(min) { var h = Math.floor(min / 60), m = Math.round(min % 60); return '<b>' + (h || m ? (h ? h : m) : 0) + '</b><small>' + (h ? '時間' : '分') + '</small>' + (h && m ? '<b>' + m + '</b><small>分</small>' : ''); }
  function meter(n) { return '<span class="pl-meter" aria-hidden="true">' + [1, 2, 3, 4].map(function (k) { return '<i' + (k <= n ? ' class="on"' : '') + '></i>'; }).join('') + '</span>'; }
  function dayAt(i) { var d = new Date(START + i * 86400e3 + 9 * 3600e3); return { m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: DOW[d.getUTCDay()], wd: d.getUTCDay() }; }
  function dayName(i) { var x = dayAt(i); return x.m + '/' + x.d + '（' + x.w + '）'; }
  function todayIndex() {
    var c = IP.st.camp;
    if (c && typeof c.today === 'number') return c.today;
    var d = Math.floor((Date.now() - START) / 86400e3); return d < 0 ? -1 : Math.min(d, DAYS);
  }
  // 1日の時間が多すぎないかの声かけ（作るのは止めない。24時間をこえる時だけ止める。塾長 2026/12/21：たまに無理な計画を立てる生徒がいるため）
  function heavy(min) { return min > DAYMAX ? 4 : min >= 960 ? 3 : min > 840 ? 2 : min > CAP ? 1 : 0; }
  var HEAVY = ['',
    '1日12時間をこえています。<b>大丈夫？</b> 自習室で数えるのは、1日12時間までです',
    '1日14時間は、<b>かなりきびしい</b>と思います。寝る時間とごはんの時間は、ちゃんと残せていますか？',
    '1日16時間をこえると、<b>体をこわします</b>。休みを減らすか、目標の時間を下げるのがおすすめです',
    '1日は24時間です。休みを減らすか、目標の時間を下げてください'];
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function dayMin(day) { return sum((day || []).map(function (x) { return x.m; })); }
  function plan() { var c = IP.st.camp; return c && c.plan ? c.plan : null; }
  function isLocked() {   // 鍵はサーバーが決める（1/7 から・本入部した人は外れる）。計画が無い時だけ日付で
    var p = plan(); if (IP.params.get('lock')) return true;
    return p ? !!p.locked : Date.now() >= END;
  }
  function actual(i) { var c = IP.st.camp; return c && c.me && c.me.mins ? c.me.mins[i] || 0 : 0; }

  /* ---------- 予定を作る（目標・休む日・教科の重み → 15日分） ---------- */
  function gen(P) {
    var on = []; for (var i = 0; i < DAYS; i++) if (P.off.indexOf(i) < 0) on.push(i);
    var n = on.length, total = P.goal * 60, days = []; for (var d = 0; d < DAYS; d++) days.push([]);
    if (!n) return days;
    var base = Math.floor(total / n / 15) * 15, extra = Math.round((total - base * n) / 15);
    var subj = P.subj.filter(function (s) { return s.w > 0; }), W = sum(subj.map(function (s) { return s.w; }));
    if (!W) return days;
    var avg = total / n;
    var per = subj.map(function (s, k) { var sh = avg * s.w / W; return { k: s.k, w: s.w, p: sh >= 30 ? 1 : Math.min(n, Math.ceil(30 / sh)), o: k }; });
    on.forEach(function (di, j) {
      var T = Math.min(DAYMAX, base + (Math.floor((j + 1) * extra / n) > Math.floor(j * extra / n) ? 15 : 0));
      var here = per.filter(function (s) { return s.p === 1 || (j + s.o) % s.p === 0; });
      if (!here.length) here = [per[j % per.length]];
      var ww = sum(here.map(function (s) { return s.w * s.p; })), slots = T / 15;
      var raw = here.map(function (s) { return slots * s.w * s.p / ww; });
      var got = raw.map(function (r) { return Math.max(1, Math.floor(r)); });
      var left = slots - sum(got);
      var order = raw.map(function (r, k) { return k; }).sort(function (a, b) { return (raw[b] - Math.floor(raw[b])) - (raw[a] - Math.floor(raw[a])); });
      for (var q = 0; left > 0; q++, left--) got[order[q % order.length]]++;
      for (var r = 0; left < 0 && r < 99; r++) { var mx = got.indexOf(Math.max.apply(null, got)); if (got[mx] > 1) { got[mx]--; left++; } else break; }
      days[di] = here.map(function (s, k) { return { k: s.k, m: got[k] * 15 }; }).filter(function (x) { return x.m > 0; });
    });
    return days;
  }
  function defaults() {
    var c = IP.st.camp, lv = (c && c.me && c.me.lv) || (IP.st.me && IP.st.me.level) || 11, jhs = lv <= 9;
    return { goal: 0, off: [], subj: SUBJ.map(function (s) {
      var w = jhs ? { en: 3, ma: 3, ja: 2, sc: 2, so: 2 }[s.k] : { en: 3, ma: 2, ja: 2 }[s.k];
      return { k: s.k, w: w || 0, book: '' };
    }) };
  }

  /* ---------- s-plan：作る（3つの問い） ---------- */
  var D = null, step = 0, custom = false;
  function draft(from) {
    var d = defaults();
    if (from) {
      d.goal = from.goal; d.off = from.off.slice();
      d.subj = SUBJ.map(function (s) { var x = from.subj.filter(function (y) { return y.k === s.k; })[0]; return { k: s.k, w: x ? x.w : 0, book: x ? x.book : '' }; });
    }
    return d;
  }
  function make(at) {
    var p = plan();
    D = draft(p && p.plan); step = at || 0; custom = !!(D.goal && GOALS.every(function (g) { return g[0] !== D.goal; }));
    drawStep(0); IP.go('plan');
  }
  function onDays() { return DAYS - D.off.length; }
  function perDay() { var n = onDays(); return n ? D.goal * 60 / n : 0; }
  function round10(m) { return Math.round(m / 10) * 10; }
  function drawStep(dir) {
    var el = $('plQ'), foot = $('plNext');
    $('plProg').style.width = ((step + 1) / 3 * 100) + '%';
    $('plNo').textContent = step + 1;
    var t = '', hint = '', body = '';
    if (step === 0) {
      t = 'この冬休み、何時間やる？'; hint = '15日間の合計です。12/17 の配信で決めた時間を選ぼう';
      body = '<div class="t-choices pl-goals" role="group" aria-labelledby="plTitle">' + GOALS.map(function (g) {
        var on = !custom && D.goal === g[0];
        return '<button class="t-choice" type="button" data-goal="' + g[0] + '" aria-pressed="' + on + '"><span class="pl-gl"><b>' + g[0] + '</b><small>時間</small></span><span class="pl-gt"><b>' + g[1] + '</b><small>1日 約' + jt(round10(g[0] * 60 / DAYS)) + '</small></span>' + meter(GOALS.indexOf(g) + 1) + '</button>';
      }).join('') +
        '<button class="t-choice" type="button" data-goal="c" aria-pressed="' + custom + '"><span class="pl-gl"><b>?</b><small>時間</small></span><span class="pl-gt"><b>自分で決める</b><small id="plCustomD">5時間ずつ えらべます</small></span><span class="pl-meter"></span></button></div>' +
        '<div class="pl-step" id="plCustom"' + (custom ? '' : ' hidden') + '><button type="button" data-st="-5" aria-label="5時間へらす">−</button><output id="plCustomV">' + jtH((D.goal || 60) * 60) + '</output><button type="button" data-st="5" aria-label="5時間ふやす">＋</button></div>';
      foot.textContent = '次へ'; foot.disabled = !(custom && D.goal);
    } else if (step === 1) {
      t = '勉強しない日は ある？'; hint = '押すと「休み」。ない人は、そのまま次へ';
      var cells = '';
      for (var i = 0; i < DAYS; i++) {
        var a = dayAt(i), off = D.off.indexOf(i) >= 0;
        cells += '<button type="button" data-off="' + i + '" aria-pressed="' + off + '" class="' + (a.wd === 0 ? 'sun' : a.wd === 6 ? 'sat' : '') + '"><b>' + a.m + '/' + a.d + '</b><span>' + (off ? '休み' : a.w) + '</span></button>';
      }
      body = '<div class="pl-cal">' + cells + '</div><div class="pl-sum" id="plSum"></div>';
      foot.textContent = '次へ';
    } else {
      t = 'どの教科を、どのくらい？'; hint = '多くした教科ほど、時間を多く配ります';
      body = '<div class="pl-mix" id="plMix"></div><ul class="pl-subj">' + D.subj.map(function (s) {
        return '<li class="pl-k-' + s.k + (s.w ? '' : ' none') + '" data-k="' + s.k + '"><div class="pl-row"><span class="pl-sn"><i></i><b>' + SN[s.k].n + '</b><small data-h></small></span>' +
          '<span class="pl-w"><button type="button" data-w="-1" aria-label="' + SN[s.k].n + 'を少なく">−</button><span class="pl-dots" aria-hidden="true">' + [1, 2, 3, 4, 5].map(function (n) { return '<i' + (n <= s.w ? ' class="on"' : '') + '></i>'; }).join('') + '</span><button type="button" data-w="1" aria-label="' + SN[s.k].n + 'を多く">＋</button></span></div>' +
          '<div class="pl-book"><label for="plBk-' + s.k + '">使う教材<small>なくてもOK</small></label><input class="t-input" id="plBk-' + s.k + '" maxlength="30" autocomplete="off" placeholder="' + SN[s.k].ex + '" value="' + esc(s.book) + '"></div></li>';
      }).join('') + '</ul>';
      foot.textContent = plan() ? 'この形で作り直す' : '計画を作る';
    }
    $('plTitle').textContent = t; $('plHint').textContent = hint; $('plOpts').innerHTML = body;
    $('plFace').src = step === 2 ? FACE.cheer : FACE.calm;
    if (dir) { el.classList.remove('ip-fwd', 'ip-back'); void el.offsetWidth; el.classList.add(dir > 0 ? 'ip-fwd' : 'ip-back'); }
    bindStep(); check();
    window.scrollTo(0, 0);
  }
  function bindStep() {
    var o = $('plOpts');
    o.querySelectorAll('[data-goal]').forEach(function (b) {
      b.onclick = function () {
        o.querySelectorAll('[data-goal]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        if (b.dataset.goal === 'c') { custom = true; if (!D.goal) D.goal = 60; $('plCustom').hidden = false; $('plCustomV').innerHTML = jtH(D.goal * 60); check(); return; }
        custom = false; $('plCustom').hidden = true; D.goal = +b.dataset.goal; check();
        setTimeout(function () { go(1); }, 260);   // 選んだ印が見えてから次へ（はじめのアンケートと同じ）
      };
    });
    o.querySelectorAll('[data-st]').forEach(function (b) {
      b.onclick = function () { D.goal = Math.max(5, Math.min(180, (D.goal || 60) + +b.dataset.st)); $('plCustomV').innerHTML = jtH(D.goal * 60); check(); };
    });
    o.querySelectorAll('[data-off]').forEach(function (b) {
      b.onclick = function () {
        var i = +b.dataset.off, k = D.off.indexOf(i);
        if (k >= 0) D.off.splice(k, 1); else if (onDays() > 1) D.off.push(i); else return IP.toast('1日は勉強する日を残してください');
        var off = D.off.indexOf(i) >= 0; b.setAttribute('aria-pressed', String(off)); b.querySelector('span').textContent = off ? '休み' : dayAt(i).w; check();
      };
    });
    o.querySelectorAll('.pl-subj li').forEach(function (li) {
      var s = D.subj.filter(function (x) { return x.k === li.dataset.k; })[0];
      li.querySelectorAll('[data-w]').forEach(function (b) {
        b.onclick = function () {
          s.w = Math.max(0, Math.min(5, s.w + +b.dataset.w));
          li.classList.toggle('none', !s.w);
          li.querySelectorAll('.pl-dots i').forEach(function (d, n) { d.classList.toggle('on', n < s.w); });
          check();
        };
      });
      li.querySelector('input').oninput = function () { s.book = this.value; };
    });
  }
  function check() {
    var foot = $('plNext');
    if (step === 0) { if (custom) $('plCustomD').textContent = '1日 約' + jt(round10(D.goal * 60 / DAYS)); foot.disabled = !D.goal; return; }
    if (step === 1) {
      var pd = perDay(), hv = heavy(pd);
      $('plSum').innerHTML = '<div class="pl-sum-h"><span>1日あたり</span><b class="hv' + hv + '">' + jtH(round10(pd)) + '</b></div>' +
        '<div class="pl-gauge hv' + hv + '"><i style="width:' + Math.min(100, pd / 960 * 100).toFixed(1) + '%"></i><u style="left:75%"></u><u style="left:87.5%"></u></div>' +
        '<div class="pl-sum-f"><span>勉強する日 <b>' + onDays() + '日</b>・休み <b>' + D.off.length + '日</b></span><span>目安は12時間まで</span></div>' +
        (hv ? '<p class="hv' + hv + '">' + HEAVY[hv] + '</p>' : '');
      foot.disabled = hv === 4; return;
    }
    var W = sum(D.subj.map(function (s) { return s.w; }));
    $('plMix').innerHTML = W ? D.subj.filter(function (s) { return s.w; }).map(function (s) { return '<i class="pl-k-' + s.k + '" style="flex-grow:' + s.w + '"></i>'; }).join('') : '<span>教科を1つ以上えらんでください</span>';
    $('plOpts').querySelectorAll('.pl-subj li').forEach(function (li) {
      var s = D.subj.filter(function (x) { return x.k === li.dataset.k; })[0];
      li.querySelector('[data-h]').textContent = s.w ? LEVEL[s.w] + '・約' + Math.round(D.goal * s.w / W) + '時間' : 'しない';
      li.querySelector('[data-w="-1"]').disabled = !s.w; li.querySelector('[data-w="1"]').disabled = s.w >= 5;
    });
    foot.disabled = !W;
  }
  function go(d) {
    if (step + d < 0) { if (plan()) view(); else IP.showTab('win'); return; }
    if (step + d > 2) return build();
    step += d; drawStep(d);
  }
  function build() {
    var subj = D.subj.filter(function (s) { return s.w > 0; }).map(function (s) { return { k: s.k, w: s.w, book: s.book.trim().slice(0, 30) }; });
    var p = { v: 1, goal: D.goal, off: D.off.slice().sort(function (a, b) { return a - b; }), subj: subj };
    p.days = gen({ goal: p.goal, off: p.off, subj: subj });
    var b = $('plNext'); b.disabled = true; b.textContent = '作っています…';
    save(p).then(function () { b.disabled = false; view(true); }).catch(function (e) { b.disabled = false; drawStep(0); IP.toast(e.message === 'locked' ? '1/7からは、計画を直せません' : '保存できませんでした。もう一度押してください'); });
  }
  function save(p) {
    var c = IP.st.camp;
    if (IP.PV) { var old = c.plan; c.plan = { plan: p, done: old ? old.done : {}, locked: false }; return Promise.resolve(); }
    return IP.api('plan_save', { plan: p }).then(function (d) { c.plan = d.plan; });
  }

  /* ---------- s-planv：15日間の計画 ---------- */
  function view(fresh) {
    var P = plan(); if (!P) return make();
    var p = P.plan, done = P.done || {}, t = todayIndex(), lock = isLocked();
    var on = p.days.filter(function (d) { return d.length; }).length, perMin = on ? p.goal * 60 / on : 0;
    var tot = {}; p.days.forEach(function (d) { d.forEach(function (x) { tot[x.k] = (tot[x.k] || 0) + x.m; }); });
    var planned = 0, act = 0, upto = Math.min(t, DAYS - 1);
    for (var i = 0; i <= upto; i++) { planned += dayMin(p.days[i]); act += Math.min(actual(i), CAP); }
    var h = '';
    if (lock) h += '<div class="pl-lockbar">' + LOCK + '<div><b>1/7からは、見るだけになります</b>計画と記録は消えずに残っています。本入部すると、また直せるようになります<button class="t-btn sm" type="button" data-honnyubu="1">本入部について</button></div></div>';
    if (heavy(perMin)) h += '<p class="pl-hv hv' + heavy(perMin) + '">' + HEAVY[heavy(perMin)] + '</p>';
    if (fresh) h += '<div class="t-say pl-say"><img class="t-ou t-pop" src="' + FACE.smile + '" alt=""><div class="t-bubble">できた！ 今日やることは、合宿の画面にいつも出ているぞ</div></div>';
    var all = sum(p.subj.map(function (s) { return tot[s.k] || 0; })) || 1, R = 52, C = 2 * Math.PI * R, acc = 0;
    var arcs = p.subj.map(function (s) {
      var len = C * (tot[s.k] || 0) / all, a = '<circle class="pl-k-' + s.k + '" cx="66" cy="66" r="' + R + '" stroke-dasharray="' + Math.max(0, len - 3).toFixed(1) + ' ' + C.toFixed(1) + '" stroke-dashoffset="' + (-acc).toFixed(1) + '"/>';
      acc += len; return a;
    }).join('');
    h += '<div class="pl-hero"><div class="pl-donut"><svg viewBox="0 0 132 132" aria-hidden="true"><circle class="bg" cx="66" cy="66" r="' + R + '"/>' + arcs + '</svg><div><small>目標</small><b>' + p.goal + '</b><small>時間</small></div></div>' +
      '<dl><div><dt>1日あたり</dt><dd>' + jtH(round10(perMin)) + '</dd></div><div><dt>勉強する日</dt><dd><b>' + on + '</b><small>日</small></dd></div><div><dt>休み</dt><dd><b>' + (DAYS - on) + '</b><small>日</small></dd></div></dl></div>';
    h += '<ul class="pl-leg">' + p.subj.map(function (s) { return '<li class="pl-k-' + s.k + '"><i></i><b>' + SN[s.k].n + '</b><span>' + jt(tot[s.k] || 0) + '<em>' + Math.round((tot[s.k] || 0) / all * 100) + '%</em></span>' + (s.book ? '<small>' + esc(s.book) + '</small>' : '') + '</li>'; }).join('') + '</ul>';
    if (t >= 0) {
      var pct = planned ? Math.min(100, act / planned * 100) : 0;
      h += '<div class="pl-prog"><div class="pl-prog-h"><span>' + (t >= DAYS ? '15日間' : '今日まで') + 'の計画 <b>' + jt(planned) + '</b></span><span>自習室 <b>' + jt(act) + '</b></span></div><div class="pl-bar"><i style="width:' + pct.toFixed(0) + '%"></i></div></div>';
    }
    var mini = ''; for (var q = 0; q < DAYS; q++) mini += '<i' + (p.days[q].length ? ' class="pl-k-' + p.days[q].slice().sort(function (a, b) { return b.m - a.m; })[0].k + '"' : '') + '></i>';
    h += '<button class="pl-print" type="button" id="plPrint"><span class="pl-paper" aria-hidden="true"><u></u><span>' + mini + '</span></span><span class="pl-pt"><b>印刷する</b><small>1日・期間・15日間をPDFに。1回買えば、冬休みのあいだ何回でも</small></span><span class="pl-price">' + (printInfo().paid ? '<em class="ok">' + CK + '購入ずみ</em>' : '<b>300<small>円</small></b>' + (printInfo().url ? '' : '<em>' + LOCK + '準備中</em>')) + '</span></button>';
    var maxD = Math.max.apply(null, p.days.map(dayMin).concat([60]));
    h += '<h2 class="t-sec">15日間の予定</h2><ol class="pl-days">';
    for (var d = 0; d < DAYS; d++) {
      var a = dayAt(d), day = p.days[d], m = dayMin(day), past = d < t, now = d === t, dn = done[d] || [];
      var res = '';
      if (past || now) {
        var am = actual(d);
        res = !m ? '' : am >= m ? '<span class="pl-res good">' + CK + '達成</span>' : past ? '<span class="pl-res">自習室 ' + jt(am) + '</span>' : '';
      }
      if (!res && heavy(m)) res = '<span class="pl-res hv' + heavy(m) + '">' + (heavy(m) >= 3 ? '多すぎ' : '多め') + '</span>';
      h += '<li><button type="button" data-day="' + d + '" class="' + (now ? 'now' : past ? 'past' : '') + (m ? '' : ' rest') + '">' +
        '<span class="pl-dt' + (a.wd === 0 ? ' sun' : a.wd === 6 ? ' sat' : '') + '"><b>' + a.m + '/' + a.d + '</b><small>' + a.w + '</small></span>' +
        '<span class="pl-dm">' + (m ? '<span class="pl-dh"><b>' + jt(m) + '</b>' + (now ? '<em>今日</em>' : '') + res + '</span><span class="pl-mix sm" style="width:' + Math.max(18, m / maxD * 100).toFixed(1) + '%">' + day.map(function (x) { return '<i class="pl-k-' + x.k + (dn.indexOf(x.k) >= 0 ? ' did' : '') + '" style="flex-grow:' + x.m + '"></i>'; }).join('') + '</span>' +
          '<span class="pl-dl">' + day.map(function (x) { return '<span>' + SN[x.k].n + ' ' + hm(x.m) + '</span>'; }).join('') + '</span>' : '<span class="pl-dh"><b>休み</b>' + (now ? '<em>今日</em>' : '') + '</span><span class="pl-dl">ゆっくり休んで、次の日にそなえよう</span>') + '</span>' +
        '<span class="pl-chev">' + (lock ? LOCK : CHEV) + '</span></button></li>';
    }
    h += '</ol>';
    h += lock ? '' : '<button class="t-btn ghost pl-remake" type="button" id="plRemake">目標の時間から作り直す</button>';
    h += '<p class="ip-tail">計画は、自習室の記録とは別です。自習室に入った時間だけが、' + '王冠とランキングに数えられます</p>';
    $('plvBody').innerHTML = h;
    $('plvBody').querySelectorAll('[data-day]').forEach(function (b) { b.onclick = function () { if (lock) return IP.toast('1/7からは、見るだけになります'); sheet(+b.dataset.day); }; });
    $('plPrint').onclick = function () { printSheet('all'); };
    if ($('plRemake')) $('plRemake').onclick = function () { make(0); };
    IP.go('planv');
  }

  /* ---------- 印刷（300円・1回買えば 1/6 まで何回でも。お金の処理はまだ作らない＝準備中） ---------- */
  var PK = [
    ['day', '1日の予定', '今日やることのチェック表'],
    ['range', '期間をえらぶ', '3日・1週間など、好きな日から日まで'],
    ['all', '15日間のカレンダー', '冬休み全体を、1枚に']
  ];
  function paper(kind) {   // 小さな紙の絵（中身の形だけ）
    var p = plan().plan, cells = '';
    if (kind === 'day') return '<span class="pl-paper day" aria-hidden="true"><u></u><span>' + [0, 1, 2, 3].map(function (k) { var x = p.days[0][k]; return '<i' + (x ? ' class="pl-k-' + x.k + '"' : '') + '></i>'; }).join('') + '</span></span>';
    for (var q = 0; q < DAYS; q++) cells += '<i' + (p.days[q].length && (kind === 'all' || (q >= 3 && q < 10)) ? ' class="pl-k-' + p.days[q].slice().sort(function (a, b) { return b.m - a.m; })[0].k + '"' : '') + '></i>';
    return '<span class="pl-paper" aria-hidden="true"><u></u><span>' + cells + '</span></span>';
  }
  function printInfo() {   // { paid, url, yen }。見本は &print=paid（買った）・&print=buy（買える）
    var c = IP.st.camp, pv = IP.PV && IP.params.get('print');
    if (pv) return { paid: pv === 'paid', url: pv === 'buy' ? 'https://buy.stripe.com/test' : '', yen: 300 };
    return (c && c.print) || { paid: false, url: '', yen: 300 };
  }
  var PS = null;
  function dayOpts(sel, from) {
    var o = ''; for (var q = from || 0; q < DAYS; q++) o += '<option value="' + q + '"' + (q === sel ? ' selected' : '') + '>' + dayName(q) + '</option>';
    return o;
  }
  function printSheet(kind, day) {
    var t = Math.max(0, Math.min(todayIndex(), DAYS - 1));
    PS = { k: kind, d: day != null ? day : t, a: t, b: Math.min(DAYS - 1, t + 6) };
    drawPrint();
    $('plScrim').classList.add('on'); $('plSheet').classList.add('on'); $('plSheet').setAttribute('aria-hidden', 'false');
  }
  function drawPrint() {
    var pi = printInfo(), lock = isLocked();
    var h = '<div class="t-grab"></div><div class="pl-sh-h"><h3>印刷する</h3><span>' + (pi.paid ? '<em class="pl-paid">' + CK + '購入ずみ</em>' : 'PDF・A4') + '</span></div>' +
      (pi.paid ? '<p class="pl-pr-lead">冬休みのあいだ（1/6まで）<b>何回でも</b>印刷できます。計画を直したら、直した形で出ます</p>'
        : '<p class="pl-pr-lead"><b>300円</b>で、冬休みのあいだ（1/6まで）<b>何回でも</b>印刷できます。計画を直したら、直した形で出ます</p>') +
      '<button class="pl-pvbox" type="button" id="plPvOpen" aria-label="見本を大きく見る"><iframe src="' + demoUrl() + '" tabindex="-1" aria-hidden="true" title="見本"></iframe><span class="pl-pvtag">' + (pi.paid ? 'あなたの計画・タップで大きく' : 'あなたの計画で作った見本・タップで大きく') + '</span></button>' +
      '<div class="pl-pk" role="radiogroup" aria-label="印刷する形">' + PK.map(function (x) {
        return '<button type="button" role="radio" data-pk="' + x[0] + '" aria-checked="' + (x[0] === PS.k) + '">' + paper(x[0]) + '<span><b>' + x[1] + '</b><small>' + x[2] + '</small></span><i class="pl-pk-mk" aria-hidden="true"></i></button>';
      }).join('') + '</div>';
    if (PS.k === 'day') h += '<div class="pl-pick"><label for="plPd">印刷する日</label><select class="t-input" id="plPd">' + dayOpts(PS.d) + '</select></div>';
    if (PS.k === 'range') h += '<div class="pl-pick two"><div><label for="plPa">この日から</label><select class="t-input" id="plPa">' + dayOpts(PS.a) + '</select></div><div><label for="plPb">この日まで</label><select class="t-input" id="plPb">' + dayOpts(PS.b, PS.a) + '</select></div></div>';
    if (lock) h += '<button class="t-btn" type="button" disabled>' + LOCK + '1/7からは印刷できません</button>';
    else if (pi.paid) h += '<button class="t-btn" type="button" id="plGoPrint">印刷ページを開く</button><p class="pl-pr-note">LINE の外のブラウザで開きます。「印刷・PDFで保存」を押してください</p>';
    else if (pi.url) h += '<button class="t-btn" type="button" id="plBuy">' + (pi.yen || 300) + '円で印刷できるようにする</button><p class="pl-pr-note">カードで払う画面（Stripe）が開きます。払い終わると、すぐ印刷できます</p>';
    else h += '<button class="t-btn" type="button" id="plBuy" disabled>' + LOCK + '300円で印刷できるようにする</button><p class="pl-pr-note">お支払いは準備中です。できたら、ここから買えるようになります</p>';
    $('plSheet').innerHTML = h;
    $('plSheet').querySelectorAll('[data-pk]').forEach(function (b) { b.onclick = function () { PS.k = b.dataset.pk; drawPrint(); }; });
    if ($('plPd')) $('plPd').onchange = function () { PS.d = +this.value; };
    if ($('plPa')) $('plPa').onchange = function () { PS.a = +this.value; if (PS.b < PS.a) PS.b = PS.a; drawPrint(); };
    if ($('plPb')) $('plPb').onchange = function () { PS.b = +this.value; };
    if ($('plBuy') && pi.url) $('plBuy').onclick = function () {
      if (IP.PV) return IP.toast('見本なので、支払いの画面は開きません');
      try { localStorage.setItem('ip_print_buy', String(Date.now())); } catch (e) {}   // 戻った時に「買えたか」を確かめる（戻り先に ?paid=print が無くても）
      location.href = pi.url;   // 払い終わると Stripe が家勉部へ戻す（?paid=print）
    };
    if ($('plGoPrint')) $('plGoPrint').onclick = openPrint;
    $('plPvOpen').onclick = bigPreview;
  }
  function rangeQ() { return PS.k === 'day' ? '&a=' + PS.d + '&b=' + PS.d : PS.k === 'range' ? '&a=' + PS.a + '&b=' + PS.b : '&a=0&b=' + (DAYS - 1); }
  function demoUrl() {   // 見本：その人の計画を、同じページで透かし入りに出す（印刷はできない）。中身は localStorage で渡す（同じサイトの中だけ）
    var c = IP.st.camp, me = (c && c.me) || {};
    try { localStorage.setItem('ip_print_demo', JSON.stringify({ plan: plan().plan, pen: me.pen || '', code: me.code || '', lv: me.lv || 0 })); } catch (e) {}
    return '/app/ippan/print.html#t=demo&k=' + PS.k + rangeQ() + (printInfo().paid ? '&own=1' : '');
  }
  function bigPreview() {   // 全画面で大きく見る。下に買う（または印刷する）ボタン
    var pi = printInfo(), el = document.createElement('div'), name = PK.filter(function (x) { return x[0] === PS.k; })[0][1];
    el.className = 'pl-pv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '見本');
    el.innerHTML = '<div class="pl-pv-h"><button type="button" class="ap-back" data-x>' + BACK + 'もどる</button><b>' + (pi.paid ? '' : '見本：') + name + '</b><span></span></div>' +
      '<iframe src="' + demoUrl() + '&big=1" title="見本"></iframe>' +
      '<div class="pl-pv-f">' + (pi.paid ? '<button class="t-btn go" type="button" data-go>印刷ページを開く</button>'
        : pi.url ? '<button class="t-btn go" type="button" data-buy>' + (pi.yen || 300) + '円で印刷できるようにする</button><small>1回買えば、冬休みのあいだ何回でも・1日／期間／15日間</small>'
        : '<button class="t-btn go" type="button" disabled>' + LOCK + 'お支払いは準備中です</button>') + '</div>';
    document.body.appendChild(el);
    var close = function () { el.remove(); };
    el.querySelector('[data-x]').onclick = close;
    if (el.querySelector('[data-buy]')) el.querySelector('[data-buy]').onclick = function () { close(); $('plBuy').click(); };
    if (el.querySelector('[data-go]')) el.querySelector('[data-go]').onclick = function () { close(); openPrint(); };
  }
  function openPrint() {
    var q = rangeQ();
    var inLine = !!(window.liff && liff.isInClient && liff.isInClient());
    var w = inLine || IP.PV ? null : window.open('', '_blank');   // 押した時に開いておく（あとで開くと止められるブラウザがある）
    var b = $('plGoPrint'); b.disabled = true; b.textContent = '準備しています…';
    var done = function (t) {
      var url = location.origin + '/app/ippan/print.html#t=' + encodeURIComponent(t) + '&k=' + PS.k + q;
      b.disabled = false; b.textContent = '印刷ページを開く';
      if (inLine) liff.openWindow({ url: url, external: true });
      else if (w) w.location.href = url; else window.open(url, '_blank');
    };
    if (IP.PV) return done('pv');
    IP.api('print_token').then(function (d) { done(d.token); }).catch(function (e) {
      if (w) w.close(); b.disabled = false; b.textContent = '印刷ページを開く';
      IP.toast(e.message === 'not_paid' ? 'まだ購入が確かめられていません。少し待ってから開いてください' : '開けませんでした。もう一度押してください');
    });
  }
  function afterBuy(quiet) {   // Stripe から戻った時：買った印が付くまで少し待って、計画の画面と印刷を出す。quiet … 買わずに戻ったかもしれない時（何も言わない）
    var n = 0, forget = function () { try { localStorage.removeItem('ip_print_buy'); } catch (e) {} }, tick = function () {
      if (!IP.st.session || !IP.st.me) return void setTimeout(tick, 600);
      IP.api('camp').then(function (d) {
        if (d.camp) IP.st.camp = d.camp;
        if (d.camp && d.camp.print && d.camp.print.paid) { forget(); view(); printSheet('all'); IP.toast('購入できました。冬休みのあいだ何回でも印刷できます'); return; }
        if (++n < 12) setTimeout(tick, 2500); else { forget(); if (!quiet) IP.toast('支払いの確かめに時間がかかっています。少したってから開き直してください'); }
      }).catch(function () { if (++n < 12) setTimeout(tick, 2500); });
    };
    tick();
  }

  /* ---------- 1日を直す（下から出る画面） ---------- */
  var SD = null;
  function sheet(i) {
    var p = plan().plan; SD = { i: i, rest: !p.days[i].length, m: {} };
    p.subj.forEach(function (s) { SD.m[s.k] = 0; });
    p.days[i].forEach(function (x) { SD.m[x.k] = x.m; });
    if (SD.rest) { var r = gen({ goal: p.goal, off: p.off.filter(function (x) { return x !== i; }), subj: p.subj }); r[i].forEach(function (x) { SD.m[x.k] = x.m; }); }
    drawSheet(); $('plScrim').classList.add('on'); $('plSheet').classList.add('on'); $('plSheet').setAttribute('aria-hidden', 'false');
  }
  function closeSheet() { $('plScrim').classList.remove('on'); $('plSheet').classList.remove('on'); $('plSheet').setAttribute('aria-hidden', 'true'); }
  function drawSheet() {
    var p = plan().plan, i = SD.i, tot = sum(Object.keys(SD.m).map(function (k) { return SD.m[k]; }));
    var on = p.days.filter(function (d) { return d.length; }).length, avg = on ? round10(p.goal * 60 / on) : 0;
    var h = '<div class="t-grab"></div><div class="pl-sh-h"><h3>' + dayName(i) + 'の予定</h3><span>目安 ' + jt(avg) + '</span></div>';
    h += '<label class="pl-rest"><span><b>この日は休みにする</b><small>休みの日は、予定を出しません</small></span><input type="checkbox" id="plRest"' + (SD.rest ? ' checked' : '') + '><i aria-hidden="true"></i></label>';
    h += '<ul class="pl-edit' + (SD.rest ? ' off' : '') + '">' + p.subj.map(function (s) {
      return '<li class="pl-k-' + s.k + '"><span class="pl-sn"><i></i><b>' + SN[s.k].n + '</b>' + (s.book ? '<small>' + esc(s.book) + '</small>' : '') + '</span>' +
        '<span class="pl-w"><button type="button" data-k="' + s.k + '" data-d="-15" aria-label="' + SN[s.k].n + 'を15分へらす"' + (SD.rest || !SD.m[s.k] ? ' disabled' : '') + '>−</button><output>' + (SD.m[s.k] ? jt(SD.m[s.k]) : 'なし') + '</output><button type="button" data-k="' + s.k + '" data-d="15" aria-label="' + SN[s.k].n + 'を15分ふやす"' + (SD.rest || tot >= DAYMAX ? ' disabled' : '') + '>＋</button></span></li>';
    }).join('') + '</ul>';
    h += '<div class="pl-sh-t"><span>この日の合計</span><b>' + (SD.rest ? '休み' : jt(tot)) + '</b></div>';
    if (!SD.rest && heavy(tot)) h += '<p class="pl-hv hv' + heavy(tot) + '">' + HEAVY[heavy(tot)] + '</p>';
    var pi0 = printInfo();
    h += '<button class="pl-pday" type="button" id="plShPr">' + (pi0.paid ? '' : LOCK) + 'この日を印刷する' + (pi0.paid ? '' : '<small>300円' + (pi0.url ? '' : '・準備中') + '</small>') + '</button>';
    h += '<div class="pl-sh-f"><button class="t-btn ghost" type="button" id="plShNo">やめる</button><button class="t-btn" type="button" id="plShGo"' + (!SD.rest && !tot ? ' disabled' : '') + '>この日を保存</button></div>';
    $('plSheet').innerHTML = h;
    $('plRest').onchange = function () { SD.rest = this.checked; drawSheet(); };
    $('plSheet').querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { SD.m[b.dataset.k] = Math.max(0, SD.m[b.dataset.k] + +b.dataset.d); drawSheet(); }; });
    $('plShNo').onclick = closeSheet;
    $('plShPr').onclick = function () { printSheet('day', i); };
    $('plShGo').onclick = function () {
      var P = plan(), p2 = JSON.parse(JSON.stringify(P.plan)), b = this;
      p2.days[i] = SD.rest ? [] : p2.subj.filter(function (s) { return SD.m[s.k] > 0; }).map(function (s) { return { k: s.k, m: SD.m[s.k] }; });
      p2.off = p2.off.filter(function (x) { return x !== i; }); if (SD.rest) p2.off.push(i); p2.off.sort(function (a, c) { return a - c; });
      if (p2.off.length >= DAYS) return IP.toast('1日は勉強する日を残してください');
      b.disabled = true;
      save(p2).then(function () { closeSheet(); view(); IP.toast(dayName(i) + 'の予定を直しました'); }).catch(function () { b.disabled = false; IP.toast('保存できませんでした。もう一度押してください'); });
    };
  }

  /* ---------- 合宿の画面に差しこむ「今日の計画」 ---------- */
  function goal(c) {   // 輪の目標：今日の計画の時間（計画が無ければ null）
    if (!c || !c.plan) return null;
    var t = Math.max(0, Math.min(c.today, DAYS - 1)), m = dayMin(c.plan.plan.days[t]);
    return { min: m, label: m ? '計画 ' + jt(m) : '今日は休みの日' };
  }
  function section(c) {
    var h = '<section class="w-ch pl-today" id="plToday"><header><span class="w-no">PLAN</span><h3>今日の計画</h3></header>';
    if (!c.plan) {
      if (Date.now() >= END) return '';
      return h + '<p>目標の時間を選ぶだけで、15日間の予定ができます。今日やることが、ここに毎日出ます。</p>' +
        '<div class="c-card pl-cta"><div class="pl-cta-in"><b>冬休みの計画を立てよう</b><span>3つ答えるだけ・2分</span></div><button class="t-btn" type="button" data-plan="make">計画を立てる</button></div></section>';
    }
    var P = c.plan, p = P.plan, t = c.today, pre = t < 0, i = Math.max(0, Math.min(t, DAYS - 1)), lock = isLocked();
    if (t >= DAYS || lock) {
      var pl = sum(p.days.map(dayMin)), ac = sum((c.me.mins || []).map(function (m) { return Math.min(m, CAP); }));
      h = h.replace('<h3>今日の計画</h3>', '<h3>合宿の計画</h3>');
      return h + '<div class="c-card pl-card"><div class="c-card-h"><b>15日間の計画</b><span>目標<em>' + p.goal + '</em>時間</span></div>' +
        '<div class="pl-tt"><div><span>計画</span><b>' + jt(pl) + '</b></div><div><span>自習室</span><b>' + jt(ac) + '</b></div></div>' +
        (lock ? '<button class="pl-open lock" type="button" data-plan="lock">' + LOCK + '<span>計画を開く</span></button><p class="pl-lockno">1/7からは、本入部した人が開けます。計画と記録は消えずに残っています</p>'
          : '<button class="pl-open lock" type="button" data-plan="view"><span>15日間の計画を見る</span>' + CHEV + '</button>') + '</div></section>';
    }
    var day = p.days[i], dn = (P.done || {})[i] || [], m = dayMin(day), books = {};
    p.subj.forEach(function (s) { books[s.k] = s.book; });
    h += '<div class="c-card pl-card"><div class="c-card-h"><b>' + (pre ? '12/23（水）の予定' : dayName(i)) + '</b><span class="pl-plan">' + (m ? '計画 <b>' + jt(m) + '</b>' : '休みの日') + '</span></div>';
    if (m) {
      h += '<ul class="pl-todo">' + day.map(function (x) {
        var on = dn.indexOf(x.k) >= 0;
        return '<li class="pl-k-' + x.k + (on ? ' did' : '') + '"><button type="button" class="pl-ck" data-ck="' + x.k + '" aria-pressed="' + on + '" aria-label="' + SN[x.k].n + 'をやった"' + (pre ? ' disabled' : '') + '>' + CK + '</button>' +
          '<span class="pl-tn"><b>' + SN[x.k].n + '</b>' + (books[x.k] ? '<small>' + esc(books[x.k]) + '</small>' : '') + '</span><span class="pl-tm">' + jt(x.m) + '</span></li>';
      }).join('') + '</ul>';
      h += '<div class="c-card-f"><span>' + (pre ? '12/23から印を付けられます' : 'やった <b>' + dn.length + ' / ' + day.length + '</b>') + '</span><button class="pl-open" type="button" data-plan="view"><span>15日間の計画</span>' + CHEV + '</button></div>';
    } else {
      h += '<p class="pl-restday">今日は休みの日。ゆっくり休んで、明日にそなえよう</p><div class="c-card-f"><span></span><button class="pl-open" type="button" data-plan="view"><span>15日間の計画</span>' + CHEV + '</button></div>';
    }
    return h + '</div></section>';
  }
  function bind(root) {
    root.querySelectorAll('[data-plan]').forEach(function (b) {
      b.onclick = function () {
        if (b.dataset.plan === 'lock') { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); IP.toast('本入部すると、また開けます'); if (window.Kouza) setTimeout(function () { Kouza.open('honnyubu'); }, 600); return; }
        if (b.dataset.plan === 'make') make(0); else view();
      };
    });
    root.querySelectorAll('[data-ck]').forEach(function (b) {
      b.onclick = function () {
        var c = IP.st.camp, P = c.plan, i = Math.max(0, Math.min(c.today, DAYS - 1)), k = b.dataset.ck, on = b.getAttribute('aria-pressed') !== 'true';
        var cur = (P.done[i] || []).filter(function (x) { return x !== k; }); if (on) cur.push(k);
        var before = P.done[i]; P.done[i] = cur;
        paintTodo(root, i);
        if (IP.PV) return;
        IP.api('plan_done', { day: i, k: k, on: on }).then(function (d) { c.plan = d.plan; }).catch(function () { P.done[i] = before; paintTodo(root, i); IP.toast('保存できませんでした'); });
      };
    });
  }
  function paintTodo(root, i) {
    var P = IP.st.camp.plan, dn = P.done[i] || [], day = P.plan.days[i];
    root.querySelectorAll('[data-ck]').forEach(function (b) {
      var on = dn.indexOf(b.dataset.ck) >= 0; b.setAttribute('aria-pressed', String(on)); b.closest('li').classList.toggle('did', on);
      if (on) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    });
    var f = root.querySelector('.pl-card .c-card-f span b'); if (f) f.textContent = dn.length + ' / ' + day.length;
  }

  /* ---------- 見本（?pv=plan・?pv=planv・?pv=camp&plan=1） ---------- */
  function sample(c) {
    var p = { v: 1, goal: 100, off: [8, 9], subj: [{ k: 'en', w: 5, book: 'ターゲット1900・やっておきたい英語長文500' }, { k: 'ma', w: 3, book: '青チャートII・B' }, { k: 'ja', w: 2, book: '' }, { k: 'sc', w: 1, book: 'セミナー物理' }] };
    p.days = gen(p);
    var t = Math.max(0, Math.min(c && typeof c.today === 'number' ? c.today : 0, DAYS - 1)), done = {};
    for (var i = 0; i < t; i++) done[i] = p.days[i].map(function (x) { return x.k; }).slice(0, 2);
    if (p.days[t].length) done[t] = [p.days[t][0].k];
    return { plan: p, done: done, locked: false };
  }

  function markup() {
    var s = document.createElement('div');
    s.innerHTML =
      '<div class="ip-scr ip-q pl-q" id="s-plan"><div class="t-deco" aria-hidden="true"></div><div class="t-wrap ip-qwrap">' +
        '<div class="ip-qtop"><button class="ip-qback" type="button" id="plBack" aria-label="もどる">' + BACK + '</button><div class="ip-qprog" aria-hidden="true"><i id="plProg"></i></div><b class="ip-qcount"><span id="plNo">1</span> / <span>3</span></b></div>' +
        '<div class="ip-qbody" id="plQ"><div class="ip-qsay"><img class="t-ou" id="plFace" src="' + FACE.calm + '" alt=""><div class="ip-qbubble"><span class="ip-qeye">冬休みの計画</span><h1 id="plTitle"></h1></div></div>' +
        '<p class="ip-qhint" id="plHint"></p><div id="plOpts"></div></div></div>' +
        '<div class="ip-qfoot"><button class="t-btn" type="button" id="plNext" disabled>次へ</button></div></div>' +
      '<div class="t-wrap ip-scr pl-v" id="s-planv"><header class="t-band ap-band"><div class="t-brandline"><button class="ap-back" type="button" id="plvBack">' + BACK + '合宿へ</button><img class="t-logo" src="/app/img/854d3e1439.webp" alt="家勉部"></div>' +
        '<h1>冬休みの計画</h1><p class="t-sub">12/23（水）〜1/6（水）の15日間</p></header><div id="plvBody"></div><div class="w-end"></div></div>' +
      '<div class="t-scrim" id="plScrim"></div><section class="t-sheet pl-sheet" id="plSheet" aria-label="計画の操作" aria-hidden="true"></section>';
    while (s.firstChild) document.body.insertBefore(s.firstChild, document.querySelector('.t-toast'));
    $('plBack').onclick = function () { go(-1); };
    $('plNext').onclick = function () { go(1); };
    $('plvBack').onclick = function () { IP.showTab('win'); };
    $('plScrim').onclick = closeSheet;
  }

  window.IPPlan = {
    init: function (ip) {
      IP = ip; if (!$('s-plan')) markup();
      var t0 = 0; try { t0 = +localStorage.getItem('ip_print_buy') || 0; } catch (e) {}
      if (!ip.PV && (ip.params.get('paid') === 'print' || Date.now() - t0 < 3600e3)) afterBuy(ip.params.get('paid') !== 'print');
    },
    section: section, bind: bind, goal: goal, sample: sample, current: plan,
    open: function () { if (plan()) view(); else make(0); }, make: make, view: view
  };
})();
