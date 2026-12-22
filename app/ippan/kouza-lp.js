/*
 * 講座の紹介ページの「見せる所」（塾長 2026/12/22：しっかりした紹介のまま、合宿の申込ページの水準まで引き上げる）
 *   こんな方に（声）→ 入試の1問を分ける（なぜ基礎で強いか）→ 場面（言葉1つ＋本物の画面。帯ごとに色が変わる）→ さわれる図 → こう変わる → 何日目に何をするか → 保護者の方へ
 *   値段は大きく見せない（塾長：強調すると安っぽく見える）。見せるのは、できるようになる事と、進み方
 * - 使う所：kouza.js の lpHTML（言葉と写真は kouza.js の LP が正。ここは形と動きと「さわれる図」だけ）。読みこむのは kouza/index.html だけ
 * - 動き：見えた時に1回だけ。勝手に動き続ける物はなし。動きを減らす設定の人には、終わりの形を出す
 * - さわれる図（W）：教科書にある一般の事だけで、紹介のために書いた物。有料の問題・図は使わない
 */
(function () {
  'use strict';
  function nw(a) { return a.map(function (t) { return '<span class="t-nw">' + t + '</span>'; }).join(''); }
  function f(n) { return (+n).toFixed(1); }

  /* ---------- 声 ---------- */
  function koe(p) {
    return '<section class="kl-koe kl-in"><h2>こんな方に</h2><ul>' + p.who.map(function (x) { return '<li><span>' + x + '</span></li>'; }).join('') + '</ul>' +
      '<p class="kl-ans">' + nw(p.why[0]) + '<b>' + nw(p.why[1]) + '</b></p></section>';
  }

  /* ---------- 場面 ---------- */
  var SORA = { 4: ['asa', 'gozen', 'hiru', 'yoru'], 5: ['asa', 'gozen', 'hiru', 'yuu', 'yoru'], 7: ['asa', 'gozen', 'hiru', 'yuu', 'gozen', 'hiru', 'yoru'] };
  function bamen(p, phone, mid) {
    var L = p.scenes, S = SORA[L.length] || SORA[5];
    return L.map(function (x, i) {
      return '<section class="kl-b ' + S[i % S.length] + '"><i class="kl-sun" aria-hidden="true"></i><div class="kl-tx kl-in"><p class="kl-v">' + x.v + '</p>' + (x.k ? '<em class="kl-k">' + x.k + '</em>' : '') +
        '<h3>' + '<span>' + x.t[0] + '</span><b>' + x.t[1] + '</b></h3><p class="d">' + x.d + '</p></div>' + phone(x) + '</section>' + (i === (p.at == null ? 1 : p.at) ? mid : '');
    }).join('');
  }

  /* ---------- 入試の1問を分ける（なぜ、基礎だけで強いのか） ----------
     [問い, [できること, 講座に入っている題名] ×3]。題名は、本物の単元の中の題（書きかえる時は、部屋で確かめる） */
  var B = {
    sugaku1a: ['文字の入った二次関数の、最小値を求める', ['式を直して、頂点を見つける', 'グラフと平方完成'], ['範囲の端と、頂点を見くらべる', '最大・最小'], ['場合に分けて、答えをまとめる', '文字が入った最大・最小']],
    sugaku2bc: ['曲線と接線で囲まれた、面積を求める', ['接線の式を作る', '接線'], ['グラフの形をかく', '増減とグラフ'], ['積分で、面積を出す', '面積']],
    sugaku3: ['曲線を回してできる、立体の体積を求める', ['式を、正しく微分する', '微分の計算'], ['曲線の形をかく', '増減とグラフ'], ['積分で、体積を出す', '面積・体積・長さ']],
    butsurik: ['斜面をすべる物体の、加速度を求める', ['はたらく力を、全部見つける', '力を見つける'], ['力を、2つの向きに分ける', '力の分解'], ['式を立てて、解く', '運動方程式']],
    kagakuk: ['燃やした時に出る、気体の体積を求める', ['反応の式を、正しく書く', '化学反応式の係数'], ['重さを、粒の数に直す', '質量と物質量'], ['係数の比で、体積を出す', '反応する気体の体積']],
    seibutsuk: ['血糖値のグラフから、原因を考える', ['血糖値を動かす、しくみがわかる', '血糖値を上げるしくみ・下げるしくみ'], ['ふつうの時の変わり方を知る', '食事の後の血糖値とホルモン'], ['グラフをくらべて、理由を言う', 'グラフから血糖値が高い理由を考える']],
    chigakuk: ['緊急地震速報が、間に合うかを考える', ['ゆれの伝わる速さを出す', '記録から、速さと発生時刻を求める'], ['震源までの距離を出す', '初期微動継続時間と距離'], ['時間の差を、くらべる', '緊急地震速報が間に合うか']],
    butsuri: ['衝突したあとの、2つの球の速度を求める', ['力と時間で、勢いの変化を考える', 'ボールを打ち返す'], ['はね返り方を、式にする', '床ではねるボール'], ['2つの式を立てて、解く', '2つの球の衝突']],
    kagaku: ['緩衝液に酸を加えた時の、pHを求める', ['平衡を、式で表す', '平衡状態と平衡定数'], ['弱い酸の pH を出す', '弱酸の電離定数とpH'], ['加えた分を考えて、計算する', '緩衝液に酸を加えた時のpH']],
    seibutsu: ['塩基が変わると、何が起きるかを考える', ['塩基の並びを、アミノ酸に直す', '鋳型の鎖を見分けて翻訳する'], ['変わらない時がある、とわかる', 'アミノ酸が変わりにくい置きかわり'], ['読む所のずれを、見ぬく', '塩基が失われた時の読み枠']],
    kobun: ['主語のない一文で、だれの動作かを決める', ['助動詞の意味を決める', '尊敬の る'], ['だれへの敬意かを見る', '尊敬語の向き'], ['手がかりを合わせて、人を決める', '矢印をまとめて']],
    shakai: ['4つの文から、誤りを1つ見つける', ['言葉の意味を、正しく知る', '1問ごとの解説'], ['似た物との、ちがいを知る', 'まぎらわしい文の問題'], ['なぜ違うかを、理由で言う', 'ここを覚える']],
    chugaku: ['連立方程式の文章題を解く', ['数や量を、文字で表す', '中1　文字と式'], ['式を、正しく計算する', '中2　連立方程式'], ['文章から、式を立てる', '中2　連立方程式の文章題']]
  };
  function bunkai(c, base) {
    var x = B[base] || B[c.group || c.id]; if (!x) return '';
    return '<section class="kl-bk kl-in"><h2>' + nw(['基礎だけで、', 'ここまで強くなる']) + '</h2><p class="d">入試でよく見る形の問題も、分けてみると、中身は基礎の組み合わせです。</p>' +
      '<div class="kl-bk-c"><p class="q"><small>たとえば</small>' + x[0] + '</p><ol>' + x.slice(1).map(function (y, i) { return '<li><i>' + (i + 1) + '</i><span><b>' + y[0] + '</b><small>講座にある題：' + y[1] + '</small></span></li>'; }).join('') + '</ol></div>' +
      '<p class="kl-ans">' + nw(['1つずつ、', '確実にできれば']) + '<b>' + nw(['組み合わさっても、', '手が動く']) + '</b></p></section>';
  }

  /* ---------- できるようになること（いま → やり切ると） ---------- */
  function dekiru(p) {
    return '<section class="kl-dk kl-in"><h2>' + nw(['やり切ると、', 'こう変わる']) + '</h2><ul>' + p.dk.map(function (x) { return '<li><p class="a"><small>いま</small><span>' + x[0] + '</span></p><p class="b"><small>やり切ると</small><span>' + x[1] + '</span></p></li>'; }).join('') + '</ul></section>';
  }

  /* ---------- 進み方：何日目に、何をするか（本当の単元と問題の数から出す） ---------- */
  function susumi(c, ex, un, qn) {   // ex … まとめの講座では「数学1Aの場合」
    var chu = c.group === 'chugaku', N = chu ? 3 : 1, d = chu ? 15 : Math.ceil(qn / 10), U = [], at = 0;
    c.units.forEach(function (g) { g[1].forEach(function (u) { U.push({ t: u[0], a: Math.floor(at / (10 * N)) + 1, b: Math.ceil((at + u[1]) / (10 * N)) }); at += u[1]; }); });
    function on(k) { var L = U.filter(function (u) { return u.a <= k && u.b >= k; }); return L.map(function (u) { return u.t; }); }
    function names(k) { return on(k).slice(0, chu ? 3 : 2).map(function (t) { return '<em>' + t + '</em>'; }).join(''); }
    var m = Math.ceil(d / 2), R = [
      [1, '1問目から、解きはじめる', chu ? 'その日の3教科が決まっています。解く前に、短いまとめを読みます。' : 'わからなければ、ヒントを1つずつ。答えたら、すぐに解説で確かめます。', 1],
      [2, '×だった問題を、もう一度', '前の日の×をやり直してから、次の' + 10 * N + '問へ。○になると、記録の色が変わります。', 1],
      [4, '「今日の復習」が出る', '1日目に○だった問題が、3日後にもう一度。そのあとは、7日後・30日後に出ます。', 0]];
    if (m > 4 && m < d) R.push([m, 'ちょうど、半分', '完成度が、数字と色でたまっていきます。', 1]);
    if (d > 4) R.push([d, 'ひと回り、終わる', '残った×を0にすれば、完成です。テストの前に、×だった所だけ見直せます。', 1]);
    return '<section class="kl-ryou kl-in"><h2>' + nw(['何日目に、', '何をするか']) + '</h2><p class="d">' + (ex ? c.name + 'の場合。' : '') + (chu ? '1日3教科・30問なら' : c.id === 'kobun' ? '1日1単元・10問なら' : '1日10問なら') + '、<b>' + d + '日</b>で最後まで進みます。</p>' +
      '<dl>' + (c.id === 'kobun' ? [['古文単語', 300, '語'], ['古文法', 100, '問'], ['漢文', 50, '問']] : [['範囲', un, '単元'], ['問題と解説', qn, '問'], ['日数の目安', d, '日']]).map(function (r) { return '<div><dt>' + r[0] + '</dt><dd><i data-n="' + r[1] + '">' + r[1] + '</i><small>' + r[2] + '</small></dd></div>'; }).join('') + '</dl>' +
      '<ol class="kl-tl">' + R.map(function (r) { return '<li><span class="k"><b>' + r[0] + '</b>日目</span><div><strong>' + r[1] + '</strong><p>' + r[2] + '</p>' + (r[3] ? '<p class="u">' + names(r[0]) + '</p>' : '') + '</div></li>'; }).join('') + '</ol>' +
      '<p class="n">日数は目安です。休んでも、続きから進められます</p></section>';
  }

  /* 電子パンフレットの入口（表紙つき） */
  function pamph(id) { return '<a class="kl-pm" href="/app/ippan/kouza/pamphlet/" data-pamphlet="' + (id || '') + '"><img src="/app/ippan/kouza/pamphlet/cover.webp" width="420" height="594" alt="" loading="lazy"><span><small>講座紹介パンフレット</small><b>基礎を、やり切る。</b><em>16ページ。なぜ基礎なのか、毎日の進み方、全部の講座の一覧まで</em><i>ひらいて読む</i></span></a>'; }
  /* ---------- 保護者の方へ ---------- */
  function oya(c, p, yen, per, ic, toku) {
    var ho = c.subs ? '' : '/app/ippan/hogosha/?c=' + c.id, u = location.origin + (ho || location.pathname + '?c=' + c.id + '#oya'), msg = '家勉部「' + c.name + '」の、保護者の方むけの紹介です。\n' + u;   // 保護者の方専用のページ（科目を選ぶ前のまとめの講座には無い）
    var L = [['doc', '土台になる基礎に、しぼっています', p.oya],
      ['chart', '進み具合が、数字で見えます', 'お子さまの画面に、完成度・初回の正答率・残りの×の数が出ます。どこまで進んだかを、一緒に確かめられます。'],
      ['pen', '申し込む前に、本物で確かめられます', '同じ画面で、問題も解説も試せます。登録もカードもいりません。お支払いのあとの返金はできないため、先にお試しください。'],
      ['lock', '支払いは1回だけです', per + yen + '円（税込）。月々の支払いや、自動の更新はありません。見られる期限もありません。']];
    return '<section class="kl-oya kl-in" id="oya"><h2>保護者の方へ</h2><p class="d">むずかしい問題集を増やす前に、基礎の抜けをなくすための講座です。</p>' + (ho ? '<a class="t-btn" href="' + ho + '">保護者の方専用のページを見る</a>' : '') + pamph(c.id) + '<ul>' + L.map(function (x) { return '<li>' + ic(x[0]) + '<div><b>' + x[1] + '</b><p>' + x[2] + '</p></div></li>'; }).join('') + '</ul>' +
      '<div class="no"><b>この講座に入っていないもの</b><p>難問や過去問の演習、個別の質問への回答や添削は入っていません。学校や塾の勉強の、土台を固める物としてお使いください。</p></div>' +
      '<a class="t-btn" href="https://line.me/R/share?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">LINEで、保護者の方に送る</a><a class="tk" href="' + toku + '">運営者と、お支払いの決まり</a></section>';
  }

  /* ---------- さわれる図 ---------- */
  function tx(x, y, t, c, a) { return '<text x="' + x + '" y="' + y + '" class="' + (c || '') + '"' + (a ? ' text-anchor="' + a + '"' : '') + '>' + t + '</text>'; }
  function ln(x1, y1, x2, y2, c) { return '<line x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '" class="' + c + '"/>'; }
  function cv(fn, a, b, n, c) { var s = ''; for (var i = 0; i <= n; i++) { var p = fn(a + (b - a) * i / n); s += (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1]); } return '<path d="' + s + '" class="' + c + '"/>'; }
  function rnd(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5; return x - Math.floor(x); }
  var W = {   // h … 見出し、n … つまみの名前、r … [最小, 最大, きざみ, はじめ]、v … 値の書き方、d … 図（320×210）、s … わかる事
    sugaku1a: { h: ['グラフの開き方を、', '動かしてみる'], n: 'a の値', r: [-2, 2, 0.5, 1], v: function (a) { return '<i>y</i> = ' + (a === 1 ? '' : a === -1 ? '−' : String(a).replace('-', '−')) + (a ? '<i>x</i><sup>2</sup>' : ''); },
      d: function (a) { return ln(20, 105, 300, 105, 'ax') + ln(160, 8, 160, 202, 'ax') + tx(296, 122, 'x', 'it', 'end') + tx(170, 18, 'y', 'it') + tx(148, a < 0 ? 97 : 121, 'O', 'it', 'middle') + '<g clip-path="url(#klc)">' + cv(function (x) { return [160 + x * 30, 105 - a * x * x * 30]; }, -4.6, 4.6, 92, 'mn') + '</g><circle cx="160" cy="105" r="5" class="pt"/>'; },
      s: function (a) { return a > 0 ? ['下に凸（谷の形）', a > 1 ? 'a が大きいほど、開き方は細くなる' : a < 1 ? 'a が0に近いほど、開き方は広くなる' : '頂点は、いつも原点'] : a < 0 ? ['上に凸（山の形）', a < -1 ? '0から離れるほど、開き方は細くなる' : a > -1 ? 'a が0に近いほど、開き方は広くなる' : 'a の符号で、向きが決まる'] : ['放物線ではなくなる', 'a = 0 だと、ただの直線']; } },
    sugaku2bc: { h: ['円を回すと、', '波になる'], n: '角 θ', r: [0, 360, 15, 60], v: function (a) { return '<i>θ</i> = ' + a + '°'; },
      d: function (a) { var t = a * Math.PI / 180, cx = 66, cy = 105, R = 50, x = cx + R * Math.cos(t), y = cy - R * Math.sin(t), g = function (u) { return [136 + u * 170 / 360, cy - R * Math.sin(u * Math.PI / 180)]; }, e = g(a);
        return ln(8, cy, 126, cy, 'ax') + ln(cx, 38, cx, 172, 'ax') + ln(130, cy, 312, cy, 'ax') + '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" class="th"/>' + cv(g, 0, 360, 72, 'th') + (a ? cv(g, 0, a, 72, 'mn') : '') + ln(cx, cy, x, y, 'nv') + ln(x, cy, x, y, 'rd') + ln(e[0], cy, e[0], e[1], 'rd') + ln(x, y, e[0], e[1], 'ds') + '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="5" class="pt"/><circle cx="' + f(e[0]) + '" cy="' + f(e[1]) + '" r="5" class="pt"/>' + tx(66, 196, '単位円', '', 'middle') + tx(221, 196, 'y = sin θ', 'it', 'middle'); },
      s: function (a) { var v = Math.sin(a * Math.PI / 180); if (Math.abs(v) < 1e-9) v = 0; return ['sin θ ' + (Math.abs(v * 2 - Math.round(v * 2)) < 1e-9 ? '= ' : '≒ ') + (Math.abs(v * 2 - Math.round(v * 2)) < 1e-9 ? String(Math.round(v * 2) / 2) : v.toFixed(2)).replace('-', '−'), '赤い線の高さが、sin の値']; } },
    sugaku3: { h: ['細かく分けると、', '面積に近づく'], n: '長方形の数', r: [2, 40, 1, 5], v: function (a) { return a + '本'; },
      d: function (n) { var h = '', X = function (x) { return 50 + x * 220; }, Y = function (y) { return 180 - y * 160; }; for (var i = 0; i < n; i++) { var y = Math.pow((i + 1) / n, 2); h += '<rect x="' + f(X(i / n)) + '" y="' + f(Y(y)) + '" width="' + f(220 / n) + '" height="' + f(y * 160) + '" class="bx"/>'; } return h + ln(34, 180, 300, 180, 'ax') + ln(50, 8, 50, 196, 'ax') + cv(function (x) { return [X(x), Y(x * x)]; }, 0, 1, 40, 'mn') + tx(270, 197, '1', '', 'middle') + tx(40, 197, 'O', 'it', 'middle') + tx(236, 60, 'y = x²', 'it', 'end'); },
      s: function (n) { return ['長方形の合計 ≒ ' + ((n + 1) * (2 * n + 1) / (6 * n * n)).toFixed(3), '曲線の下の面積は 1/3（0.333…）。本数を増やすほど、近づく']; } },
    nami: { h: ['音の高さを、', '波の形で見る'], n: '振動数', r: [1, 6, 1, 2], v: function (a) { return '同じ時間に ' + a + '回'; },
      d: function (a) { return ln(20, 105, 304, 105, 'ax') + tx(304, 194, '時間', '', 'end') + cv(function (x) { return [24 + x * 272, 105 - 58 * Math.sin(x * a * 2 * Math.PI)]; }, 0, 1, 240, 'mn') + ln(24, 34, 24 + 272 / a, 34, 'rd') + ln(24, 28, 24, 40, 'rd') + ln(24 + 272 / a, 28, 24 + 272 / a, 40, 'rd') + tx(24 + 136 / a, 24, a > 4 ? '' : '1回の振動', '', 'middle'); },
      s: function (a) { return [a < 3 ? '低い音' : a < 5 ? '高い音' : 'もっと高い音', '振動の回数が増えるほど、1回にかかる時間（周期）は短くなる']; } },
    nage: { h: ['いちばん遠くへ飛ぶ角度を、', 'さがしてみる'], n: '投げる角度', r: [15, 75, 5, 30], v: function (a) { return a + '°'; },
      d: function (a) { var t = a * Math.PI / 180, L = 256, g = function (s) { var x = s * Math.sin(2 * t); return [28 + L * x, 182 - L * (x * Math.tan(t) - x * x / (2 * Math.cos(t) * Math.cos(t)))]; }, e = g(1); return ln(12, 182, 308, 182, 'ax') + cv(g, 0, 1, 60, 'mn') + ln(28, 182, 28 + 44 * Math.cos(t), 182 - 44 * Math.sin(t), 'rd') + '<circle cx="28" cy="182" r="5" class="nvf"/><circle cx="' + f(e[0]) + '" cy="182" r="6" class="pt"/>'; },
      s: function (a) { return a === 45 ? ['45° が、いちばん遠い', '同じ速さで投げ、空気の抵抗を考えない時'] : ['いちばん遠い時の ' + Math.round(Math.sin(2 * a * Math.PI / 180) * 100) + '%', a < 45 ? '低すぎて、早く落ちてしまう' : '高く上がるけれど、前に進まない']; } },
    tsubu: { h: ['温度を上げると、', '水の粒はどうなる？'], n: '温度', r: [-20, 120, 10, -10], v: function (a) { return String(a).replace('-', '−') + '℃'; },
      d: function (a) { var h = '<rect x="50" y="14" width="220" height="182" rx="10" class="hk"/>'; for (var i = 0; i < 28; i++) { var c = i % 7, r = Math.floor(i / 7), x, y, j = (a + 20) / 140;
          if (a < 0) { x = 100 + c * 20; y = 184 - r * 20; } else if (a < 100) { x = 72 + c * 29 + (rnd(i + a) - .5) * (10 + 10 * j); y = 182 - r * 22 + (rnd(i + a + 50) - .5) * 9; } else { x = 70 + c * 30 + (rnd(i + a) - .5) * 20; y = 36 + r * 45 + (rnd(i + a + 50) - .5) * 34; }
          h += '<circle cx="0" cy="0" r="8" class="tb" style="transform:translate(' + f(x) + 'px,' + f(y) + 'px)"/>'; } return h; },
      s: function (a) { return a < 0 ? ['固体（氷）', '決まった場所で、小さくふるえている'] : a === 0 ? ['0℃：氷がとけて、水になる', '固体と液体が、いっしょにいる温度'] : a < 100 ? ['液体（水）', '集まったまま、場所を入れかえて動く'] : a === 100 ? ['100℃：沸とうして、気体になる', '1気圧の時。粒の数は変わらない'] : ['気体（水蒸気）', 'ばらばらに離れて、飛び回る']; } },
    koso: { h: ['酵素がいちばん働く温度を、', 'さがしてみる'], n: '温度', r: [0, 70, 5, 10], v: function (a) { return a + '℃'; },
      d: function (a) { var K = function (t) { return t <= 40 ? Math.exp(-Math.pow((t - 40) / 19, 2)) : Math.exp(-Math.pow((t - 40) / 10, 2)); }, g = function (t) { return [44 + t * 3.6, 180 - 146 * K(t)]; }, e = g(a); return ln(30, 180, 308, 180, 'ax') + ln(44, 12, 44, 192, 'ax') + cv(g, 0, 70, 90, 'mn') + ln(e[0], 180, e[0], e[1], 'ds') + '<circle cx="' + f(e[0]) + '" cy="' + f(e[1]) + '" r="6" class="pt"/>' + tx(54, 22, '反応の速さ') + tx(306, 200, '温度', '', 'end'); },
      s: function (a) { return a < 30 ? ['ゆっくり働く', '温度が低いと、反応は進みにくい'] : a <= 45 ? ['よく働く', 'ヒトの酵素の多くは、体温に近い温度でよく働く'] : ['働きが、急に落ちる', '熱でタンパク質の形が変わる（変性）']; } },
    jishin: { h: ['震源から離れると、', 'ゆれの来方が変わる'], n: '震源からの距離', r: [16, 160, 16, 80], v: function (a) { return a + 'km'; },
      d: function (a) { var p = a / 8, s = a / 4, X = function (t) { return 24 + t * 5.6; }, A = 58 - a * .16; return ln(20, 176, 306, 176, 'ax') + tx(304, 194, '地震が起きてからの時間', '', 'end') + cv(function (t) { var y = t < p ? 0 : t < s ? 9 * Math.sin((t - p) * 5) : A * Math.exp(-(t - s) / 9) * Math.sin((t - s) * 3.6); return [X(t), 104 - y]; }, 0, 50, 420, 'mn') + ln(X(p), 30, X(p), 168, 'ds') + ln(X(s), 30, X(s), 168, 'ds') + ln(X(p), 34, X(s), 34, 'rd') + tx((X(p) + X(s)) / 2, 24, '初期微動', '', 'middle'); },
      s: function (a) { return ['大きなゆれまで、あと ' + (a / 8) + '秒', '小さなゆれ（P波）が来てから、大きなゆれ（S波）が来るまで。P波 秒速8km・S波 秒速4km とした時']; } },
    /* 押して見つける：q … 文のかたまり、x … 誤りの番号、o … 正しい言葉、w … わけ */
    kobun: { h: ['読む順に、', '字を押してみる'], tap: ['有', 'レ', '備', '無', 'レ', '患'], jun: [2, 0, 5, 3], yo: '備へ有れば、患ひ無し', w: 'レ点の付いた字は、すぐ下の字を先に読みます。「備えがあれば、心配することはない」という意味です。' },
    nihonshi: { h: ['1つだけある誤りを、', '見つけてみる'], q: ['承久の乱のあと、', '鎌倉幕府は', '京都に', '京都所司代', 'を置いた。'], x: 3, o: '六波羅探題', w: '鎌倉幕府が承久の乱のあとに置いたのは、六波羅探題。京都所司代は、江戸幕府の役職です。' },
    sekaishi: { h: ['1つだけある誤りを、', '見つけてみる'], q: ['コロンブスは、', 'ポルトガル', 'の援助を受けて、', '1492年に', '大西洋を西へ向かった。'], x: 1, o: 'スペイン', w: 'コロンブスを援助したのは、スペインの女王イサベル。ポルトガルは、アフリカを回る航路を進めていました。' },
    chiri: { h: ['1つだけある誤りを、', '見つけてみる'], q: ['日本の標準時は', '東経135度', 'が基準で、', 'ロンドンの標準時より', '9時間おくれている。'], x: 4, o: '9時間すすんでいる。', w: '経度15度で1時間の差。東にある日本の方が、135÷15＝9時間 すすんでいます。' },
    seikei: { h: ['1つだけある誤りを、', '見つけてみる'], q: ['参議院で', '否決された法律案は、', '衆議院で', '出席議員の過半数', 'で再び可決すると、', '法律になる。'], x: 3, o: '出席議員の3分の2以上', w: '法律案の再可決には、出席議員の3分の2以上の賛成が必要です（日本国憲法 第59条）。' },
    rinri: { h: ['1つだけある誤りを、', '見つけてみる'], q: ['古代ギリシアの', 'ヘラクレイトスは、', '万物の根源を', '水', 'と考えた。'], x: 3, o: '火', w: '「万物は流転する」と考えたヘラクレイトスは、根源を火としました。水と考えたのは、タレスです。' },
    chu1: { h: ['1つだけある誤りを、', '見つけてみる'], q: ['My brother', 'play', 'tennis', 'after school.'], x: 1, o: 'plays', w: '主語の My brother は「私・あなた」以外の1人なので、今のことを言う動詞に s が付きます。' },
    chu2: { h: ['1つだけある誤りを、', '見つけてみる'], q: ['I', 'have to', 'finishes', 'my homework', 'today.'], x: 2, o: 'finish', w: 'have to のあとの動詞は、いつも元の形。s や ed は付けません。' },
    chu3: { h: ['1つだけある誤りを、', '見つけてみる'], q: ['I', 'have', 'saw', 'this movie', 'twice.'], x: 2, o: 'seen', w: '「2回見たことがある」は have ＋ 過去分詞。see の過去分詞は seen です。' }
  };
  var ID = { sugaku: 'sugaku1a', rika: 'tsubu', butsurik: 'nami', butsuri: 'nage', kagakuk: 'tsubu', kagaku: 'tsubu', seibutsuk: 'koso', seibutsu: 'koso', chigakuk: 'jishin', shakai: 'nihonshi', chugaku: 'chu1', chuset: 'chu1' };
  function sawaru(c) {
    var id = ID[c.id] || c.id, w = W[id]; if (!w) return '';
    var b;
    if (w.r) b = '<div class="kl-w-v"><span>' + w.n + '</span><b id="klV"></b></div><svg viewBox="0 0 320 210" role="img" aria-label="' + w.h.join('') + '"><defs><clipPath id="klc"><rect x="20" y="8" width="280" height="194"/></clipPath></defs><g id="klD"></g></svg>' +
      '<div class="kl-w-r"><button type="button" data-kl="-1" aria-label="' + w.n + 'をへらす">−</button><input type="range" id="klR" aria-label="' + w.n + '" min="' + w.r[0] + '" max="' + w.r[1] + '" step="' + w.r[2] + '" value="' + w.r[3] + '"><button type="button" data-kl="1" aria-label="' + w.n + 'をふやす">+</button></div><p class="kl-w-s" id="klS" aria-live="polite"></p>';
    else if (w.tap) b = '<p class="kl-w-q">最初に読む字は、どれ？</p><div class="kl-tate">' + w.tap.map(function (x, i) { return x === 'レ' ? '<sub>レ</sub>' : '<button type="button" data-i="' + i + '">' + x + '</button>'; }).join('') + '</div><p class="kl-w-s" id="klS" aria-live="polite"><b>返り点の「レ」に注目</b><span>押すと、読む順に番号が付きます</span></p>';
    else b = '<p class="kl-w-q">誤りだと思う所を、押してください</p><div class="kl-bun">' + w.q.map(function (x, i) { return '<button type="button" data-i="' + i + '">' + x + '</button>'; }).join('') + '</div><p class="kl-w-s" id="klS" aria-live="polite"><b>どこが違う？</b><span>何回押しても大丈夫です</span></p>';
    return '<section class="kl-w kl-in" data-w="' + id + '"><h2>' + nw(w.h) + '</h2><div class="kl-w-c">' + b + '</div><small>紹介のために作った' + (w.r ? '図' : '問題') + 'です</small></section>';
  }
  function runW(el) {
    var s = el.querySelector('.kl-w'); if (!s) return; var w = W[s.dataset.w], S = s.querySelector('#klS'), say = function (a, c) { S.className = 'kl-w-s ' + (c || ''); S.innerHTML = '<b>' + a[0] + '</b><span>' + a[1] + '</span>'; };
    if (w.r) {
      var R = s.querySelector('#klR'), D = s.querySelector('#klD'), draw = function () {
        var a = +R.value; s.querySelector('#klV').innerHTML = w.v(a); R.style.setProperty('--p', (a - w.r[0]) / (w.r[1] - w.r[0]) * 100 + '%');
        var t = document.createElementNS('http://www.w3.org/2000/svg', 'g'); t.innerHTML = w.d(a);
        var o = D.querySelectorAll('.tb'), n = t.querySelectorAll('.tb');   // 粒は、消さずに動かす
        if (o.length && o.length === n.length) o.forEach(function (e, i) { e.style.transform = n[i].style.transform; }); else D.innerHTML = t.innerHTML;
        say(w.s(a));
      };
      R.oninput = draw; s.querySelectorAll('[data-kl]').forEach(function (b) { b.onclick = function () { R.value = +R.value + b.dataset.kl * w.r[2]; draw(); }; }); draw();
    } else if (w.tap) {
      var k = 0, B = s.querySelectorAll('.kl-tate button');
      B.forEach(function (b) { b.onclick = function () {
        if (k >= w.jun.length || b.classList.contains('ok')) return;
        if (+b.dataset.i !== w.jun[k]) { b.classList.remove('ng'); void b.offsetWidth; b.classList.add('ng'); return say(['まだ、この字ではありません', 'レ点の付いた字は、下の字のあとに読みます'], 'ng'); }
        B.forEach(function (x) { x.classList.remove('ng'); }); b.classList.add('ok'); b.dataset.n = ++k;
        if (k === w.jun.length) say([w.yo, w.w], 'ok'); else say(['その通り', 'では、次に読む字は？'], 'ok');
      }; });
    } else {
      var Q = s.querySelectorAll('.kl-bun button'), done = 0;
      Q.forEach(function (b) { b.onclick = function () {
        if (done) return; if (+b.dataset.i !== w.x) { b.classList.add('ng'); return say(['ここは、正しい', 'ほかの所を見てみましょう'], 'ng'); }
        done = 1; b.classList.add('ok'); b.innerHTML = '<s>' + w.q[w.x] + '</s><b>' + w.o + '</b>'; say(['見つけた！', w.w], 'ok');
      }; });
    }
  }

  /* ---------- 動き ---------- */
  function run(el) {
    runW(el);
    if (!window.IntersectionObserver || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    el.classList.add('kl-go');
    function count(e) { var n = +e.dataset.n, t0 = performance.now(); (function g(t) { var x = Math.max(0, Math.min(1, (t - t0) / 1000)); e.textContent = Math.round(n * (1 - Math.pow(1 - x, 3))).toLocaleString('ja-JP'); if (x < 1) requestAnimationFrame(g); })(t0); }
    var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (!x.isIntersecting) return; io.unobserve(x.target); x.target.classList.add('on'); x.target.querySelectorAll('[data-n]').forEach(count); }); }, { rootMargin: '0px 0px -12% 0px', threshold: .08 });
    el.querySelectorAll('.kl-in, .kl-b .kz-ph').forEach(function (e) { io.observe(e); });
    var busy = 0, suns = [].slice.call(el.querySelectorAll('.kl-sun'));
    if (window._klOn) removeEventListener('scroll', window._klOn);
    window._klOn = function () { if (!busy) busy = requestAnimationFrame(function () { busy = 0; suns.forEach(function (e) { var r = e.parentNode.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) e.style.transform = 'translateY(' + f(((r.top + r.height / 2) - innerHeight / 2) * -.18) + 'px)'; }); }); };
    addEventListener('scroll', window._klOn, { passive: true });
  }
  window.KouzaLP = { B: B, koe: koe, bunkai: bunkai, bamen: bamen, dekiru: dekiru, susumi: susumi, oya: oya, pamph: pamph, sawaru: sawaru, run: run };
})();
