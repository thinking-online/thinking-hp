/*
  大学・学部別講座：20セット以外の「申し込み」（申し込む人の画面）と、その返事をする運営の一覧。2026/12/28（塾長）
  ・申し込む人：/app/ippan/?kouza=irai（ログインの後）・Kouza.open('irai')。大学 → 学部・日程 → 申し込み（お金はかからない）→ 24時間以内に返事 → 納得した人だけ支払い（Kouza.open('irai＋受付番号の6けた')）
  ・運営：/app/ippan/?irai=staff（スタッフ用のリンクを開いた端末）・?irai=1（塾長の LINE）。見てよい人かはサーバーが決める
  見本：?pv=irai（&step=list 申し込んだ後・&uni=大学名）・?pv=iraik（&zero=1 で空）。形は kouza-dai.css の .kd-・.ki-
  ★ 「24時間以内に作る・渡す」と読める書き方をしない（約束は返事だけ）
*/
(function () {
  'use strict';
  var L = [], tab = 'new', picked = '', S = { uni: '', fac: '', note: '' };
  function X() { return window.IPB; }
  function T() { return window.DAIGAKU_IRAI || { mondai: [], shiritsu: [], kokuritsu: [] }; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ph(t) { return '<span class="t-nw">' + t + '</span>'; }
  function all() { var o = []; ['mondai', 'shiritsu', 'kokuritsu'].forEach(function (k) { T()[k].forEach(function (r) { o.push({ k: k, uni: r[0], fac: r[1], y: k === 'mondai' ? [] : T().nen(r[0], r[1]) }); }); }); return o; }
  function unis() { var o = []; all().forEach(function (r) { if (o.indexOf(r.uni) < 0) o.push(r.uni); }); return o; }
  /* 徹底解説がある所は、返事を待たずに支払いへ進める。渡す日（daigaku-irai.js の watasu）が決まるまでは、返事のあと */
  function soku(r) { return !!(r && r.k !== 'mondai' && T().soku(r.uni, r.fac)); }
  function has(r) { return r.k === 'mondai' ? '問題集あり・徹底解説なし・お返事のあとにお支払い' : !r.y.length ? 'いまお渡しできる徹底解説はありません・お返事のあとにお支払い' : '徹底解説 ' + T().nenT(r.y) + '・問題集は、これから作ります' + (soku(r) ? '・すぐ申し込めます' : ''); }
  function pick() { return picked && picked !== '*' ? facs().filter(function (r) { return r.fac === picked; })[0] : null; }
  function when(t) { var d = new Date(Date.parse(t) + 9 * 3600e3); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + d.getUTCHours() + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  function scr(id, cls) { var s = document.getElementById('s-' + id); if (!s) { s = document.createElement('div'); s.className = 't-wrap ip-scr ' + cls; s.id = 's-' + id; document.body.insertBefore(s, document.getElementById('tabbar')); } return s; }
  function norm(s) { return String(s || '').replace(/\s/g, '').replace(/大学$|大$/, ''); }
  function api(op, b) { return X().api(op, X().look ? Object.assign({ sk: key() || 'none' }, b) : b); }
  function key() { try { return localStorage.getItem('kk_staff') || ''; } catch (e) { return ''; } }

  /* ---------- 講座のページ（ログインなし）：20セットの下に出す案内 ---------- */
  function promo(ic, open) {
    var G = [['kokuritsu', '国公立（二次の英語）', '徹底解説があります' + (T().watasu ? '・すぐ申し込めます' : '')], ['shiritsu', '私立（上の20以外）', '徹底解説があります' + (T().watasu ? '・すぐ申し込めます' : '')], ['mondai', '問題集がもうある所', '徹底解説はありません・お返事のあとにお支払い']];
    return '<section class="kz-sec kd-irai" id="kdIrai"><header class="kz-ch"><h2><span class="t-nw">ここに無い大学も、</span><span class="t-nw">申し込めます</span></h2></header>' +
      '<p class="kd-lead">問題集は、申し込みを受けてから作ります。国公立の二次の英語も、一覧に無い大学も大丈夫です。</p>' + (T().watasu ? '<div class="kd-2"><div><b>徹底解説がある大学・学部</b><p>すぐに申し込めます。お渡しする日は ' + ph('<strong>' + esc(T().watasu) + '</strong>') + ' です。</p></div><div><b>それ以外の大学・学部</b><p>先にお返事をします。過去問が手に入らず、作れないこともあります。</p></div></div><h3 class="kd-h3">それ以外の大学・学部の流れ</h3>' : '<p class="kd-lead">過去問が手に入らず、作れないこともあります。</p>') + steps() +
      '<div class="kd-gl">' + G.map(function (g) {
        var U = {}, O = []; T()[g[0]].forEach(function (r) { if (!U[r[0]]) { U[r[0]] = []; O.push(r[0]); } var y = g[0] === 'mondai' ? [] : T().nen(r[0], r[1]); U[r[0]].push(r[1] + (y.length ? '：' + T().nenT(y) : g[0] === 'mondai' ? '' : '（徹底解説なし・お返事のあとにお支払い）')); });
        return '<details><summary><span><b>' + g[1] + '</b><small>' + O.length + '大学・' + g[2] + '</small></span>' + ic('chev', 'kz-fq-c') + '</summary><ul>' + O.map(function (u) { return '<li><b>' + esc(u) + '</b><span>' + U[u].map(esc).join('／') + '</span></li>'; }).join('') + '</ul></details>';
      }).join('') + '</div>' + (open ? '<a class="t-btn kd-ib" href="/app/ippan/?kouza=irai">大学を選んで申し込む</a><p class="kz-help">' + (T().watasu ? '次の画面で、大学と学部を選べます' : 'この申し込みでは、お金はかかりません') + '</p>' : '<button class="t-btn kd-ib" type="button" disabled>受付準備中</button>') + '</section>';
  }
  function steps() {
    return '<ol class="kd-flow">' + [['お金はかかりません', '申し込む', '大学・学部・日程を送ります'], ['24時間以内', 'お返事が届く', '作れるか、いつ渡せるかをお知らせします'], ['お返事を見てから', 'お支払い', 'よければ 39,800円を1回だけ。作れない時は、お支払いはありません']].map(function (x) { return '<li><i></i><small>' + x[0] + '</small><b>' + x[1] + '</b><p>' + x[2] + '</p></li>'; }).join('') + '</ol>';
  }

  /* ---------- 申し込む人の画面 ---------- */
  function top() { return '<div class="kz-top"><button class="kz-back" type="button" data-x><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>もどる</button><img class="kz-logo" src="/app/img/854d3e1439.webp" alt="家勉部"></div>'; }
  function card(r) {
    var st = r.status, id = 'irai' + r.no.slice(1), dl = Date.parse(r.at) + 24 * 3600e3;
    return '<article class="ki-c ' + st + '"><p class="ki-no">受付番号 <b class="t-num">' + esc(r.no) + '</b></p><h3>' + esc(r.uni) + '<span>' + esc(r.fac) + '</span></h3>' +
      (st === 'new' ? '<p class="ki-s"><b>お返事をお待ちください</b>' + when(new Date(dl).toISOString()) + ' までに、作れるかと渡せる日をお知らせします。お返事は、この画面と公式LINEで届きます。' + ph('まだお金はかかっていません') + '</p>' + '<a class="t-btn ki-f2" href="https://line.me/R/ti/p/@499yrupi" target="_blank" rel="noopener">公式LINEを友だちに追加</a><p class="ki-h">追加がまだだと、LINEのお返事が届きません</p>'
        : st === 'ng' ? '<p class="ki-s"><b>今回は、作れませんでした</b>お支払いはありません</p>'
        : '<p class="ki-s"><b>' + (st === 'paid' ? 'お支払い済みです' : '作れます') + '</b></p><dl class="ki-d"><dt>お渡しする日</dt><dd>' + esc(r.deliver) + '</dd></dl>') +
      (r.reply ? '<p class="ki-r">' + esc(r.reply) + '</p>' : '') + (st === 'ok' ? '<button class="t-btn" type="button" data-pay="' + id + '">内容を見て、支払いへ進む</button>' : '') + '</article>';
  }
  function facs() { var k = norm(S.uni); return k ? all().filter(function (r) { return norm(r.uni) === k; }) : []; }
  function draw() {
    var s = scr('irai', 'kz kz-paper'), F = facs();
    var h = top() + '<section class="kz-hero"><h1><span>受ける大学を、</span><span>教えてください</span></h1><p class="kz-lead">科目は英語です。' + (T().watasu ? '徹底解説がある大学・学部は、すぐに申し込めます。それ以外は、お返事のあとに決められます。' : 'この申し込みでは、お金はかかりません。') + '</p></section>';
    if (L.length) h += '<section class="ki-l"><h2>あなたの申し込み</h2>' + L.map(card).join('') + '</section>';
    h += '<form class="ki-f" novalidate><h2>' + (L.length ? 'ほかの大学も申し込む' : '申し込む') + '</h2>' +
      '<div class="t-field"><label for="kiU">大学</label><input class="t-input" id="kiU" maxlength="40" autocomplete="off" enterkeyhint="next" placeholder="例：東北大学" value="' + esc(S.uni) + '"><div class="ki-u" id="kiUs"></div></div>' +
      '<div class="t-field"><span class="ki-lb" id="kiFl">学部・日程</span><div id="kiFs">' + facHTML(F) + '</div></div>' +
      '<div class="t-field"><label for="kiN">伝えたいこと（書かなくても大丈夫）</label><textarea class="t-input" id="kiN" maxlength="300" placeholder="例：いちばん不安なのは英作文です">' + esc(S.note) + '</textarea></div>' +
      '<p class="kz-err" id="kiE" hidden></p><button class="t-btn" type="submit" id="kiB">この内容で申し込む</button><p class="ki-n" id="kiNt"></p></form>' + (L.length ? '' : '<section class="kz-sec"><header class="kz-ch"><h2>' + (T().watasu ? '徹底解説が無い所の流れ' : '申し込んだあと') + '</h2></header>' + steps() + '</section>') +
      '<nav class="kz-foot"><a href="/app/ippan/kouza/tokushoho.html">特定商取引法に基づく表記</a></nav>';
    s.innerHTML = h; bind(s);
  }
  function facHTML(F) {
    if (!F.length) return '<input class="t-input" id="kiF" aria-labelledby="kiFl" maxlength="80" autocomplete="off" placeholder="例：経済学部 前期日程" value="' + esc(S.fac) + '">';
    return '<div class="ki-ch" role="radiogroup" aria-labelledby="kiFl">' + F.map(function (r) { return '<button type="button" role="radio" aria-checked="' + (picked === r.fac) + '" data-f="' + esc(r.fac) + '"><b>' + esc(r.fac) + '</b><small>' + has(r) + '</small></button>'; }).join('') + '<button type="button" role="radio" aria-checked="' + (picked === '*') + '" data-f="*"><b>ほかの学部・日程</b><small>名前を書いて申し込む</small></button></div>' +
      (picked === '*' ? '<input class="t-input ki-o" id="kiF" aria-labelledby="kiFl" maxlength="80" autocomplete="off" placeholder="例：経済学部 前期日程" value="' + esc(S.fac) + '">' : '') + (F[0].k === 'kokuritsu' ? '<p class="ki-h">学部で問題がちがう時は、「伝えたいこと」に学部も書いてください</p>' : '');
  }
  function sug(s) {   // 大学の候補（1文字から。ぴったりの時は出さない）
    var q = norm(S.uni), M = q ? unis().filter(function (u) { return u.indexOf(q) >= 0 && norm(u) !== q; }).slice(0, 5) : [];
    s.querySelector('#kiUs').innerHTML = M.map(function (u) { return '<button type="button" data-u="' + esc(u) + '">' + esc(u) + '</button>'; }).join('');
    s.querySelectorAll('[data-u]').forEach(function (b) { b.onclick = function () { S.uni = b.dataset.u; s.querySelector('#kiU').value = S.uni; picked = ''; S.fac = ''; sug(s); fac(s); }; });
  }
  function btnText() { return soku(pick()) ? '内容と値段を見る' : 'この内容で申し込む'; }
  function note(s) {
    s.querySelector('#kiB').textContent = btnText();
    s.querySelector('#kiNt').innerHTML = soku(pick()) ? ph('入っている徹底解説は') + '<br>' + T().nenP(pick().y).filter(Boolean).map(function (x) { return ph('<strong>' + x + '</strong>'); }).join('<br>') + '<br>' + ph('お渡しする日は') + '<br>' + ph('<strong>' + esc(T().watasu) + '</strong> です。') + '<br>' + ph('次の画面で、値段を見てから決められます') : ph('24時間以内に、作れるかと渡せる日を') + ph('お返事します。') + '<br>' + ph('お金は、お返事を見て') + '<br>' + ph('申し込むまでかかりません');
  }
  function fac(s) {
    setTimeout(function () { if (s.querySelector('#kiB')) note(s); }, 0);
    s.querySelector('#kiFs').innerHTML = facHTML(facs());
    s.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { picked = b.dataset.f; S.fac = picked === '*' ? '' : picked; fac(s); if (picked === '*') s.querySelector('#kiF').focus(); else { var n = s.querySelector('[data-f="' + picked.replace(/"/g, '') + '"]'); if (n) n.focus({ preventScroll: true }); } }; });
    var f = s.querySelector('#kiF'); if (f) f.oninput = function () { S.fac = f.value; };
  }
  function bind(s) {
    var u = s.querySelector('#kiU'), n = s.querySelector('#kiN'), e = s.querySelector('#kiE'), say = function (t) { e.textContent = t; e.hidden = !t; };
    s.querySelector('[data-x]').onclick = function () { window.Kouza.ctx.home(); };
    u.oninput = function () { var was = facs().length; S.uni = u.value; sug(s); if (was || facs().length) { picked = ''; S.fac = ''; fac(s); } };
    n.oninput = function () { S.note = n.value; }; sug(s); fac(s);
    s.querySelectorAll('[data-pay]').forEach(function (b) { b.onclick = function () { var r = L.filter(function (x) { return 'irai' + x.no.slice(1) === b.dataset.pay; })[0]; window.Kouza.irai = r; window.Kouza.open(b.dataset.pay); }; });
    s.querySelector('form').onsubmit = function (ev) {
      ev.preventDefault(); say('');
      if (!S.uni.trim()) { say('大学の名前を書いてください'); return u.focus(); }
      if (!S.fac.trim()) { say(facs().length ? '学部・日程を選んでください' : '学部・日程を書いてください'); var f = s.querySelector('#kiF'); if (f) f.focus(); return; }
      var b = s.querySelector('[type="submit"]'); b.disabled = true; b.textContent = '送っています…';
      var now = soku(pick()), ok = function (r) { L = r.irai; S = { uni: '', fac: '', note: '' }; picked = ''; draw(); window.scrollTo(0, 0); 
        var g = r.no && L.filter(function (x) { return x.no === r.no; })[0]; if (g && g.status === 'ok') { window.Kouza.irai = g; window.Kouza._daiOk = true; window.Kouza.open('irai' + g.no.slice(1)); window.Kouza._daiOk = false; return; }   // 徹底解説がある所：そのまま値段と支払いの画面へ
        X().toast(now ? '申し込みが多いため、先にお返事します' : '申し込みを受け付けました'); };
      if (X().PV) return ok({ no: 'R482915', irai: [{ no: 'R482915', uni: S.uni, fac: S.fac, note: S.note, status: now ? 'ok' : 'new', deliver: now ? T().watasu : '', reply: '', at: new Date().toISOString() }].concat(L) });
      X().api('irai_add', { uni: S.uni, fac: S.fac, note: S.note }).then(ok, function (x) { b.disabled = false; b.textContent = btnText(); say(x.message === 'too_many' ? '申し込みの数が多くなっています。お返事のあとに、また申し込めます' : x.message === 'not_open' ? '受付は、もうすぐ始まります' : 'うまく送れませんでした。通信を確かめて、もう一度押してください'); });
    };
  }
  function open() {
    var s = scr('irai', 'kz kz-paper'), P = X().PV; S.uni = P ? X().params.get('uni') || '' : S.uni;
    if (P && X().params.get('hi')) T().watasu = X().params.get('hi');   // 見本：&hi=1月20日 … お渡しする日が決まった後の形
    if (P) { L = X().params.get('step') === 'list' ? sample().slice(0, 4) : []; draw(); X().go('irai'); return true; }
    s.innerHTML = top() + '<div class="t-empty" role="status" style="padding-top:28vh"><b>開いています</b></div>'; s.querySelector('[data-x]').onclick = function () { window.Kouza.ctx.home(); }; X().go('irai'); window.scrollTo(0, 0);
    X().api('irai').then(function (r) { L = r.irai || []; draw(); }, function () { s.querySelector('.t-empty').innerHTML = '<b>うまく開けませんでした</b><p>通信を確かめて、もう一度開いてください。</p>'; });
    return true;
  }

  /* ---------- 運営の一覧（形は naoshi-kanri と同じ .nn-） ---------- */
  function left(r) { return 24 - (Date.now() - Date.parse(r.at)) / 3600e3; }
  function lineText(r, st, dv, tx) {
    return '【大学・学部別講座】お申し込みのお返事です。\n' + r.uni + '　' + r.fac + '（受付番号 ' + r.no + '）\n\n' + (st === 'ok' ? 'お作りできます。お渡しする日は ' + (dv || '◯月◯日') + ' です。\n' : '申し訳ありません。今回は、お作りすることができませんでした。お支払いはありません。\n') + (tx ? tx + '\n' : '') +
      (st === 'ok' ? '\n内容を見て、よければこちらから、お支払いに進めます（39,800円・1回だけ）。\nhttps://thinking-online.com/app/ippan/?kouza=irai' : '');
  }
  function kcard(r) {
    var h = left(r), nw = r.status === 'new', LV = { 7: '中1', 8: '中2', 9: '中3', 10: '高1', 11: '高2', 12: '高3', 13: '既卒' };
    return '<article class="nn-c ki-k" data-no="' + esc(r.no) + '"><div class="nn-h"><div><p>受付番号 ' + esc(r.no) + '・' + when(r.at) + '</p><h2><span>' + esc(r.uni) + '</span><span>' + esc(r.fac) + '</span></h2></div>' + (nw ? '<span class="t-badge ' + (h <= 6 ? 'crit' : h <= 12 ? 'warn' : '') + '">' + (h > 0 ? 'あと' + Math.ceil(h) + '時間' : '24時間を過ぎました') + '</span>' : '<span class="t-badge ' + (r.status === 'paid' ? 'good' : '') + '">' + { ok: '返事した', ng: '作れない', paid: '支払い済み' }[r.status] + '</span>') + '</div>' +
      '<dl class="nn-v"><div><dt>LINE の名前</dt><dd>' + esc(r.line || 'なし') + (r.nick && r.nick !== r.line ? '（' + esc(r.nick) + '）' : '') + (LV[r.lv] ? '・' + LV[r.lv] : '') + '</dd></div>' + (r.note ? '<div><dt>伝えたいこと</dt><dd>' + esc(r.note) + '</dd></div>' : '') + (r.deliver ? '<div><dt>渡す日</dt><dd>' + esc(r.deliver) + '</dd></div>' : '') + (!nw && r.reply ? '<div><dt>返事</dt><dd>' + esc(r.reply) + '</dd></div>' : '') + '</dl>' +
      (r.status === 'paid' ? '' : '<details' + (nw ? '' : ' class="re"') + '><summary>' + (nw ? '返事をする' : '返事を直す') + '</summary><div class="t-field"><label>渡せる日（作れる時は必ず）</label><input class="t-input" data-d maxlength="60" placeholder="例：1月10日（日）" value="' + esc(r.deliver) + '"></div><div class="t-field"><label>伝えること（中身・年度など）</label><textarea class="t-input" data-r maxlength="600">' + esc(r.reply) + '</textarea></div>' +
        '<p class="ki-e" data-e hidden></p><div class="nn-b"><button type="button" class="t-btn see" data-st="ok">作れる、と返事する</button><button type="button" class="t-btn ghost" data-st="ng">作れない</button></div><small>押すと、その人の画面に返事が出ます。LINE には自動で送りません。</small></details>') +
      (nw ? '' : '<button type="button" class="t-btn ghost" data-cp>LINE で送る文をコピー</button>') + '</article>';
  }
  function kdraw() {
    var s = scr('iraik', 'nn'), N = L.filter(function (r) { return r.status === 'new'; }), G = { new: N.slice().reverse(), ok: L.filter(function (r) { return r.status === 'ok'; }), paid: L.filter(function (r) { return r.status === 'paid'; }), ng: L.filter(function (r) { return r.status === 'ng'; }) }, TB = [['new', '未返事'], ['ok', '返事した'], ['paid', '支払い済み'], ['ng', '作れない']], late = N.filter(function (r) { return left(r) <= 6; }).length;
    s.innerHTML = '<header class="t-band nn-band"><button type="button" class="nn-x" data-x>家勉部へもどる</button><h1>大学・学部別の申し込み</h1><p class="nn-k">まだ返事をしていない申し込み</p><div class="nn-n"><span class="big"><b>' + N.length + '</b><span>件</span></span><p>' + ph('24時間以内に返事') + (late ? '<br>' + ph('急ぎ（あと6時間以内）' + late + '件') : '') + '</p></div></header>' +
      '<div class="t-tabs ki-t" role="tablist">' + TB.map(function (t) { return '<button type="button" role="tab" data-t="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + ' <span class="t-c">' + G[t[0]].length + '</span></button>'; }).join('') + '</div>' +
      (G[tab].length ? G[tab].map(kcard).join('') : '<div class="t-empty"><b>' + (tab === 'new' ? 'いま、返事を待っている人はいません' : 'まだありません') + '</b></div>');
    s.querySelector('[data-x]').onclick = function () { location.href = '/app/ippan/'; };
    s.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { tab = b.dataset.t; kdraw(); }; });
    s.querySelectorAll('.ki-k').forEach(function (c) {
      var r = L.filter(function (x) { return x.no === c.dataset.no; })[0];
      c.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () {
        var d = c.querySelector('[data-d]').value.trim(), t = c.querySelector('[data-r]').value.trim(), e = c.querySelector('[data-e]'), st = b.dataset.st; e.hidden = true;
        if (st === 'ok' && !d) { e.textContent = '渡せる日を書いてください'; e.hidden = false; return c.querySelector('[data-d]').focus(); }
        b.disabled = true;
        (X().PV === 'iraik' ? Promise.resolve() : api('irai_reply', { no: r.no, status: st, deliver: d, reply: t })).then(function () { r.status = st; r.deliver = st === 'ok' ? d : ''; r.reply = t; tab = st; kdraw(); X().toast('返事を入れました。LINE で送る文をコピーできます'); }, function (x) { b.disabled = false; e.textContent = x.message === 'already_paid' ? 'もう支払いが済んでいるので、変えられません' : 'うまく送れませんでした。もう一度押してください'; e.hidden = false; });
      }; });
      var cp = c.querySelector('[data-cp]'); if (cp) cp.onclick = function () { navigator.clipboard.writeText(lineText(r, r.status === 'ng' ? 'ng' : 'ok', r.deliver, r.reply)).then(function () { X().toast('コピーしました。公式LINEのその人のトークに貼ってください'); }, function () { X().toast('コピーできませんでした'); }); };
    });
  }
  function sample() {
    var h = function (n) { return new Date(Date.now() - n * 3600e3).toISOString(); };
    return [{ no: 'R482915', uni: '東北大学', fac: '前期', note: '経済学部です。英作文が不安です', status: 'new', deliver: '', reply: '', at: h(1), nick: 'みほん', line: 'みほん', lv: 12 }, { no: 'R305127', uni: '早稲田大学', fac: '国際教養学部（Reading）', note: '', status: 'ok', deliver: '1月10日（日）', reply: '徹底解説4年度分と、大問別の問題集をお渡しします。', at: h(20), nick: 'みほん2', line: 'みほん2', lv: 13 },
      { no: 'R711840', uni: '学習院大学', fac: '国際社会科学コア・経済プラス', note: '', status: 'paid', deliver: '1月8日（金）', reply: '', at: h(40), nick: 'みほん3', line: 'みほん3', lv: 12 }, { no: 'R690233', uni: '見本のとても長い名前の大学', fac: '見本のとても長い名前の学部の特別選抜B方式', note: '', status: 'ng', deliver: '', reply: '過去問が手に入りませんでした。', at: h(50), nick: 'みほん4', line: '', lv: 12 }, { no: 'R118204', uni: '成蹊大学', fac: '経済学部 A方式', note: '', status: 'new', deliver: '', reply: '', at: h(19), nick: 'みほん5', line: 'みほん5', lv: 12 }];
  }
  function kanri() {
    var s = scr('iraik', 'nn'); s.innerHTML = '<div class="t-empty" role="status" style="padding-top:35vh"><b>開いています</b></div>'; X().go('iraik'); window.scrollTo(0, 0);
    (X().PV === 'iraik' ? Promise.resolve({ list: X().params.get('zero') === '1' ? [] : sample() }) : api('irai_list', {})).then(function (r) { L = r.list; kdraw(); }, function (e) {
      var st = e.message === 'not_staff' || e.message === 'bad_staff_key'; s.innerHTML = '<div class="t-empty" style="padding-top:28vh"><b>' + (st ? '運営だけが見られる画面です' : 'うまく開けませんでした') + '</b><p>' + (st ? 'スタッフ用のリンクを開いた端末で見られます。' : '通信を確かめて、もう一度開いてください。') + '</p></div>';
    });
  }
  window.KouzaIrai = { open: open, kanri: kanri, promo: promo };
})();
