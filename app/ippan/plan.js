/*
 * 冬休み合宿の計画ツール（家勉部 /app/ippan/ の中）。2026/12/21 作。→ 同日に「教材ごと」の形に作り直した（塾長：途中で足せる・教材とページまで書けるように）。
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21 計画ツール）、見た目は docs/DESIGN.md の 7.、置き場所は docs/IEBENBU.md の「冬休み合宿」。
 *
 * 考え方：計画は「教材（やること）」の並び。教材ごとに進め方を選ぶ。
 *   範囲を終わらせる（p.120〜260・No.1〜800 など）… 期間の勉強する日に、範囲を同じくらいずつ割る（1日 p.120–131）
 *   毎日つづける（1日30分）… 期間の勉強する日に毎日置く
 *   1回だけ（12/25 に過去問）… その日に1つ置く
 * 流れ：目標の時間 → 休む日 → 教材を足す（よく使う教材から選べる・のこりは「自由な勉強」にできる）→ 15日分ができる。
 * あとから：教材を足す・直す（今日から先だけ割り直す。終わった日はそのまま）・1日ずつ直す（時間・範囲・次の日へ・消す・この日に足す）・
 *           やり残しを今日からの日に配り直す。見方は「日ごと」「教材ごと（進み具合）」。
 * 合宿の画面の「今日の計画」（今日やること・範囲・やった印）と、輪の目標（今日の計画の時間）につながる。
 * 印刷（300円・1回買えば 1/6 まで何回でも）は print.html。サーバーは受け口 ippan.mjs の plan_save・plan_done（netlify/lib/camp-plan.mjs）。
 * 1/7 からは本入部していない人は鍵（消さない・見える・直せない）。サーバーが locked を返す。
 * index.html とのつなぎ：IPPlan.init({ api, go, toast, st, PV, params, showTab })。部品は thinking-ui.css、この画面だけの形は .pl-（plan.css）。
 */
