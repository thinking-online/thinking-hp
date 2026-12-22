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

  /* 声のかけ方：言い合いが、会話になる（左が保護者・右がお子さま） */
  function talk(L) { return '<div class="ol-talk">' + L.map(function (g, i) { return '<div class="' + (i ? 'g' : 'n') + '"><small>' + (i ? 'これから' : 'いままで') + '</small><p class="o">' + g[0] + '</p><p class="k">' + g[1] + '</p></div>'; }).join('') + '</div>'; }
  /* 忘れさせない：何もしないと下がる線と、復習のたびに戻る線（しくみの図。測った数ではない） */
  var KYOKU = '<figure class="ol-kyoku"><svg viewBox="0 0 340 210" role="img" aria-label="復習しないと忘れていき、3日後・1週間後・1か月後に解き直すと、覚えた所まで戻る図">' +
    '<path class="ax" d="M18 176H326"/><path class="no" d="M18 40C40 104 70 134 120 148S250 162 322 165"/>' +
    '<path class="ya" pathLength="1" d="M18 40C32 72 48 92 74 104L74 40C92 62 116 78 148 86L148 40C176 54 206 64 238 70L238 40C268 46 296 50 322 52"/>' +
    [[74, '3日後'], [148, '1週間後'], [238, '1か月後']].map(function (x) { return '<circle class="pt" cx="' + x[0] + '" cy="40" r="6"/><text x="' + x[0] + '" y="198">' + x[1] + '</text>'; }).join('') +
    '<text class="l1" x="238" y="22">復習した時</text><text class="l2" x="250" y="150">何もしない時</text></svg><figcaption>しくみを表した図です</figcaption></figure>';

  /* 同じ問題を前にした時のノート：[問題, 迷っている時の書きこみ, 最初の一手, 途中, 答え, （教科の「いま → これから」が合わない時だけ）いま・これから]。どれも、この紹介のために書いた問題（講座の中の問題は載せない）。直す時は、答えを必ず確かめる */
  var NOTE = {
    sugaku1a: ['y＝x²−4x＋1 の最小値は？', ['公式…どれだっけ', 'とりあえず代入？'], 'まず、頂点を見つける', ['y＝(x−2)²−3'], '最小値 −3'],
    sugaku2bc: ['2，5，8，11，… の20番目の数は？', ['公式、なんだっけ', '全部書き出す？'], 'まず、いくつずつ増えるか見る', ['3ずつ増える', '2＋3×19'], '59'],
    sugaku3: ['x→0 の時、sin3x／x の極限は？', ['0／0 になる…', '答えは 0？'], 'まず、知っている形にそろえる', ['3×(sin3x／3x)', 'かっこの中は 1 に近づく'], '3'],
    butsurik: ['重さ20Nの箱を、10Nの力で上に引く。動かない時、床が箱を押す力は？', ['どの式を使うの', '20＋10＝30？'], 'まず、箱にはたらく力を全部かく', ['上向き：10＋床の力', '下向き：20'], '10N'],
    kagakuk: ['水36gは、何mol？（水は1molで18g）', ['かける？ わる？', '36×18？'], 'まず、1molが何gかを見る', ['36÷18'], '2mol'],
    seibutsuk: ['2本鎖のDNAで、Aの割合が30％。Cは何％？', ['用語は覚えたのに…', 'Cも30％？'], 'まず、AとTは同じ数', ['A＋T＝60％', '残りの40％を、GとCで半分ずつ'], '20％', ['用語は覚えたのに、解けない', 'しくみから、答えを出せる']],
    chigakuk: ['小さなゆれの6秒後に、大きなゆれ。震源までのきょりは？（1秒の差で8km）', ['どの数を使うの', '8÷6？'], 'まず、ゆれの時間の差を見る', ['差は6秒', '8×6'], '48km'],
    butsuri: ['半径2mの円を、速さ4m/sで回る物体の加速度は？', ['速さは一定だから…', '加速度は 0？'], 'まず、向きが変わっているか見る', ['中心へ向かう加速度', '4²÷2'], '8m/s²'],
    kagaku: ['体積を変えずに、気体を300Kから600Kに。圧力は何倍？', ['どの法則だっけ', '300倍？'], 'まず、変わらない物を見つける', ['体積は同じ', '圧力は、絶対温度に比例'], '2倍'],
    seibutsu: ['アミノ酸を指定する塩基が300個。アミノ酸は何個？', ['用語は覚えたのに…', '300個？'], 'まず、何個で1組かを見る', ['塩基3個で、アミノ酸1個', '300÷3'], '100個', ['用語は覚えたのに、解けない', 'しくみから、答えを出せる']],
    kobun: ['「竹を取りつつ、よろづのことに使ひけり」の「けり」の意味は？', ['なんとなく…', '「けれど」の意味？'], 'まず、すぐ上の形を見る', ['「使ひ」は連用形', '訳は「使っていた」'], '過去'],
    nihonshi: ['「承久の乱のあと、幕府は京都に京都所司代を置いた」○か×か', ['聞いたことある…', 'たぶん○'], 'まず、時代と役職をくらべる', ['京都所司代は、江戸時代'], '×　六波羅探題'],
    sekaishi: ['「コロンブスは、ポルトガルの援助で大西洋を渡った」○か×か', ['聞いたことある…', 'たぶん○'], 'まず、どの国の援助かを見る', ['ポルトガルは、東回りの航路'], '×　スペイン'],
    chiri: ['「地中海性気候は、夏に雨が多い」○か×か', ['海の近くだから…', 'たぶん○'], 'まず、いつ雨がふるかを見る', ['夏は、かわく'], '×　雨は冬'],
    seikei: ['「内閣は、参議院を解散できる」○か×か', ['国会は解散する…', 'たぶん○'], 'まず、どちらの院かを見る', ['参議院に、解散は無い'], '×　衆議院'],
    rinri: ['「『無知の知』を大切にしたのは、アリストテレスだ」○か×か', ['名前が似ている…', 'たぶん○'], 'まず、だれの言葉かを見る', ['問答で、無知に気づかせた人'], '×　ソクラテス'],
    chu1: ['3x＋5＝20 を解きなさい。', ['どこから手をつける？', 'x＝20−3？'], 'まず、5を右へうつす', ['3x＝20−5', '3x＝15'], 'x＝5'],
    chu2: ['y＝2x＋1 で、xが3増えると、yはいくつ増える？', ['グラフをかくの？', '3増える？'], 'まず、xの前の数を見る', ['xが1増えると、yは2増える', '2×3'], '6'],
    chu3: ['x²−5x＋6＝0 を解きなさい。', ['解の公式…？', 'x＝5？'], 'まず、たして−5、かけて6', ['(x−2)(x−3)＝0'], 'x＝2，3'],
    honnyubu: ['今日は、何をやる？', ['とりあえず英語…？', 'あとで考えよう'], '開いたら、もう決まっている', ['✓ 英単語　20分', '✓ 数学　40分'], 'あと1つで、今日の分は終わり']
  };
  var MARU = '<svg class="ol-maru" viewBox="0 0 120 60" preserveAspectRatio="none" aria-hidden="true"><path d="M30 9C62 -1 112 7 114 29 116 51 64 60 33 54 6 49 -1 29 15 16 28 6 58 3 82 8"/></svg>';
  var KESU = '<svg class="ol-kesu" viewBox="0 0 160 30" preserveAspectRatio="none" aria-hidden="true"><path d="M4 18C18 4 24 28 38 13S58 26 70 12 92 27 104 12 126 26 156 10"/></svg>';
  /* ノートに合う「いま → これから」は、教科で何番目か（dk の順） */
  function dkAt(id) { return (NOTE[id] || [])[5] ? 0 : id === 'kobun' || /^(chu|butsuri|kagaku|seibutsu|chigaku)/.test(id) ? 1 : 0; }
  function note(id, d) {
    var n = NOTE[id === 'chuset' ? 'chu1' : id] || NOTE.sugaku1a, bu = id === 'honnyubu'; d = n[5] || d;
    return '<div class="ol-note"><figure class="n"><figcaption><small>いま</small>' + esc(d[0]) + '</figcaption><div class="pg"><p class="q">' + n[0] + '</p>' + n[1].map(function (t, i) { return '<p class="m">' + t + (i === n[1].length - 1 && n[1].length > 1 ? KESU : '') + '</p>'; }).join('') + '<i class="h" aria-hidden="true">？</i></div></figure>' +
      '<figure class="g"><figcaption><small>' + (bu ? '入部すると' : 'やり切ると') + '</small>' + esc(d[1]) + '</figcaption><div class="pg"><p class="q">' + n[0] + '</p><p class="f">' + n[2] + '</p>' + n[3].map(function (t) { return '<p class="s">' + t + '</p>'; }).join('') + '<p class="a' + (bu ? ' w' : '') + '"><span>' + n[4] + (bu ? '' : MARU) + '</span></p></div></figure></div>';
  }

  /* 講座（教科）と本入部で変わる所 */
  function kouza(D, f) {
    var chu = /^chu/.test(D.kouza);
    return {
      wh: ['こんなことが、', '気になりませんか'], w: ['問題集を買っても、途中で止まっている', '何がわからないのか、聞いてもはっきりしない', '「やってる」と言うけれど、進み具合が見えない'],
      a: ['足りないのは、やる気ではなく'], b: ['「次の1問」が、', '決まっていることです'], dk: f.p.dk,
      s: [
        { c: 'kami', v: '迷わない', t: ['開けば、次にやる', '1問が出ている'], d: chu ? 'その日の3教科が、はじめから並んでいます。計画を立てる所で止まらず、休んだ日があっても、続きから始められます。' : '計画を立てる所で、止まりません。前にやめた所から、1回押すだけで始められます。やさしい問題から順に進みます。', x: phone(f.home + '.webp', '次にやる所') },
        { c: 'kon', v: '教えなくていい', t: ['答えより先に、', '考え方が出る'], d: '全部の問題に、解説が付いています。どこを見て、何から考えるか。横について教えなくても、お子さまが自分で直せる作りです。', x: phone(f.shot + '-ans.webp', '解説') },
        { c: 'kami', v: '見守れる', t: ['進み具合が、', '数字でわかる'], d: '完成度・初回の正答率・残りの×の数が、お子さまの画面に出ます。見せてもらうと、声のかけ方も変わります。', x: talk([['ちゃんとやってる？', 'やってるって'], ['いま、どの単元？', 'あと3問で、1つ完成']]) + phone(f.unit + '.webp', '単元の記録') },
        { c: 'kon', v: '忘れさせない', t: ['忘れかけたころに、', 'もう一度'], d: '解けた問題も、時間がたつと忘れます。3日後、1週間後、1か月後。「今日の復習」として、講座の方から同じ問題を出します。', x: KYOKU }],
      ah: ['先に確かめてから、', '決められます'], an: [['お試しは', '無料', '本物の問題と解説を、登録もカードもなしで見られます。'], ['お支払いは', '1回だけ', '月々の支払いも、自動の更新もありません。'], ['見られる期間は', 'ずっと', 'ゆっくりでも、途中で休んでも大丈夫です。'], ['紙でも', '解ける', '問題と解答・解説を、単元ごとに印刷できます。']],
      no: '難問や過去問の演習、個別の質問への回答や添削は入っていません。学校や塾の勉強の、土台を固める物です。',
      q: [f.p.faq || { q: 'どのくらいの難しさですか？', a: '中学の古典を忘れていても始められる所から、入試の1歩目までです。土台を固めるための講座なので、過去問の演習は入っていません。' }, { q: '毎日、どのくらいやればいいですか？', a: chu ? '1日3教科・30分ほどが目安です。15日で、その学年をひと回りできます。前半の5問ずつだけの日があっても大丈夫です。' : '目安は1日10問です。' + (D.qn ? 'この講座なら、' + Math.ceil(D.qn / 10) + '日ほどでひと通り終わります。' : '') + '毎日でなくても、続きから始められます。' }, { q: 'スマホばかり見るのが、心配です', a: '単元ごとに印刷して、紙で解くこともできます。スマホは、答え合わせと記録だけに使う形でも進められます。' }, { q: '途中で止まってしまったら？', a: '期限がないので、いつでも続きから始められます。追加のお支払いもありません。' }]
    };
  }
  function honbu() {
    return {
      wh: ['こんなことが、', '気になりませんか'], w: ['家だと、つい別のことを始めてしまう', '計画を立てても、数日でくずれる', 'がんばっているのか、外から見えない'],
      a: ['足りないのは、意志の強さではなく'], b: ['「続けるしくみ」です'], dk: [['今日、何をやるかで迷う', 'その日の予定が、もう出ている'], ['計画が、くずれて終わる', 'のこった所から、作り直せる'], ['ひとりだと、続かない', '自習室に、仲間がいる']],
      s: [
        { c: 'kami', v: '迷わない', t: ['今日やることが、', '開けば出ている'], d: '1週間から、テストの日まで。使っている教材で計画を作ると、毎日の分に分かれます。終わったら、つづきの計画も作れます。', x: phone(SH + 'honnyubu-keikaku.webp', '勉強の計画') },
        { c: 'kon', v: '覚えられる', t: ['忘れかけた単語が、', 'もう一度出る'], d: '英単語帳が、中1から高3まで6冊とも使えます。覚えた数と、今日の復習の数が、ひと目でわかります。', x: phone(SH + 'honnyubu-tango.webp', '英単語帳') },
        { c: 'kami', v: 'ひとりにしない', t: ['家にいながら、', '自習室に入れる'], d: '24時間ひらいている、Zoom の自習室です。勉強した時間は、自動で記録に残ります。', x: '<div class="ol-art tate"><img src="' + I + 'shoukai/minna.webp" width="900" height="1139" alt="" loading="lazy"></div>' }],
      ah: ['始めるのも、やめるのも', 'わかりやすく'], an: [['始めるのは', '1か月から', '月払いは1か月ごと。年払いも選べます。'], ['やめる時は', 'LINEで', 'お子さまの家勉部「マイページ」から手続きできます。'], ['払った分は', '最後まで', '途中でやめても、期間の終わりまで使えます。返金はありません。'], ['ためた記録は', '消えない', 'もう一度本入部すると、続きから使えます。']],
      no: '授業や個別の指導、質問への回答は入っていません。自分で勉強を続けるための場所と、道具です。',
      q: [{ q: '塾に通っていても、使えますか？', a: '使えます。学校や塾の宿題を、計画に入れて進められます。' }, { q: '勉強した時間は、親も見られますか？', a: 'お子さまの画面に出ます。1か月分を1枚にまとめた記録もあるので、一緒に見られます。' }, { q: '自動で更新されますか？', a: 'はい。やめる手続きをするまで、月払いは毎月、年払いは毎年、自動でお支払いが続きます。' }]
    };
  }

  function pamph(id) { return '<a class="oy-pm" href="' + PM + '?from=oya" data-pamphlet="' + esc(id) + '" rel="noreferrer"><img src="' + PM + 'cover.webp" width="420" height="594" alt=""><span><b>講座案内を見る</b><small>なぜ基礎なのか、毎日の進み方、保護者の方へ。16ページ</small></span></a>'; }

  /* 紹介の全部。D … { kouza, name, un, qn }・f … Kouza.face・c … Kouza.find・tryUrl … お試し（無ければ空） */
  function html(D, f, c, tryUrl) {
    var bu = D.kouza === 'honnyubu', X = bu ? honbu() : kouza(D, f);
    var h = '<section class="ol-b kon ol-w">' + art(I + '0b6137891b.webp') + '<h2>' + sp(X.wh) + '</h2><ul>' + X.w.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul><p class="ol-ans"><small>' + X.a[0] + '</small><b>' + sp(X.b) + '</b></p></section>';
    h += '<section class="ol-b kami"><h2>' + sp(bu ? ['机に向かった時、', 'こう変わります'] : ['同じ問題を前にして、', 'こう変わります']) + '</h2>' +
      (bu ? '' : '<p class="d">' + esc(f.oya) + '</p>') + note(D.kouza, X.dk[dkAt(D.kouza)]) + '<ul class="ol-dk">' + X.dk.filter(function (x, i) { return i !== dkAt(D.kouza); }).map(function (x) { return '<li><p>' + esc(x[0]) + '</p><b>' + esc(x[1]).replace('、', '、<wbr>') + '</b></li>'; }).join('') + '</ul>' +
      (D.un ? '<dl class="oy-cnt"><div><dt>単元</dt><dd><b>' + D.un + '</b></dd></div><div><dt>問題</dt><dd><b>' + D.qn.toLocaleString('ja-JP') + '</b>問</dd></div><div><dt>解説</dt><dd class="w">全問に</dd></div></dl>' : '') + '</section>';
    h += X.s.map(function (s, i) { return '<section class="ol-b ' + s.c + (i % 2 ? '' : ' alt') + '"><p class="ol-v">' + s.v + '</p><h3>' + sp(s.t) + '</h3><p class="d">' + s.d + '</p>' + s.x + '</section>'; }).join('');
    h += '<section class="ol-b kon ol-an' + (bu ? ' top' : '') + '">' + art(I + '943d31c3b4.webp') + '<h2>' + sp(X.ah) + '</h2><ul>' + X.an.map(function (x) { return '<li><small>' + x[0] + '</small><b>' + x[1] + '</b><p>' + x[2] + '</p></li>'; }).join('') + '</ul>' + (tryUrl ? '<a class="ol-try" href="' + tryUrl + '">お試しの問題を見る</a>' : '') + '</section>';
    h += '<section class="ol-b kami">' + (bu ? '' : '<h2>' + sp(['くわしくは、', '講座案内で']) + '</h2>' + pamph(D.kouza)) +
      '<div class="ol-no"><b>' + (bu ? '本入部' : 'この講座') + 'に入っていないもの</b><p>' + X.no + '</p></div><h2 class="q">' + sp(['よくある質問']) + '</h2><div class="ol-q">' + X.q.map(function (x) { return '<details><summary>' + esc(x.q) + '</summary><p>' + esc(x.a) + '</p></details>'; }).join('') + '</div></section>';
    h += '<section class="ol-b kon ol-end">' + (bu ? '' : art(I + '4e12d660b3.webp')) + '<h2>' + (bu ? sp(['今日の1時間を、', '明日も続けられるように']) : sp(['全部○になるまで、', '1問ずつ'])) + '</h2></section>';
    return h;
  }
  /* 見えた所で、線を1回だけ動かす（丸を付ける・復習の線）。動きを減らす設定の人と、古いブラウザには、はじめから終わりの形 */
  function run(el) {
    var L = el.querySelectorAll('.ol-note .g, .ol-kyoku');
    if (!window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var o = new IntersectionObserver(function (E) { E.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); } }); }, { threshold: .55 });
    L.forEach(function (x) { x.classList.add('wait'); o.observe(x); });
  }
  window.OyaLP = { run: run, html: html, pamph: pamph };
})();
