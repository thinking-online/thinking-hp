/*
  大学・学部別講座（英語・20セット）の画面。2026/12/28。window.KouzaDai
  表（学部・巻・部屋・ひらく日時）は daigaku.js だけ。ここには学部の中身を書かない。kouza.js が呼ぶ（H … kouza.js の小さな道具）。形は kouza-dai.css の .kd-
  ・紹介：?c=daigaku（学部を選ぶ）・?c=mhou など（中身 → 流れ → 値段 → 申込）
  ・申込と支払いの後：picks（家勉部の中で学部を選ぶ）・got（受け付けました／部屋の一覧）
  ・保護者の方へ（shiharai・hogosha）：oya
  ★ まだできていない部屋を「できている」と書かない。ひらく前は「1/4（月）にひらきます」。点数・合格の約束、ほかの教材を下げる言い方をしない
*/
(function () {
  'use strict';
  var KIND = {   // 巻の種類：札・色・できるようになること
    s: { n: '戦略', t: ['どこから、', 'どう解くかを決める'], d: '出題の形を知って、大問ごとの進め方を決めます' },
    d: { n: '大問別', t: ['出る形を、', '大問ごとに練習する'], d: '苦手な大問から始めても、順番に進めても大丈夫です' },
    t: { n: '単語', t: ['必要な単語と', '熟語を覚える'], d: '必修の単語・熟語を、1冊にまとめています' },
    m: { n: '模試', t: ['通しで解いて、', '仕上がりを見る'], d: '本番と同じように通して解き、残りの弱点を見つけます' }
  };
  var MIX = ['wsho', 'kdai', 'mhou', 'azen', 'rbun', 'cbun', 'hteitei', 'kgaku', 'dshi', 'ksho'];   // 一覧のいちばん上：Vol.0〜9 を、ちがう大学の表紙で（夜明け前 → 朝）
  var GROUPS = [['早慶', /^(早稲田|慶應)/], ['MARCH', /^(明治|青山|立教|中央|法政)/], ['関関同立', /^(関西|同志社|立命館)/]];
  function D() { return window.DAIGAKU; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sp(L) { return L.map(function (x) { return '<span>' + x + '</span>'; }).join(''); }
  function ph(t) { return '<span class="t-nw">' + t + '</span>'; }
  /* いつの言葉を出すか：before 12/31 まで・mid 1/1〜1/3・after 部屋がひらいた後 */
  function when() { var n = Date.now(); return n >= Date.parse(D().open) ? 'after' : n >= Date.parse('2027-01-01T00:00:00+09:00') ? 'mid' : 'before'; }
  function short(t) { return t.name.split(' ').slice(1).join(' '); }
  function openLine() { return when() === 'after' ? 'お支払いのあと、自動でひらきます' : '1/4（月）にひらきます'; }

  /* 大学の絵と校色の帯・問題集の表紙・画面の見本：買った後の画面（gakubu.js）と同じ物を使う（塾長 2026/12/28「全部、最新版にそろえて」） */
  var NOTE = '<p class="kd-nt">大学が運営・監修するものではありません</p>';
  function uniOf(c) { return c && (c.uni || String(c.name || '').split(' ')[0]) || ''; }
  function key(c) { return (D().uni || {})[uniOf(c)] || ''; }
  function facOf(c) { var n = String(c.name || '').replace(/ 英語$/, ''), i = n.indexOf(' '); return i > 0 ? n.slice(i + 1) : n; }
  function band(c, tag) {   // 絵の無い大学は ''（呼ぶ側が今までの絵を出す）
    var k = key(c); if (!k) return ''; var f = facOf(c), l = f.length;
    return '<div class="gk kd-a" data-uni="' + k + '"><img src="/app/img/uni/' + k + '.webp" width="640" height="570" alt=""><p class="u">' + esc(uniOf(c)) + '</p><' + (tag || 'p') + ' class="f' + (l > 8 ? ' ll' : l > 5 ? ' l' : '') + '">' + esc(f).replace(/（/, '<wbr>（').replace(/コミュニケーション/, '<wbr>$&<wbr>') + ' <small>英語</small></' + (tag || 'p') + '></div>' + (c.nittei ? '<p class="gk kd-ab" data-uni="' + k + '"><small>対応する入試</small><b>' + esc(c.nittei) + '</b></p>' : '');
  }
  function mix() { return '<div class="kd-hy mix" role="img" aria-label="いろいろな大学の問題集の表紙">' + MIX.map(function (x, i) { return cov(x, i); }).join('') + '</div>' + NOTE; }
  function hero(H, c) { return c.subs ? mix() : band(c); }
  function cov(id, k, cls) { return '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="/app/img/hyoshi/' + id + '/s' + k + '.webp" width="320" height="452" alt="" loading="lazy">'; }
  function covers(c, one) {   // Vol.0 から順に（白い線が、本から本へつながる）。one … 1列に全部
    if (!c.vols) return ''; return '<div class="kd-hy' + (one ? ' one' : '') + '" style="--n:' + c.vols.length + '" role="img" aria-label="' + esc(facOf(c)) + 'の問題集の表紙。Vol.0 から Vol.' + (c.vols.length - 1) + ' まで">' + c.vols.map(function (v, i) { return cov(c.id, i); }).join('') + '</div>' + NOTE;
  }
  /* 画面の見本の写真（kouza/shots/gk-id.webp・gk-id-hon.webp。scripts/dai-shots.mjs で撮る）。全部の巻がそろった学部だけ。まだの学部は、同じ大学か早稲田 商学部の画面を、名前つきで見せる */
  var SHOT = ['wsho', 'kbun', 'ksho', 'mhou', 'mseikei', 'msho', 'mbun', 'mkeiei', 'mjoho', 'mkokusai', 'azen', 'rbun', 'ckyotsu', 'cbun', 'chou', 'hteitei', 'kdai', 'kgaku', 'dshi', 'rits'];
  function shots(c) {
    if (!SHOT.length) return ''; var id = SHOT.indexOf(c.id) >= 0 ? c.id : (D().sets.filter(function (t) { return t.uni === c.uni && SHOT.indexOf(t.id) >= 0; })[0] || { id: 'wsho' }).id, t = D().sets.filter(function (x) { return x.id === id; })[0];
    var P = function (n, a, b) { return '<figure><span><img src="/app/ippan/kouza/shots/gk-' + id + n + '.webp" width="600" height="1300" alt="' + a + '" loading="lazy"></span><figcaption>' + b + '</figcaption></figure>'; };
    return '<div class="kd-sh">' + P('', '学部のホームの画面。試験までの日数と、今日やること', ph('今日やることが、') + ph('ひと目でわかる')) + P('-hon', '学部のホームの画面。問題集と、過去問の徹底解説の棚', ph('問題集も過去問も、') + ph('ここから開く')) + '</div><p class="kd-nt">画面は見本です（' + esc(t.name.replace(/ 英語$/, '')) + '）。日数や％は例です</p>';
  }

  /* 学部を選ぶ一覧。href(t) … 紹介のページ、inApp … 家勉部の中（押すと申込の画面へ） */
  function picks(H, inApp, have) {
    var S = D().sets;
    return '<nav class="kd-jump" aria-label="大学のグループ">' + GROUPS.map(function (g, i) { return '<a href="#kd' + i + '" data-kd-jump>' + g[0] + '</a>'; }).join('') + (window.KouzaIrai ? inApp ? '<a class="w" href="/app/ippan/?kouza=irai">国公立・そのほかの大学</a>' : '<a class="w" href="#kdIrai" data-kd-jump>国公立・そのほかの大学</a>' : '') + '</nav>' +
      GROUPS.map(function (g, i) {
        var U = []; S.forEach(function (t) { if (g[1].test(t.uni) && U.indexOf(t.uni) < 0) U.push(t.uni); });
        return '<section class="kd-g" id="kd' + i + '"><h3>' + g[0] + '</h3>' + U.map(function (u) {
          return '<div class="kd-u"><h4 class="gk kd-a sm" data-uni="' + D().uni[u] + '"><img src="/app/img/uni/' + D().uni[u] + '.webp" width="640" height="570" alt="" loading="lazy"><span>' + esc(u) + '</span></h4>' + S.filter(function (t) { return t.uni === u; }).map(function (t) {
            var on = have && have[t.id], m = cov(t.id, 3, 'cv') + '<span class="m"><b>' + esc(short(t)) + '</b><small>' + (on ? '申込ずみ' : '問題集など ' + t.vols.length + '冊・徹底解説 ' + years(t).length + '年度分') + '</small></span><span class="kz-chev">' + H.ic('chev') + '</span>';
            return inApp ? '<button type="button" class="kd-p' + (on ? ' on' : '') + '" data-kz-sub="' + t.id + '">' + m + '</button>' : '<a class="kd-p' + (on ? ' on' : '') + '" href="' + H.pageUrl(t) + '">' + m + '</a>';
          }).join('') + '</div>';
        }).join('') + '</section>';
      }).join('') + NOTE;
  }
  function vols(c) {
    return '<ol class="kd-vols">' + c.vols.map(function (v, i) { return '<li><span class="no"><small>Vol.</small><b>' + i + '</b></span><span class="t">' + esc(v[1]) + '</span><em class="k-' + v[0] + '">' + KIND[v[0]].n + '</em></li>'; }).join('') + '</ol>';
  }
  function gains(c) {
    return '<ol class="kz-gain">' + ['s', 'd', 't', 'm'].filter(function (k) { return c.vols.some(function (v) { return v[0] === k; }); }).map(function (k, i) { return '<li><b class="t-num">' + (i + 1) + '</b><div><strong>' + KIND[k].t.map(ph).join('') + '</strong><span>' + KIND[k].d + '</span></div></li>'; }).join('') + '</ol>';
  }
  function flow() {
    var w = when();
    var L = w === 'after' ? [['お申込み', 'お支払い', '保護者の方のスマホからも払えます'], ['お支払いのあと', '自動でひらく', '家勉部のホームの「あなたの講座」から入れます']]
      : [[w === 'before' ? '12/31（木）まで' : 'お申込み', 'お支払い', '保護者の方のスマホからも払えます'], ['お支払いのあと', '受付完了', '申込番号が画面に出ます。この時は、まだ講座は見られません'], ['1/4（月）', '講座がひらく', '家勉部のホームの「あなたの講座」から入れます']];
    return '<ol class="kd-flow">' + L.map(function (x) { return '<li><i></i><small>' + x[0] + '</small><b>' + x[1] + '</b><p>' + x[2] + '</p></li>'; }).join('') + '</ol>';
  }
  function faq(c) {
    return [
      { q: '英語以外の科目も入っていますか？', a: 'この講座は英語だけです。国語・社会・数学などは入っていません。' },
      { q: 'いつから使えますか？', a: when() === 'after' ? 'お支払いのあと、自動でひらきます。' : '1/4（月）に、家勉部の中でひらきます。お支払いのあと、1/4 までは「受け付けました」の画面が出ます。' },
      { q: 'いつまで見られますか？', a: '期限はありません。お支払いは1回だけで、ずっと見られます。' },
      { q: '一覧に無い大学は、申し込めますか？', a: '申し込めます。国公立の二次の英語も大丈夫です。' + ((window.DAIGAKU_IRAI || {}).watasu ? '徹底解説がある所は、すぐに申し込めます。それ以外は、' : '') + '24時間以内に、作れるかと渡せる日をお返事するので、お支払いはお返事を見てから決められます。' },
      { q: 'ほかの学部も受けます。', a: '1セットは、1つの学部・日程の分です。ほかの学部も使う時は、その学部のセットを別に申し込んでください。' },
      { q: '申し込んだあとに、学部を変えられますか？', a: '変えられません。' + (c && c.vols ? '「' + c.name + '」でよいか、' : '受ける学部・日程を、') + '確かめてから申し込んでください。' },
      { q: '添削や、個別の質問はできますか？', a: '入っていません。自分で解いて、解説で直していく講座です。' }
    ];
  }
  function btn(H, c, cls) { return c.open ? '<a class="t-btn' + (cls || '') + '" href="' + H.applyUrl(c) + '">申し込む</a>' : '<button class="t-btn' + (cls || '') + '" type="button" disabled>受付準備中</button>'; }

  /* 過去問の徹底解説：年度ごとに1つ。c.kaisetsu … [年度, 月日, ページ, 照合まだ] */
  function years(c) { var o = []; c.kaisetsu.forEach(function (k) { var y = o.filter(function (x) { return x.y === k[0]; })[0]; if (!y) o.push(y = { y: k[0], n: 0, m: 0, L: [] }); y.n++; if (k[3]) y.m++; y.L.push(k); }); return o; }
  function md(s) { return Number(s.slice(0, 2)) + '/' + Number(s.slice(2)); }
  function mada(c) { return c.kaisetsu.some(function (k) { return k[3]; }); }
  var MADA = '「答えを確認中」は、解答がほかの資料と合っているかを、まだ確かめている途中の年度です';
  function book(c, y) { return '<span class="gk kd-bk" data-uni="' + key(c) + '"><b>' + y + '</b><img src="/app/img/uni/' + key(c) + '.webp" width="640" height="570" alt="" loading="lazy"><small>徹底解説</small></span>'; }   // 過去問の年度の本（買った後の棚と同じ形）
  function kaisetsu(c) {
    var Y = years(c), dy = Y.some(function (y) { return y.L[0][1]; });
    return '<ul class="kd-ys' + (dy ? ' dy' : '') + '">' + Y.map(function (y) { return '<li>' + book(c, y.y) + '<div><b><span class="t-num">' + y.y + '</span>年度</b>' + (dy ? '<span class="d">' + y.L.map(function (k) { return '<span class="t-nw">' + (k[1] ? md(k[1]) : '1日分') + (k[3] ? '（答えを確認中）' : '') + '</span>'; }).join('') + '</span>' : y.m ? '<span class="d">' + ph('答えを') + ph('確認中') + '</span>' : '') + '</div></li>'; }).join('') + '</ul>' + (mada(c) ? '<p class="kz-help">' + MADA + '</p>' : '');
  }
  /* 紹介のページ */
  function page(H, c) {
    var got = H.pageHave()[c.id];
    if (!c.vols) return H.topbar(H.pageUrl(null), '講座の一覧') + mix() +
      '<section class="kz-lp-h kd-h"><p class="kz-lp-n">大学・学部別講座（英語）</p><h1>' + sp(['受ける学部の英語に、', 'しぼって仕上げる']) + '</h1><p class="kz-lead">大問ごとの問題集・単語帳・模試と、過去問の徹底解説を、学部ごとに1セットにしました。</p></section>' +
      '<dl class="kz-facts"><div><dt>科目</dt><dd>英語だけ</dd></div><div><dt>スタート</dt><dd>' + (when() === 'after' ? '申込の後すぐ' : '1/4（月）') + '</dd></div><div><dt>支払い</dt><dd>1回だけ</dd></div></dl>' +
      '<section class="kz-sec" id="kzSubs">' + H.chap('', '', 'どこを受けますか？') + picks(H, false, H.pageHave()) + '</section>' + (window.KouzaIrai ? KouzaIrai.promo(H.ic, c.open) : '') +
      '<section class="kz-sec">' + H.chap('', '', 'よくある質問') + H.faqHTML(faq(c)) + '</section>' + H.footHTML();
    var n = c.vols.length;
    var h = H.topbar(H.pageUrl({ id: 'daigaku' }), '学部を選び直す') + band(c, 'h1') +
      '<section class="kz-lp-h kd-h f"><h2 class="kd-t">' + ph('この学部の英語を、') + ph('1セットで') + '</h2>' +
      '<div class="kl-first">' + (got ? '<a class="t-btn" href="/app/ippan/?kouza=' + c.id + '">申込ずみの講座へ</a>' : btn(H, c)) + '</div>' +
      (got ? '' : when() === 'before' ? '<p class="kd-by">' + ph('12/31（木）までのお支払いで、') + ph('<b>1/4（月）スタート</b>') + '</p>' : '<p class="kd-by"><b>' + openLine() + '</b></p>') + '</section>' +
      '<dl class="kz-facts"><div><dt>問題集・模試</dt><dd>' + n + '冊分</dd></div><div><dt>過去問の解説</dt><dd>' + years(c).length + '年度分</dd></div><div><dt>科目</dt><dd>英語だけ</dd></div></dl>' +
      '<section class="kz-sec">' + H.chap('', '', '入っている' + n + '冊') + covers(c) + vols(c) + '<p class="kz-help">紙の本は届きません。家勉部の画面の中で解きます</p></section>' +
      '<section class="kz-sec">' + H.chap('', '', '過去問の徹底解説 ' + years(c).length + '年度分') + '<p class="kd-lead">どうして、その答えになるのか。根拠を1問ずつ示した、読むための PDF です。</p>' + kaisetsu(c) + '</section>' +
      '<section class="kz-sec">' + H.chap('', '', 'こんな画面で進めます') + shots(c) + '</section>' +
      '<section class="kz-sec">' + H.chap('', '', 'この順で、仕上げる') + gains(c) + '</section>' +
      '<section class="kz-sec">' + H.chap('', '', 'お申込みから、始まるまで') + flow() + '</section>' +
      '<nav class="kl-chi"><a href="/app/ippan/hogosha/?c=' + c.id + '">保護者の方へ</a></nav>' +
      '<section class="kz-sec">' + H.chap('', '', 'よくある質問') + H.faqHTML(faq(c)) + '</section>';
    if (got) return h + H.footHTML();
    return h + '<div class="kz-close"><p class="k">受講料</p><p class="h">' + esc(c.name) + '</p>' + H.priceHTML(c, false, 'lg') + btn(H, c) + '<small>' + (c.open ? '家勉部にログインして、お申込みへ進みます' : 'お申込みの受付は準備中です') + '</small>' +
      '<ul class="kz-trust"><li>' + H.ic('check') + '<span>問題集など' + n + '冊分と、過去問の徹底解説' + years(c).length + '年度分</span></li><li>' + H.ic('check') + '<span>支払いは1回だけ。月々の支払いはありません</span></li><li>' + H.ic('check') + '<span>' + openLine() + '。期限なしで見られます</span></li><li>' + H.ic('check') + '<span>1つの学部・日程の、英語の分です</span></li></ul></div>' + H.footHTML() +
      '<div class="kz-bar"><div class="kz-bar-in"><div class="kz-bar-p"><span>' + esc(c.name) + '</span>' + H.priceHTML(c, false, 'sm') + '</div>' + btn(H, c, ' go') + '</div></div>';
  }
  /* 一覧の中の入口（小さく。中学生・高1・高2に目立たせない） */
  function entry(H, c) {
    return '<a class="kd-e" href="' + H.pageUrl(c) + '">' + cov('wsho', 3) + '<span class="m"><small>受ける大学が決まっている方へ</small><b>大学・学部別講座（英語）</b><span>' + D().sets.length + 'の学部・日程から選べます</span></span><span class="kz-chev">' + H.ic('chev') + '</span></a>';
  }
  var HELP = '<div class="kd-help"><b>困った時は</b><p>公式LINE「受験の王様｜THINKING」か、メール <a href="mailto:llcarc1110@gmail.com">llcarc1110@gmail.com</a> へ、申込番号をそえてお知らせください</p></div>';
  /* 払い終わった人の中身：ひらく前は「受け付けました」、後は部屋の一覧（row … kouza.js の ownRow） */
  /* 「お支払いから1週間以内」の時：払った日から7日後の日にち（日本時間） */
  function due(c) { if (!c.paidAt || !/1週間以内/.test(c.deliver || '')) return ''; var d = new Date(Date.parse(c.paidAt) + (7 * 24 + 9) * 3600e3); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '（' + '日月火水木金土'.charAt(d.getUTCDay()) + '）まで'; }
  function got(c, row) {
    if (c.irai) return '<div class="kd-open"><small>お申込みを受け付けました</small><b class="s">' + (due(c) || esc(c.deliver || 'お返事のとおりです')) + '</b><p>' + ph('お渡しする日です。') + ph('もう一度のお支払いはいりません') + '</p></div>' + (function () {   // できた物から出す
      var Q = c.rooms.filter(function (r) { return r.ready; }); return (Q.length ? '<div class="kd-rooms kz-ownrs">' + Q.map(row).join('') + '</div>' : '') + (c.kaisetsu.length ? pdfs(c) : ''); })() + HELP;
    var R = c.rooms.filter(function (r) { return r.ready; }), w = when(), gk = window.Gakubu && Gakubu.gate(c.id, { open: R.length || w === 'after', left: left(c) });
    if (gk) return gk + HELP;   // 20セット：大学の色のカードから、学部のホームへ（gakubu.js）
    if (R.length || w === 'after') return (R.length ? '<div class="kd-rooms kz-ownrs">' + R.map(row).join('') + '</div>' : '') + (left(c) ? '<p class="kd-wait"><b>' + (R.length ? 'のこりの巻は、' : '問題集は、いま') + '準備中です</b>できた物から、ここに加わります</p>' : '') + pdfs(c) + HELP;
    return '<div class="kd-open"><small>講座がひらく日</small><b>1/4（月）</b><p>この日になったら、ホームの「あなたの講座」からひらけます。' + ph('もう一度のお支払いはいりません') + '</p></div>' + (window.Gakubu ? '<button type="button" class="t-btn" data-gk-open="' + c.id + '">入っている物を見ておく</button>' : '') + HELP;
  }
  function pdfs(c) {   // 徹底解説の PDF（押すと kouza.js が受け取って開く）
    return '<div class="kd-pdf"><h3>過去問の徹底解説</h3>' + years(c).map(function (y) { return '<div class="y"><b><span class="t-num">' + y.y + '</span>年度</b><div>' + y.L.map(function (k) { return '<button type="button" data-kd-pdf="' + k[0] + (k[1] ? '-' + k[1] : '') + '">' + (k[1] ? md(k[1]) : 'ひらく') + '<small>' + k[2] + 'ページ' + (k[3] ? '・答えを確認中' : '') + '</small></button>'; }).join('') + '</div></div>'; }).join('') + (mada(c) ? '<p>' + MADA + '</p>' : '') + '</div>';
  }
  function left(c) { var o = {}; c.rooms.forEach(function (r) { if (r.ready) r.vols.forEach(function (v) { o[v] = 1; }); }); return c.vols.some(function (v, i) { return !o[i]; }); }   // まだ部屋の無い巻があるか
  /* 保護者の方へ（お支払いページと、紹介だけのページ） */
  function oya(c) {
    if (c.irai) return '<section class="ol-b kami kd-oya"><h2>' + sp([esc(c.name.replace(/ 英語$/, '')).replace(/コミュニケーション/, '$&<wbr>') + 'の、', '英語の講座です']) + '</h2><p class="d">お子さまが選んだ大学・学部に合わせて、お申込みを受けてから作る講座です。' + (c.deliver ? 'お渡しする日は <b>' + esc(c.deliver) + '</b> です。' : '') + '科目は英語だけです。お支払いは1回だけで、月々の支払いや自動の更新はありません。</p></section>';
    return '<section class="ol-b kami kd-oya"><h2>' + sp([esc(c.name.replace(/ 英語$/, '')).replace(/コミュニケーション/, '$&<wbr>') + 'の、', '英語の講座です']) + '</h2><p class="d">対応する入試：' + esc(c.nittei) + '。大問ごとの問題集・単語帳・模試の' + c.vols.length + '冊分と、過去問の徹底解説' + years(c).length + '年度分（PDF）が入っています。お子さまのスマホやパソコンで使います。紙の本は届きません。</p>' + covers(c) + vols(c) + '</section>' + '<section class="ol-b kami kd-oya"><h2>' + sp(['お子さまが使う', '画面です']) + '</h2>' + shots(c) + '</section>' +
      '<section class="ol-b kon ol-an top"><h2>' + sp(['お支払いの前に、', 'ご確認ください']) + '</h2><ul>' +
      [['科目は', '英語だけ', '国語・社会・数学などは入っていません。'], ['始まるのは', when() === 'after' ? '申込の後' : '1/4（月）', when() === 'after' ? 'お支払いのあと、自動でひらきます。' : (when() === 'before' ? '12/31（木）までのお支払いで、' : '') + ph('1/4（月）') + 'にひらきます。それまでは中身を見られません。'], ['お支払いは', '1回だけ', '月々の支払いも、自動の更新もありません。期限なしで見られます。'], ['1セットは', '1学部', 'お支払いのあとに、学部を変えることはできません。']]
        .map(function (x) { return '<li><small>' + x[0] + '</small><b>' + x[1] + '</b><p>' + x[2] + '</p></li>'; }).join('') + '</ul></section>' +
      '<section class="ol-b kami"><div class="ol-no"><b>この講座に入っていないもの</b><p>添削、個別の質問への回答、面談は入っていません。お子さまが自分で解いて、解説で直していく講座です。</p></div></section>';
  }
  /* グループへ送る（アドレスの # は変えない。家勉部の中・保護者のページの # とぶつからないように） */
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-kd-jump]'); if (!a) return; e.preventDefault(); var x = document.getElementById(a.getAttribute('href').slice(1)); if (x) x.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  window.KouzaDai = { hero: hero, covers: covers, years: years, picks: picks, page: page, entry: entry, got: got, oya: oya, when: when, help: HELP };
})();