(function () {
  'use strict';
  var IP = null;
  var START = Date.parse('2026-12-23T00:00:00+09:00'), END = Date.parse('2027-01-07T00:00:00+09:00'), DAYS = 15, CAP = 720, DAYMAX = 1440;   // CAP … 自習室で1日に数える上限（12時間）。DAYMAX … 計画に置ける上限（24時間）
  var DOW = ['日', '月', '火', '水', '木', '金', '土'];
  var SUBJ = [{ k: 'en', n: '英語' }, { k: 'ma', n: '数学' }, { k: 'ja', n: '国語' }, { k: 'sc', n: '理科' }, { k: 'so', n: '社会' }, { k: 'ot', n: 'その他' }];
  var SN = {}; SUBJ.forEach(function (s) { SN[s.k] = s.n; });
  var UNITS = [['p', 'ページ'], ['q', '問'], ['w', '語'], ['u', '講'], ['c', '章'], ['t', '回']];
  var UN = {}; UNITS.forEach(function (u) { UN[u[0]] = u[1]; });
  var HOW = [['range', '範囲を終える'], ['daily', '毎日つづける'], ['once', '1回だけ']];
  var GOALS = [[30, '毎日の習慣に'], [50, 'しっかり続ける'], [100, '本気で追い込む'], [150, '限界に挑む']];
  var FACE = { calm: '/app/img/aad78bcbbc.webp', cheer: '/app/img/8b62c44ecf.webp', smile: '/app/img/0ec1a7d67f.webp' };
  // 場面の絵（元は docs/chara/plan-*.png。指示書は docs/KEIKAKU_E_CHATGPT.md）
  var ART = { start: '/app/img/a825c08d49.webp', check: '/app/img/ee1b8e4f2b.webp', carry: '/app/img/8e0f8f8856.webp', ready: '/app/img/fbb29bfd73.webp', search: '/app/img/3982398a42.webp' };
  var LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';
  var CK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12.5l4 4L18 8"/></svg>';
  var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  var PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  var NEXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6"/></svg>';
  // 下から出る画面の上：つまみ（下にスワイプで閉じる）と × ボタン（押して閉じる）
  var GRAB = '<div class="pl-grab" title="下にスワイプで閉じる"><i aria-hidden="true"></i><button type="button" class="pl-x" data-x aria-label="閉じる"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
  var SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
  var TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';

  function $(id) { return document.getElementById(id); }

  /* ---------- 合宿の計画（15日間）と、本入部の計画（2026/12/22。始まりの日と日数を選べる・何回でも作れる）の切りかえ ----------
     START・DAYS・END は「いま見ている計画」の日にち。sync() が決める。作っている途中（s-plan）は D の日にち（setSpan）。
     本入部の計画は IP.st.hplan = { can, cur, past, camp }（受け口 hplan。netlify/lib/honbu-plan.mjs）。peek … 本入部の人が冬休みの計画を見返している時 */
  var CAMP_S = START, CAMP_E = END, HON = false, peek = false, WK = 1, showPast = false;   // WK … 土日の時間 ÷ 平日の時間
  function H() { return IP.st.hplan || null; }
  function isoMs(x) { return Date.parse(x + 'T00:00:00+09:00'); }
  function msIso(ms) { return new Date(ms + 9 * 3600e3).toISOString().slice(0, 10); }
  function todayMs() { return IP.PV && H() && H().now ? isoMs(H().now) : isoMs(msIso(Date.now())); }   // 日本の今日の0時（見本は決めた日）
  function setSpan(ms, days) { START = ms; DAYS = days; END = ms + days * 86400e3; }
  function inCamp() { var c = IP.st.camp, m = IP.st.me; return !!(c || (m && m.camp && m.camp.joined)); }
  function honOn() {   // 本入部の計画を使う時：1/7 から（合宿に申し込んでいない人はいつでも）、本入部した人。前に作った人は、やめても見るだけ
    if (IP.PV) return !!H();
    var c = IP.st.camp, m = IP.st.me, old = false; try { old = localStorage.getItem('ip_hplan') === '1'; } catch (e) {}
    var hb = !!((m && m.kouza && m.kouza.honnyubu) || (c && c.me && c.me.honbu));
    if (inCamp() && Date.now() < CAMP_E) return false;
    return hb || (old && !(H() && !H().cur));
  }
  function sync() {
    HON = honOn() && !peek; WK = 1;
    if (!HON) return setSpan(CAMP_S, 15);
    var c = H() && H().cur; if (!c) return;
    setSpan(isoMs(c.start), c.days); WK = c.plan.we / c.plan.wd || 1;
  }
  function scoped(fn) {   // ほかの画面に差しこむ時：作っている途中の日にちをこわさない
    var k = [START, DAYS, END, HON, WK, peek]; peek = false; sync();
    try { return fn(); } finally { START = k[0]; DAYS = k[1]; END = k[2]; HON = k[3]; WK = k[4]; peek = k[5]; }
  }
  function loadH() { return IP.api('hplan').then(function (d) { IP.st.hplan = d.hplan; keepFlag(); return d.hplan; }); }
  function keepFlag() { try { if (H() && H().cur) localStorage.setItem('ip_hplan', '1'); } catch (e) {} }
  function spanName(n) { return n % 7 === 0 && n <= 28 ? n / 7 + '週間' : n + '日間'; }
  function wkend(i) { var w = dayAt(i).wd; return w === 0 || w === 6; }
  function fac(i) { return HON && wkend(i) ? WK : 1; }
  function minAt(m, i) { return m.how === 'once' || fac(i) === 1 ? m.min : Math.min(DAYMAX, q15(m.min * fac(i))); }
  function where() { return inCamp() ? '自習室の画面' : 'ホーム'; }
  function lockMsg() { return peek ? '冬休みの計画は、見るだけです' : HON ? '直せるのは、本入部しているあいだだけです' : '1/7からは、見るだけになります'; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function jt(min) { min = Math.max(0, Math.round(min)); var h = Math.floor(min / 60), m = min % 60; return h ? h + '時間' + (m ? m + '分' : '') : m + '分'; }
  function jtH(min) { var h = Math.floor(min / 60), m = Math.round(min % 60); return '<b>' + (h || m ? (h ? h : m) : 0) + '</b><small>' + (h ? '時間' : '分') + '</small>' + (h && m ? '<b>' + m + '</b><small>分</small>' : ''); }
  function meter(n) { return '<span class="pl-meter" aria-hidden="true">' + [1, 2, 3, 4].map(function (k) { return '<i' + (k <= n ? ' class="on"' : '') + '></i>'; }).join('') + '</span>'; }
  function dayAt(i) { var d = new Date(START + i * 86400e3 + 9 * 3600e3); return { m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: DOW[d.getUTCDay()], wd: d.getUTCDay() }; }
  function dayName(i) { var x = dayAt(i); return x.m + '/' + x.d + '（' + x.w + '）'; }
  function md(i) { var x = dayAt(i); return x.m + '/' + x.d; }
  function round10(m) { return Math.round(m / 10) * 10; }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function dayMin(day) { return sum((day || []).map(function (x) { return x.min; })); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function todayIndex() {
    if (HON) return Math.min(DAYS, Math.floor((todayMs() - START) / 86400e3));
    var c = IP.st.camp;
    if (c && typeof c.today === 'number') return c.today;
    var d = Math.floor((Date.now() - START) / 86400e3); return d < 0 ? -1 : Math.min(d, DAYS);
  }
  function from0() { return Math.max(0, Math.min(todayIndex(), DAYS)); }   // 割り直す時の最初の日（今日。始まる前は 12/23）
  // 1日の時間が多すぎないかの声かけ（作るのは止めない。24時間をこえる時だけ止める。塾長 2026/12/21：たまに無理な計画を立てる生徒がいるため）
  function heavy(min) { return min > DAYMAX ? 4 : min >= 960 ? 3 : min > 840 ? 2 : min > CAP ? 1 : 0; }
  var HEAVY = ['',
    '1日12時間をこえています。<b>大丈夫？</b> 自習室で数えるのは、1日12時間までです',
    '1日14時間は、<b>かなりきびしい</b>と思います。寝る時間とごはんの時間は、ちゃんと残せていますか？',
    '1日16時間をこえると、<b>体をこわします</b>。休みを減らすか、目標の時間を下げるのがおすすめです',
    '1日は24時間です。休みを減らすか、目標の時間を下げてください'];
  function heavyMsg(k) { return HON ? HEAVY[k].replace(' 自習室で数えるのは、1日12時間までです', ' 寝る時間は、ちゃんと残せていますか？') : HEAVY[k]; }
  function plan() { if (HON) return (H() && H().cur) || null; if (peek && H() && H().camp) return H().camp; var c = IP.st.camp; return c && c.plan ? c.plan : null; }
  function isLocked() {   // 鍵はサーバーが決める（1/7 から・本入部した人は外れる）。計画が無い時だけ日付で
    if (peek) return true;
    var p = plan(); if (IP.params.get('lock')) return true;
    return p ? !!p.locked : Date.now() >= END;
  }
  function actual(i) { if (HON || peek && !IP.st.camp) return 0; var c = IP.st.camp; return c && c.me && c.me.mins ? c.me.mins[i] || 0 : 0; }
  function newId(p) { var id; do { id = Math.random().toString(36).slice(2, 6); } while (p.mats.some(function (m) { return m.id === id; })); return id; }

  /* ---------- 教材の言葉 ---------- */
  function matOf(p, id) { for (var i = 0; i < p.mats.length; i++) if (p.mats[i].id === id) return p.mats[i]; return null; }
  function matName(m) { return m ? (m.name || SN[m.k] + 'の勉強') : ''; }
  function rangeText(unit, f, t) {   // p.120–131・No.1–50・第3〜4問・第2回
    if (f == null) return '';
    var one = f === t;
    if (unit === 'p') return 'p.' + f + (one ? '' : '–' + t);
    if (unit === 'w') return 'No.' + f + (one ? '' : '–' + t);
    if (unit === 'q') return one ? '第' + f + '問' : '第' + f + '〜' + t + '問';
    if (unit === 'u') return one ? '第' + f + '講' : '第' + f + '〜' + t + '講';
    if (unit === 'c') return one ? '第' + f + '章' : '第' + f + '〜' + t + '章';
    if (unit === 't') return one ? '第' + f + '回' : '第' + f + '〜' + t + '回';
    return f + (one ? '' : '〜' + t);
  }
  function amount(unit, n) { return n + (unit === 'p' ? 'ページ' : unit === 'w' ? '語' : unit === 't' ? '回分' : UN[unit] || ''); }
  function matLine(m) {   // 教材の説明：p.120–260・1日 約12ページ・1時間30分／毎日30分
    var per = m.a === 0 && m.b === DAYS - 1 ? '' : md(m.a) + (m.a === m.b ? '' : '〜' + md(m.b)) + '・';
    if (m.how === 'once') return dayName(m.a) + '・' + jt(m.min) + (m.from != null ? '・' + rangeText(m.unit, m.from, m.to) : '');
    var each = HON && WK !== 1 ? '平日' + jt(m.min) + '・土日' + jt(q15(m.min * WK)) : '';
    if (m.how === 'daily') return per + (each || '毎日 ' + jt(m.min));
    return rangeText(m.unit, m.from, m.to) + '・' + per + (each || '1日 ' + jt(m.min));
  }

  /* ---------- 割る（教材 → 日ごと） ---------- */
  function workDays(p, m, start) {   // 教材の期間の中の、勉強する日（start から）
    var out = []; for (var i = Math.max(m.a, start || 0); i <= m.b; i++) if (p.off.indexOf(i) < 0) out.push(i);
    return out;
  }
  function sortDays(p) {   // 1日の中は教材の並び順
    var ord = {}; p.mats.forEach(function (m, i) { ord[m.id] = i; });
    p.days.forEach(function (d) { d.sort(function (a, b) { return ord[a.id] - ord[b.id]; }); });
  }
  /** 教材 m を start の日から割り直す。carry … 前の日のやり残し（印の無い分）も、ここから先へ回す */
  function spread(p, m, start, done, carry) {
    done = done || {};
    var covered = m.from != null ? m.from - 1 : 0;
    for (var i = 0; i < DAYS; i++) {
      var d = p.days[i];
      for (var j = d.length - 1; j >= 0; j--) {
        if (d[j].id !== m.id) continue;
        var did = (done[i] || []).indexOf(m.id) >= 0;
        if (i >= start || (carry && !did)) { d.splice(j, 1); continue; }
        if (d[j].to != null) covered = Math.max(covered, d[j].to);
      }
    }
    if (m.how === 'once') {
      var at = Math.max(m.a, carry ? start : m.a);
      if (at >= start || !p.days[at].some(function (x) { return x.id === m.id; })) {
        var it = { id: m.id, min: m.min }; if (m.from != null) { it.from = m.from; it.to = m.to; }
        if (at < DAYS && !p.days[at].some(function (x) { return x.id === m.id; })) p.days[at].push(it);
      }
    } else {
      var ds = workDays(p, m, start);
      if (m.how === 'daily') ds.forEach(function (i) { p.days[i].push({ id: m.id, min: minAt(m, i) }); });
      else {
        var first = covered + 1, left = m.to - first + 1, n = ds.length;
        if (left > 0 && n) {
          var base = Math.floor(left / n), extra = left % n, at2 = first, even = !HON || WK === 1, tw = even ? 0 : sum(ds.map(fac)), cw = 0;
          ds.forEach(function (i, k) {   // 土日の時間が長い時は、進む数も同じ割合で多くする
            var cnt = base + (k < extra ? 1 : 0);
            if (!even) { cw += fac(i); cnt = first + Math.round(left * cw / tw) - at2; }
            if (!cnt) return;
            p.days[i].push({ id: m.id, min: minAt(m, i), from: at2, to: at2 + cnt - 1 }); at2 += cnt;
          });
        }
      }
    }
    sortDays(p);
  }
  function spreadAll(p) { p.days = []; for (var i = 0; i < DAYS; i++) p.days.push([]); p.mats.forEach(function (m) { spread(p, m, 0); }); return p; }
  /** やり残し（今日より前で、印の無い物）。範囲の教材と1回だけの物 */
  function behind(P) {
    var p = P.plan, done = P.done || {}, t = Math.min(todayIndex(), DAYS), out = [];
    for (var i = 0; i < t; i++) p.days[i].forEach(function (x) {
      var m = matOf(p, x.id); if (!m || m.how === 'daily') return;
      if ((done[i] || []).indexOf(x.id) < 0) out.push({ i: i, x: x, m: m });
    });
    return out;
  }

  /* ---------- s-plan：作る。はじめに → ①何時間 → ②休む日 → ③どの教科 → ④何を使って（押して選ぶだけ・時間は自動で割り振る）
     塾長 2026/12/22：計画を立てたことがない・勉強が苦手な生徒でも離脱しないように。1画面で1つ決めるだけ・ページ数はあとでOK・あとから直せる ---------- */
  var D = null, step = 0, custom = false, NSTEP = 4, STEPS = ['goal', 'off', 'subs', 'mats'];
  function sn() { return step < 0 ? 'intro' : STEPS[step]; }
  function lv() { var c = IP.st.camp; return (c && c.me && c.me.lv) || (IP.st.me && IP.st.me.level) || 11; }
  function recGoal() { return lv() >= 12 ? 100 : 50; }   // 高3・既卒は100時間、それ以外は50時間がおすすめ
  function make(at) {
    sync(); if (HON) return H() ? makeH(at === 0 && plan() ? 'remake' : 'new') : openHon();
    STEPS = ['goal', 'off', 'subs', 'mats']; NSTEP = 4;
    var p = plan();
    if (p) {
      var ks = []; p.plan.mats.forEach(function (m) { if (ks.indexOf(m.k) < 0) ks.push(m.k); });
      D = { goal: p.plan.goal, off: p.plan.off.slice(), mats: clone(p.plan.mats), mine: clone(p.plan.mine || []), subs: ks, auto: false };
    } else D = { goal: 0, off: [], mats: [], mine: [], subs: lv() <= 9 ? ['en', 'ma', 'ja', 'sc', 'so'] : ['en', 'ma', 'ja'], auto: true };
    step = at != null ? at : (p ? 0 : -1);
    custom = !!(D.goal && GOALS.every(function (g) { return g[0] !== D.goal; }));
    drawStep(0); IP.go('plan');
  }
  /* 本入部の計画を作る：いつまで → 平日と土日の時間 → 休む日 → 教科 → 教材。how … new（はじめから）・remake（いまの計画を今日から作り直す）・next（つづき）・camp（冬休みの計画から）
     next・camp は、教材を引きついだ状態で最後の画面から始める（すぐ作れる・もどれば直せる） */
  function presets() { var l = lv(); return l <= 9 ? [[30, 60, 'ゆったり'], [60, 120, 'しっかり'], [90, 180, '本気']] : l >= 12 ? [[120, 240, 'ゆったり'], [240, 480, 'しっかり'], [360, 600, '本気']] : [[60, 120, 'ゆったり'], [120, 240, 'しっかり'], [180, 360, '本気']]; }
  function leftOf(P) {   // 前の計画の教材を、のこりの所から引きつぐ（終わった教材と、1回だけの物は引きつがない）
    return P.plan.mats.filter(function (m) { return m.how !== 'once'; }).map(function (m) {
      var x = clone(m), rest = null, seen = 0;
      P.plan.days.forEach(function (d, i) { d.forEach(function (y) {
        if (y.id !== m.id || y.from == null) return; seen++;
        if (((P.done || {})[i] || []).indexOf(m.id) < 0) rest = rest == null ? y.from : Math.min(rest, y.from);
      }); });
      if (m.how === 'range' && seen && rest != null) x.from = Math.max(m.from, rest);
      else if (m.how === 'range' && seen) {   // 範囲をやり切った：本にまだ先があれば、その先から。全部の数がわからない本は「毎日つづける」で残す（次の範囲を入れられる）
        var b = bookOf(m), mi = mineOf(P.plan, m), all = b ? b[4] : null; if (all == null && mi && mi.total > m.to) all = mi.total;
        if (all && m.to >= all) return null;
        if (all) { x.from = m.to + 1; x.to = all; } else { x.how = 'daily'; delete x.from; delete x.to; }
      }
      return x;
    }).filter(Boolean);
  }
  function makeH(how) {
    draftH(how);
    step = how === 'new' ? -1 : how === 'remake' ? 0 : D.mats.length ? 4 : 0;
    drawStep(0); IP.go('plan');
  }
  function draftH(how, camp) {   // 作る途中の形（D）を用意する。camp … 本入部の前の人の見本に使う、合宿の計画
    var cur = H() && H().cur, src = how === 'camp' ? camp || H().camp : how === 'new' ? null : cur, pr = presets()[1];
    var len = how === 'remake' && cur ? Math.max(7, cur.days - Math.max(0, todayIndex())) : cur && how === 'next' ? cur.days : 14;
    STEPS = ['span', 'goal', 'off', 'subs', 'mats']; NSTEP = 5;
    D = { start: todayMs(), len: len, wd: cur ? cur.plan.wd : pr[0], we: cur ? cur.plan.we : pr[1], off: [], mats: src ? leftOf(src) : [], mine: clone((src || cur || (H() && H().camp) || { plan: {} }).plan.mine || []), subs: lv() <= 9 ? ['en', 'ma', 'ja', 'sc', 'so'] : ['en', 'ma', 'ja'], auto: how !== 'remake' && how !== 'next', from: how };
    if (D.mats.length) D.subs = SUBJ.map(function (x) { return x.k; }).filter(function (k) { return D.mats.some(function (m) { return m.k === k; }); });
    custom = presets().every(function (g) { return g[0] !== D.wd || g[1] !== D.we; });
    HON = true; peek = false; reSpan();
    if (!D.auto && D.mats.length && Math.abs(draftTotal() - perDay()) >= 15) D.auto = true;   // 教材が減った時は、時間を割り振り直す
    if (D.auto) alloc();
  }
  function reSpan() {   // 日数か時間を変えた時：教材の期間と休む日を合わせる
    setSpan(D.start, D.len); WK = D.we / D.wd || 1; D.off = D.off.filter(function (i) { return i < DAYS; }); if (D.off.length >= DAYS) D.off = [];
    D.mats = D.mats.filter(function (m) { return m.how !== 'once' || m.a < DAYS; });
    D.mats.forEach(function (m) { if (m.how !== 'once') { m.a = 0; m.b = DAYS - 1; } });
  }
  function honTotal() { var t = 0; for (var i = 0; i < DAYS; i++) if (D.off.indexOf(i) < 0) t += wkend(i) ? D.we : D.wd; return t; }
  function onDays() { return DAYS - D.off.length; }
  function perDay() { if (HON) return D.wd; var n = onDays(); return n ? D.goal * 60 / n : 0; }
  function q15(m) { return Math.max(15, Math.round(m / 15) * 15); }
  function alloc() {   // 目標の1日あたりを、選んだ教科で同じくらいに分け、教科の中の教材で同じくらいに分ける
    var T = Math.min(DAYMAX, perDay()), subs = D.subs.filter(function (k) { return true; });
    if (!subs.length || !T) return;
    subs.forEach(function (k) {
      var ms = D.mats.filter(function (m) { return m.k === k; }); if (!ms.length) return;
      var each = q15(T / subs.length / ms.length); ms.forEach(function (m) { m.min = Math.min(DAYMAX, each); });
    });
  }
  function draftTotal() { var t = 0; D.subs.forEach(function (k) { var ms = D.mats.filter(function (m) { return m.k === k; }); t += ms.length ? sum(ms.map(function (m) { return m.how === 'once' ? 0 : m.min; })) : perDay() / D.subs.length; }); return t; }
  function drawStep(dir) {
    var el = $('plQ'), foot = $('plNext'), y = dir === 'stay' ? window.scrollY : 0;
    $('plProg').style.width = (step < 0 ? 4 : (step + 1) / NSTEP * 100) + '%';
    $('plNo').textContent = Math.max(1, step + 1); $('plAll').textContent = NSTEP; $('plCount').hidden = step < 0; $('plEye').textContent = HON ? '勉強の計画' : '冬休みの計画';
    var t = '', hint = '', body = '';
    if (step === -1) {
      t = HON ? '次の計画を作ろう' : '冬休みの計画を立てよう'; hint = '';
      body = '<div class="pl-intro"><ol class="pl-steps">' +
        (HON ? [['いつまで', '2週間・テストの日まで など']] : []).concat([['何時間やるか', HON ? '平日と土日を、別々に決められます' : '目安があるので、選ぶだけ'], ['休む日', 'なくてもOK'], ['やる教科', '押して選ぶだけ'], ['使う教材', '時間は自動で割り振ります']]).map(function (x, i) { return '<li><b>' + (i + 1) + '</b><span><strong>' + x[0] + '</strong><small>' + x[1] + '</small></span></li>'; }).join('') + '</ol>' +
        '<div class="pl-intro-out"><span class="pl-io-k">できあがると、毎日こうなります</span><div class="pl-io-card"><div class="pl-io-h"><b>' + (HON ? dayName(3) : '12/26（土）') + 'の予定</b><span>計画 5時間</span></div>' +
          [['en', '英単語ターゲット1900', 'No.187–248', '1時間', 1], ['ma', '青チャート 数学I＋A', 'p.153–163', '2時間', 0], ['ot', HON ? '学校の宿題' : '学校の冬休みの宿題', '毎日つづける', '1時間', 0]].map(function (r) { return '<div class="pl-io-r pl-k-' + r[0] + (r[4] ? ' did' : '') + '"><i class="ck">' + (r[4] ? CK : '') + '</i><span><b>' + r[1] + '</b><small>' + r[2] + '</small></span><em>' + r[3] + '</em></div>'; }).join('') +
        '</div></div><p class="pl-intro-tip">あとから、いつでも直せます。まずは<b>ざっくりでOK</b></p></div>';
      foot.textContent = 'はじめる（3分）';
    } else if (sn() === 'span') {
      t = 'いつまでの計画にする？'; hint = '今日 ' + dayName(0) + 'から始まります';
      var L = [[7, '1週間', 'まず試したい人に'], [14, '2週間', '続けやすい長さ'], [28, '4週間', '1冊を終わらせたい人に']], own = L.every(function (x) { return x[0] !== D.len; }) || D.byDate;
      body = '<div class="t-choices pl-goals pl-spans" role="group" aria-labelledby="plTitle">' + L.map(function (x) {
        return '<button class="t-choice' + (x[0] === 14 ? ' rec' : '') + '" type="button" data-len="' + x[0] + '" aria-pressed="' + (!own && D.len === x[0]) + '">' + (x[0] === 14 ? '<em class="pl-rec">おすすめ</em>' : '') + '<span class="pl-gt"><b>' + x[1] + '</b><small>' + x[2] + '</small></span><span class="pl-until">' + md(x[0] - 1) + 'まで</span></button>';
      }).join('') + '<button class="t-choice" type="button" data-len="0" aria-pressed="' + own + '"><span class="pl-gt"><b>テストの日まで</b><small>終わる日を自分で決めます</small></span><span class="pl-until">' + (own ? md(DAYS - 1) + 'まで' : '日を選ぶ') + '</span></button></div>' +
        (own ? '<div class="pl-pick pl-endday"><label for="plEnd">さいごの日</label><select class="t-input" id="plEnd">' + Array.from({ length: 33 }, function (_, i) { return '<option value="' + (i + 3) + '"' + (i + 3 === D.len ? ' selected' : '') + '>' + dayName(i + 2) + '（' + (i + 3) + '日間）</option>'; }).join('') + '</select></div>' : '');
      foot.textContent = '次へ';
    } else if (sn() === 'goal' && HON) {
      t = '1日に何時間やる？'; hint = '平日と土日を、別々に決められます';
      body = '<div class="t-choices pl-goals pl-wds" role="group" aria-labelledby="plTitle">' + presets().map(function (g, i) {
        return '<button class="t-choice' + (i === 1 ? ' rec' : '') + '" type="button" data-wk="' + g[0] + '-' + g[1] + '" aria-pressed="' + (!custom && D.wd === g[0] && D.we === g[1]) + '">' + (i === 1 ? '<em class="pl-rec">おすすめ</em>' : '') + '<span class="pl-gt"><b>' + g[2] + '</b></span><span class="pl-wdv"><span>平日<b>' + jt(g[0]) + '</b></span><span>土日<b>' + jt(g[1]) + '</b></span></span></button>';
      }).join('') + '<button class="t-choice" type="button" data-wk="c" aria-pressed="' + custom + '"><span class="pl-gt"><b>自分で決める</b><small>30分ずつ えらべます</small></span><span></span></button></div>' +
        (custom ? [['wd', '平日'], ['we', '土日']].map(function (x) { return '<div class="pl-wst"><span>' + x[1] + '</span><div class="pl-step sm"><button type="button" data-ws="' + x[0] + '" data-d="-30" aria-label="' + x[1] + 'を30分へらす">−</button><output>' + jtH(D[x[0]]) + '</output><button type="button" data-ws="' + x[0] + '" data-d="30" aria-label="' + x[1] + 'を30分ふやす">＋</button></div></div>'; }).join('') : '') +
        '<div class="pl-sum" id="plSum"></div>';
      foot.textContent = '次へ';
    } else if (sn() === 'goal') {
      t = 'この冬休み、何時間やる？'; hint = '15日間の合計です。迷ったら「おすすめ」を選ぼう';
      body = '<div class="t-choices pl-goals" role="group" aria-labelledby="plTitle">' + GOALS.map(function (g) {
        var on = !custom && D.goal === g[0], rec = g[0] === recGoal();
        return '<button class="t-choice' + (rec ? ' rec' : '') + '" type="button" data-goal="' + g[0] + '" aria-pressed="' + on + '">' + (rec ? '<em class="pl-rec">おすすめ</em>' : '') + '<span class="pl-gl"><b>' + g[0] + '</b><small>時間</small></span><span class="pl-gt"><b>' + g[1] + '</b><small>1日 約' + jt(round10(g[0] * 60 / DAYS)) + '</small></span>' + meter(GOALS.indexOf(g) + 1) + '</button>';
      }).join('') +
        '<button class="t-choice" type="button" data-goal="c" aria-pressed="' + custom + '"><span class="pl-gl"><b>?</b><small>時間</small></span><span class="pl-gt"><b>自分で決める</b><small id="plCustomD">5時間ずつ えらべます</small></span><span class="pl-meter"></span></button></div>' +
        '<div class="pl-step" id="plCustom"' + (custom ? '' : ' hidden') + '><button type="button" data-st="-5" aria-label="5時間へらす">−</button><output id="plCustomV">' + jtH((D.goal || 60) * 60) + '</output><button type="button" data-st="5" aria-label="5時間ふやす">＋</button></div>' +
        '<p class="pl-note">' + (recGoal() === 100 ? '受験生は100時間がおすすめ。部活や学校の宿題が多い人は50時間から' : '部活や学校の宿題がある人は、50時間がおすすめ。受験生は100時間') + '</p>';
      foot.textContent = '次へ';
    } else if (sn() === 'off') {
      t = '勉強しない日は ある？'; hint = '押すと「休み」になります。なければ、そのまま次へ';
      var cells = '', nye = D.off.indexOf(8) >= 0 && D.off.indexOf(9) >= 0;
      for (var i = 0; i < DAYS; i++) {
        var a = dayAt(i), off = D.off.indexOf(i) >= 0;
        if (HON && !i) cells += ['月', '火', '水', '木', '金', '土', '日'].map(function (w) { return '<em>' + w + '</em>'; }).join('') + new Array((a.wd + 6) % 7 + 1).join('<u></u>');
        cells += '<button type="button" data-off="' + i + '" aria-pressed="' + off + '" class="' + (a.wd === 0 ? 'sun' : a.wd === 6 ? 'sat' : '') + '"><b>' + a.m + '/' + a.d + '</b><span>' + (off ? '休み' : HON ? '' : i === 8 ? '大みそか' : i === 9 ? '元日' : a.w) + '</span></button>';
      }
      if (HON) { var sunOff = true; for (var z = 0; z < DAYS; z++) if (dayAt(z).wd === 0 && D.off.indexOf(z) < 0) sunOff = false; body = '<button type="button" class="pl-quick" data-sunoff aria-pressed="' + sunOff + '"><i>' + (sunOff ? CK : '') + '</i>日曜を休みにする</button><div class="pl-cal wk">' + cells + '</div><div class="pl-sum" id="plSum"></div>'; }
      else body = '<button type="button" class="pl-quick" data-nye aria-pressed="' + nye + '"><i>' + (nye ? CK : '') + '</i>大みそか・元日を休みにする</button><div class="pl-cal">' + cells + '</div><div class="pl-sum" id="plSum"></div>';
      foot.textContent = '次へ';
    } else if (sn() === 'subs') {
      t = 'どの教科をやる？'; hint = 'やる教科を、ぜんぶ押してください（あとから足せます）';
      body = '<div class="pl-subs" role="group" aria-label="やる教科">' + SUBJ.map(function (x) {
        return '<button type="button" class="pl-k-' + x.k + '" data-sub="' + x.k + '" aria-pressed="' + (D.subs.indexOf(x.k) >= 0) + '"><i class="dot"></i><span><b>' + x.n + '</b>' + (x.k === 'ot' ? '<small>宿題・過去問・検定など</small>' : '') + '</span><i class="mk">' + CK + '</i></button>';
      }).join('') + '</div>';
      foot.textContent = '次へ';
    } else {
      t = '何を使ってやる？'; hint = '押して選ぶだけ。ページ数は、あとで入れてもOKです';
      if (HON && (D.from === 'next' || D.from === 'camp')) hint = '前の計画の教材を、のこりの所から入れてあります。足す・外すもOK';
      body = (HON ? '<div class="pl-spec"><span><b>' + spanName(DAYS) + '</b>' + md(0) + '〜' + md(DAYS - 1) + '</span><span><b>平日 ' + jt(D.wd) + '</b>土日 ' + jt(D.we) + '</span><button type="button" data-back0>変える</button></div>' : '') + '<div class="pl-sum" id="plSum"></div><div id="plSecs"></div><div id="plPicked"></div>';
      foot.textContent = goLabel();
    }
    $('plTitle').textContent = t; $('plHint').textContent = hint; $('plHint').hidden = !hint; $('plOpts').innerHTML = body;
    $('plFace').src = sn() === 'mats' ? FACE.cheer : step === -1 ? ART.start : FACE.calm;
    if (dir && dir !== 'stay') { el.classList.remove('ip-fwd', 'ip-back'); void el.offsetWidth; el.classList.add(dir > 0 ? 'ip-fwd' : 'ip-back'); }
    bindStep(); check();
    window.scrollTo(0, y);
  }
  function goLabel() { return HON ? 'この' + spanName(DAYS) + 'で始める' : plan() ? 'この形で作り直す' : '計画を作る'; }
  function books() { return window.IPBooks || []; }
  function grade() { return lv() <= 9 ? 'j' : 'h'; }
  function fitGrade(b) { return b[7] === 'a' || b[7] === grade(); }
  function fromRow(b) { return { k: b[0], name: b[2], unit: b[3], total: b[4], how: b[5], min: b[6], group: b[1] }; }
  function subChips(k) {   // ④で教科ごとに出す札：基本 → その学年でよく使う本（4つまで）→ 自分の教材 → 選んだ物
    var out = [], names = {};
    var add = function (x) { if (names[x.name]) return; names[x.name] = 1; out.push(x); };
    books().filter(function (b) { return b[0] === k && b[8] === 2 && fitGrade(b); }).forEach(function (b) { add(fromRow(b)); });
    books().filter(function (b) { return b[0] === k && b[8] === 1 && fitGrade(b); }).slice(0, 4).forEach(function (b) { add(fromRow(b)); });
    (D.mine || []).filter(function (x) { return x.k === k; }).forEach(function (x) { add({ k: k, name: x.name, unit: x.unit, total: x.total, how: x.how, min: x.min, mine: 1 }); });
    D.mats.filter(function (m) { return m.k === k && m.name; }).forEach(function (m) { add({ k: k, name: m.name, unit: m.unit, how: m.how, min: m.min, picked: 1 }); });
    return out;
  }
  function picked(k, name) { return D.mats.filter(function (m) { return m.k === k && m.name === name; })[0]; }
  function pick(x, on) {   // 札を押す：教材を足す（はじめは「毎日つづける」。範囲はあとで）／外す
    var have = picked(x.k, x.name);
    if (have && !on) D.mats = D.mats.filter(function (m) { return m !== have; });
    if (!have && on) {
      D.mats.push({ id: newId(D), k: x.k, name: x.name, how: 'daily', unit: x.unit || '', min: x.min || 30, a: 0, b: DAYS - 1, note: '' });
      if (D.subs.indexOf(x.k) < 0) D.subs.push(x.k);
    }
    if (D.auto) alloc();
  }
  function bindStep() {
    var o = $('plOpts');
    o.querySelectorAll('[data-len]').forEach(function (b) {
      b.onclick = function () { var n = +b.dataset.len; D.byDate = !n; if (n) D.len = n; reSpan(); drawStep('stay'); if (n) setTimeout(function () { if (sn() === 'span') go(1); }, 260); };
    });
    if ($('plEnd')) $('plEnd').onchange = function () { D.len = +this.value; reSpan(); drawStep('stay'); };
    o.querySelectorAll('[data-wk]').forEach(function (b) {
      b.onclick = function () {
        if (b.dataset.wk === 'c') { custom = true; return drawStep('stay'); }
        var v = b.dataset.wk.split('-'); custom = false; D.wd = +v[0]; D.we = +v[1]; reSpan(); if (D.auto || D.from !== 'new') { D.auto = true; alloc(); } drawStep('stay'); setTimeout(function () { if (sn() === 'goal') go(1); }, 260);
      };
    });
    o.querySelectorAll('[data-ws]').forEach(function (b) { b.onclick = function () { var k = b.dataset.ws; D[k] = Math.max(30, Math.min(DAYMAX, D[k] + +b.dataset.d)); reSpan(); D.auto = true; alloc(); drawStep('stay'); }; });
    var so = o.querySelector('[data-sunoff]');
    if (so) so.onclick = function () {
      var on = so.getAttribute('aria-pressed') === 'true', sun = []; for (var i = 0; i < DAYS; i++) if (dayAt(i).wd === 0) sun.push(i);
      D.off = D.off.filter(function (x) { return sun.indexOf(x) < 0; }); if (!on) D.off = D.off.concat(sun);
      if (onDays() < 1) { D.off = []; IP.toast('1日は勉強する日を残してください'); }
      drawStep('stay');
    };
    var b0 = o.querySelector('[data-back0]'); if (b0) b0.onclick = function () { step = 0; drawStep(-1); };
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
        drawStep('stay');
      };
    });
    var nye = o.querySelector('[data-nye]');
    if (nye) nye.onclick = function () {
      var on = D.off.indexOf(8) >= 0 && D.off.indexOf(9) >= 0;
      D.off = D.off.filter(function (x) { return x !== 8 && x !== 9; }); if (!on) D.off.push(8, 9);
      if (onDays() < 1) { D.off = D.off.filter(function (x) { return x !== 8 && x !== 9; }); return IP.toast('1日は勉強する日を残してください'); }
      drawStep('stay');
    };
    o.querySelectorAll('[data-sub]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.sub, i = D.subs.indexOf(k);
        if (i >= 0) D.subs.splice(i, 1); else D.subs.push(k);
        D.subs.sort(function (a, c) { return SUBJ.map(function (x) { return x.k; }).indexOf(a) - SUBJ.map(function (x) { return x.k; }).indexOf(c); });
        b.setAttribute('aria-pressed', String(i < 0)); check();
      };
    });
  }
  function drawMatsStep() {   // ④：教科ごとの札・選んだ教材と1日の時間
    var secs = D.subs.map(function (k) {
      var ms = D.mats.filter(function (m) { return m.k === k; }), mins = ms.length ? sum(ms.map(function (m) { return m.how === 'once' ? 0 : m.min; })) : q15(perDay() / D.subs.length);
      return '<section class="pl-ss pl-k-' + k + '"><h4><i></i>' + SN[k] + '<span>' + (HON ? '平日' : '1日 約') + jt(mins) + '</span></h4><div class="pl-chips2">' + subChips(k).map(function (x, j) {
        var on = !!picked(k, x.name);
        return '<button type="button" data-chip="' + k + ':' + j + '" aria-pressed="' + on + '"><i>' + (on ? CK : PLUS) + '</i><span class="t">' + esc(x.name) + '</span>' + (x.mine ? '<em>自分</em>' : '') + '</button>';
      }).join('') + '<button type="button" class="more" data-chipfind="' + k + '">' + SEARCH + 'ほかの教材</button></div>' +
        (ms.length ? '' : '<p class="pl-ss-n">選ばなければ「' + SN[k] + 'の勉強」として入ります</p>') + '</section>';
    }).join('');
    $('plSecs').innerHTML = secs;
    var list = D.mats.filter(function (m) { return D.subs.indexOf(m.k) >= 0; });
    $('plPicked').innerHTML = list.length ? '<h3 class="pl-pk-h">選んだ教材と、' + (HON ? '平日' : '') + '1日にかける時間<small>時間は目標から自動で割り振っています。−／＋ で直せます' + (HON && WK !== 1 ? '。土日は自動で変わります' : '') + '</small></h3><ul class="pl-plist">' + list.map(function (m) {
      return '<li class="pl-k-' + m.k + '"><button type="button" class="nm" data-edit="' + m.id + '"><i></i><span><b>' + esc(matName(m)) + '</b><small>' + esc(matLine(m)) + '<em>ページ数・期間を決める' + CHEV + '</em></small></span></button>' +
        '<div class="pl-ctl"><span>' + (m.how === 'once' ? 'かける時間' : HON ? '平日1日にかける時間' : '1日にかける時間') + '</span>' +
        (m.how === 'once' ? '<span class="pl-once">' + jt(m.min) + '</span>' : '<span class="pl-w"><button type="button" data-pm="' + m.id + '" data-d="-15" aria-label="15分へらす"' + (m.min <= 15 ? ' disabled' : '') + '>−</button><output>' + jt(m.min) + '</output><button type="button" data-pm="' + m.id + '" data-d="15" aria-label="15分ふやす">＋</button></span>') + '</div></li>';
    }).join('') + '</ul>' : '';
    var S = $('plOpts');
    S.querySelectorAll('[data-chip]').forEach(function (b) {
      b.onclick = function () { var k = b.dataset.chip.split(':')[0], x = subChips(k)[+b.dataset.chip.split(':')[1]]; pick(x, b.getAttribute('aria-pressed') !== 'true'); check(); };
    });
    S.querySelectorAll('[data-chipfind]').forEach(function (b) { b.onclick = function () { matSheet(null, null, 'draft', null, b.dataset.chipfind); }; });
    S.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { matSheet(b.dataset.edit, null, 'draft'); }; });
    S.querySelectorAll('[data-pm]').forEach(function (b) { b.onclick = function () { var m = matOf(D, b.dataset.pm); m.min = Math.max(15, Math.min(DAYMAX, m.min + +b.dataset.d)); D.auto = false; check(); }; });
  }
  function check() {
    var foot = $('plNext'), pd, hv;
    if (step === -1) { foot.disabled = false; return; }
    if (sn() === 'span') { foot.disabled = false; return; }
    if (HON && (sn() === 'goal' || sn() === 'off')) {
      var tt = honTotal(); hv = heavy(Math.max(D.wd, D.we));
      $('plSum').innerHTML = '<div class="pl-sum-h"><span>' + spanName(DAYS) + 'の合計</span><b>' + jtH(round10(tt)) + '</b></div><div class="pl-sum-f"><span>勉強する日 <b>' + onDays() + '日</b>・休み <b>' + D.off.length + '日</b></span></div>' + (hv ? '<p class="hv' + hv + '">' + heavyMsg(hv) + '</p>' : '');
      foot.disabled = hv === 4; return;
    }
    if (sn() === 'goal') { if (custom) $('plCustomD').textContent = '1日 約' + jt(round10(D.goal * 60 / DAYS)); foot.disabled = !D.goal; return; }
    if (sn() === 'off') {
      pd = perDay(); hv = heavy(pd);
      $('plSum').innerHTML = '<div class="pl-sum-h"><span>1日あたり</span><b class="hv' + hv + '">' + jtH(round10(pd)) + '</b></div>' +
        '<div class="pl-gauge hv' + hv + '"><i style="width:' + Math.min(100, pd / 960 * 100).toFixed(1) + '%"></i><u style="left:75%"></u><u style="left:87.5%"></u></div>' +
        '<div class="pl-sum-f"><span>勉強する日 <b>' + onDays() + '日</b>・休み <b>' + D.off.length + '日</b></span><span>目安は12時間まで</span></div>' +
        (hv ? '<p class="hv' + hv + '">' + heavyMsg(hv) + '</p>' : '');
      foot.disabled = hv === 4; return;
    }
    if (sn() === 'subs') { foot.disabled = !D.subs.length; return; }
    drawMatsStep();
    var want = perDay(); pd = draftTotal(); hv = heavy(HON ? pd * Math.max(1, WK) : pd); var one = HON ? '平日1日' : '1日';
    var diff = Math.round((want - pd) / 15) * 15;
    $('plSum').innerHTML = '<div class="pl-sum-h"><span>' + one + 'にやる時間</span><b class="hv' + hv + '">' + jtH(round10(pd)) + '</b></div>' +
      '<div class="pl-gauge hv' + hv + '"><i style="width:' + (want ? Math.min(100, pd / want * 100) : 0).toFixed(1) + '%"></i></div>' +
      '<div class="pl-sum-f"><span>目標の' + one + (HON ? '' : 'あたり') + ' <b>' + jt(round10(want)) + '</b></span><span>' + (Math.abs(diff) < 15 ? 'ぴったり' : diff > 0 ? 'あと ' + jt(diff) : jt(-diff) + ' 多い') + '</span></div>' +
      (hv ? '<p class="hv' + hv + '">' + heavyMsg(hv) + '</p>' : '') +
      (!D.auto && Math.abs(diff) >= 15 ? '<button class="pl-fill" type="button" id="plFit">目標に合わせて、時間をそろえる</button>' : '');
    if ($('plFit')) $('plFit').onclick = function () { D.auto = true; alloc(); check(); IP.toast('目標の時間に合わせて、そろえました'); };
    foot.disabled = !D.subs.length || hv === 4;
  }
  function go(d) {
    if (HON && step + d < (D.from === 'new' ? -1 : 0)) return openHon();
    if (step + d < (plan() ? 0 : -1) && !HON) { if (plan()) view(); else if (!(window.CampShell && CampShell.back())) IP.showTab('win'); return; }   // まだの人は、来たタブへ
    if (step + d >= NSTEP) return build();
    step += d; drawStep(d);
  }
  /* 本入部の前の人に、1/7 から見せる見本：その人の冬休みの計画の残りから作った「次の2週間」（本入部した後の「引きついで作る」と同じ作り方） */
  function teasePlan() {
    var c = IP.st.camp; if (!c || !c.plan) return null;
    var k = [START, DAYS, END, HON, WK, peek, D, step, custom], out = null;
    try {
      D = null; draftH('camp', c.plan); D.start = Math.max(D.start, CAMP_E); reSpan();
      if (D.mats.length) out = { start: msIso(START), days: DAYS, plan: spreadAll({ v: 2, wd: D.wd, we: D.we, goal: Math.round(honTotal() / 60), off: [], mats: clone(D.mats), mine: [], days: [] }), days3: null };
      if (out) out.days3 = [0, 1, 2].map(function (i) { return { t: dayName(i), m: dayMin(out.plan.days[i]), x: out.plan.days[i].map(function (y) { var m = matOf(out.plan, y.id); return { k: m.k, n: matName(m), r: y.from != null ? rangeText(m.unit, y.from, y.to) : '' }; }) }; });
    } catch (e) { out = null; }
    START = k[0]; DAYS = k[1]; END = k[2]; HON = k[3]; WK = k[4]; peek = k[5]; D = k[6]; step = k[7]; custom = k[8];
    return out;
  }
  function tease() {   // 計画のタブ（1/7 から・本入部していない合宿生）
    var t = teasePlan(), c = IP.st.camp, me = (c && c.me) || {}; if (!t) return '';
    try { localStorage.setItem('ip_print_demo', JSON.stringify({ plan: t.plan, done: {}, start: t.start, days: t.days, pen: me.pen || '', code: '', lv: me.lv || lv() })); } catch (e) {}
    return '<section class="pl-tease"><h3>あなたの次の2週間</h3><p>冬休みの計画の、のこった所から作りました</p><ul>' + t.days3.map(function (d) {
      return '<li><div class="h"><b>' + d.t + '</b><span>' + jt(d.m) + '</span></div>' + d.x.slice(0, 4).map(function (x) { return '<div class="i pl-k-' + x.k + '"><i></i><span>' + esc(x.n) + '</span><b>' + esc(x.r) + '</b></div>'; }).join('') + '</li>';
    }).join('') + '</ul><div class="pl-pvbox"><iframe src="/app/ippan/print.html#t=demo&k=all" tabindex="-1" aria-hidden="true" title="見本"></iframe><span class="pl-pvtag">印刷も、何回でも</span></div>' +
      '<button class="t-btn go" type="button" data-honnyubu="1">本入部して、つづきを始める</button><p class="s">冬休みの教材を引きついで、すぐに作れます。いつでもやめられます</p></section>';
  }

  /* ---------- やった記録のまとめ（週の1枚・月の記録。印刷ページも使う） ----------
     log … [{ d: 日付, x: [{ k, n, u, f, t, m, o }] }]（サーバーの logOf と同じ形）。いまの計画の分は、画面の計画から作って足す */
  function mergeLog(log, c) {
    var out = (log || []).slice(); if (!c || !c.plan) return out;
    out = out.filter(function (r) { return r.d < c.start; });
    c.plan.days.forEach(function (d, i) {
      if (!d.length) return; var dn = (c.done || {})[i] || [];
      out.push({ d: msIso(isoMs(c.start) + i * 86400e3), x: d.map(function (y) { var m = matOf(c.plan, y.id) || {}, o = { k: m.k || 'ot', n: m.name || '', u: m.unit || '', m: y.min, o: dn.indexOf(y.id) >= 0 ? 1 : 0 }; if (y.from != null) { o.f = y.from; o.t = y.to; } return o; }) });
    });
    return out;
  }
  function stat(log, a, b) {   // a〜b（日付）のまとめ。連続は、休みの日（予定が無い日）をとばして数える
    var o = { min: 0, did: 0, n: 0, ok: 0, days: 0, streak: 0, by: {}, subj: {}, mats: [] }, run = 0, ix = {};
    log.filter(function (r) { return r.d >= a && r.d <= b; }).sort(function (x, y) { return x.d < y.d ? -1 : 1; }).forEach(function (r) {
      var did = 0; r.x.forEach(function (x) {
        o.min += x.m; o.n++; if (!x.o) return; did += x.m; o.ok++; o.subj[x.k] = (o.subj[x.k] || 0) + x.m;
        var key = x.k + '|' + x.n, m = ix[key]; if (!m) { m = ix[key] = { k: x.k, n: x.n || SN[x.k] + 'の勉強', u: x.u, min: 0, cnt: 0, days: 0 }; o.mats.push(m); }
        m.min += x.m; m.days++; if (x.f != null) { m.u = x.u; m.cnt += x.t - x.f + 1; m.f = m.f == null ? x.f : Math.min(m.f, x.f); m.t = m.t == null ? x.t : Math.max(m.t, x.t); }
      });
      o.by[r.d] = { did: did, min: sum(r.x.map(function (x) { return x.m; })) }; o.did += did;
      if (did) { o.days++; run++; o.streak = Math.max(o.streak, run); } else run = 0;
    });
    o.mats.sort(function (x, y) { return y.min - x.min; }); return o;
  }
  function isoAdd(d, n) { return msIso(isoMs(d) + n * 86400e3); }
  function monOf(ms) { return msIso(ms - ((new Date(ms + 9 * 3600e3).getUTCDay() + 6) % 7) * 86400e3); }   // その週の月曜
  function weeks() { var out = [], e = msIso(END - 86400e3); for (var w = monOf(START); w <= e; w = isoAdd(w, 7)) out.push(w); return out; }   // いまの計画にかかる週
  function weekNow() { var w = monOf(todayMs()), L = weeks(); if (isoAdd(w, 6) === msIso(todayMs()) && L.indexOf(isoAdd(w, 7)) >= 0) w = isoAdd(w, 7); return L.indexOf(w) >= 0 ? w : L[L.length - 1]; }   // 日曜は、次の週
  function ymEnd(ym) { var y = +ym.slice(0, 4), m = +ym.slice(5); return ym + '-' + new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function ymName(ym) { return +ym.slice(5) + '月'; }
  function hlog() { return mergeLog(H() && H().log, H() && H().cur); }
  function months() { var L = hlog(), t = msIso(todayMs()), out = []; L.forEach(function (r) { var k = r.d.slice(0, 7); if (r.d <= t && out.indexOf(k) < 0) out.push(k); }); if (!out.length) out.push(t.slice(0, 7)); return out.sort().reverse(); }
  function printed(k, v) { try { if (v) localStorage.setItem('ip_pr_' + k, v); return localStorage.getItem('ip_pr_' + k) || ''; } catch (e) { return ''; } }
  /** 「できました」の札：日曜と月曜に週の1枚・1日〜5日に先月の記録。刷ったら消える */
  function gives() {
    if (!HON || !plan() || isLocked()) return '';
    var t = msIso(todayMs()), dw = new Date(todayMs() + 9 * 3600e3).getUTCDay(), h = '', w = weekNow();
    var card = function (k, v, a, b) { return '<button type="button" class="pl-give" data-give="' + k + '" data-v="' + v + '"><span class="pl-paper ' + k + '" aria-hidden="true"><u></u><span>' + (k === 'week' ? '<i></i><i></i><i></i><i></i>' : new Array(16).join('<i></i>')) + '</span></span><span><b>' + a + '</b><small>' + b + '</small></span>' + CHEV + '</button>'; };
    if ((dw === 0 && w > t) || (dw === 1 && w === t)) if (printed('week') !== w) h += card('week', w, (dw ? '今週' : '来週') + 'の1枚ができました', '先週できた所と、7日分の予定');
    if (+t.slice(8) <= 5) { var pm = msIso(isoMs(t.slice(0, 8) + '01') - 86400e3).slice(0, 7); if (printed('month') !== pm && stat(hlog(), pm + '-01', ymEnd(pm)).did) h += card('month', pm, ymName(pm) + 'の記録ができました', '1か月の積み上げを、1枚で見られます'); }
    return h;
  }

  function build() {
    var mats = clone(D.mats.filter(function (m) { return D.subs.indexOf(m.k) >= 0; }));
    D.subs.forEach(function (k) {   // 教材を選ばなかった教科は「◯◯の勉強」
      if (!mats.some(function (m) { return m.k === k; })) mats.push({ id: newId({ mats: mats }), k: k, name: '', how: 'daily', unit: '', min: q15(perDay() / D.subs.length), a: 0, b: DAYS - 1, note: '' });
    });
    if (HON) D.goal = Math.max(1, Math.min(840, Math.round(honTotal() / 60)));
    var p = spreadAll({ v: 2, wd: HON ? D.wd : undefined, we: HON ? D.we : undefined, goal: D.goal, off: D.off.slice().sort(function (a, b) { return a - b; }), mats: mats, mine: clone(D.mine || []), days: [] });
    var b = $('plNext'); b.disabled = true; b.textContent = '作っています…';
    save(p).then(function () { b.disabled = false; view(true); }).catch(function (e) { b.disabled = false; check(); b.textContent = goLabel(); IP.toast(e.message === 'locked' ? lockMsg() : e.kept ? '計画は残してあります。つなぎ直しています' : '保存できませんでした。もう一度押してください'); });
  }
  function save(p) {
    var c = IP.st.camp;
    if (HON) {
      var iso = msIso(START), o = H();
      if (IP.PV) { var k = o.cur && o.cur.start === iso; if (o.cur && !k) o.past = [{ start: o.cur.start, days: 5, min: 1500, did: 1080, n: 34, ok: 26 }].concat(o.past || []); o.cur = { start: iso, days: DAYS, plan: p, done: k ? o.cur.done : {}, locked: false }; return Promise.resolve(); }
      return IP.api('hplan_save', { start: iso, days: DAYS, plan: p }).then(function (d) { IP.st.hplan = d.hplan; keepFlag(); });
    }
    if (IP.PV) { var old = c.plan; c.plan = { plan: p, done: old ? old.done : {}, locked: false }; return Promise.resolve(); }
    return IP.api('plan_save', { plan: p }).then(function (d) { c.plan = d.plan; });
  }
  function saveEdit(p, msg) {   // 計画の画面から直した時
    return save(p).then(function () { closeSheet(); view(); if (msg) IP.toast(msg); }).catch(function (e) { IP.toast(e.message === 'locked' ? lockMsg() : e.kept ? '計画は残してあります。つなぎ直しています' : '保存できませんでした。もう一度押してください'); throw e; });
  }

  /* ---------- 教材を足す・直す（下から出る画面）：さがす → くわしく（進め方・範囲・時間）。期間とメモは「くわしく」にたたむ ---------- */
  var MS = null;   // { stage: 'find'|'form', m, id（直す時の元の id）, where: 'draft'|'plan', day（その日に1回だけ足す時）, q, fk, more }
  function srcOf(where) { return where === 'draft' ? D : plan().plan; }
  function matSheet(id, preset, where, day, fk) {   // fk … ④の「ほかの教材」：その教科でしぼり、押すだけで足す（quick）
    var src = srcOf(where);
    MS = { stage: 'find', m: null, id: id || null, where: where, day: day == null ? null : day, q: '', fk: fk || '', more: false, quick: where === 'draft' && fk != null };
    if (id) { MS.m = clone(matOf(src, id)); MS.stage = 'form'; }
    else if (preset) { MS.m = newMat(preset); MS.stage = 'form'; }
    if (MS.stage === 'find') drawFind(); else drawForm();
    openSheet();
  }
  function newMat(x) {   // 候補（または自分で入れた名前）から、教材の下書きを作る
    var t0 = MS.where === 'plan' ? Math.min(from0(), DAYS - 1) : 0;
    var m = { id: '', k: x.k || 'en', name: x.name || '', how: x.how || 'range', unit: x.unit == null ? 'p' : x.unit, min: x.min || 60, a: t0, b: DAYS - 1, note: '' };
    if (m.how === 'range') { m.from = 1; m.to = x.total || null; if (!m.unit) m.unit = 'p'; }
    if (m.how === 'once') { m.a = m.b = t0; }
    if (MS.day != null) { m.how = 'once'; m.a = m.b = MS.day; delete m.from; delete m.to; }
    m.custom = !!x.custom; m.book = !!x.group || !!x.mine; m.total = x.total || null;
    return m;
  }
  function norm(x) {   // さがす時の言葉：カタカナ→ひらがな・全角→半角・小文字・空白と記号を取る
    return String(x || '').normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }).replace(/[\s・（）()「」＋+、,.。ー-]/g, '');
  }
  function findRows() {
    var q = norm(MS.q), fk = MS.fk, src = srcOf(MS.where), out = [];
    (src.mine || []).forEach(function (x) { if ((!fk || x.k === fk) && (!q || norm(x.name).indexOf(q) >= 0)) out.push({ mine: 1, k: x.k, name: x.name, unit: x.unit, total: x.total, how: x.how || 'range', min: x.min || 60, group: '自分の教材' }); });
    books().forEach(function (b) {
      if (fk && b[0] !== fk) return;
      if (q) { if (norm(b[2] + b[1] + b[9]).indexOf(q) < 0) return; } else if (!fitGrade(b)) return;
      out.push(fromRow(b));
    });
    if (!q && !fk) out.sort(function (a, b) { return (b.mine || 0) - (a.mine || 0); });
    return out;
  }
  function drawFind() {
    var h = GRAB + '<div class="pl-sh-h"><h3>' + (MS.day != null ? dayName(MS.day) + 'に足す' : '教材をさがす') + '</h3><span></span></div>' +
      '<div class="pl-search">' + SEARCH + '<label class="t-sr" for="plQ2">教材の名前</label><input class="t-input" id="plQ2" type="search" autocomplete="off" enterkeyhint="search" placeholder="名前でさがす（例：シス単）" value="' + esc(MS.q) + '"></div>' +
      '<div class="pl-fk" role="radiogroup" aria-label="教科でしぼる">' + [{ k: '', n: 'すべて' }].concat(SUBJ).map(function (s) { return '<button type="button" role="radio" class="' + (s.k ? 'pl-k-' + s.k : '') + '" data-fk="' + s.k + '" aria-checked="' + (MS.fk === s.k) + '">' + (s.k ? '<i></i>' : '') + s.n + '</button>'; }).join('') + '</div>' +
      '<div id="plRes"></div>';
    $('plSheet').innerHTML = h;
    $('plQ2').oninput = function () { MS.q = this.value; drawRes(); };
    $('plSheet').querySelectorAll('[data-fk]').forEach(function (b) { b.onclick = function () { MS.fk = b.dataset.fk; $('plSheet').querySelectorAll('[data-fk]').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); }); drawRes(); }; });
    drawRes();
  }
  function drawRes() {
    var rows = findRows(), q = MS.q.trim(), shown = rows.slice(0, MS.more ? 200 : 24), h = '';
    if (q) h += '<button type="button" class="pl-own" data-own>' + PLUS + '<span><b>「' + esc(q.slice(0, 30)) + '」を自分の教材として足す</b><small>あなたの候補に残ります（ほかの人には出ません）</small></span></button>';
    if (!rows.length) h += '<div class="pl-none"><img class="t-ou" src="' + ART.search + '" alt=""><p>' + (q ? '候補にはありませんでした。上のボタンで、そのまま足せます' : 'この教科の候補はありません') + '</p></div>';
    else {
      var last = '';
      h += '<ul class="pl-hits">' + shown.map(function (r, i) {
        var g = r.mine ? '自分の教材' : (q || MS.fk ? r.group : (r.group || '')), head = '';
        if (!q && g !== last) { head = '<li class="pl-rh">' + esc(g) + '</li>'; last = g; }
        return head + '<li><button type="button" class="pl-k-' + r.k + '" data-r="' + i + '"><i></i><span><b>' + esc(r.name) + '</b><small>' + SN[r.k] + (q ? '・' + esc(r.group || '') : '') + (r.total ? '・全' + amount(r.unit, r.total) : '') + (r.how === 'daily' ? '・毎日' : r.how === 'once' ? '・1回' : '') + '</small></span>' + PLUS + '</button></li>';
      }).join('') + '</ul>';
      if (rows.length > shown.length) h += '<button type="button" class="pl-more" data-more>ほかの候補も見る（あと' + (rows.length - shown.length) + '冊）</button>';
    }
    $('plRes').innerHTML = h;
    var R = $('plRes');
    var quickAdd = function (x, own) {   // ④から：押すだけで足す（はじめは「毎日つづける」）
      if (picked(x.k, x.name)) { closeSheet(); return IP.toast('「' + x.name + '」はもう入っています'); }
      pick(x, true); if (own) remember(D, { custom: true, k: x.k, name: x.name, unit: x.unit, how: 'daily', min: x.min });
      closeSheet(); check(); IP.toast('「' + x.name + '」を足しました');
    };
    R.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { var r = shown[+b.dataset.r]; if (MS.quick) return quickAdd(r); MS.m = newMat(r); MS.stage = 'form'; drawForm(); $('plSheet').scrollTop = 0; }; });
    if (R.querySelector('[data-own]')) R.querySelector('[data-own]').onclick = function () {
      if (MS.quick) return quickAdd({ k: MS.fk || 'ot', name: q.slice(0, 30), unit: 'p', how: 'daily', min: 30 }, true);
      MS.m = newMat({ k: MS.fk || 'ot', name: q.slice(0, 30), custom: true }); MS.stage = 'form'; drawForm(); $('plSheet').scrollTop = 0;
    };
    if (R.querySelector('[data-more]')) R.querySelector('[data-more]').onclick = function () { MS.more = true; drawRes(); };
  }
  function num(v) { v = String(v == null ? '' : v).normalize('NFKC').replace(/[^\d]/g, ''); return v === '' ? null : Math.min(99999, +v); }
  function dayOpts(sel, from, to) { var o = ''; for (var q = from || 0; q <= (to == null ? DAYS - 1 : to); q++) o += '<option value="' + q + '"' + (q === sel ? ' selected' : '') + '>' + dayName(q) + '</option>'; return o; }
  // 進め方の小さい図（15日間の様子）：範囲＝階段をのぼって旗・毎日＝同じ高さがつづく・1回＝1日だけ
  var HOWPIC = {
    range: '<svg viewBox="0 0 64 30" aria-hidden="true">' + [5, 9, 13, 17, 21].map(function (h, i) { return '<rect class="k" x="' + (4 + i * 9) + '" y="' + (28 - h) + '" width="6" height="' + h + '" rx="1.5"/>'; }).join('') + '<path class="fl" d="M52 28V4"/><path class="k" d="M52 4l9 3.5-9 3.5z"/></svg>',
    daily: '<svg viewBox="0 0 64 30" aria-hidden="true">' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<rect class="k" x="' + (6 + i * 9) + '" y="14" width="6" height="14" rx="1.5"/>'; }).join('') + '</svg>',
    once: '<svg viewBox="0 0 64 30" aria-hidden="true">' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<rect class="' + (i === 3 ? 'k' : 'g') + '" x="' + (6 + i * 9) + '" y="' + (i === 3 ? 8 : 24) + '" width="6" height="' + (i === 3 ? 20 : 4) + '" rx="1.5"/>'; }).join('') + '</svg>'
  };
  var HOWEX = { range: '問題集・単語帳', daily: '音読・計算', once: '過去問・模試' };
  var HOWD = { range: '終わらせたい所を、勉強する日に自動で分けます', daily: '毎日、同じ時間だけやります。ページは決めなくてOK', once: '選んだ1日だけに入れます' };
  var ENDQ = { p: 'やりたい所の、最後のページの番号', q: 'やりたい所の、最後の問題の番号', w: 'やりたい所の、最後の単語の番号', u: '最後に見る講の番号', c: '最後の章の番号', t: 'ぜんぶで何回分か' };
  var SHELF = { en: '英', ma: '数', ja: '国', sc: '理', so: '社', ot: '他' };
  function bookOf(m) { return books().filter(function (b) { return b[0] === m.k && b[2] === m.name; })[0] || null; }
  function mineOf(src, m) { return (src.mine || []).filter(function (x) { return x.name === m.name; })[0] || null; }
  function drawForm() {
    var m = MS.m, src = srcOf(MS.where);
    if (MS.id && !MS.known) {   // 直す時：候補の本か、自分で足した物かを思い出す（単位・全部の数も）
      var bk = bookOf(m), mi = mineOf(src, m); MS.known = 1;
      m.book = !!bk; m.custom = !bk && !!mi; m.total = bk ? bk[4] : mi ? mi.total : null;
      if (!m.unit && (bk || mi)) m.unit = bk ? bk[3] : mi.unit;
    }
    var free = m.custom || !m.book, un = UN[m.unit] || '';   // 自分で入れた物・前からある物は、名前・教科・単位も選べる
    var h = GRAB + '<div class="pl-sh-h">' + (MS.id ? '<h3>教材を直す</h3>' : '<button type="button" class="pl-back" id="plMback">' + BACK + 'さがし直す</button>') + '<span></span></div>';
    h += '<div class="pl-mhead pl-k-' + m.k + '"><span class="pl-cover" aria-hidden="true"><b>' + SHELF[m.k] + '</b></span><div>' +
      (free ? '<label class="t-sr" for="plMn">教材の名前</label><input class="pl-mname" id="plMn" maxlength="30" autocomplete="off" value="' + esc(m.name) + '" placeholder="' + SN[m.k] + 'の勉強">' : '<h4 class="pl-mtitle">' + esc(m.name) + '</h4>') +
      '<small>' + SN[m.k] + (m.custom ? '・自分の教材' : '') + (m.total ? '・全' + amount(m.unit, m.total) : '') + '</small></div></div>';
    if (free) h += '<div class="pl-chips sm" role="radiogroup" aria-label="教科">' + SUBJ.map(function (s) { return '<button type="button" role="radio" class="pl-k-' + s.k + '" data-mk="' + s.k + '" aria-checked="' + (m.k === s.k) + '"><i></i>' + s.n + '</button>'; }).join('') + '</div>';
    h += '<div class="pl-f"><span class="pl-fl">どうやって進める？</span><div class="pl-hows pl-k-' + m.k + '" role="radiogroup" aria-label="進め方">' + HOW.map(function (x) { return '<button type="button" role="radio" data-mh="' + x[0] + '" aria-checked="' + (m.how === x[0]) + '">' + HOWPIC[x[0]] + '<b>' + x[1] + '</b><small>' + HOWEX[x[0]] + '</small></button>'; }).join('') + '</div><p class="pl-howd">' + HOWD[m.how] + '</p></div>';
    if (m.how === 'once') h += '<div class="pl-f"><label class="pl-fl" for="plMa">いつやる？</label><select class="t-input" id="plMa">' + dayOpts(m.a) + '</select></div>';
    if (m.how !== 'daily') {
      var T = m.total, half = T ? Math.floor(T / 2) : 0, q = T && m.how === 'range' ? [['ぜんぶ', 1, T], ['前半', 1, half], ['後半', half + 1, T]] : [];
      h += '<div class="pl-f"><span class="pl-fl">' + (m.how === 'range' ? 'どこからどこまでやる？' : 'やる所<small>なくてもOK</small>') + '</span>' +
        (q.length ? '<div class="pl-qk" role="group" aria-label="範囲をまとめて入れる">' + q.map(function (x) { return '<button type="button" data-qf="' + x[1] + '" data-qt="' + x[2] + '" aria-pressed="' + (m.from === x[1] && m.to === x[2]) + '">' + x[0] + '</button>'; }).join('') + '</div>' : '') +
        (free || !m.unit ? '<div class="pl-chips sm pl-units" role="radiogroup" aria-label="数え方">' + UNITS.map(function (u) { return '<button type="button" role="radio" data-mu="' + u[0] + '" aria-checked="' + (m.unit === u[0]) + '">' + u[1] + '</button>'; }).join('') + '</div>' : '') +
        '<div class="pl-ft"><label for="plMf">はじめ</label><i></i><label for="plMt">おわり</label>' +
        '<span class="pl-ftb"><input id="plMf" inputmode="numeric" autocomplete="off" placeholder="1" value="' + (m.from == null ? '' : m.from) + '"><em>' + un + '</em></span><i>〜</i><span class="pl-ftb"><input id="plMt" inputmode="numeric" autocomplete="off" placeholder="' + (m.how === 'range' ? '？' : '−') + '" value="' + (m.to == null ? '' : m.to) + '"><em>' + un + '</em></span></div>' +
        (m.how === 'range' ? '<div class="pl-dunno" id="plDunno"><span>おわりには、<b>' + (ENDQ[m.unit] || '最後の番号') + '</b>を入れよう</span><button type="button" data-mh="daily">まだ決められない時は「毎日つづける」に' + CHEV + '</button></div>' : '') + '</div>';
    }
    h += '<div class="pl-f"><span class="pl-fl">' + (m.how === 'once' ? 'どのくらい時間をかける？' : HON ? '平日1日にどのくらいやる？' : '1日にどのくらいやる？') + (HON && m.how !== 'once' && WK !== 1 ? '<small>土日は ' + jt(q15(m.min * WK)) + '</small>' : '') + '</span><div class="pl-qk" role="group" aria-label="時間をえらぶ">' + [15, 30, 60, 120].map(function (x) { return '<button type="button" data-qm="' + x + '" aria-pressed="' + (m.min === x) + '">' + jt(x) + '</button>'; }).join('') + '</div><div class="pl-step sm"><button type="button" data-mm="-15" aria-label="15分へらす">−</button><output>' + jtH(m.min) + '</output><button type="button" data-mm="15" aria-label="15分ふやす">＋</button></div></div>';
    h += '<div class="pl-out pl-k-' + m.k + '" id="plMp" aria-live="polite"></div>';
    var open = MS.more2 || (!MS.less && (m.note || (m.how !== 'once' && (m.a > (MS.where === 'plan' ? Math.min(from0(), DAYS - 1) : 0) || m.b < DAYS - 1))));
    h += '<div class="pl-more2' + (open ? ' open' : '') + '"><button type="button" class="pl-more2-b" id="plMore2" aria-expanded="' + !!open + '">期間・メモも決める<small>なくてもOK</small></button>' + (!open ? '' :
      (m.how !== 'once' ? '<div class="pl-f"><span class="pl-fl">期間<small>決めなければ、' + (HON ? 'さいごの日まで' : '冬休みのあいだずっと') + '</small></span><div class="pl-pick two"><div><label for="plMa">この日から</label><select class="t-input" id="plMa">' + dayOpts(m.a) + '</select></div><div><label for="plMb">この日まで</label><select class="t-input" id="plMb">' + dayOpts(m.b, m.a) + '</select></div></div></div>' : '') +
      '<div class="pl-f"><label class="pl-fl" for="plMo">メモ<small>なくてもOK</small></label><input class="t-input" id="plMo" maxlength="40" autocomplete="off" placeholder="例：まちがえた問題は2回目も解く" value="' + esc(m.note) + '"></div>') + '</div>';
    h += '<div class="pl-sh-f' + (MS.id ? '' : ' one') + '">' + (MS.id ? '<button class="t-btn ghost" type="button" id="plMdel">' + TRASH + '消す</button>' : '') + '<button class="t-btn" type="button" id="plMgo">' + (MS.id ? '保存する' : '足す') + '</button></div>';
    $('plSheet').innerHTML = h;
    var S = $('plSheet');
    if ($('plMback')) $('plMback').onclick = function () { MS.stage = 'find'; MS.m = null; drawFind(); };
    S.querySelectorAll('[data-mk]').forEach(function (b) { b.onclick = function () { m.k = b.dataset.mk; drawForm(); }; });
    S.querySelectorAll('[data-mh]').forEach(function (b) {
      b.onclick = function () {
        m.how = b.dataset.mh;
        if (m.how === 'once') { m.b = m.a; if (m.to == null) { delete m.from; delete m.to; } }
        if (m.how === 'range') { if (!m.unit) m.unit = 'p'; if (m.from == null) m.from = 1; if (m.to == null && m.total) m.to = m.total; if (m.b === m.a) m.b = DAYS - 1; }
        if (m.how === 'daily' && m.b === m.a) m.b = DAYS - 1;
        drawForm();
      };
    });
    S.querySelectorAll('[data-mu]').forEach(function (b) { b.onclick = function () { m.unit = b.dataset.mu; drawForm(); }; });
    S.querySelectorAll('[data-mm]').forEach(function (b) { b.onclick = function () { m.min = Math.max(15, Math.min(DAYMAX, m.min + +b.dataset.mm)); drawForm(); }; });
    if ($('plMn')) $('plMn').oninput = function () { m.name = this.value; preview(); };
    S.querySelectorAll('[data-qf]').forEach(function (b) { b.onclick = function () { m.from = +b.dataset.qf; m.to = +b.dataset.qt; drawForm(); }; });
    S.querySelectorAll('[data-qm]').forEach(function (b) { b.onclick = function () { m.min = +b.dataset.qm; drawForm(); }; });
    if ($('plMo')) $('plMo').oninput = function () { m.note = this.value; };
    $('plMore2').onclick = function () { MS.more2 = !(this.getAttribute('aria-expanded') === 'true'); if (!MS.more2) MS.less = true; drawForm(); };
    if ($('plMf')) { $('plMf').oninput = function () { m.from = num(this.value); preview(); }; $('plMt').oninput = function () { m.to = num(this.value); preview(); }; }
    if ($('plMa')) $('plMa').onchange = function () { m.a = +this.value; if (m.how === 'once' || m.b < m.a) m.b = m.a; drawForm(); };
    if ($('plMb')) $('plMb').onchange = function () { m.b = +this.value; preview(); };
    if ($('plMdel')) $('plMdel').onclick = delMat;
    $('plMgo').onclick = saveMat;
    preview();
  }
  var FAST = { p: 60, q: 60, w: 5, u: 900, t: 1200, c: 1200 };   // 1つにかける秒がこれより短いと「速すぎるかも」と声をかける
  function pace(sec) { return sec >= 3600 ? jt(sec / 60) : sec >= 60 ? '約' + Math.round(sec / 60) + '分' : '約' + Math.max(1, Math.round(sec)) + '秒'; }
  function preview() {   // 「こうなります」：何日で・1日どのくらい・15日間の帯・はじめの2日と最後の日にやる所
    var m = MS.m, src = srcOf(MS.where), ok = true, err = '', ask = '', t = '', tip = '';
    var start = MS.where === 'plan' ? from0() : 0, ds = workDays(src, m, start);
    if (m.how !== 'once' && !ds.length) err = 'この期間は、休みの日だけです。期間か休みの日を変えてください';
    else if (m.how === 'range') {
      if (m.from == null || m.to == null) ask = (m.from == null ? 'はじめ' : 'おわり') + 'の数を入れると、毎日やる所がここに出ます';
      else if (m.to < m.from) err = 'おわりの数を、はじめより大きくしてください';
    } else if (m.how === 'once' && ((m.from == null) !== (m.to == null) || (m.from != null && m.to < m.from))) err = 'やる所は、はじめとおわりの両方を入れてください';
    ok = !err && !ask;
    var rows = '', bar = '';
    if (ok) {   // 本物と同じ割り方で、できあがりを作ってみる
      var p = src.days ? clone(src) : { off: src.off, mats: [], days: null }, x = clone(m), P = MS.where === 'plan' ? plan() : null; x.id = MS.id || 'zzzz';
      if (!p.days) { p.days = []; for (var i = 0; i < DAYS; i++) p.days.push([]); }
      if (MS.id) p.mats = p.mats.map(function (y) { return y.id === MS.id ? x : y; }); else p.mats.push(x);
      if (!matOf(p, x.id)) p.mats.push(x);
      if (m.how === 'once') { p.days.forEach(function (d) { for (var j = d.length - 1; j >= 0; j--) if (d[j].id === x.id) d.splice(j, 1); }); spread(p, x, 0, P && P.done); }
      else spread(p, x, start, P && P.done);
      var hit = []; p.days.forEach(function (d, i) { d.forEach(function (y) { if (y.id === x.id) hit.push({ i: i, y: y }); }); });
      var next = hit.filter(function (y) { return y.i >= start; }); if (m.how === 'once') next = hit;
      bar = '<div class="pl-strip" aria-hidden="true" style="grid-template-columns:repeat(' + DAYS + ',minmax(0,1fr))">' + p.days.map(function (d, i) { return '<i class="' + (hit.some(function (y) { return y.i === i; }) ? 'on' : src.off.indexOf(i) >= 0 ? 'off' : '') + '"></i>'; }).join('') + '</div><div class="pl-strip-k" aria-hidden="true"><span>' + md(0) + '</span><span>' + md(DAYS - 1) + '</span></div>';
      if (m.how === 'range') {
        var first = next[0], cnt = first ? first.y.to - first.y.from + 1 : 0, sec = cnt ? first.y.min * 60 / cnt : 0;
        var a5 = next.filter(function (y) { return !wkend(y.i); })[0], a6 = next.filter(function (y) { return wkend(y.i); })[0], two = HON && WK !== 1 && a5 && a6, cn = function (y) { return amount(m.unit, y.y.to - y.y.from + 1); };
        t = next.length ? '<b>' + next.length + '日</b>で終わる。' + (two ? '<span class="t-nw">平日 約<b>' + cn(a5) + '</b></span>・<span class="t-nw">土日 約<b>' + cn(a6) + '</b></span>' : '1日 約<b>' + amount(m.unit, cnt) + '</b>') : 'この範囲は、もう終わっています';
        if (cnt) tip = sec < (FAST[m.unit] || 0) ? '<p class="pl-out-w">1' + (m.unit === 'p' ? 'ページ' : UN[m.unit]) + 'に' + pace(sec) + 'は、少し速いかも。時間をふやすか、範囲をへらすと安心</p>' : '<p class="pl-out-p">1' + (m.unit === 'p' ? 'ページ' : UN[m.unit]) + 'に' + pace(sec) + 'かけるペース</p>';
        var show = next.length > 3 ? [next[0], next[1], next[next.length - 1]] : next;
        rows = '<ul>' + show.map(function (y, k) { return (k === 2 && next.length > 3 ? '<li class="gap" aria-hidden="true"><i></i><i></i><i></i></li>' : '') + '<li><span>' + dayName(y.i) + '</span><b>' + rangeText(m.unit, y.y.from, y.y.to) + '</b></li>'; }).join('') + '</ul>';
      } else if (m.how === 'daily') t = '<b>' + ds.length + '日</b>、' + (HON && WK !== 1 ? '平日 <b>' + jt(m.min) + '</b>・土日 <b>' + jt(q15(m.min * WK)) + '</b>' : '毎日 <b>' + jt(m.min) + '</b>') + '（合計 ' + jt(sum(ds.map(function (i) { return minAt(m, i); }))) + '）';
      else { t = '<b>' + dayName(m.a) + '</b>に <b>' + jt(m.min) + '</b>'; if (src.off.indexOf(m.a) >= 0) tip = '<p class="pl-out-p">休みの日ですが、この日に入れます</p>'; }
    }
    var el = $('plMp'), go = $('plMgo');
    el.className = 'pl-out pl-k-' + m.k + (err ? ' bad' : ask ? ' ask' : '');
    el.innerHTML = ok ? '<span class="pl-out-k">こうなります</span><p class="pl-out-t">' + t + '</p>' + bar + rows + tip : '<p class="pl-out-t">' + (err || ask) + '</p>';
    if ($('plDunno')) $('plDunno').hidden = m.to != null;
    go.disabled = !ok; go.textContent = ask ? (m.from == null ? 'はじめ' : 'おわり') + 'の数を入れてね' : MS.id ? '保存する' : '足す';
  }
  function delMat() {
    var id = MS.id;
    if (MS.where === 'draft') { D.mats = D.mats.filter(function (x) { return x.id !== id; }); closeSheet(); check(); return; }
    var p = clone(plan().plan);
    p.mats = p.mats.filter(function (x) { return x.id !== id; });
    if (!p.mats.length) return IP.toast('教材は1つ以上のこしてください');
    p.days.forEach(function (d) { for (var j = d.length - 1; j >= 0; j--) if (d[j].id === id) d.splice(j, 1); });
    saveEdit(p, '教材を消しました');
  }
  function remember(src, m) {   // 自分で足した教材は、その人の候補に残す（ほかの人には出さない）
    if (!m.custom) return;
    src.mine = (src.mine || []).filter(function (x) { return x.name !== m.name; });
    src.mine.push({ k: m.k, name: m.name, unit: m.unit || '', total: m.how === 'range' ? m.to : null, how: m.how, min: m.min });
    if (src.mine.length > 50) src.mine = src.mine.slice(-50);
  }
  function saveMat() {
    var m = MS.m; m.name = String(m.name || '').trim().slice(0, 30); m.note = String(m.note || '').trim().slice(0, 40);
    if (!m.name) m.name = '';
    if (m.how === 'daily') { delete m.from; delete m.to; }
    if (m.how === 'once' && m.from == null) { delete m.from; delete m.to; }
    if (m.how === 'once') m.b = m.a;
    var keep = { custom: m.custom }; delete m.custom; delete m.book; delete m.total;
    if (MS.where === 'draft') {
      if (MS.id) D.mats = D.mats.map(function (x) { return x.id === MS.id ? m : x; }); else { m.id = newId(D); D.mats.push(m); }
      remember(D, { custom: keep.custom, k: m.k, name: m.name, unit: m.unit, how: m.how, to: m.to, min: m.min });
      closeSheet(); check(); if (!MS.id) IP.toast('「' + matName(m) + '」を足しました'); return;
    }
    var P = plan(), p = clone(P.plan), start = from0();
    if (MS.id) p.mats = p.mats.map(function (x) { return x.id === MS.id ? m : x; }); else { m.id = newId(p); p.mats.push(m); }
    remember(p, { custom: keep.custom, k: m.k, name: m.name, unit: m.unit, how: m.how, to: m.to, min: m.min });
    if (m.how === 'once' && p.off.indexOf(m.a) >= 0) p.off = p.off.filter(function (x) { return x !== m.a; });
    if (m.how === 'once') { p.days.forEach(function (d) { for (var j = d.length - 1; j >= 0; j--) if (d[j].id === m.id) d.splice(j, 1); }); spread(p, m, 0, P.done); }
    else spread(p, m, start, P.done);
    saveEdit(p, MS.id ? '直しました。今日から先の日に、割り直しました' : '「' + matName(m) + '」を足しました。' + (m.how === 'once' ? dayName(m.a) + 'に入れました' : '今日から先の日に、割りました'));
  }

  /* ---------- s-planv：15日間の計画 ---------- */
  var tab = 'day';
  function chip(a, b, c) { return '<div><dt>' + a + '</dt><dd>' + b + (c || '') + '</dd></div>'; }
  function doneMin(P, i) { var dn = (P.done || {})[i] || []; return sum((P.plan.days[i] || []).filter(function (x) { return dn.indexOf(x.id) >= 0; }).map(function (x) { return x.min; })); }
  function band() {   // 帯の題・日にち・もどる先
    $('plvH').textContent = HON ? '勉強の計画' : '冬休みの計画';
    $('plvSub').textContent = HON ? (plan() ? dayName(0) + '〜' + dayName(DAYS - 1) + 'の' + spanName(DAYS) : 'テスト・受験まで、ずっと続けて使えます') : '12/23（水）〜1/6（水）の15日間';
    $('plvBack').innerHTML = BACK + (inCamp() ? '合宿へ' : 'ホームへ');
  }
  function openHon() {   // 本入部の計画を開く（計画のタブ・ホームから）
    peek = false; HON = true;
    if (H()) return view();
    $('plvBody').innerHTML = '<div class="ip-gap"></div><div class="ip-skel tall"></div><div class="ip-skel"></div>'; IP.go('planv');
    loadH().then(function () { view(); }).catch(function () { $('plvBody').innerHTML = '<p class="c-empty">うまく読みこめませんでした。少し時間をおいて、もう一度開いてください</p>'; });
  }
  function startH() {   // まだ本入部の計画が無い時
    var h = H(), cp = h.camp, B = $('plvBody'); band();
    B.innerHTML = '<section class="pl-start"><img class="t-ou" src="' + ART.start + '" alt=""><h2>次の計画を立てよう</h2><p>' + (h.can ? '本入部しているあいだ、何回でも作れます。印刷も何回でもできます' : '作れるのは、本入部しているあいだです') + '</p>' +
      '<ul><li>' + CK + '<span><b>期間を選べる</b>1週間・2週間・4週間・テストの日まで</span></li><li>' + CK + '<span><b>平日と土日で、時間を変えられる</b>学校がある日も、無理なく</span></li><li>' + CK + '<span><b>終わっても、すぐ次へ</b>のこった所から、自動でつづきます</span></li></ul>' +
      (!h.can ? '<button class="t-btn" type="button" data-honnyubu="1">本入部について</button>' : (cp ? '<button class="t-btn" type="button" data-mk="camp">冬休みの教材を引きついで作る</button><button class="t-btn ghost" type="button" data-mk="new">はじめから作る</button>' : '<button class="t-btn" type="button" data-mk="new">計画を立てる（3分）</button>')) + '</section>' + pastList();
    bindH(B); IP.go('planv');
  }
  function pastList() {   // これまでの計画（消さずに残る。冬休みの計画は開いて見返せる）
    var h = H(), L = h.past || []; if (!L.length && !h.camp) return '';
    return '<h3 class="pl-past-h">これまでの計画</h3><ul class="pl-past">' + L.map(function (x) {
      var a = isoMs(x.start), d = function (i) { var q = new Date(a + i * 86400e3 + 9 * 3600e3); return (q.getUTCMonth() + 1) + '/' + q.getUTCDate(); }, pc = x.n ? Math.round(x.ok / x.n * 100) : 0;
      return '<li><div class="r"><b>' + d(0) + '〜' + d(x.days - 1) + '</b><span>やった <b>' + pc + '%</b></span></div><div class="pl-bar"><i style="width:' + pc + '%"></i></div><small>やった時間 ' + jt(x.did) + '／計画 ' + jt(x.min) + '</small></li>';
    }).join('') + (h.camp ? '<li><button type="button" data-peek><b>冬休みの計画</b><span>12/23〜1/6</span>' + CHEV + '</button></li>' : '') + '</ul>';
  }
  function bindH(B) {
    B.querySelectorAll('[data-mk]').forEach(function (b) { b.onclick = function () { sync(); makeH(b.dataset.mk); }; });
    var pk = B.querySelector('[data-peek]'); if (pk) pk.onclick = function () { peek = true; view(); window.scrollTo(0, 0); };
    var up = B.querySelector('[data-unpeek]'); if (up) up.onclick = function () { openHon(); window.scrollTo(0, 0); };
    var sp = B.querySelector('[data-showpast]'); if (sp) sp.onclick = function () { showPast = !showPast; var y = window.scrollY; view(); window.scrollTo(0, y); };
  }
  function endCard(P) {   // 計画が終わった時（最後の日の次の日から）：ほめる → つづきを作る
    var n = 0, ok = 0, did = 0; P.plan.days.forEach(function (d, i) { n += d.length; ok += ((P.done || {})[i] || []).length; did += doneMin(P, i); });
    return '<section class="pl-ready pl-ended"><img class="t-ou" src="' + ART.ready + '" alt=""><div><h2>' + spanName(DAYS) + '、おつかれさま！</h2><p>' + (ok ? 'やった所 <b>' + ok + '/' + n + 'こ</b>・時間は <b>' + jt(did) + '</b>' : '印が付いた所は、まだありません') + '</p></div></section>' +
      '<button class="t-btn pl-nextb" type="button" data-mk="next">つづきの計画を作る</button><p class="pl-addk">のこった所から、自動でつづきます。1分で作れます</p>';
  }
  function view(fresh) {
    sync(); if (HON && !H()) return openHon();
    if (HON && !plan()) return startH();
    var P = plan(); if (!P) return make();
    band();
    var p = P.plan, done = P.done || {}, t = todayIndex(), lock = isLocked();
    var on = p.days.filter(function (d) { return d.length; }).length, total = sum(p.days.map(dayMin)), perMin = on ? total / on : 0;
    var tot = {}; p.days.forEach(function (d) { d.forEach(function (x) { var m = matOf(p, x.id); if (m) tot[m.k] = (tot[m.k] || 0) + x.min; }); });
    var ks = SUBJ.map(function (s) { return s.k; }).filter(function (k) { return tot[k]; });
    var planned = 0, act = 0, upto = Math.min(t, DAYS - 1);
    for (var i = 0; i <= upto; i++) { planned += dayMin(p.days[i]); act += Math.min(actual(i), CAP); }
    var h = '';
    var over = HON && t >= DAYS;
    if (peek) h += '<div class="pl-lockbar">' + LOCK + '<div><b>冬休みの計画（見るだけ）</b>いまの計画にもどる時は、下のボタンを押してください<button class="t-btn sm" type="button" data-unpeek>いまの計画へ</button></div></div>';
    else if (lock) h += '<div class="pl-lockbar">' + LOCK + '<div><b>' + (HON ? '見るだけになっています' : '1/7からは、見るだけになります') + '</b>計画と記録は消えずに残っています。本入部すると、' + (HON ? 'また続きを作れます' : '次の計画を何回でも作れます（印刷も何回でも）') + '<button class="t-btn sm" type="button" data-honnyubu="1">本入部について</button></div></div>';
    if (heavy(perMin)) h += '<p class="pl-hv hv' + heavy(perMin) + '">' + heavyMsg(heavy(perMin)) + '</p>';
    if (fresh) {
      var nm = p.mats.filter(function (m) { return m.how === 'daily' && m.unit; }).length;
      h += '<section class="pl-ready"><img class="t-ou t-pop" src="' + ART.ready + '" alt=""><div><h2>計画ができた！</h2><p>今日やることは、' + (HON ? where() : '合宿の画面') + 'に毎日出ます。終わったら <i class="ck">' + CK + '</i> を押すだけ</p>' +
        (nm ? '<button class="t-btn sm" type="button" id="plSetPages">ページ数も決める</button><small>あとでもOK。決めると「p.1–12」まで出ます</small>' : '') + '</div></section>';
    }
    if (over && !lock) h += endCard(P) + gives();
    if (HON && !lock && !over && !fresh) h += '<div class="pl-now">' + todayCard(P, t, false) + gives() + '</div>';
    var all = total || 1, R = 52, C = 2 * Math.PI * R, acc = 0;
    var arcs = ks.map(function (k) { var len = C * tot[k] / all, a = '<circle class="pl-k-' + k + '" cx="66" cy="66" r="' + R + '" stroke-dasharray="' + Math.max(0, len - 3).toFixed(1) + ' ' + C.toFixed(1) + '" stroke-dashoffset="' + (-acc).toFixed(1) + '"/>'; acc += len; return a; }).join('');
    h += '<div class="pl-hero"><div class="pl-donut"><svg viewBox="0 0 132 132" aria-hidden="true"><circle class="bg" cx="66" cy="66" r="' + R + '"/>' + arcs + '</svg><div><small>計画</small><b>' + Math.round(total / 60) + '</b><small>時間</small></div></div>' +
      '<dl>' + (HON ? chip('平日', jtH(p.wd)) + chip('土日', jtH(p.we)) : chip('目標', '<b>' + p.goal + '</b><small>時間</small>') + chip('1日あたり', jtH(round10(perMin)))) + '<div><dt>勉強する日</dt><dd><b>' + on + '</b><small>日</small></dd></div><div><dt>教材</dt><dd><b>' + p.mats.length + '</b><small>こ</small></dd></div></dl></div>';
    h += '<ul class="pl-leg">' + ks.map(function (k) { return '<li class="pl-k-' + k + '"><i></i><b>' + SN[k] + '</b><span>' + jt(tot[k]) + '<em>' + Math.round(tot[k] / all * 100) + '%</em></span></li>'; }).join('') + '</ul>';
    if (HON) { act = 0; for (i = 0; i <= upto; i++) act += doneMin(P, i); }
    if (t >= 0 && !(peek && !IP.st.camp)) {
      var pct = planned ? Math.min(100, act / planned * 100) : 0;
      h += '<div class="pl-prog"><div class="pl-prog-h"><span>' + (t >= DAYS ? spanName(DAYS) : '今日まで') + 'の計画 <b>' + jt(planned) + '</b></span><span>' + (HON ? 'やった' : '自習室') + ' <b>' + jt(act) + '</b></span></div><div class="pl-bar"><i style="width:' + pct.toFixed(0) + '%"></i></div></div>';
    }
    var bh = lock || over ? [] : behind(P);
    if (bh.length) h += '<div class="pl-behind"><div><b>やり残し ' + bh.length + 'こ</b><small>' + esc(bh.slice(0, 2).map(function (x) { return matName(x.m) + (x.x.from != null ? ' ' + rangeText(x.m.unit, x.x.from, x.x.to) : ''); }).join('・')) + (bh.length > 2 ? ' ほか' : '') + '</small></div><button class="t-btn sm" type="button" id="plCarry">今日からの日に配り直す</button></div>';
    var mini = ''; for (var q = 0; q < Math.min(15, DAYS); q++) { var big = p.days[q].slice().sort(function (a, b) { return b.min - a.min; })[0], bm = big && matOf(p, big.id); mini += '<i' + (bm ? ' class="pl-k-' + bm.k + '"' : '') + '></i>'; }
    var pi = printInfo();
    h += '<button class="pl-print" type="button" id="plPrint"><span class="pl-paper" aria-hidden="true"><u></u><span>' + mini + '</span></span><span class="pl-pt"><b>印刷する</b><small>' + (peek || (lock && !HON) ? '印刷できるのは1/6まででした' : lock ? '印刷できるのは、本入部しているあいだです' : HON ? '今週の1枚・月の記録など。何回でも' : pi.paid ? '3つの形で、1/6まで何回でも' : '机に貼れる、A4の1枚に') + '</small></span><span class="pl-price">' + (lock ? '<em>' + LOCK + '終了</em>' : pi.paid ? '<em class="ok">' + CK + (HON ? '本入部' : '購入ずみ') + '</em>' : CHEV) + '</span></button>';
    h += '<div class="pl-tabs" role="tablist">' + [['day', '日ごと'], ['mat', '教材ごと']].map(function (x) { return '<button type="button" role="tab" data-ptab="' + x[0] + '" aria-selected="' + (tab === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (!lock) h += '<p class="pl-tabk">' + (tab === 'day' ? '日を押すと、<b>その日だけ</b>直せます' : '教材を押すと、<b>ページ数・時間・期間</b>を直せます') + '</p>';
    h += tab === 'day' ? dayList(P, t, lock) : matList(P, t, lock);
    h += lock ? '' : '<button class="t-btn ghost pl-remake" type="button" id="plRemake">' + (HON ? '期間と時間から作り直す' : '目標と休みから作り直す') + '</button>';
    if (HON) h += pastList();
    h += '<p class="ip-tail">' + (HON ? 'できない日があっても大丈夫。配り直せば、今日からまた進められます' : '計画は、自習室の記録とは別です。自習室に入った時間だけが、王冠とランキングに数えられます') + '</p>';
    $('plvBody').innerHTML = h;
    var B = $('plvBody'); bindH(B); bind(B);
    B.querySelectorAll('[data-day]').forEach(function (b) { b.onclick = function () { if (lock) return IP.toast(lockMsg()); daySheet(+b.dataset.day); }; });
    B.querySelectorAll('[data-medit]').forEach(function (b) { b.onclick = function () { if (lock) return IP.toast(lockMsg()); matSheet(b.dataset.medit, null, 'plan'); }; });
    B.querySelectorAll('[data-ptab]').forEach(function (b) { b.onclick = function () { tab = b.dataset.ptab; view(); }; });
    if ($('plSetPages')) $('plSetPages').onclick = function () { showTab('mat'); };
    if ($('plAddMat')) $('plAddMat').onclick = function () { matSheet(null, null, 'plan'); };
    if ($('plCarry')) $('plCarry').onclick = carry;
    $('plPrint').onclick = function () { printSheet('all'); };
    if ($('plRemake')) $('plRemake').onclick = function () { make(0); };
    IP.go('planv');
  }
  function showTab(k) { tab = k; view(); var e = document.querySelector('#plvBody .pl-tabs'); if (e) setTimeout(function () { window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - 12, behavior: 'smooth' }); }, 60); }

  /* ---------- 使い方（作る画面・15日間の計画の右上。3つの絵と「こまった時は」。答えの下のボタンで、その場所へ行ける）---------- */
  var HELP = [
    ['ページ数がわからない', '決めなくて大丈夫。「毎日つづける」なら、時間だけで計画ができます。本を開いた時に、あとから入れられます', 'mat', '教材を見る'],
    ['教材を足したい・変えたい', '「教材ごと」を開きます。足す時は、いちばん下の「教材・やることを足す」。変える時は、その教材を押します。今日から先の日に、自動で分け直します', 'mat', '教材ごとを開く'],
    ['できなかった日がある', 'そのままで大丈夫。次に開いた時、上に「やり残し」が出ます。「今日からの日に配り直す」を押すと、残りの日に自動で分かれます', '', ''],
    ['急に用事が入った', 'その日を押して「この日は休みにする」を選びます。1つだけ動かす時は「次の日へ」を押します', 'day', '日ごとを開く'],
    ['時間が多すぎる・少なすぎる', '1日だけなら、その日を押して −／＋ で直します。ずっと変えるなら、教材を押して「1日にどのくらいやる？」を直します', 'mat', '教材ごとを開く'],
    ['最初から作り直したい', 'いちばん下の「目標と休みから作り直す」を押します。選んだ教材は残っています。自習室の記録は消えません', '', ''],
    ['計画の時間は、ランキングに入る？', '入りません。ランキングと王冠に数えるのは、自習室に入っていた時間だけです', '', ''],
    ['紙で見たい', '1日・期間・15日間の3つの形で、A4の紙にできます。使えるのは1/6まで。値段は、印刷の画面で見られます', 'print', '紙の形を見る'],
    ['冬休みが終わったら？', '1/7からは見るだけになります。計画も記録も消えません', '', '']
  ];
  var HELP_H = {   // 本入部の計画の時だけ、答えを入れかえる
    3: ['急に用事が入った', 'その日を押して「この日は休みにする」を選びます。1つだけ動かす時は「次の日へ」を押します', 'day', '日ごとを開く'],
    5: ['期間や時間を変えたい', 'いちばん下の「期間と時間から作り直す」を押します。今日から新しい計画になり、教材はのこりの所からつづきます。前の計画も残っています', '', ''],
    6: ['計画が終わったら？', '「つづきの計画を作る」が出ます。のこった教材を、自動で次の計画に入れます', '', ''],
    7: ['紙で見たい', '今週の1枚・月の記録・1日・期間・全部の5つの形を、本入部しているあいだ何回でも印刷できます。毎週日曜に、次の週の1枚ができます', 'print', '見本を見る'],
    8: ['本入部をやめたら？', '見るだけになります。計画も記録も消えません。もう一度本入部すると、つづきを作れます', '', '']
  };
  function help() { return HELP.map(function (x, i) { return HON && HELP_H[i] ? HELP_H[i] : x; }); }
  function guide(open) {
    var has = !!plan() && $('s-planv').classList.contains('on'), lock = has && isLocked();
    var h = GRAB + '<div class="pl-sh-h"><h3>計画の使い方</h3><span></span></div><ol class="pl-gd">' +
      [[ART.start, '計画を立てる', '時間・休む日・教科・教材を選ぶだけ。' + (HON ? '毎日の予定に' : '15日分に') + '自動で分かれます'], [ART.check, 'やったら印をつける', (HON ? where() : '合宿の画面') + 'に、今日やることが出ます。終わったら左の丸を押します'], [ART.carry, 'できなくても大丈夫', '残った分は、ボタン1つで次の日からに分け直せます']].map(function (x, i) {
        return '<li><img class="t-ou" src="' + x[0] + '" alt=""><div><b><i>' + (i + 1) + '</i>' + x[1] + '</b><p>' + x[2] + '</p></div></li>';
      }).join('') + '</ol><h4 class="pl-gd-h">こまった時は</h4><ul class="pl-qa">' + help().map(function (x, i) {
        var on = open === i;
        return '<li><button type="button" class="q" data-hq="' + i + '" aria-expanded="' + on + '"><span>' + x[0] + '</span>' + CHEV + '</button>' +
          (on ? '<div class="a"><p>' + x[1] + '</p>' + (has && !lock && x[2] ? '<button type="button" class="t-btn sm" data-hgo="' + x[2] + '">' + x[3] + '</button>' : '') + '</div>' : '') + '</li>';
      }).join('') + '</ul>';
    var S = $('plSheet'), y = S.scrollTop; S.innerHTML = h;
    S.querySelectorAll('[data-hq]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.hq; guide(open === i ? null : i); }; });
    S.querySelectorAll('[data-hgo]').forEach(function (b) { b.onclick = function () { var k = b.dataset.hgo; if (k === 'print') return printSheet('all'); closeSheet(); showTab(k); }; });
    if (!S.classList.contains('on')) openSheet(); else S.scrollTop = y;
  }
  function itemText(p, x) { var m = matOf(p, x.id); return m ? matName(m) + (x.from != null ? ' ' + rangeText(m.unit, x.from, x.to) : '') : ''; }
  function dayList(P, t, lock) {
    var p = P.plan, done = P.done || {}, maxD = Math.max.apply(null, p.days.map(dayMin).concat([60])), h = '<ol class="pl-days">';
    var from = HON && t > 1 && t < DAYS && !showPast ? t - 1 : 0;   // 長い計画：前の日はたたむ（きのうから出す）
    if (HON && t > 1 && t < DAYS) h = '<button type="button" class="pl-more" data-showpast>' + (showPast ? '前の日をしまう' : '前の日も見る（' + (t - 1) + '日）') + '</button>' + h;
    for (var d = from; d < DAYS; d++) {
      var a = dayAt(d), day = p.days[d], m = dayMin(day), past = d < t, now = d === t, dn = done[d] || [], res = '';
      if (HON) { if (m && dn.length === day.length) res = '<span class="pl-res good">' + CK + '達成</span>'; }
      else if ((past || now) && m && !(peek && !IP.st.camp)) { var am = actual(d); res = am >= m ? '<span class="pl-res good">' + CK + '達成</span>' : past ? '<span class="pl-res">自習室 ' + jt(am) + '</span>' : ''; }
      if (!res && heavy(m)) res = '<span class="pl-res hv' + heavy(m) + '">' + (heavy(m) >= 3 ? '多すぎ' : '多め') + '</span>';
      h += '<li><button type="button" data-day="' + d + '" class="' + (now ? 'now' : past ? 'past' : '') + (m ? '' : ' rest') + '">' +
        '<span class="pl-dt' + (a.wd === 0 ? ' sun' : a.wd === 6 ? ' sat' : '') + '"><b>' + a.m + '/' + a.d + '</b><small>' + a.w + '</small></span>' +
        '<span class="pl-dm">' + (m ? '<span class="pl-dh"><b>' + jt(m) + '</b>' + (now ? '<em>今日</em>' : '') + (dn.length ? '<span class="pl-dn">' + CK + dn.length + '/' + day.length + '</span>' : '') + res + '</span>' +
          '<span class="pl-mix sm" style="width:' + Math.max(18, m / maxD * 100).toFixed(1) + '%">' + day.map(function (x) { var mm = matOf(p, x.id); return '<i class="pl-k-' + (mm ? mm.k : 'ot') + (dn.indexOf(x.id) >= 0 ? ' did' : '') + '" style="flex-grow:' + x.min + '"></i>'; }).join('') + '</span>' +
          '<span class="pl-il">' + day.map(function (x) { var mm = matOf(p, x.id); return '<span class="pl-k-' + (mm ? mm.k : 'ot') + (dn.indexOf(x.id) >= 0 ? ' did' : '') + '"><i></i><span class="tx">' + esc(mm ? matName(mm) : '') + (x.from != null ? ' <span class="t-nw">' + rangeText(mm.unit, x.from, x.to) + '</span>' : '') + '</span></span>'; }).join('') + '</span>'
          : '<span class="pl-dh"><b>休み</b>' + (now ? '<em>今日</em>' : '') + '</span><span class="pl-dl">ゆっくり休んで、次の日にそなえよう</span>') + '</span>' +
        '<span class="pl-chev">' + (lock ? LOCK : CHEV) + '</span></button></li>';
    }
    return h + '</ol>';
  }
  function matProgress(P, m) {   // { pct, text }
    var p = P.plan, done = P.done || {}, plannedN = 0, doneN = 0, days = 0, did = 0;
    p.days.forEach(function (d, i) { d.forEach(function (x) {
      if (x.id !== m.id) return; days++;
      var n = x.from != null ? x.to - x.from + 1 : 1, ok = (done[i] || []).indexOf(x.id) >= 0; plannedN += n; if (ok) { doneN += n; did++; }
    }); });
    if (m.how === 'range') { var all = m.to - m.from + 1; return { pct: all ? doneN / all * 100 : 0, text: '終わった ' + amount(m.unit, doneN) + '／' + amount(m.unit, all) + (plannedN < all ? '（' + amount(m.unit, all - plannedN) + 'が入りきっていません）' : '') }; }
    if (m.how === 'once') return { pct: did ? 100 : 0, text: did ? 'やった' : 'まだ' };
    return { pct: days ? did / days * 100 : 0, text: 'やった日 ' + did + '／' + days + '日' };
  }
  function matList(P, t, lock) {
    var p = P.plan;
    var h = '<ul class="pl-mlist">' + p.mats.map(function (m) {
      var pr = matProgress(P, m);
      return '<li><button type="button" class="pl-mcard pl-k-' + m.k + '" data-medit="' + m.id + '"><span class="pl-mc-h"><i></i><b>' + esc(matName(m)) + '</b><em>' + SN[m.k] + '</em></span>' +
        '<span class="pl-mc-l">' + esc(matLine(m)) + '</span>' + (m.note ? '<span class="pl-mc-n">' + esc(m.note) + '</span>' : '') +
        (m.how === 'daily' && m.unit && !lock ? '<span class="pl-mc-nudge">' + 'ページ数を決めると、毎日やる所が出ます</span>' : '') +
        '<span class="pl-mc-p"><span class="pl-bar"><i style="width:' + Math.min(100, pr.pct).toFixed(0) + '%"></i></span><small>' + esc(pr.text) + '</small></span><span class="pl-chev">' + (lock ? LOCK : CHEV) + '</span></button></li>';
    }).join('') + '</ul>';
    if (!lock) h += '<button class="pl-add" type="button" id="plAddMat">' + PLUS + '教材・やることを足す</button><p class="pl-addk">足すと、今日から先の日に割ります。終わった日はそのままです</p>';
    return h;
  }
  function carry() {   // やり残しを今日からの日に配り直す
    var P = plan(), p = clone(P.plan), start = from0(), seen = {};
    behind(P).forEach(function (x) { if (seen[x.m.id]) return; seen[x.m.id] = 1; spread(p, matOf(p, x.m.id), start, P.done, true); });
    saveEdit(p, 'やり残しを、今日から先の日に配り直しました');
  }

  /* ---------- 1日を直す（下から出る画面） ---------- */
  var SD = null;
  function daySheet(i) {
    var p = plan().plan; SD = { i: i, items: clone(p.days[i]), rest: p.off.indexOf(i) >= 0 && !p.days[i].length, pick: false };
    drawDay(); openSheet();
  }
  function openSheet() { $('plScrim').classList.add('on'); $('plSheet').classList.add('on'); $('plSheet').setAttribute('aria-hidden', 'false'); $('plSheet').scrollTop = 0; }
  function closeSheet() { var S = $('plSheet'); $('plScrim').classList.remove('on'); $('plScrim').style.opacity = ''; S.classList.remove('on'); S.style.transform = ''; S.setAttribute('aria-hidden', 'true'); }
  function swipeSheet() {   // 下にスワイプで閉じる（つまみ・見出しからはいつでも、中身からは一番上までスクロールしている時だけ）。途中で離すと元にもどる
    var S = $('plSheet'), y0 = 0, t0 = 0, dy = 0, can = false, drag = false;
    S.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-x]')) closeSheet(); });
    S.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { can = false; return; }
      var t = e.target, top = t.closest && t.closest('.pl-grab, .pl-sh-h');
      can = !!top || (S.scrollTop <= 0 && !(t.closest && t.closest('input, select, textarea, .pl-fk')));
      y0 = e.touches[0].clientY; t0 = Date.now(); dy = 0; drag = false;
    }, { passive: true });
    S.addEventListener('touchmove', function (e) {
      if (!can) return;
      dy = e.touches[0].clientY - y0;
      if (!drag) { if (dy > 8) { drag = true; S.style.transition = 'none'; } else { if (dy < -4) can = false; return; } }
      e.preventDefault();
      S.style.transform = 'translateY(' + Math.max(0, dy) + 'px)';
      $('plScrim').style.opacity = String(Math.max(0, 1 - dy / 400));
    }, { passive: false });
    S.addEventListener('touchend', function () {
      if (!drag) return;
      S.style.transition = ''; drag = false;
      var fast = dy > 40 && Date.now() - t0 < 250;
      if (dy > Math.min(140, S.offsetHeight * 0.25) || fast) closeSheet();
      else { S.style.transform = ''; $('plScrim').style.opacity = ''; }
    });
  }
  function drawDay() {
    var P = plan(), p = P.plan, i = SD.i, tot = dayMin(SD.items), dn = (P.done || {})[i] || [];
    var h = GRAB + '<div class="pl-sh-h"><h3>' + dayName(i) + 'の予定</h3><span>合計 ' + (SD.rest ? '休み' : jt(tot)) + '</span></div>';
    h += '<label class="pl-rest"><span><b>この日は休みにする</b><small>範囲の教材は、ほかの日に割り直します</small></span><input type="checkbox" id="plRest"' + (SD.rest ? ' checked' : '') + '><i aria-hidden="true"></i></label>';
    if (!SD.rest) {
      h += '<ul class="pl-edit">' + SD.items.map(function (x, j) {
        var m = matOf(p, x.id); if (!m) return '';
        return '<li class="pl-k-' + m.k + '"><div class="pl-er"><span class="pl-sn"><i></i><b>' + esc(matName(m)) + '</b>' + (dn.indexOf(x.id) >= 0 ? '<small class="ok">やった</small>' : '') + '</span>' +
          '<span class="pl-w"><button type="button" data-j="' + j + '" data-d="-15" aria-label="15分へらす"' + (x.min <= 15 ? ' disabled' : '') + '>−</button><output>' + jt(x.min) + '</output><button type="button" data-j="' + j + '" data-d="15" aria-label="15分ふやす"' + (tot >= DAYMAX ? ' disabled' : '') + '>＋</button></span></div>' +
          '<div class="pl-er2">' + (m.how !== 'daily' ? '<span class="pl-rng sm"><input class="t-input" inputmode="numeric" data-jf="' + j + '" value="' + (x.from == null ? '' : x.from) + '" aria-label="どこから" placeholder="−"><span>〜</span><input class="t-input" inputmode="numeric" data-jt="' + j + '" value="' + (x.to == null ? '' : x.to) + '" aria-label="どこまで" placeholder="−"><em>' + (UN[m.unit] || '') + '</em></span>' : '<span class="pl-er-d">毎日つづける</span>') +
          '<span class="pl-acts">' + (i < DAYS - 1 ? '<button type="button" data-next="' + j + '" aria-label="次の日へ回す">' + NEXT + '<span>次の日へ</span></button>' : '') + '<button type="button" data-del="' + j + '" aria-label="この日から消す">' + TRASH + '</button></span></div></li>';
      }).join('') + '</ul>';
      if (!SD.items.length) h += '<p class="pl-mats-empty">この日は、まだ何もありません</p>';
      if (SD.pick) {
        var have = SD.items.map(function (x) { return x.id; });
        h += '<div class="pl-pickm"><p>どれを足す？</p><div class="pl-chips">' + p.mats.filter(function (m) { return have.indexOf(m.id) < 0; }).map(function (m) { return '<button type="button" class="pl-k-' + m.k + '" data-addit="' + m.id + '"><i></i>' + esc(matName(m)) + '</button>'; }).join('') +
          '<button type="button" class="new" data-addnew>' + SEARCH + 'ほかの教材をさがす（この日だけ）</button></div></div>';
      } else h += '<button class="pl-add sm" type="button" id="plDayAdd">' + PLUS + 'この日に足す</button>';
      if (heavy(tot)) h += '<p class="pl-hv hv' + heavy(tot) + '">' + HEAVY[heavy(tot)] + '</p>';
    }
    var pi0 = printInfo();
    h += '<button class="pl-pday" type="button" id="plShPr">' + 'この日を印刷する</button>';
    h += '<div class="pl-sh-f"><button class="t-btn ghost" type="button" id="plShNo">やめる</button><button class="t-btn" type="button" id="plShGo">この日を保存</button></div>';
    $('plSheet').innerHTML = h;
    var S = $('plSheet');
    $('plRest').onchange = function () { SD.rest = this.checked; drawDay(); };
    S.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { var x = SD.items[+b.dataset.j]; x.min = Math.max(15, Math.min(DAYMAX, x.min + +b.dataset.d)); drawDay(); }; });
    S.querySelectorAll('[data-jf]').forEach(function (b) { b.oninput = function () { SD.items[+b.dataset.jf].from = num(this.value); }; });
    S.querySelectorAll('[data-jt]').forEach(function (b) { b.oninput = function () { SD.items[+b.dataset.jt].to = num(this.value); }; });
    S.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { SD.items.splice(+b.dataset.del, 1); drawDay(); }; });
    S.querySelectorAll('[data-next]').forEach(function (b) { b.onclick = function () { moveNext(+b.dataset.next); }; });
    if ($('plDayAdd')) $('plDayAdd').onclick = function () { SD.pick = true; drawDay(); };
    S.querySelectorAll('[data-addit]').forEach(function (b) { b.onclick = function () { var m = matOf(p, b.dataset.addit); SD.items.push({ id: m.id, min: m.min }); SD.pick = false; drawDay(); }; });
    var nw = S.querySelector('[data-addnew]'); if (nw) nw.onclick = function () { matSheet(null, null, 'plan', i); };
    $('plShNo').onclick = closeSheet;
    $('plShPr').onclick = function () { printSheet('day', i); };
    $('plShGo').onclick = saveDay;
  }
  function moveNext(j) {   // 次の勉強する日へ回す（その日に同じ教材があれば、まとめる）
    var P = plan(), p = clone(P.plan), i = SD.i, x = SD.items.splice(j, 1)[0], k = i + 1;
    while (k < DAYS - 1 && p.off.indexOf(k) >= 0) k++;
    p.days[i] = SD.items.slice();
    var y = p.days[k].filter(function (z) { return z.id === x.id; })[0];
    if (y) { y.min = Math.min(DAYMAX, y.min + x.min); if (x.from != null) { y.from = y.from == null ? x.from : Math.min(y.from, x.from); y.to = y.to == null ? x.to : Math.max(y.to, x.to); } }
    else p.days[k].push(x);
    sortDays(p);
    saveEdit(p, dayName(k) + 'に回しました');
  }
  function saveDay() {
    var P = plan(), p = clone(P.plan), i = SD.i, start = from0();
    var bad = SD.items.some(function (x) { return (x.from == null) !== (x.to == null) || (x.from != null && x.to < x.from); });
    if (bad) return IP.toast('範囲は、始めと終わりの両方を、始め ≦ 終わり で入れてください');
    var wasOff = p.off.indexOf(i) >= 0;
    if (SD.rest) {
      var hadIds = p.days[i].map(function (x) { return x.id; });
      p.days[i] = []; if (!wasOff) p.off.push(i); p.off.sort(function (a, b) { return a - b; });
      if (p.off.length >= DAYS) return IP.toast('1日は勉強する日を残してください');
      p.mats.forEach(function (m) { if (m.how === 'range' && hadIds.indexOf(m.id) >= 0) spread(p, m, Math.max(start, 0), P.done); });
      return saveEdit(p, dayName(i) + 'を休みにしました');
    }
    if (wasOff) {   // 休みをやめた：毎日の教材と範囲の教材を、この日にも入れる
      p.off = p.off.filter(function (x) { return x !== i; });
      if (!SD.items.length) { p.mats.forEach(function (m) { if (m.how !== 'once' && i >= m.a && i <= m.b) spread(p, m, Math.max(start, Math.min(i, start)), P.done); }); return saveEdit(p, dayName(i) + 'を勉強する日にしました'); }
    }
    SD.items.forEach(function (x) { if (x.from == null) { delete x.from; delete x.to; } });
    p.days[i] = SD.items.slice(); sortDays(p);
    saveEdit(p, dayName(i) + 'の予定を直しました');
  }

  /* ---------- 印刷（300円・1回買えば 1/6 まで何回でも） ----------
     買う前の流れ（塾長 2026/12/23：いきなり値段を見せない・いやらしくなく「これなら印刷したい」に）：
     ① 自分の計画が紙になった姿と、形えらび（値段は出さない）→ ②「この形で印刷する」→ ③「印刷を、使えるようにする」：できる事 → 300円（1回だけ）→ 支払い。
     値段は、支払いの画面へ進む前に必ず大きく出す。買わなくても計画は全部使える事も書く */
  var PK = [['day', '1日の予定', '今日やることのチェック表'], ['range', '期間をえらぶ', '3日・1週間など、好きな日から日まで'], ['all', '15日間のカレンダー', '冬休み全体を、1枚に']];
  function paper(kind) {   // 小さな紙の絵（中身の形だけ）
    var p = plan().plan, cells = '', d0 = p.days.filter(function (d) { return d.length; })[0] || [];
    var col = function (x) { var m = x && matOf(p, x.id); return m ? ' class="pl-k-' + m.k + '"' : ''; };
    if (kind === 'month') return '<span class="pl-paper month" aria-hidden="true"><u></u><span>' + new Array(16).join('<i></i>') + '</span></span>';
    if (kind === 'day' || kind === 'week') return '<span class="pl-paper day" aria-hidden="true"><u></u><span>' + [0, 1, 2, 3].map(function (k) { return '<i' + col(d0[k]) + '></i>'; }).join('') + '</span></span>';
    for (var q = 0; q < Math.min(15, DAYS); q++) cells += '<i' + (kind === 'all' || (q >= 3 && q < 10) ? col(p.days[q].slice().sort(function (a, b) { return b.min - a.min; })[0]) : '') + '></i>';
    return '<span class="pl-paper" aria-hidden="true"><u></u><span>' + cells + '</span></span>';
  }
  function pk() { return HON ? [['week', '今週の1枚', '先週できた所と、7日分の予定'], ['month', '月の記録', '1か月の積み上げが、1枚に'], PK[0], PK[1], ['all', spanName(DAYS) + 'のカレンダー', DAYS > 15 ? '全部の日を、' + Math.ceil(DAYS / 15) + '枚に' : '全部の日を、1枚に']] : PK; }
  function printInfo() {   // { paid, url, yen }。見本は &print=paid（買った）・&print=buy（買える）
    if (HON) return { paid: true, url: '' };   // 本入部しているあいだは、何回でも
    var c = IP.st.camp, pv = IP.PV && IP.params.get('print');
    if (pv) return { paid: pv === 'paid', url: pv === 'buy' ? 'https://buy.stripe.com/test' : '', yen: 300 };
    return (c && c.print) || { paid: false, url: '', yen: 300 };
  }
  var PS = null;
  function printSheet(kind, day, v) {   // v … 週の月曜・月（2027-01）
    var t = Math.max(0, Math.min(todayIndex(), DAYS - 1));
    if (HON && kind === 'all') kind = 'week';
    PS = { k: kind, ws: HON ? (kind === 'week' && v) || weekNow() : '', ym: HON ? (kind === 'month' && v) || months()[0] : '', d: day != null ? day : t, a: t, b: Math.min(DAYS - 1, t + 6) };
    drawPrint(); openSheet();
  }
  function kindName() { return pk().filter(function (x) { return x[0] === PS.k; })[0][1]; }
  function drawOpen() {   // ③ 印刷を使えるようにする（ここで初めて値段）
    var pi = printInfo(), y = pi.yen || 300;
    $('plSheet').innerHTML = GRAB + '<div class="pl-sh-h"><button class="pl-op-b" type="button" id="plOpBack">' + BACK + '形をえらぶ</button><span></span></div>' +
      '<div class="pl-op"><div class="pl-op-p">' + paper(PS.k) + '</div><h3><span>印刷を、</span><span>使えるようにする</span></h3><p>一度使えるようにすると、合宿のあいだずっと使えます</p>' +
      '<ul><li>' + CK + '<span><b>3つの形ぜんぶ</b><small>1日の予定・期間・15日間のカレンダー</small></span></li>' +
      '<li>' + CK + '<span><b>1/6まで、何回でも</b><small>なくしても、汚れても、また刷れます</small></span></li>' +
      '<li>' + CK + '<span><b>計画を直したら、直した形で</b><small>予定が変わった日に、新しい1枚を</small></span></li></ul>' +
      '<div class="pl-op-y"><span><b>1回だけのお支払い</b><small>あとから引かれることはありません</small></span><strong><b>' + y + '</b>円<small>税込</small></strong></div></div>' +
      (pi.url ? '<button class="t-btn" type="button" id="plBuy">' + y + '円で使えるようにする</button>' : '<button class="t-btn" type="button" id="plBuy" disabled>' + LOCK + 'お支払いは準備中です</button>') +
      '<button class="t-btn ghost pl-op-no" type="button" data-x>いまは印刷しない</button>' +
      '<p class="pl-pr-note">印刷しなくても、計画はこの画面で全部使えます</p><p class="pl-pr-note">カード払い専門の会社「Stripe（ストライプ）」の画面が開きます。カード番号は家勉部には見えず、残りません</p>';
    $('plSheet').scrollTop = 0;
    $('plOpBack').onclick = function () { drawPrint(); $('plSheet').scrollTop = 0; };
    if (pi.url) $('plBuy').onclick = function () {
      if (IP.PV) return IP.toast('見本なので、支払いの画面は開きません');
      try { localStorage.setItem('ip_print_buy', String(Date.now())); localStorage.setItem('ip_print_ps', JSON.stringify(PS)); } catch (e) {}   // 戻った時に「買えたか」を確かめる（戻り先に ?paid=print が無くても）・えらんだ形から続ける
      location.href = pi.url;
    };
  }
  function drawPrint() {
    var pi = printInfo(), lock = isLocked();
    var h = GRAB + '<div class="pl-sh-h"><h3>' + (pi.paid || lock ? '印刷する' : 'あなたの計画を、紙に') + '</h3><span>' + (pi.paid ? '<em class="pl-paid">' + CK + (HON ? '本入部' : pi.free ? '塾生は無料' : '購入ずみ') + '</em>' : 'PDF・A4') + '</span></div>' +
      (HON ? '<p class="pl-pr-lead">どの形も、本入部しているあいだ<b>何回でも</b>印刷できます。計画を直したら、直した形で出ます</p>' : lock ? '<p class="pl-pr-lead">印刷できるのは<b>1/6まで</b>でした。計画と記録は、消えずに残っています</p>' : pi.paid ? '<p class="pl-pr-lead">3つの形すべてが、<b>1/6まで何回でも</b>印刷できます。計画を直したら、直した形で出ます</p>'
        : '<p class="pl-pr-lead">机に貼っておくと、スマホを開かなくても<b>今日やること</b>が見えます。終わったら、ペンで線を引こう</p>') +
      '<button class="pl-pvbox" type="button" id="plPvOpen" aria-label="見本を大きく見る"><iframe src="' + demoUrl() + '" tabindex="-1" aria-hidden="true" title="見本"></iframe><span class="pl-pvtag">' + (pi.paid ? 'あなたの計画・タップで大きく' : 'あなたの計画です・タップで大きく') + '</span></button>' +
      '<div class="pl-pk" role="radiogroup" aria-label="印刷する形">' + pk().map(function (x) {
        return '<button type="button" role="radio" data-pk="' + x[0] + '" aria-checked="' + (x[0] === PS.k) + '">' + paper(x[0]) + '<span><b>' + x[1] + '</b><small>' + x[2] + '</small></span><i class="pl-pk-mk" aria-hidden="true"></i></button>';
      }).join('') + '</div>';
    if (PS.k === 'day') h += '<div class="pl-pick"><label for="plPd">印刷する日</label><select class="t-input" id="plPd">' + dayOpts(PS.d) + '</select></div>';
    if (PS.k === 'range') h += '<div class="pl-pick two"><div><label for="plPa">この日から</label><select class="t-input" id="plPa">' + dayOpts(PS.a) + '</select></div><div><label for="plPb">この日まで</label><select class="t-input" id="plPb">' + dayOpts(PS.b, PS.a) + '</select></div></div>';
    if (PS.k === 'week') h += '<div class="pl-pick"><label for="plPw">どの週</label><select class="t-input" id="plPw">' + weeks().map(function (w) { var a = new Date(isoMs(w) + 9 * 3600e3), b = new Date(isoMs(w) + 6 * 86400e3 + 9 * 3600e3); return '<option value="' + w + '"' + (w === PS.ws ? ' selected' : '') + '>' + (a.getUTCMonth() + 1) + '/' + a.getUTCDate() + '（月）〜' + (b.getUTCMonth() + 1) + '/' + b.getUTCDate() + '（日）</option>'; }).join('') + '</select></div>';
    if (PS.k === 'month') h += '<div class="pl-pick"><label for="plPm">どの月</label><select class="t-input" id="plPm">' + months().map(function (m) { return '<option value="' + m + '"' + (m === PS.ym ? ' selected' : '') + '>' + m.slice(0, 4) + '年' + ymName(m) + '</option>'; }).join('') + '</select></div>';
    if (lock) h += '<button class="t-btn" type="button" disabled>' + LOCK + (HON ? '本入部すると印刷できます' : '1/7からは印刷できません') + '</button>';
    else if (pi.paid) h += '<button class="t-btn" type="button" id="plGoPrint">印刷ページを開く</button><p class="pl-pr-note">LINE の外のブラウザで開きます。「印刷・PDFで保存」を押してください</p>';
    else h += '<button class="t-btn" type="button" id="plWant">この形で印刷する</button><p class="pl-pr-note">家にプリンターが無くても、PDFで保存して、コンビニで印刷できます（印刷代は別）</p>';
    $('plSheet').innerHTML = h;
    $('plSheet').querySelectorAll('[data-pk]').forEach(function (b) { b.onclick = function () { PS.k = b.dataset.pk; drawPrint(); }; });
    if ($('plPw')) $('plPw').onchange = function () { PS.ws = this.value; drawPrint(); };
    if ($('plPm')) $('plPm').onchange = function () { PS.ym = this.value; drawPrint(); };
    if ($('plPd')) $('plPd').onchange = function () { PS.d = +this.value; drawPrint(); };
    if ($('plPa')) $('plPa').onchange = function () { PS.a = +this.value; if (PS.b < PS.a) PS.b = PS.a; drawPrint(); };
    if ($('plPb')) $('plPb').onchange = function () { PS.b = +this.value; drawPrint(); };
    if ($('plWant')) $('plWant').onclick = drawOpen;
    if ($('plGoPrint')) $('plGoPrint').onclick = openPrint;
    $('plPvOpen').onclick = bigPreview;
  }
  function rangeQ() { return PS.k === 'week' ? '&ws=' + PS.ws : PS.k === 'month' ? '&ym=' + PS.ym : PS.k === 'day' ? '&a=' + PS.d + '&b=' + PS.d : PS.k === 'range' ? '&a=' + PS.a + '&b=' + PS.b : '&a=0&b=' + (DAYS - 1); }
  function demoUrl() {   // 見本：その人の計画を、同じページで透かし入りに出す（印刷はできない）。中身は localStorage で渡す（同じサイトの中だけ）
    var c = IP.st.camp, me = (c && c.me) || {};
    try { localStorage.setItem('ip_print_demo', JSON.stringify({ plan: plan().plan, done: plan().done || {}, pen: me.pen || (IP.st.me && IP.st.me.nickname) || '', code: HON ? '' : me.code || '', lv: me.lv || lv(), start: HON ? msIso(START) : undefined, days: HON ? DAYS : undefined, log: HON ? H().log : undefined, words: HON ? H().words : undefined })); } catch (e) {}
    return '/app/ippan/print.html#t=demo&k=' + PS.k + rangeQ() + (printInfo().paid ? '&own=1' : '');
  }
  function bigPreview() {   // 全画面で大きく見る。下に買う（または印刷する）ボタン
    var pi = printInfo(), el = document.createElement('div'), name = pk().filter(function (x) { return x[0] === PS.k; })[0][1];
    el.className = 'pl-pv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '見本');
    el.innerHTML = '<div class="pl-pv-h"><button type="button" class="ap-back" data-x>' + BACK + 'もどる</button><b>' + (pi.paid ? '' : '見本：') + name + '</b><span></span></div>' +
      '<iframe src="' + demoUrl() + '&big=1" title="見本"></iframe>' +
      '<div class="pl-pv-f">' + (pi.paid ? '<button class="t-btn go" type="button" data-go>印刷ページを開く</button>'
        : '<button class="t-btn go" type="button" data-want>この形で印刷する</button>') + '</div>';
    document.body.appendChild(el);
    var close = function () { el.remove(); };
    el.querySelector('[data-x]').onclick = close;
    if (el.querySelector('[data-want]')) el.querySelector('[data-want]').onclick = function () { close(); drawOpen(); };
    if (el.querySelector('[data-go]')) el.querySelector('[data-go]').onclick = function () { close(); openPrint(); };
  }
  function openPrint() {
    var q = rangeQ();
    var jk = window.Juku && Juku.on, inLine = jk ? Juku.inLine() : !!(window.liff && liff.isInClient && liff.isInClient());
    var w = inLine || IP.PV ? null : window.open('', '_blank');   // 押した時に開いておく（あとで開くと止められるブラウザがある）
    var b = $('plGoPrint'); b.disabled = true; b.textContent = '準備しています…';
    var done = function (t) {
      var url = location.origin + '/app/ippan/print.html#t=' + encodeURIComponent(t) + '&k=' + PS.k + q + (HON ? '&m=h' : '');
      b.disabled = false; b.textContent = '印刷ページを開く';
      if (inLine) jk ? Juku.out(url) : liff.openWindow({ url: url, external: true });
      else if (w) w.location.href = url; else window.open(url, '_blank');
    };
    if (HON && (PS.k === 'week' || PS.k === 'month')) printed(PS.k, PS.k === 'week' ? PS.ws : PS.ym);
    if (IP.PV) return done('pv');
    IP.api('print_token', HON ? { hon: true, kind: PS.k } : { kind: PS.k }).then(function (d) { done(d.token); }).catch(function (e) {
      if (w) w.close(); b.disabled = false; b.textContent = '印刷ページを開く';
      IP.toast(e.message === 'not_paid' ? 'まだ購入が確かめられていません。少し待ってから開いてください' : '開けませんでした。もう一度押してください');
    });
  }
  function afterBuy(quiet) {   // Stripe から戻った時：買った印が付くまで少し待って、計画の画面と印刷を出す。quiet … 買わずに戻ったかもしれない時（何も言わない）
    var n = 0, forget = function () { try { localStorage.removeItem('ip_print_buy'); } catch (e) {} }, tick = function () {
      if (!IP.st.session || !IP.st.me) return void setTimeout(tick, 600);
      IP.api('camp').then(function (d) {
        if (d.camp) IP.st.camp = d.camp;
        if (d.camp && d.camp.print && d.camp.print.paid) { forget(); view(); var q = null; try { q = JSON.parse(localStorage.getItem('ip_print_ps') || 'null'); localStorage.removeItem('ip_print_ps'); } catch (e) {}
          printSheet(q && ['day', 'range', 'all'].indexOf(q.k) >= 0 ? q.k : 'all', q ? q.d : null); if (q && q.k === 'range') { PS.a = q.a; PS.b = q.b; drawPrint(); } IP.toast('印刷が使えるようになりました。1/6まで何回でも使えます'); return; }
        if (++n < 12) setTimeout(tick, 2500); else { forget(); if (!quiet) IP.toast('支払いの確かめに時間がかかっています。少したってから開き直してください'); }
      }).catch(function () { if (++n < 12) setTimeout(tick, 2500); });
    };
    tick();
  }

  /* ---------- 合宿の画面に差しこむ「今日の計画」 ---------- */
  function goal(c) {   // 輪の目標：今日の計画の時間（計画が無ければ null）
    return scoped(function () {
      var P = plan(); if (!c || !P || (HON && todayIndex() >= DAYS)) return null;
      var t = Math.max(0, Math.min(todayIndex(), DAYS - 1)), m = dayMin(P.plan.days[t]);
      return { min: m, label: m ? '計画 ' + jt(m) : '今日は休みの日' };
    });
  }
  function todayCard(P, t, link) {   // 今日やることのカード（合宿の画面・ホーム・本入部の計画の上）。link … 計画を開くボタンを付ける
    var p = P.plan, pre = t < 0, i = Math.max(0, Math.min(t, DAYS - 1));
    var day = p.days[i], dn = (P.done || {})[i] || [], m = dayMin(day), bh = behind(P).length;
    var h = '<div class="c-card pl-card"><div class="c-card-h"><b>' + (pre ? dayName(0) + 'の予定' : HON ? '今日 ' + dayName(i) : dayName(i)) + '</b><span class="pl-plan">' + (m ? '計画 <b>' + jt(m) + '</b>' : '休みの日') + '</span></div>';
    if (m) {
      if (!pre && !dn.length) h += '<p class="pl-todo-tip">終わったら、左の丸を押そう</p>';
      h += '<ul class="pl-todo">' + day.map(function (x) {
        var mm = matOf(p, x.id); if (!mm) return '';
        var on = dn.indexOf(x.id) >= 0;
        return '<li class="pl-k-' + mm.k + (on ? ' did' : '') + '"><button type="button" class="pl-ck" data-ck="' + x.id + '" aria-pressed="' + on + '" aria-label="' + esc(matName(mm)) + 'をやった"' + (pre ? ' disabled' : '') + '>' + CK + '</button>' +
          '<span class="pl-tn"><b>' + esc(matName(mm)) + '</b><small>' + esc(x.from != null ? rangeText(mm.unit, x.from, x.to) : mm.how === 'daily' ? '毎日つづける' : SN[mm.k]) + (mm.note ? '・' + esc(mm.note) : '') + '</small></span><span class="pl-tm">' + jt(x.min) + '</span></li>';
      }).join('') + '</ul>';
      h += '<div class="c-card-f"><span>' + (pre ? '12/23から印を付けられます' : 'やった <b>' + dn.length + ' / ' + day.length + '</b>' + (bh ? '・やり残し ' + bh + 'こ' : '')) + '</span>' + (!link ? '' : '<button class="pl-open" type="button" data-plan="view"><span>' + (bh ? '配り直す' : (HON ? spanName(DAYS) : '15日間') + 'の計画') + '</span>' + CHEV + '</button>') + '</div>';
    } else {
      h += '<p class="pl-restday">今日は休みの日。ゆっくり休んで、明日にそなえよう</p>' + (!link ? '' : '<div class="c-card-f"><span></span><button class="pl-open" type="button" data-plan="view"><span>' + (HON ? spanName(DAYS) : '15日間') + 'の計画</span>' + CHEV + '</button></div>');
    }
    return h + '</div>';
  }
  function section(c) { return scoped(function () { return sectionIn(c); }); }
  function hsection(home) {   // 本入部の計画の「今日」。まだ読めていない時は、読めたら入れかえる
    var wrap = function (x) { return home ? '<section class="pl-home" id="plToday"><h2 class="t-sec">今日の計画</h2>' + x + '</section>' : '<section class="w-ch pl-today" id="plToday"><header><span class="w-no">PLAN</span><h3>今日の計画</h3></header>' + x + '</section>'; };
    if (!H()) {
      loadH().then(function () { var e = $('plToday'); if (!e) return; var d = document.createElement('div'); d.innerHTML = scoped(function () { return HON ? hsection(home) : ''; }); if (d.firstChild) { bind(d); e.parentNode.replaceChild(d.firstChild, e); } else e.remove(); }).catch(function () { var e = $('plToday'); if (e) e.remove(); });
      return wrap('<div class="ip-skel"></div>');
    }
    var P = plan(), t = todayIndex();
    if (!P) return !H().can ? '' : wrap('<div class="c-card pl-cta"><div class="pl-cta-in"><b>次の計画を立てよう</b><span>1週間から、テストの日まで</span></div><button class="t-btn" type="button" data-plan="hon">計画を立てる</button></div>');
    if (P.locked) return wrap('<div class="c-card pl-card"><div class="c-card-h"><b>勉強の計画</b><span>見るだけ</span></div><button class="pl-open lock" type="button" data-plan="hon"><span>計画を見る</span>' + CHEV + '</button></div>');
    if (t >= DAYS) return wrap(gives() + '<div class="c-card pl-cta"><div class="pl-cta-in"><b>' + spanName(DAYS) + '、おつかれさま！</b><span>のこった所から、つづきを作れます</span></div><button class="t-btn" type="button" data-plan="hon">つづきの計画を作る</button></div>');
    return wrap(todayCard(P, t, true) + gives());
  }
  function home(el) {   // 家勉部のホーム（合宿に申し込んでいない本入部の人・1/7 からの本入部の人）
    if (!el) return; el.innerHTML = scoped(function () { return HON ? hsection(true) : ''; }); bind(el);
  }
  function sectionIn(c) {
    if (HON) return hsection(false);
    var h = '<section class="w-ch pl-today" id="plToday"><header><span class="w-no">PLAN</span><h3>今日の計画</h3></header>';
    if (!c.plan) {
      if (Date.now() >= END) return '';
      return h + '<p>目標の時間と教材を入れると、15日間の予定ができます。今日やること（教材とページ）が、ここに毎日出ます。</p>' +
        '<div class="c-card pl-cta"><div class="pl-cta-in"><b>冬休みの計画を立てよう</b><span>目標 → 休み → 教材の3つ・2分</span></div><button class="t-btn" type="button" data-plan="make">計画を立てる</button></div></section>';
    }
    var P = c.plan, p = P.plan, t = c.today, pre = t < 0, i = Math.max(0, Math.min(t, DAYS - 1)), lock = isLocked();
    if (t >= DAYS || lock) {
      var pl = sum(p.days.map(dayMin)), ac = sum((c.me.mins || []).map(function (m) { return Math.min(m, CAP); }));
      h = h.replace('<h3>今日の計画</h3>', '<h3>合宿の計画</h3>');
      return h + '<div class="c-card pl-card"><div class="c-card-h"><b>15日間の計画</b><span>目標<em>' + p.goal + '</em>時間</span></div>' +
        '<div class="pl-tt"><div><span>計画</span><b>' + jt(pl) + '</b></div><div><span>自習室</span><b>' + jt(ac) + '</b></div></div>' +
        (lock ? '<button class="pl-open lock" type="button" data-plan="lock">' + LOCK + '<span>計画を開く</span></button><p class="pl-lockno">1/7からは、本入部した人が開けます。計画と記録は消えずに残っています</p>' + (window.CampShell ? '<button class="t-btn pl-teaseb" type="button" data-plan="tease">あなたの次の2週間を見る</button>' : '')
          : '<button class="pl-open lock" type="button" data-plan="view"><span>15日間の計画を見る</span>' + CHEV + '</button>') + '</div></section>';
    }
    return h + todayCard(P, t, true) + '</section>';
  }
  function bind(root) {
    root.querySelectorAll('[data-plan]').forEach(function (b) {
      b.onclick = function () {
        if (b.dataset.plan === 'lock') { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); IP.toast('本入部すると、次の計画を作れます'); if (window.Kouza) setTimeout(function () { Kouza.open('honnyubu'); }, 600); return; }
        if (b.dataset.plan === 'tease') return CampShell.tab('plan');
        if (b.dataset.plan === 'hon') return openHon();
        peek = false; sync();
        if (b.dataset.plan === 'make') make(); else view();
      };
    });
    root.querySelectorAll('[data-give]').forEach(function (b) { b.onclick = function () { peek = false; sync(); printSheet(b.dataset.give, null, b.dataset.v); }; });
    root.querySelectorAll('[data-ck]').forEach(function (b) {
      b.onclick = function () {
        peek = false; sync(); var c = IP.st.camp, P = plan(), i = Math.max(0, Math.min(todayIndex(), DAYS - 1)), hon = HON, k = b.dataset.ck, on = b.getAttribute('aria-pressed') !== 'true';
        if (!P.done) P.done = {};
        var cur = (P.done[i] || []).filter(function (x) { return x !== k; }); if (on) cur.push(k);
        var before = P.done[i]; P.done[i] = cur;
        paintTodo(root, i);
        if (IP.PV) return;
        IP.api(hon ? 'hplan_done' : 'plan_done', hon ? { start: P.start, day: i, k: k, on: on } : { day: i, k: k, on: on }).then(function (d) { if (hon) H().cur = d.cur; else c.plan = d.plan; }).catch(function (e) { if (e && e.kept) return IP.toast('記録は残してあります。次に開いた時に送ります'); P.done[i] = before; paintTodo(root, i); IP.toast('保存できませんでした'); });
      };
    });
  }
  function paintTodo(root, i) {
    var P = plan(), dn = P.done[i] || [], day = P.plan.days[i];
    root.querySelectorAll('[data-ck]').forEach(function (b) {
      var on = dn.indexOf(b.dataset.ck) >= 0; b.setAttribute('aria-pressed', String(on)); b.closest('li').classList.toggle('did', on);
      if (on) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    });
    var tp = root.querySelector('.pl-todo-tip'); if (tp) tp.hidden = dn.length > 0;
    var f = root.querySelector('.pl-card .c-card-f span b'); if (f) f.textContent = dn.length + ' / ' + day.length;
  }

  /* ---------- 見本（?pv=plan・?pv=planv・?pv=camp&plan=1。印刷ページの見本にも使う） ---------- */
  function sample(c) {
    var M = function (id, k, name, how, unit, from, to, min, a, b, note) { var m = { id: id, k: k, name: name, how: how, unit: unit, min: min, a: a, b: b, note: note || '' }; if (from != null) { m.from = from; m.to = to; } return m; };
    var p = { v: 2, goal: 100, off: [8, 9], mats: [
      M('tg', 'en', 'ターゲット1900', 'range', 'w', 1, 800, 60, 0, 14, '1日2周・赤シートで'),
      M('ch', 'ma', '青チャートII・B', 'range', 'p', 120, 260, 120, 0, 14),
      M('cb', 'en', 'やっておきたい英語長文500', 'range', 'q', 1, 20, 90, 0, 11),
      M('kb', 'ja', '古文単語315', 'range', 'w', 1, 315, 30, 0, 14),
      M('se', 'sc', 'セミナー物理', 'range', 'c', 3, 6, 90, 4, 14),
      M('ky', 'ot', '共通テスト過去問（英語）', 'range', 't', 1, 6, 80, 7, 14, '時間を計って'),
      M('sy', 'ma', '学校の宿題（数学プリント）', 'once', '', null, null, 90, 2),
      M('ond', 'en', '音読', 'daily', '', null, null, 30, 0, 14)
    ], days: [] };
    spreadAll(p);
    var t = Math.max(0, Math.min(c && typeof c.today === 'number' ? c.today : 0, DAYS - 1)), done = {};
    for (var i = 0; i < t; i++) done[i] = p.days[i].map(function (x) { return x.id; }).slice(0, i === 1 ? 1 : 3);
    if (p.days[t].length) done[t] = [p.days[t][0].id];
    return { plan: p, done: done, locked: false };
  }

  function sampleH(q) {   // 本入部の計画の見本：?pv=hplan（&state=none まだ・new 作る画面・sun 日曜（来週の1枚）・end 終わった・month 2/1（先月の記録）・lock やめた人・&camp=1 冬休みの計画あり）
    var st0 = q('state') || '', c = sample({ today: 14 }), M = c.plan.mats, k = [HON, START, DAYS, END, WK];
    var h = { can: st0 !== 'lock', now: { end: '2027-01-21', sun: '2027-01-17', month: '2027-02-01' }[st0] || '2027-01-11', cur: null, past: [], camp: q('camp') ? { plan: c.plan, done: c.done, locked: true } : null };
    if (st0 !== 'none' && st0 !== 'new') {
      HON = true; setSpan(isoMs('2027-01-07'), 14); WK = 2;
      var p = { v: 2, goal: 38, wd: 120, we: 240, off: [10], mine: [], mats: clone([M[0], M[1], M[3], M[7]]) };
      p.mats.forEach(function (m, i) { m.a = 0; m.b = 13; m.min = 30; if (i === 0) { m.from = 801; m.to = 1500; m.note = ''; } if (i === 1) m.min = 45; if (i === 3) m.min = 15; });
      spreadAll(p); var done = {}; for (var d = 0; d < ({ end: 14, month: 14, sun: 10 }[st0] || 4); d++) done[d] = p.days[d].map(function (x) { return x.id; }).slice(0, d === 2 ? 2 : 4); if (st0 !== 'end' && st0 !== 'month' && st0 !== 'sun') done[4] = [p.days[4][0].id];
      h.cur = { start: '2027-01-07', days: 14, plan: p, done: done, locked: !h.can };
      h.past = [{ start: '2026-12-24', days: 14, min: 2400, did: 1980, n: 52, ok: 43 }];
    }
    h.log = mergeLog([], { plan: c.plan, done: c.done, start: '2026-12-23' }); h.words = [['2026-12-28', 40], ['2027-01-04', 60], ['2027-01-08', 35], ['2027-01-12', 50], ['2027-01-16', 42]];
    HON = k[0]; START = k[1]; DAYS = k[2]; END = k[3]; WK = k[4]; return h;
  }

  function markup() {
    var s = document.createElement('div');
    s.innerHTML =
      '<div class="ip-scr ip-q pl-q" id="s-plan"><div class="t-deco" aria-hidden="true"></div><div class="t-wrap ip-qwrap">' +
        '<div class="ip-qtop"><button class="ip-qback" type="button" id="plBack" aria-label="もどる">' + BACK + '</button><div class="ip-qprog" aria-hidden="true"><i id="plProg"></i></div><b class="ip-qcount" id="plCount"><span id="plNo">1</span> / <span id="plAll">4</span></b><button type="button" class="pl-help" data-guide>使い方</button></div>' +
        '<div class="ip-qbody" id="plQ"><div class="ip-qsay"><img class="t-ou" id="plFace" src="' + FACE.calm + '" alt=""><div class="ip-qbubble"><span class="ip-qeye" id="plEye">冬休みの計画</span><h1 id="plTitle"></h1></div></div>' +
        '<p class="ip-qhint" id="plHint"></p><div id="plOpts"></div></div></div>' +
        '<div class="ip-qfoot"><button class="t-btn" type="button" id="plNext" disabled>次へ</button></div></div>' +
      '<div class="t-wrap ip-scr pl-v" id="s-planv"><header class="t-band ap-band"><div class="t-brandline"><button class="ap-back" type="button" id="plvBack">' + BACK + '合宿へ</button><button type="button" class="pl-help band" data-guide>使い方</button><img class="t-logo" src="/app/img/854d3e1439.webp" alt="家勉部"></div>' +
        '<h1 id="plvH">冬休みの計画</h1><p class="t-sub" id="plvSub"></p></header><div id="plvBody"></div><div class="w-end"></div></div>' +
      '<div class="t-scrim" id="plScrim"></div><section class="t-sheet pl-sheet" id="plSheet" aria-label="計画の操作" aria-hidden="true"></section>';
    while (s.firstChild) document.body.insertBefore(s.firstChild, document.querySelector('.t-toast'));
    $('plBack').onclick = function () { go(-1); };
    $('plNext').onclick = function () { go(1); };
    $('plvBack').onclick = function () { IP.showTab(inCamp() ? 'win' : 'home'); };
    document.querySelectorAll('#s-plan [data-guide], #s-planv [data-guide]').forEach(function (b) { b.onclick = function () { guide(null); }; });
    $('plScrim').onclick = closeSheet;
    swipeSheet();
  }

  window.IPPlan = {
    init: function (ip) {
      IP = ip; if (!$('s-plan')) markup();
      if (!window.IPBooks) { var sc = document.createElement('script'); sc.src = '/app/ippan/plan-books.js'; sc.async = true; sc.onload = function () { if ($('plSecs') && $('s-plan').classList.contains('on')) check(); if (MS && MS.stage === 'find' && $('plRes')) drawRes(); }; document.head.appendChild(sc); }   // 教材の候補（全員に出す一覧）
      var t0 = 0; try { t0 = +localStorage.getItem('ip_print_buy') || 0; } catch (e) {}
      if (!ip.PV && (ip.params.get('paid') === 'print' || Date.now() - t0 < 3600e3)) afterBuy(ip.params.get('paid') !== 'print');
    },
    section: section, bind: bind, goal: goal, sample: sample, sampleH: sampleH, home: home, tease: tease, honOn: honOn, mergeLog: mergeLog, stat: stat, isoAdd: isoAdd, ymEnd: ymEnd, openHon: openHon, makeH: function (k) { HON = true; makeH(k || 'new'); }, span: setSpan, current: function () { return plan(); },
    open: function () { peek = false; sync(); if (HON) return openHon(); if (plan()) view(); else make(); }, make: make, view: view,
    // 印刷ページ（print.html）が使う
    matOf: matOf, matName: matName, rangeText: rangeText, SN: SN, spreadAll: spreadAll
  };
})();
