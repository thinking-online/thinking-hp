/*
 * 合宿の「申込、完了！」の画面（申し込んでから、合宿の画面が開くまでの間。塾長 2026/12/22：待っている人が楽しみになる画面に）
 *   流れ：君の県の王様と参加証 → いま準備中・いつ開くか・開いたらLINEで連絡 → 冬休みテキスト → 開いたら最初にやる3つ → 今のうちにできること → 友だちを呼ぶと、その場でランキングの王冠 → おわり
 * - 使う所：index.html の drawWait。Machi.html(camp) … 中身（camp は me.camp。wait・applied・text・invite）、Machi.run(場所) … 動き
 * - 冬休みテキストは settings の camp.text を true にすると読める（yomu.js。ポータルの中だけ・リンクは渡さない）。それまでは「もうすぐ、ここで読めます」
 * - 申し込んだ人数は出さない（塾長）。東と西の組は 12/24 0時まで動くことがあるので、ここでは書かない
 * - 動きはスクロールに合わせて1回だけ。形は machi.css（スマホの絵・見出しの動きは shoukai.css と同じ物）
 */
(function () {
  'use strict';
  var I = '/app/img/shoukai/', KEY = 'ip_machi';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function nw(a) { return a.map(function (t) { return '<span class="t-nw">' + t + '</span>'; }).join(''); }
  function got() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  // 「12/23（水）の夕方ごろ」→ 日にちを大きく。ちがう形の文字なら、そのまま出す
  function when(w) {
    var m = /^(\d+\/\d+)（(.)）の?(.+)$/.exec(w || '');
    return m ? '<p class="mc-when"><b>' + m[1] + '</b><i>' + esc(m[2]) + '</i><strong>' + esc(m[3]) + '</strong></p>' : '<p class="mc-when tx"><strong>' + esc(w) + '</strong></p>';
  }
  // 都道府県の形（gotochi-kata.js）を、ぼかして後ろに置く
  function kata(p, cls, st) { var d = window.KenKata && KenKata[p]; return d ? '<svg class="mc-kt ' + cls + '" viewBox="0 0 100 100" aria-hidden="true"' + (st ? ' style="' + st + '"' : '') + '><path d="' + d + '" fill-rule="evenodd"/></svg>' : ''; }
  var SORA = [['北海道', 70, 2, 118, 3], ['長野', 6, 6, 62, 1], ['東京', 40, 9, 46, 0], ['大阪', 88, 30, 54, 2], ['新潟', -6, 24, 104, 4], ['福岡', 16, 43, 58, 1], ['広島', 66, 45, 92, 4], ['沖縄', 38, 34, 50, 2], ['青森', 90, 55, 74, 3], ['高知', -4, 60, 96, 3]];   // [県, 左%, 上%, 大きさ, ぼけ]
  // 王冠の山：友だち1人で10個（本物の数。netlify/lib/camp-mission.mjs の BONUS）
  function pile(n, c) {
    var h = ''; for (var i = 0; i < n * 10; i++) h += '<img src="/app/img/ken/crown.webp" alt="" style="--i:' + i + ';--x:' + ((i * 37) % 7 - 3) + '">';
    return '<li class="' + c + '"><p>+<b>' + n * 10 + '</b></p><div aria-hidden="true" style="--n:' + n * 10 + '">' + h + '</div><span><b>' + n + '</b>人</span></li>';
  }
  function step(n, h, p, img, alt) {
    return '<li class="sk-in"><div class="mc-n" aria-hidden="true" data-t="' + n + '"></div><div class="mc-st"><h3>' + h + '</h3><p>' + p + '</p></div><div class="sk-ph"><img src="' + I + img + '.webp" alt="' + alt + '" width="560" height="900" loading="lazy"></div></li>';
  }
  function html(c) {
    var x = c.applied, g = got(), yomu = !!c.text, K = window.Gotochi, en = K && K.K[x.pref] ? K.K[x.pref][0].toUpperCase() : 'WINTER';
    return '<section class="mc-top"><div class="mc-yoko" aria-hidden="true"><span data-t="' + en + '"></span><span data-t="' + en + '"></span></div>' + kata(x.pref, 'far') + kata(x.pref, 'near') + '<h2>申込、完了！</h2><p class="mc-dai">' + nw(['君は、', '<b>' + esc(x.pref) + '</b>代表。']) + '</p>' +
        '<div class="mc-king">' + (K ? K.king(x.pref, 470) : '') + '</div></section>' +
      '<section class="mc-tk" aria-label="参加証"><div class="mc-tk-a"><span>参加証</span><b>全国対抗！冬休み追い込み合宿</b></div><dl><div class="w"><dt>ペンネーム</dt><dd>' + esc(x.pen) + '</dd></div><div><dt>合宿番号</dt><dd class="num">' + esc(x.code) + '</dd></div><div><dt>期間</dt><dd class="num">12/23–1/6</dd></div></dl></section>' +
      '<section class="mc-ima sk-in"><h2>' + nw(['想像以上の', '申し込みを、']) + '<br>' + nw(['ありがとう。']) + '</h2>' +
        '<p>' + nw(['全員分のマイページと', '自習室の準備に、', '時間がかかっています。', '楽しみに待っていてください。']) + '</p></section>' +
      '<section class="mc-sora"><span class="mc-bg" aria-hidden="true" data-t="OPEN"></span><div class="mc-hoshi" aria-hidden="true">' + SORA.map(function (k) { return kata(k[0], '', 'left:' + k[1] + '%;top:' + k[2] + '%;width:' + k[3] + 'px;filter:blur(' + k[4] + 'px)'); }).join('') + '</div><i class="mc-hi" aria-hidden="true"></i><p class="k">マイページに入れるのは</p>' + when(c.wait) + '<div class="mc-line"><p>' + nw(['入れるようになったら、', 'LINEで連絡します']) + '</p><small>' + nw(['このページが、そのままマイページになります。', 'もう一度申し込む必要はありません。']) + '</small></div></section>' +
      '<section class="mc-text sk-in"><div class="mc-yoko" aria-hidden="true"><span data-t="KING OF JUKEN"></span><span data-t="KING OF JUKEN"></span></div><h2>' + nw(['待っている', 'あいだに、']) + '<br>' + nw(['冬の作戦を、', '1冊で。']) + '</h2>' +
        (yomu ? '<button class="mc-book" type="button" data-yomu="fuyu-text-2026" aria-label="冬休みテキストを読む">' : '<div class="mc-book">') + '<img src="/app/img/338998812d.webp" alt="冬休みテキスト2026の表紙" width="512" height="800">' + (yomu ? '</button>' : '</div>') +
        (yomu ? '<button class="t-btn brand" type="button" data-yomu="fuyu-text-2026">冬休みテキストを読む</button><small>申し込んだ人へのプレゼント。無料です</small>'
          : '<p class="mc-soon">もうすぐ、ここで読めます</p><small>いま仕上げています。できたら、この場所にボタンが出ます</small>') + '</section>' +
      '<section class="mc-san"><h2>' + nw(['開いたら、', 'まずこの3つ。']) + '</h2><ol>' +
        step(1, nw(['使う教材を、', '入れる']), '15日分の予定が、自動でできあがる。', 'plan', '今日の計画の画面') +
        step(2, nw(['自習室に、', '入ってみる']), '押すだけ。勉強した時間は、勝手に残る。', 'room', '自習室の画面') +
        step(3, nw([esc(x.pref) + 'の順位を、', '見る']), '君の1時間で、県の名物が大きくなる。', 'ken', '都道府県の対決の画面') + '</ol></section>' +
      '<section class="mc-jun"><h2>' + nw(['今のうちに、', 'できること。']) + '</h2><p>やった物を押すと、印がつきます</p><div>' +
        [['a', '使う教材を、机に出す', '計画を作る時に、教材の名前とページ数を見ます'], ['b', 'Zoom のアプリを入れる', '自習室で使います。無料です'], ['c', '15日後の自分を、1つ決める', '例：単語帳を1冊終わらせる']].map(function (q) {
          return '<button type="button" data-mc="' + q[0] + '" aria-pressed="' + !!g[q[0]] + '"><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.6 4.6L19.5 7"/></svg></i><span><b>' + q[1] + '</b><small>' + q[2] + '</small></span></button>';
        }).join('') + '</div></section>' +
      '<section class="mc-yobu sk-in"><span class="mc-bg" aria-hidden="true" data-t="+10"></span><h2>' + nw(['友だちが申し込んだ', 'その瞬間、']) + '<br>' + nw(['君の王冠が増える。']) + '</h2><p>友だち1人で、王冠<b>10</b>個。自習1時間ぶんが、<span class="t-nw">ランキングに足されます。</span></p>' +
        '<ol class="mc-pile">' + pile(1, 'a') + pile(3, 'b') + pile(5, 'c') + '</ol><p class="s">' + nw(['王冠になるのは、5人分まで。', 'それより多く誘うと、特別なメダルも。']) + '</p>' +
        (c.refs ? '<div class="mc-ref"><p>君の紹介で申し込んだ友だち</p><b>' + c.refs + '<small>人</small></b><em>王冠 +' + c.refs * 10 + '</em></div>' : '') +
        '<button class="t-btn go" type="button" data-mc-yobu>友だちに送る</button><small class="m">' + nw(['友だちも呼んで、', 'めざせ500人超え！']) + '</small>' + (c.invite ? '<small>申し込む時に、君の紹介コード <b>' + esc(c.invite) + '</b> が入っていると数えます。送るリンクには、はじめから入っています</small>' : '') + '</section>' +
      '<section class="mc-owari sk-in"><img src="' + I + 'minna.webp" alt="" width="900" height="1025" loading="lazy"><h2>' + nw(['準備ができたら、', 'ここで会おう。']) + '</h2></section><p class="sk-note">スマホの画面と数字は見本です</p>';
  }
  function run(el, c) {
    el.querySelectorAll('[data-mc]').forEach(function (b) {
      b.onclick = function () { var g = got(), on = b.getAttribute('aria-pressed') !== 'true'; g[b.dataset.mc] = on ? 1 : 0; b.setAttribute('aria-pressed', on); try { localStorage.setItem(KEY, JSON.stringify(g)); } catch (e) {} };
    });
    var y = el.querySelector('[data-mc-yobu]'); if (y) y.onclick = function () { if (window.CampM) CampM.invite(c.invite || ''); };
    if (!window.IntersectionObserver || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    el.classList.add('sk-go');
    var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { io.unobserve(x.target); x.target.classList.add('on'); } }); }, { rootMargin: '0px 0px -12% 0px', threshold: .08 });
    el.querySelectorAll('.sk-in, .sk-ph, .mc-sora, .mc-top, .mc-tk, .mc-pile').forEach(function (e) { io.observe(e); });
  }
  window.Machi = { html: html, run: run };
})();
