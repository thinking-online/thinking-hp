/*
 * 合宿のくわしい紹介（申し込む前の人が見る「冬イベ」の中身。塾長 2026/12/22：動画と、参加したくなる詳細ページに）
 *   流れ：動画 → 冬休みの悩み → 申込 → 「12/28の君」の1日（7:30 → 22:00。本物の画面を見せる）→ 県の王様をえらぶ → 15日目の姿 → 0円 → よくある質問 → 申込
 * - 使う所：index.html の drawWin。Shoukai.html({ join, on }) … 画面の中身（join … 申込のカード）、Shoukai.run(場所) … 県をえらぶ所と、スマホの絵の動き
 * - 書くのは本当のことだけ。スマホの絵の中の数字は見本（「画面は見本です」と書く）。1/7 からの話・有料の講座の話は書かない
 * - 絵は app/img/shoukai/（本物の画面の写真。画面を大きく変えたら撮り直す）。形は shoukai.css
 */
(function () {
  'use strict';
  var I = '/app/img/shoukai/';
  function nw(a) { return a.map(function (t) { return '<span class="t-nw">' + t + '</span>'; }).join(''); }
  function phone(n, alt) { return '<div class="sk-ph"><img src="' + I + n + '.webp" alt="' + alt + '" loading="lazy" width="560" height="900"></div>'; }
  function day(c, t, h, p, img, alt, more) {
    return '<section class="sk-day ' + c + '"><div class="sk-tx"><time>' + t + '</time><h3>' + h + '</h3><p>' + p + '</p></div>' + phone(img, alt) + (more || '') + '</section>';
  }
  function html(o) {
    var K = window.Gotochi ? Object.keys(Gotochi.K) : [];
    return '<section class="sk-nayami"><h2>' + nw(['冬休み、', 'こうなってない？']) + '</h2><ul>' +
        '<li>家だと、スマホに負ける</li><li>何からやるか迷って、1日が終わる</li><li>3日で、いつもの自分に戻る</li></ul>' +
        '<p class="sk-ans">' + nw(['意志が弱いから、', 'じゃない。']) + '<b>' + nw(['続く環境が、', 'なかっただけ。']) + '</b></p></section>' +
      o.join +
      '<section class="sk-tobira"><img src="' + I + 'tobira.webp" alt="" width="900" height="1110" loading="lazy"><div><p>想像してみて。</p><h2>' + nw(['合宿6日目の、', '君の1日。']) + '</h2></div></section>' +
      day('asa', '7:30', nw(['起きたら、', '今日やる事が']) + '<b>' + nw(['もう', '決まっている。']) + '</b>', '教材を入れると、15日分に自動で配分。「何からやろう」が、なくなる。', 'plan', '今日の計画の画面') +
      day('gozen', '8:00', nw(['押すだけで、', '全国の']) + '<b>' + nw(['仲間がいる', '部屋へ。']) + '</b>', '24時間ひらいているオンライン自習室。勉強した時間は、自動で残る。', 'room', '自習室の画面') +
      day('hiru', '13:00', nw(['英単語', '1,000語を、']) + '<b>' + nw(['この冬で', '終わらせる。']) + '</b>', '学年にぴったりの1冊が、合宿中は無料。忘れかけた頃に、もう一度出てくる。', 'words', '英単語の画面') +
      day('yuu', '17:00', nw(['疲れた頃に、', '県の順位が']) + '<b>' + nw(['目に入る。']) + '</b>', '「あと1時間54分で、静岡を抜ける」<br>…もう少しだけ、やろう。', 'ken', '都道府県の対決の画面') +
      '<section class="sk-day nuku"><div class="sk-tx"><h3>' + nw(['君の1時間が、']) + '<b>' + nw(['県を', '1位にする。']) + '</b></h3><p>みんなで勉強するほど、県の名物が大きく育つ。1人あたりで競うから、人数の少ない県にもチャンスがある。</p></div>' + phone('gu', '県が1位になった瞬間の画面') + '</section>' +
      (K.length ? '<section class="sk-ken"><h2>' + nw(['君の県の王様は、', 'だれ？']) + '</h2><div class="sk-king" id="skKing"></div><p id="skName" aria-live="polite"></p><label class="t-sr" for="skSel">都道府県</label><select class="t-input" id="skSel">' + K.map(function (p) { return '<option' + (p === '東京' ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select><small>同じ県から3人そろうと、都道府県の対決に参加できます</small></section>' : '') +
      (window.Tozai ? '<section class="sk-tz"><h2>' + nw(['さらに、', '東西対決。']) + '</h2><div class="w-tug-h"><span class="w">西日本</span><span class="vs">VS</span><span class="e">東日本</span></div>' + Tozai.html(50, 1) + '<p>申し込んだ日から、全員がどちらかの代表。</p></section>' : '') +
      day('yoru', '22:00', nw(['今日の', 'がんばりが、']) + '<b>' + nw(['全部、', '残っている。']) + '</b>', '日ごとに届くミッションと、集まるメダル。「今日もやった」で、1日を終われる。', 'md', 'メダルの画面') +
      '<section class="sk-15"><h2>' + nw(['15日で、', 'ここまで変わる。']) + '</h2><div class="sk-two"><figure><figcaption>1日目</figcaption><img src="' + I + 'day1.webp" alt="1日目の画面" width="560" height="900" loading="lazy"></figure><figure><figcaption>15日目</figcaption><img src="' + I + 'day15.webp" alt="15日目の画面" width="560" height="900" loading="lazy"></figure></div>' +
        '<dl><div><dt>勉強した時間</dt><dd>75<small>時間</small></dd></div><div><dt>覚えた英単語</dt><dd>1,000<small>語</small></dd></div><div><dt>連続した日</dt><dd>15<small>日</small></dd></div></dl><small class="sk-note">1日5時間勉強し、単語帳を1冊やり切った場合の見本</small></section>' +
      '<section class="sk-0"><p>自習室も、計画も、単語帳も、対決も。</p><b>0<small>円</small></b><p class="q">' + nw(['参加しない理由、', 'ある？']) + '</p></section>' +
      '<section class="sk-faq"><h2>よくある質問</h2><dl>' + [
        ['本当に無料？', '無料です。カードの登録もありません。'],
        ['毎日参加しないとだめ？', '行ける日に、行ける時間だけでOK。途中の日からでも参加できます。'],
        ['何がいる？', 'LINEと、スマホかパソコンだけ。自習室は Zoom（無料）を使います。'],
        ['名前は出る？', 'ランキングに出るのは、ペンネームと学年だけ。自習室の名前は、合宿番号と下の名前です。'],
        ['中学生でも大丈夫？', '中1から高3、既卒の人まで参加できます。英単語は学年に合わせて出ます。']
      ].map(function (q) { return '<div><dt>' + q[0] + '</dt><dd>' + q[1] + '</dd></div>'; }).join('') + '</dl></section>' +
      '<section class="sk-end"><img src="' + I + 'minna.webp" alt="" width="900" height="1025" loading="lazy"><h2>' + nw(['1人じゃないから、', 'がんばれる。']) + '</h2></section>' +
      '<div class="w-end">' + o.join + '</div><p class="sk-note">スマホの画面と数字は見本です</p>';
  }
  function run(el) {
    var s = el.querySelector('#skSel');
    if (s) { s.onchange = function () { var p = s.value; el.querySelector('#skKing').innerHTML = Gotochi.king(p, 520); el.querySelector('#skName').innerHTML = p + 'の<b>' + Gotochi.K[p][1] + '</b>の王様'; }; s.onchange(); }
    if (window.Tozai) Tozai.watch(el.querySelector('.tz'));
    if (!window.IntersectionObserver || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -12% 0px' });
    el.querySelectorAll('.sk-ph').forEach(function (p) { p.classList.add('wait'); io.observe(p); });
  }
  window.Shoukai = { html: html, run: run };
})();
