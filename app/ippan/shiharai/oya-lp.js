/* 保護者の方専用の紹介（塾長 2026/12/23：LP のように、わかりやすくベネフィットを。見せ方にこだわる）。
   お支払いページ（shiharai/）と、支払いの無い紹介だけのページ（/app/ippan/hogosha/?c=講座）の両方で使う。
   並び：心配ごと → この講座で変わること → 保護者にうれしい4つ（画面の写真つき）→ 先に確かめられる → 講座案内 → 質問 → お支払い
   ★ 書いてよいのは、部屋に本当にある物・できる事だけ。点数・合格の約束、値段の強調はしない。教科ごとの言葉は kouza.js の LP（ben・dk・faq） */
(function () {
  'use strict';
  var I = '/app/img/', SH = '/app/ippan/kouza/shots/', PM = '/app/ippan/kouza/pamphlet/';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sp(L) { return L.map(function (x) { return '<span>' + x + '</span>'; }).join(''); }   // 見出しの1行ずつ（途中で改行しない）
  function art(src) { return '<div class="ol-art"><img src="' + src + '" width="1080" height="700" alt="" loading="lazy"></div>'; }
  function phone(src, alt) { return '<div class="ol-ph"><img src="' + src + '" width="600" height="980" alt="' + alt + 'の画面" loading="lazy"></div>'; }

  var KOE = '<ul class="ol-koe">' + [['「ちゃんとやってる？」', '「いま、どの単元？」'], ['「何点だった？」', '「×は、いくつ減った？」']].map(function (x) { return '<li><span>' + x[0] + '</span><b>' + x[1] + '</b></li>'; }).join('') + '</ul>';
  var DAN = '<ol class="ol-dan">' + [['できた', 34], ['3日後も', 52], ['1週間後も', 74], ['1か月後も', 100]].map(function (x) { return '<li><i style="height:' + x[1] + '%"></i><b>' + x[0] + '</b></li>'; }).join('') + '</ol>';

  /* 講座（教科）と本入部で変わる所 */
  function kouza(D, f) {
    var chu = /^chu/.test(D.kouza);
    return {
      wh: ['こんな様子は、', 'ありませんか'], w: ['問題集を買っても、途中で止まっている', '何がわからないのか、聞いてもはっきりしない', '「やってる」と言うけれど、進み具合が見えない'],
      a: ['足りないのは、やる気ではなく'], b: ['「次の1問」が、', '決まっていることです'], dk: f.p.dk,
      s: [
        { c: 'kami', v: '迷わない', t: ['開けば、次にやる', '1問が出ている'], d: chu ? 'その日の3教科が、はじめから並んでいます。計画を立てる所で止まらず、休んだ日があっても、続きから始められます。' : '計画を立てる所で、止まりません。前にやめた所から、1回押すだけで始められます。やさしい問題から順に進みます。', x: phone(f.home + '.webp', '次にやる所') },
        { c: 'kon', v: '教えなくていい', t: ['答えより先に、', '考え方が出る'], d: '全部の問題に、解説が付いています。どこを見て、何から考えるか。横について教えなくても、お子さまが自分で直せる作りです。', x: phone(f.shot + '-ans.webp', '解説') },
        { c: 'kami', v: '見守れる', t: ['進み具合が、', '数字でわかる'], d: '完成度・初回の正答率・残りの×の数が、お子さまの画面に出ます。見せてもらうと、声のかけ方も変わります。', x: KOE + phone(f.unit + '.webp', '単元の記録') },
        { c: 'kon', v: '忘れさせない', t: ['忘れかけたころに、', 'もう一度'], d: '解けた問題も、時間がたつと忘れます。3日後、1週間後、1か月後。「今日の復習」として、講座の方から同じ問題を出します。', x: DAN }],
      ah: ['先に確かめてから、', '決められます'], an: [['お試しは無料', '登録もカードもいりません。本物の問題と解説を、そのまま見られます。'], ['お支払いは1回だけ', '月々の支払いや、自動の更新はありません。'], ['期限なし', 'ゆっくり進めても、途中で休んでも、ずっと見られます。'], ['紙でも解ける', '問題と解答・解説を、単元ごとに印刷できます。']],
      no: '難問や過去問の演習、個別の質問への回答や添削は入っていません。学校や塾の勉強の、土台を固める物です。',
      q: [f.p.faq || { q: 'どのくらいの難しさですか？', a: '中学の古典を忘れていても始められる所から、入試の1歩目までです。土台を固めるための講座なので、過去問の演習は入っていません。' }, { q: '毎日、どのくらいやればいいですか？', a: chu ? '1日3教科・30分ほどが目安です。15日で、その学年をひと回りできます。前半の5問ずつだけの日があっても大丈夫です。' : '目安は1日10問です。' + (D.qn ? 'この講座なら、' + Math.ceil(D.qn / 10) + '日ほどでひと通り終わります。' : '') + '毎日でなくても、続きから始められます。' }, { q: 'スマホばかり見るのが、心配です', a: '単元ごとに印刷して、紙で解くこともできます。スマホは、答え合わせと記録だけに使う形でも進められます。' }, { q: '途中で止まってしまったら？', a: '期限がないので、いつでも続きから始められます。追加のお支払いもありません。' }]
    };
  }
  function honbu() {
    return {
      wh: ['こんな様子は、', 'ありませんか'], w: ['家だと、つい別のことを始めてしまう', '計画を立てても、数日でくずれる', 'がんばっているのか、外から見えない'],
      a: ['足りないのは、意志の強さではなく'], b: ['「続けるしくみ」です'], dk: [['今日、何をやるかで迷う', 'その日の予定が、もう出ている'], ['計画が、くずれて終わる', 'のこった所から、作り直せる'], ['ひとりだと、続かない', '自習室に、仲間がいる']],
      s: [
        { c: 'kami', v: '迷わない', t: ['今日やることが、', '開けば出ている'], d: '1週間から、テストの日まで。使っている教材で計画を作ると、毎日の分に分かれます。終わったら、つづきの計画も作れます。', x: phone(SH + 'honnyubu-keikaku.webp', '勉強の計画') },
        { c: 'kon', v: '覚えられる', t: ['忘れかけた単語が、', 'もう一度出る'], d: '英単語帳が、中1から高3まで6冊とも使えます。覚えた数と、今日の復習の数が、ひと目でわかります。', x: phone(SH + 'honnyubu-tango.webp', '英単語帳') },
        { c: 'kami', v: 'ひとりにしない', t: ['家にいながら、', '自習室に入れる'], d: '24時間ひらいている、Zoom の自習室です。勉強した時間は、自動で記録に残ります。', x: '<div class="ol-art tate"><img src="' + I + 'shoukai/minna.webp" width="900" height="1139" alt="" loading="lazy"></div>' }],
      ah: ['始めるのも、やめるのも', 'わかりやすく'], an: [['1か月から', '月払いなら、1か月ごとの更新です。年払いも選べます。'], ['やめる手続きは、お子さまのLINEから', '家勉部の「マイページ」→「本入部の管理」です。お困りの時は、公式LINEかメールにご連絡ください。'], ['払った分は、最後まで', '途中でやめても、払った期間の終わりまで使えます。返金はありません。'], ['記録は、消えません', 'もう一度本入部すると、続きから使えます。']],
      no: '授業や個別の指導、質問への回答は入っていません。自分で勉強を続けるための場所と、道具です。',
      q: [{ q: '塾に通っていても、使えますか？', a: '使えます。学校や塾の宿題を、計画に入れて進められます。' }, { q: '勉強した時間は、親も見られますか？', a: 'お子さまの画面に出ます。1か月分を1枚にまとめた記録もあるので、一緒に見られます。' }, { q: '自動で更新されますか？', a: 'はい。やめる手続きをするまで、月払いは毎月、年払いは毎年、自動でお支払いが続きます。' }]
    };
  }

  function pamph(id) { return '<a class="oy-pm" href="' + PM + '?from=oya" data-pamphlet="' + esc(id) + '" rel="noreferrer"><img src="' + PM + 'cover.webp" width="420" height="594" alt=""><span><b>講座案内を見る</b><small>なぜ基礎なのか、毎日の進み方、保護者の方へ。16ページ</small></span></a>'; }

  /* 紹介の全部。D … { kouza, name, un, qn }・f … Kouza.face・c … Kouza.find・tryUrl … お試し（無ければ空） */
  function html(D, f, c, tryUrl) {
    var bu = D.kouza === 'honnyubu', X = bu ? honbu() : kouza(D, f);
    var h = '<section class="ol-b kon ol-w">' + art(I + '0b6137891b.webp') + '<h2>' + sp(X.wh) + '</h2><ul>' + X.w.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul><p class="ol-ans"><small>' + X.a[0] + '</small><b>' + sp(X.b) + '</b></p></section>';
    h += '<section class="ol-b kami"><h2>' + sp(['やり切ると、', 'こう変わります'].map(function (t) { return bu ? t.replace('やり切ると、', '入部すると、') : t; })) + '</h2>' +
      (bu ? '' : '<p class="d">' + esc(f.oya) + '</p>') + '<ul class="ol-dk">' + X.dk.map(function (x) { return '<li><p class="a"><small>いま</small>' + esc(x[0]) + '</p><p class="b"><small>これから</small>' + esc(x[1]) + '</p></li>'; }).join('') + '</ul>' +
      (D.un ? '<dl class="oy-cnt"><div><dt>単元</dt><dd><b>' + D.un + '</b></dd></div><div><dt>問題</dt><dd><b>' + D.qn.toLocaleString('ja-JP') + '</b>問</dd></div><div><dt>解説</dt><dd class="w">全問に</dd></div></dl>' : '') + '</section>';
    h += X.s.map(function (s, i) { return '<section class="ol-b ' + s.c + (i % 2 ? '' : ' alt') + '"><p class="ol-v">' + s.v + '</p><h3>' + sp(s.t) + '</h3><p class="d">' + s.d + '</p>' + s.x + '</section>'; }).join('');
    h += '<section class="ol-b kon ol-an' + (bu ? ' top' : '') + '">' + art(I + '943d31c3b4.webp') + '<h2>' + sp(X.ah) + '</h2><ul>' + X.an.map(function (x) { return '<li><b>' + x[0] + '</b><p>' + x[1] + '</p></li>'; }).join('') + '</ul>' + (tryUrl ? '<a class="ol-try" href="' + tryUrl + '">お試しの問題を見る</a>' : '') + '</section>';
    h += '<section class="ol-b kami">' + (bu ? '' : '<h2>' + sp(['くわしくは、', '講座案内で']) + '</h2>' + pamph(D.kouza)) +
      '<div class="ol-no"><b>' + (bu ? '本入部' : 'この講座') + 'に入っていないもの</b><p>' + X.no + '</p></div><h2 class="q">' + sp(['よくある質問']) + '</h2><div class="ol-q">' + X.q.map(function (x) { return '<details><summary>' + esc(x.q) + '</summary><p>' + esc(x.a) + '</p></details>'; }).join('') + '</div></section>';
    h += '<section class="ol-b kon ol-end">' + (bu ? '' : art(I + '4e12d660b3.webp')) + '<h2>' + (bu ? sp(['今日の1時間を、', '明日も続けられるように']) : sp(['全部○になるまで、', '1問ずつ'])) + '</h2></section>';
    return h;
  }
  window.OyaLP = { html: html, pamph: pamph };
})();
