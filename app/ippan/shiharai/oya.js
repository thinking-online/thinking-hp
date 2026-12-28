/* 保護者の方のお支払いページ（/app/ippan/shiharai/#申込番号-鍵）。サーバーは ippan の op 'oya'（中身）と 'oya_go'（払うボタン）。
   ・支払いの行き先（Stripe）は、押した時にサーバーがもう一度確かめてから渡す。ここには持たない
   ・印 kz_oya：払うボタンを押した端末に残す。Stripe の戻り先は子どもの画面（/app/ippan/?kouza=…&paid=1）なので、そこがこの印を見て、ここへもどす */
(function () {
  'use strict';
  var API = '/.netlify/functions/ippan', Q = new URLSearchParams(location.search), PV = Q.get('pv'), $ = function (i) { return document.getElementById(i); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var yen = function (n) { return Number(n || 0).toLocaleString('ja-JP'); };
  var N = '', K = '', D = null, plan = 'month', tries = 0, T = 0;
  function read() { var m = /^#(K\d{6})-([0-9a-f]{32})$/.exec(location.hash); N = m ? m[1] : ''; K = m ? m[2] : ''; }
  function mark(v) { try { if (arguments.length) { if (v) localStorage.setItem('kz_oya', JSON.stringify(v)); else localStorage.removeItem('kz_oya'); return v; } var x = JSON.parse(localStorage.getItem('kz_oya') || 'null'); return x && x.n === N && Date.now() - x.t < 3 * 3600e3 ? x : null; } catch (e) { return null; } }
  function call(op, b) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ op: op, n: N, k: K }, b || {})) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'http'); return j; }); });
  }
  function kid() { return D.nick ? esc(D.nick) + 'さん' : 'お子さま'; }
  function bu() { return D.kouza === 'honnyubu'; }
  function nmQ() { return '<span class="t-nw">「' + esc(D.name) + '」</span>'; }   // 講座の名前を途中で改行しない
  function what() { return bu() ? '家勉部の本入部' : nmQ(); }
  function money(n, u) { return '<span class="oy-yen"><b>' + yen(n) + '</b>円' + (u ? '／' + u : '') + '</span>'; }
  function ymd(t) { var d = new Date((typeof t === 'number' ? t : Date.parse(t)) + 9 * 3600e3); return d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日'; }
  function next(p) {   // 今日払った時の、次の支払いの日（日本時間。31日などは、次の月の最後の日に合わせる＝Stripe と同じ）
    var n = new Date(Date.now() + 9 * 3600e3), m = p === 'year' ? 12 : 1, last = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + m + 1, 0)).getUTCDate();
    return ymd(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + m, Math.min(n.getUTCDate(), last)) - 9 * 3600e3);
  }
  function dai() { var c = C(); return !!(c && c.dai); }   // 大学・学部別（kouza-dai.js）。ひらく前は「1/4 にひらきます」
  function mae() { return dai() && (C().irai || KouzaDai.when() !== 'after'); }
  function hiraku() { var c = C(); return c && c.irai ? (D.deliver ? 'お渡しする日は、' + esc(D.deliver) : 'お渡しする日は、お返事のとおり') : '講座がひらくのは、1/4（月）'; }
  function C() { var c = D && window.Kouza ? Kouza.find(D.kouza) : null; if (c && c.irai) { c.name = D.name; c.deliver = D.deliver; } return c; }
  function face() { return window.Kouza ? Kouza.face(C() || Kouza.find('sugaku1a')) : {}; }
  /* 上の絵：講座の紹介ページの最初と同じ物。done … 払い終わった、ng … 使えないリンク */
  function head(h, l, kind) {
    $('oyH').textContent = h; $('oyP').textContent = '保護者の方へ'; $('oyL').innerHTML = l;
    var f = face(), src = kind === 'ng' ? f.ng : kind === 'done' ? f.done : f.kv || f.art, cut = kind !== 'ng' && kind !== 'done' && D && dai() || kind !== 'ng' && D && bu(), old = $('oyArt').firstChild;
    var bn = kind !== 'ng' && D && dai() ? KouzaDai.hero(null, C()) : ''; $('oyArt').classList.toggle('uni', !!bn); if (bn) { if (!$('oyArt').querySelector('.kd-a')) $('oyArt').innerHTML = bn; } else
    if (src && !(old && old.getAttribute('src') === src)) $('oyArt').innerHTML = '<img src="' + src + '" fetchpriority="high" width="1080" height="662" alt=""' + (cut ? ' class="cut"' : '') + '>';
  }
  /* 紹介（oya-lp.js）を出す・消す。to … 下の帯のボタンの行き先（お支払いの所） */
  function lp(on, c, un, qn, to, label, price) {
    $('oyLp').innerHTML = on ? c && c.dai ? KouzaDai.oya(c) : OyaLP.html({ kouza: D.kouza, name: D.name, un: un, qn: qn }, face(), c, c && !c.members && Kouza.canTry(c) ? '/app/ippan/?try=' + c.id : '') : '';
    if (on && !(c && c.dai)) OyaLP.run($('oyLp'));
    var cta = $('oyCta'), bar = $('oyBar'); cta.hidden = !on; bar.className = 'ol-bar off'; document.body.classList.toggle('has-ol', !!on);
    if (!on) { cta.innerHTML = bar.innerHTML = ''; return; }
    cta.innerHTML = '<a class="go" href="' + to + '" data-go>' + label + '</a>' + (bu() || (c && c.dai) ? '' : '<a href="/app/ippan/kouza/pamphlet/?from=oya" data-pamphlet="' + esc(D.kouza) + '" rel="noreferrer">講座案内を見る</a>');
    bar.innerHTML = '<div><span>' + (bu() ? '家勉部 本入部' : esc(D.name)) + '<b>' + price + '</b></span><a href="' + to + '" data-go>' + label + '</a></div>';
    document.querySelectorAll('[data-go]').forEach(function (a) { if (/^#/.test(to)) a.onclick = function (e) { e.preventDefault(); $('oyPay').scrollIntoView(); }; });   // アドレスの # には鍵があるので、書きかえない
    see();
  }
  function see() {   // 下の帯：上のボタンが見えなくなってから、お支払いの所に着くまで
    if (!document.body.classList.contains('has-ol')) return;
    var p = $('oyPay'), t = $('oyCta').getBoundingClientRect().bottom, y = p ? p.getBoundingClientRect().top : 1e5; $('oyBar').classList.toggle('off', t > 0 || y < innerHeight - 90);
  }
  window.addEventListener('scroll', see, { passive: true });
  function put(h) { $('oy').innerHTML = h; }
  function row(k, v) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }
  function testNote() { return D.test ? '<p class="oy-test">テスト環境です。本物のお金は動きません</p>' : D.pre ? '<p class="oy-test">確かめる人だけに出しています。本物のお金が動きます</p>' : ''; }

  function sorry(h, t, again) { clearTimeout(T); lp(false); head(h, '', 'ng'); put('<div class="oy-card oy-big"><p>' + t + '</p>' + (again ? '<button class="t-btn sub" type="button" id="oyAg">もう一度 開く</button>' : '') + '</div>'); if (again) $('oyAg').onclick = load; }
  function badLink() { sorry('このリンクは使えません', 'リンクが途中で切れているか、古くなっています。お子さまに、もう一度リンクを送ってもらってください。'); }

  /* お支払いの前 */
  function draw() {
    clearTimeout(T);
    if (D.status === 'paid') return done();
    if (D.status !== 'applied') return sorry('このお申込みは取り消されています', 'お支払いが必要な時は、お子さまに、もう一度リンクを送ってもらってください。');
    var c = C(), L = c && c.members ? c.members : c ? [c] : [], un = 0, qn = 0;
    L.forEach(function (x) { un += Kouza.un(x); qn += Kouza.qn(x); });
    var intro = !!D.intro, f = face();
    head(bu() ? '「家だと、できない」を、「続けられる」に' : (f.p.ben || ['お支払いの', 'ご案内']).join(''), intro ? '家勉部の' + (bu() ? '本入部' : nmQ()) + 'を、保護者の方むけにご紹介します。' : kid() + 'が、家勉部の' + (bu() ? '本入部' : nmQ()) + 'を申し込みました。');
    $('oyH').innerHTML = (bu() ? ['「家だと、できない」を、', '「続けられる」に'] : f.p.ben).map(function (x) { return '<span>' + x + '</span>'; }).join('');
    $('oyP').textContent = intro ? '保護者の方へ' : '保護者の方へ・お支払いのご案内';
    var pr = bu() ? '月払い 980円から' : yen(D.price) + '円<small>（税込）</small>';
    if (intro) {   // 紹介だけのページ（/app/ippan/hogosha/）：お支払いは、お子さまの画面から送られたリンクで
      var u = '/app/ippan/kouza/?c=' + (c.members ? c.group : c.id);
      put('<section class="oy-card oy-big" id="oyPay"><h2>お申込みは、お子さまの画面から</h2><p>お子さまが家勉部で申込をすると、「保護者の方に送る」が選べます。届いたリンクから、保護者の方のスマホでお支払いいただけます。</p>' + (Kouza.canTry(c) && !c.members ? '<a class="t-btn" href="/app/ippan/?try=' + c.id + '">先に、お試しの問題を見る</a>' : '') + (bu() ? '' : '<a class="t-btn sub" href="' + u + '">講座のくわしい紹介</a>') + '</section>');
      return lp(true, c, un, qn, '#oyPay', 'お申込みの方法', pr);
    }
    var h = '<div id="oyPay">' + testNote();
    if (D.open && D.going) h += '<div class="oy-note"><b>お子さまの画面でも、お支払いの途中かもしれません</b>二重のお支払いを防ぐため、お子さまに確かめてから進んでください。</div>';
    if (D.has && D.has.length) h += '<div class="oy-note"><b>' + esc(D.has.join('・')) + 'は、もうお支払い済みです</b>残りの学年だけを申し込むこともできます。このまま進んでよいか、お子さまに確かめてください。</div>';
    h += '<section class="oy-card"><p class="k">お申込みの内容</p><h2>' + (bu() ? '家勉部 本入部' : esc(D.name)) + '</h2>' + (bu() ? '<p class="s">勉強の計画づくり・英単語帳6冊・24時間の自習室が使えます</p>' : un ? '<p class="s">' + un + '単元・' + yen(qn) + '問' + (c.words ? '、イラスト古文単語' + c.words + '語' : '') + '。全部の問題に解説が付いています</p>' : dai() ? '<p class="s">英語だけの講座です。' + (c.irai ? (D.nen ? '入っている過去問の徹底解説は、<b>' + esc(D.nen) + '</b>です。問題集は、これから作ります' : '') : '問題集など' + c.vols.length + '冊分と、過去問の解説' + KouzaDai.years(c).length + '年度分が入っています') + '</p>' : '');
    if (bu()) {
      if (D.plans.length && !D.plans.some(function (p) { return p.plan === plan; })) plan = D.plans[0].plan;
      if (D.plans.length) h += '<fieldset class="oy-pl"><legend>お支払い方法を選んでください（税込）</legend>' + D.plans.map(function (p) { var y = p.plan === 'year'; return '<label><input type="radio" name="p" value="' + p.plan + '"' + (p.plan === plan ? ' checked' : '') + '><span>' + esc(p.label) + '<small>' + (y ? '1年ごと' : '1か月ごと') + '</small></span>' + money(p.price, y ? '年' : '月') + '</label>'; }).join('') + '</fieldset>';
      h += '<dl class="oy-dl">' + row('申込番号', '<span class="oy-num">' + esc(D.appNo) + '</span>') + '</dl>';
    } else h += '<dl class="oy-dl">' + row('料金', '<span class="oy-yen"><b>' + yen(D.price) + '</b>円<small>税込</small></span>') + row('お支払い', '1回だけ（自動更新なし）') + row('見られる期間', '期限なし') + row('申込番号', '<span class="oy-num">' + esc(D.appNo) + '</span>') + '</dl>';
    if (!D.open) h += '<div class="oy-must"><b>お支払いの受付は、まだ始まっていません</b><ul><li>始まったら、同じリンクからお支払いいただけます。いまは何もしなくて大丈夫です。</li></ul></div></section>';
    else {
      h += '<div class="oy-must"><b>お支払いの前に、お読みください</b><ul id="oyMust"></ul></div><button class="t-btn oy-go" type="button" id="oyGo"></button><p id="oyErr">カード払い専門の会社「Stripe」の画面に移ります。カード番号は、家勉部には見えず、残りません。</p></section>';
      h += '<section class="oy-sec"><h2>お支払いのあと</h2><ol><li>お支払いが済むと、この画面でお知らせします。</li><li>' + kid() + 'の画面で、自動で' + (bu() ? '本入部になります' : mae() ? '受付が済みます' : '講座がひらきます') + '（ふつうは数分以内）。' + (mae() ? hiraku() + 'です。' : '') + '</li><li>ご連絡や、申込番号の入力はいりません。</li></ol></section>';
    }
    h += '</div>';
    put(h); lp(true, c, un, qn, '#oyPay', D.open ? 'お支払いへ進む' : 'お申込みの内容', pr);
    if (!D.open) return;
    must(); $('oyGo').onclick = go;
    document.querySelectorAll('[name="p"]').forEach(function (r) { r.onchange = function () { plan = r.value; must(); }; });
  }
  function must() {
    var p = (D.plans || []).filter(function (x) { return x.plan === plan; })[0], y = plan === 'year', li = function (t) { return '<li>' + t + '</li>'; };
    $('oyMust').innerHTML = bu() ? li('<strong>やめるまで、' + (y ? '毎年' : '毎月') + '自動で' + yen(p.price) + '円のお支払いが続きます。</strong>今日お支払いの時、次は' + next(plan) + 'です。') +
        li('<strong>やめる時は、お子さまのLINEから手続きします。</strong>家勉部の「マイページ」→「本入部の管理」です。お困りの時は、公式LINEかメールにご連絡ください。') + li('途中でやめても、返金はありません。払った期間の終わりまで使えます。')
      : li('デジタルの教材のため、<strong>お支払いのあとの返金はできません。</strong>') + (dai() ? li('英語だけの講座です。<strong>お支払いのあとに、学部を変えることはできません。</strong>') + (mae() ? li('<strong>' + hiraku() + 'です。</strong>それまでは中身を見られません。') : '') : li('先に、お試しの問題で、画面や難しさを確かめられます（無料・登録なし）。'));
    $('oyGo').textContent = 'カードで支払う（' + yen(p ? p.price : D.price) + '円）';
  }
  function go() {
    var b = $('oyGo'); b.disabled = true; b.textContent = '確かめています…';
    if (PV) return void setTimeout(function () { draw(); }, 600);
    call('oya_go', { plan: bu() ? plan : '' }).then(function (r) {
      if (!r.url) { D = r.oya; draw(); window.scrollTo(0, 0); return; }   // その間に払い済み・受付が変わった
      mark({ n: N, k: K, t: Date.now() }); location.href = r.url;
    }).catch(function () { must(); b.disabled = false; $('oyErr').textContent = 'うまく進めませんでした。通信を確かめて、もう一度押してください。'; });
  }

  /* 支払いの画面からもどって来た時：もう一度払わせないように、先に確かめる */
  function wait(slow) {
    lp(false);
    head('お支払いを確かめています', kid() + 'の' + (bu() ? '本入部' : nmQ()) + 'のお支払い');
    put(testNote() + '<div class="oy-card oy-big">' + '<h2>' + (slow ? 'まだ確かめられていません' : '少しお待ちください') + '</h2><p>' + (slow ? 'カードのお支払いが済んでいれば、確かめられしだい、自動で' + (mae() ? '受付が済みます' : 'ひらきます') + '。<b>もう一度お支払いにならないでください。</b>' : 'ふつうは数秒で終わります。') + '</p>' +
      (slow ? '<button class="t-btn" type="button" id="oyRe">もう一度 確かめる</button>' : '') + '<button class="t-btn sub" type="button" id="oyNo">まだ払っていない</button></div>');
    if (slow) $('oyRe').onclick = function () { tries = 0; wait(); poll(); };
    $('oyNo').onclick = function () { mark(null); if (PV) { D.status = 'applied'; return draw(); } load(); };
  }
  function poll() {
    clearTimeout(T); if (PV) return;
    T = setTimeout(function () { call('oya').then(function (r) { D = r.oya; if (D.status === 'paid') return done(); if (D.status !== 'applied') return draw(); if (++tries < 20) poll(); else wait(true); }).catch(function () { if (++tries < 20) poll(); else wait(true); }); }, 3000);
  }

  function done() {
    lp(false);
    var now = PV ? PV === 'thanks' : !!mark(), c = window.Kouza ? Kouza.find(D.kouza) : null; clearTimeout(T);
    head(now ? 'お支払いできました' : 'お支払いは済んでいます', now ? 'ありがとうございます。' + what() + 'のお支払いを確かめました。' : what() + 'のお支払いを確かめています。あらためてのお支払いはいりません。', 'done');
    var url = D.uni ? location.origin + '/uni-' + D.uni : location.origin + '/app/ippan/' + (bu() || (c && c.members) ? '' : (dai() ? '?kouza=' : '?room=') + D.kouza), t = (bu() ? '本入部' : '「' + D.name + '」') + 'のお支払いが済んだよ。' + (C() && C().irai ? '家勉部の「あなたの講座」に入っています。' : mae() ? '1/4（月）になったら、家勉部をひらくと使えます。' : '家勉部をひらくと使えます。') + '\n' + url;
    put(testNote() + '<div class="oy-card oy-big"><span class="oy-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><h2>' + (mae() ? 'お申込みを受け付けました' : now ? 'お子さまの画面でひらきます' : 'お子さまの画面でひらいています') + '</h2><p>' + (mae() ? '<b>' + hiraku() + 'です。</b>' : '') + (C() && C().irai ? '' : kid() + 'のスマホで' + (mae() ? '、この日になったら' : '') + '家勉部をひらくと、') + (bu() ? '本入部の機能が使えます。やめる時の手続きも、お子さまのLINEの家勉部「マイページ」から。' : C() && C().irai ? '' : 'すぐに始められます。') + 'このページは、閉じて大丈夫です。</p>' +
      '<a class="t-btn" target="_blank" rel="noopener" href="https://line.me/R/share?text=' + encodeURIComponent(t) + '">LINEで、お子さまに知らせる</a></div>' +
      '<section class="oy-card" style="margin-top:14px"><dl class="oy-dl" style="margin:0">' + row('お申込み', bu() ? '家勉部 本入部' : esc(D.name)) + (bu() ? row('お支払い方法', D.plan === 'year' ? '年払い' : '月払い') + (D.renewAt ? row('次のお支払い', ymd(D.renewAt)) : '') + row('やめる時', 'お子さまのLINEの家勉部から') : '') + row('申込番号', '<span class="oy-num">' + esc(D.appNo) + '</span>') + '</dl></section>');
    if (now) document.querySelector('.oy-dl div').style.borderTop = 0;
    window.scrollTo(0, 0);
  }

  function load() {
    read(); if (!N) return badLink();
    call('oya').then(function (r) { D = r.oya; if (D.status === 'applied' && mark()) { tries = 0; wait(); poll(); } else draw(); })
      .catch(function (e) { if (e.message === 'bad_link') badLink(); else sorry('読み込めませんでした', '通信を確かめて、もう一度開いてください。', true); });
  }
  function back() {   // 講座案内や支払いの画面からもどった時：読んでいた所のまま、変わっていた時だけ描き直す
    if (mark() || !D || !$('oyGo')) return load();
    call('oya').then(function (r) { var a = JSON.stringify(D), b = JSON.stringify(r.oya); D = r.oya; if (a !== b) draw(); else { $('oyGo').disabled = false; must(); } }).catch(load);
  }
  function sample() {
    var id = Q.get('c') || 'sugaku1a', c = window.Kouza && Kouza.find(id), b = id === 'honnyubu';
    if (PV === 'bad') return badLink();
    D = { kouza: id, nen: c.irai ? '2022・2025の2年度分（答えを確認中）' : undefined, name: b ? '家勉部 本入部' : c.name, appNo: 'K482915', nick: Q.get('nick') === '0' ? '' : 'みほん', price: c.price, status: /^(paid|thanks)$/.test(PV) ? 'paid' : PV === 'cancel' ? 'canceled' : 'applied', open: PV !== 'junbi', test: Q.get('test') === '1',
      plans: b ? [{ plan: 'month', label: '月払い', price: 980 }, { plan: 'year', label: '年払い', price: 9800 }] : [], going: PV === 'going', has: Q.get('has') ? ['中1講座'] : [], plan: b ? 'month' : '', renewAt: b ? '2027-02-07T03:00:00Z' : null };
    if (PV === 'wait' || PV === 'slow') return wait(PV === 'slow');
    draw();
  }
  if (document.body.dataset.intro) {   // 紹介だけのページ（/app/ippan/hogosha/?c=講座）
    var ic = Kouza.find(Q.get('c') || 'sugaku1a'); if (!ic || ic.hidden || ic.subs) { location.replace('/app/ippan/kouza/' + (ic && ic.subs ? '?c=' + ic.id + '#oya' : '')); return; }
    D = { intro: true, kouza: ic.id, name: ic.name, price: ic.price, status: 'applied', plans: [], has: [] }; document.title = ic.name + '｜保護者の方へ｜家勉部';
    if (ic.dai && !Kouza.daiOut()) { var no = function () { location.replace('/app/ippan/kouza/'); }; return void Kouza.openFetch().then(function () { Kouza.daiOut() ? draw() : no(); }, no); }   // 大学・学部別は、受付のスイッチが入るまで出さない
    return draw();
  }
  if (PV) return sample();
  window.addEventListener('hashchange', load);
  window.addEventListener('pageshow', function (e) { if (e.persisted) back(); });   // 支払いの画面から「もどる」で来た時は、前の画面のままにしない
  load();
})();
