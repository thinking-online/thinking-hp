/*
 * 合宿のくわしい紹介（申し込む前の人が見る「冬イベ」の中身。塾長 2026/12/22：動画と、参加したくなる詳細ページに）
 *   流れ：動画 → 冬休みの悩み → 申込 → 「合宿6日目の君」の1日（7:30 → 22:00。本物の画面を見せる）→ 県の王様をえらぶ → その県が7位から1位へ（スクロールで進む）→ 15日目の姿 → 0円 → よくある質問 → 申込
 * - 使う所：index.html の drawWin。Shoukai.html({ join, on }) … 画面の中身（join … 申込のカード）、Shoukai.run(場所) … 県をえらぶ所と、スマホの絵の動き
 * - 動き：どれもスクロールに合わせて1回だけ・勝手に動きつづける物はなし。動きを減らす設定の人には、終わりの形を出す
 * - 書くのは本当のことだけ。スマホの絵の中の数字は見本（「画面は見本です」と書く）。1/7 からの話・有料の講座の話は書かない
 * - 絵は app/img/shoukai/（本物の画面の写真。画面を大きく変えたら撮り直す）。形は shoukai.css
 */
(function () {
  'use strict';
  var I = '/app/img/shoukai/';
  function nw(a) { return a.map(function (t) { return '<span class="t-nw">' + t + '</span>'; }).join(''); }
  var RV = ['奈良', '愛媛', '栃木', '山梨', '大阪', '沖縄'];   // 抜いていく県（見本）
  function phone(n, alt) { return '<div class="sk-ph"><img src="' + I + n + '.webp" alt="' + alt + '" loading="lazy" width="560" height="900"></div>'; }
  function day(c, t, h, p, img, alt, more) {
    return '<section class="sk-day ' + c + '"><i class="sk-sun" aria-hidden="true"></i><div class="sk-tx sk-in"><time>' + t + '</time><h3>' + h + '</h3><p>' + p + '</p></div>' + phone(img, alt) + (more || '') + '</section>';
  }
  function html(o) {
    var K = window.Gotochi ? Object.keys(Gotochi.K) : [];
    return '<div class="sk-row" aria-hidden="true"><div>' + (K.length ? K.concat(K.slice(0, 8)).map(function (p) { return '<img src="/app/img/ken/' + Gotochi.K[p][0] + '.webp" alt="" width="64" height="64" loading="lazy">'; }).join('') : '') + '</div></div>' +
      '<section class="sk-nayami sk-in"><h2>' + nw(['冬休み、', 'こうなってない？']) + '</h2><ul>' +
        '<li><span>家だと、スマホに負ける</span></li><li><span>何からやるか迷って、1日が終わる</span></li><li><span>3日で、いつもの自分に戻る</span></li></ul>' +
        '<p class="sk-ans">' + nw(['意志が弱いから、', 'じゃない。']) + '<b>' + nw(['続く環境が、', 'なかっただけ。']) + '</b></p></section>' +
      o.join +
      '<section class="sk-tobira"><img src="' + I + 'tobira.webp" alt="" width="900" height="1110" loading="lazy"><div><p>想像してみて。</p><h2>' + nw(['合宿6日目の、', '君の1日。']) + '</h2></div></section>' +
      day('asa', '7:30', nw(['起きたら、', '今日やる事が']) + '<b>' + nw(['もう', '決まっている。']) + '</b>', '教材を入れると、15日分に自動で配分。「何からやろう」が、なくなる。', 'plan', '今日の計画の画面') +
      day('gozen', '8:00', nw(['押すだけで、', '全国の']) + '<b>' + nw(['仲間がいる', '部屋へ。']) + '</b>', '24時間ひらいているオンライン自習室。勉強した時間は、自動で残る。', 'room', '自習室の画面') +
      day('hiru', '13:00', nw(['英単語', '1,000語を、']) + '<b>' + nw(['この冬で', '終わらせる。']) + '</b>', '学年にぴったりの1冊が、合宿中は無料。忘れかけた頃に、もう一度出てくる。', 'words', '英単語の画面') +
      day('yuu', '17:00', nw(['疲れた頃に、', '県の順位が']) + '<b>' + nw(['目に入る。']) + '</b>', '「あと1時間54分で、静岡を抜ける」<br>…もう少しだけ、やろう。', 'ken', '都道府県の対決の画面') +
      (K.length ? '<section class="sk-ken sk-in"><h2>' + nw(['君の県の王様は、', 'だれ？']) + '</h2><div class="sk-king" id="skKing"></div><p id="skName" aria-live="polite"></p><label class="t-sr" for="skSel">都道府県</label><select class="t-input" id="skSel">' + K.map(function (p) { return '<option' + (p === '東京' ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select><small>みんなで勉強するほど、県の名物が大きく育つ。<br>人数の多い県も少ない県も、同じ条件。1人の県から参加できる</small></section>' : '') +
      (K.length ? '<section class="sk-pin" id="skPin"><div class="sk-stage"><div class="gold" aria-hidden="true"></div><h3>' + nw(['君の1時間が、']) + '<b>' + nw(['県を', '1位にする。']) + '</b></h3><div class="rk"><span id="skP"></span><b id="skN">7</b><span>位</span></div><p id="skV"></p>' +
        '<div class="rv" aria-hidden="true">' + RV.map(function (p) { return '<div>' + Gotochi.king(p, 400) + '</div>'; }).join('') + '</div><div class="man" id="skMan"></div><div class="gr"></div></div></section>' : '') +
      (window.Tozai ? '<section class="sk-tz sk-in"><h2>' + nw(['さらに、', '東西対決。']) + '</h2><div class="w-tug-h"><span class="w">西日本</span><span class="vs">VS</span><span class="e">東日本</span></div>' + Tozai.html(50, 1) + '<p>申し込んだ日から、全員がどちらかの代表。</p></section>' : '') +
      day('yoru', '22:00', nw(['今日の', 'がんばりが、']) + '<b>' + nw(['全部、', '残っている。']) + '</b>', '日ごとに届くミッションと、集まるメダル。「今日もやった」で、1日を終われる。', 'md', 'メダルの画面') +
      '<section class="sk-15 sk-in"><h2>' + nw(['15日で、', 'ここまで変わる。']) + '</h2><div class="sk-two"><figure><figcaption>1日目</figcaption><img src="' + I + 'day1.webp" alt="1日目の画面" width="560" height="900" loading="lazy"></figure><figure><figcaption>15日目</figcaption><img src="' + I + 'day15.webp" alt="15日目の画面" width="560" height="900" loading="lazy"></figure></div>' +
        '<dl><div><dt>勉強した時間</dt><dd><i data-n="75">75</i><small>時間</small></dd></div><div><dt>覚えた英単語</dt><dd><i data-n="1000">1,000</i><small>語</small></dd></div><div><dt>連続した日</dt><dd><i data-n="15">15</i><small>日</small></dd></div></dl><small class="sk-note">1日5時間勉強し、単語帳を1冊やり切った場合の見本</small></section>' +
      '<section class="sk-0 sk-in"><p>自習室も、計画も、単語帳も、対決も。</p><b>0<small>円</small></b><p class="q">' + nw(['参加しない理由、', 'ある？']) + '</p></section>' +
      '<section class="sk-faq sk-in"><h2>よくある質問</h2><dl>' + [
        ['本当に無料？', '無料です。カードの登録もありません。'],
        ['毎日参加しないとだめ？', '行ける日に、行ける時間だけでOK。途中の日からでも参加できます。'],
        ['何がいる？', 'LINEと、スマホかパソコンだけ。自習室は Zoom（無料）を使います。'],
        ['名前は出る？', 'ランキングに出るのは、ペンネームと学年だけ。自習室の名前は、合宿番号とペンネーム。本名は出ません。'],
        ['中学生でも大丈夫？', '中1から高3、既卒の人まで参加できます。英単語は学年に合わせて出ます。']
      ].map(function (q) { return '<div><dt>' + q[0] + '</dt><dd>' + q[1] + '</dd></div>'; }).join('') + '</dl></section>' +
      '<section class="sk-end sk-in"><img src="' + I + 'minna.webp" alt="" width="900" height="1025" loading="lazy"><h2>' + nw(['1人じゃないから、', 'がんばれる。']) + '</h2></section>' +
      '<div class="w-end">' + o.join + '</div><p class="sk-note">スマホの画面と数字は見本です</p>';
  }
  function run(el) {
    var q = function (x) { return el.querySelector(x); }, s = q('#skSel'), still = !window.IntersectionObserver || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), pin = q('#skPin'), row = q('.sk-row > div'), now = -1;
    // 1位までの道のり。x … 0（7位）〜 1（1位）
    function drive(x) {
      if (!pin || Math.abs(x - now) < .002) return; now = x;
      var hat = pin.querySelector('.man .hat'), g = x * 6.6, k = Math.min(6, Math.floor(g + .5)), one = k === 6;   // k … 何県抜いたか
      q('#skN').textContent = 7 - k; q('#skV').textContent = one ? '日本一の大きさに！' : k ? RV[k - 1] + 'を抜いた！' : 'あと少しで、抜ける';
      if (hat) hat.style.transform = 'scale(' + (.5 + .62 * Math.min(1, x) + (one ? .1 : 0)).toFixed(3) + ')';
      q('#skMan').style.transform = 'translateY(' + (-Math.abs(Math.sin(g * Math.PI)) * 9 * (one ? 0 : 1)).toFixed(1) + 'px) rotate(' + (one ? 0 : Math.sin(g * Math.PI * 2) * 2.5).toFixed(2) + 'deg)';
      pin.querySelectorAll('.rv > div').forEach(function (e, i) { var u = g - i + .5; e.style.transform = 'translateX(' + ((.5 - u) * 118).toFixed(1) + 'vw) rotate(' + (-6 * u).toFixed(1) + 'deg)'; e.style.visibility = u > -.2 && u < 1.3 ? 'visible' : 'hidden'; });
      pin.classList.toggle('one', one);
    }
    if (s) {
      s.onchange = function () { var p = s.value; q('#skKing').innerHTML = Gotochi.king(p, 520); q('#skName').innerHTML = p + 'の<b>' + Gotochi.K[p][1] + '</b>の王様'; q('#skMan').innerHTML = Gotochi.king(p, 520); q('#skP').textContent = p; now = -1; if (still) drive(1); else frame(); };
    }
    function frame() {
      if (!el.isConnected || !el.offsetParent) return; var H = innerHeight, r;
      if (pin) { r = pin.getBoundingClientRect(); var st = pin.firstChild.offsetHeight; if (r.top < H && r.bottom > 0) drive(Math.max(0, Math.min(1, (Math.min(H, st) * .12 - r.top) / Math.max(1, (r.height - st) * .86)))); else if (now < 0) drive(0); }
      if (row) { r = row.parentNode.getBoundingClientRect(); if (r.top < H && r.bottom > 0) row.style.transform = 'translateX(' + (-(H - r.top) * .55).toFixed(1) + 'px)'; }
      el.querySelectorAll('.sk-sun').forEach(function (e) { r = e.parentNode.getBoundingClientRect(); if (r.top < H && r.bottom > 0) e.style.transform = 'translateY(' + (((r.top + r.height / 2) - H / 2) * -.2).toFixed(1) + 'px)'; });
    }
    if (window.Tozai) Tozai.watch(q('.tz'));
    if (still) { if (s) s.onchange(); return; }
    el.classList.add('sk-go');
    // 時計の数字は、前の時刻から進む。15日目の数字は、0から数える
    function clock(e) { var to = e.textContent.split(':'), z = +to[0] * 60 + +to[1], a = z - 90, t0 = performance.now(); (function f(t) { var x = Math.min(1, (t - t0) / 800), m = Math.round((a + (z - a) * (1 - Math.pow(1 - x, 3))) / 5) * 5; if (x === 1) m = z; e.textContent = Math.floor(m / 60) + ':' + ('0' + m % 60).slice(-2); if (x < 1) requestAnimationFrame(f); })(t0); }
    function count(e) { var n = +e.dataset.n, t0 = performance.now(); (function f(t) { var x = Math.min(1, (t - t0) / 1100); e.textContent = Math.round(n * (1 - Math.pow(1 - x, 3))).toLocaleString('ja-JP'); if (x < 1) requestAnimationFrame(f); })(t0); }
    var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (!x.isIntersecting) return; var t = x.target; io.unobserve(t); t.classList.add('on'); var c = t.querySelector('time'); if (c) clock(c); t.querySelectorAll('[data-n]').forEach(count); }); }, { rootMargin: '0px 0px -14% 0px', threshold: .08 });
    el.querySelectorAll('.sk-in, .sk-ph').forEach(function (e) { io.observe(e); });
    var busy = 0, on = function () { if (!busy) busy = requestAnimationFrame(function () { busy = 0; if (!el.contains(pin || row)) return removeEventListener('scroll', on); frame(); }); };
    addEventListener('scroll', on, { passive: true }); if (s) s.onchange(); frame();
  }
  window.Shoukai = { html: html, run: run };
})();
