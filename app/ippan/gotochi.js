/*
 * ご当地の王様（都道府県の対決。塾長 2026/12/22：見た時・抜いた時に「うおおお」となり、自分も頑張ろうと思える物に）
 *   県の名物を頭にのせた王様。みんなが勉強した分だけ、名物が大きく育つ。1人あたりの王冠1個＝10cm（順位の決め方は camp.mjs のまま。見せ方だけ）。
 * - 使う所：ランキングの「都道府県」（camp-shell.js）。Gotochi.view(c, opt) … 画面の中身、Gotochi.after(c, opt) … 順位が上がっていたら1回だけ演出、Gotochi.card(c) … 自習室に出す1行
 * - 演出：前に見た時の順位（端末の ip_ken）より上がっていたら、抜いた県の王様を1人ずつ追いこす。1位なら金色の画面で名物が巨大になる。約5秒で全部止まる
 * - 絵：app/img/ken/（名物47・Tシャツの王様・王冠）。胸の県の形は gotochi-kata.js。元は docs/chara/meibutsu-1〜6.png、決まりは docs/OUSAMA_CHARA.md の O。色は直接書かない
 */
(function () {
  'use strict';
  var DIR = '/app/img/ken/', PX = 10;   // PX … 王冠1個が何cmか
  // [絵の名前, 名物の呼び名, 絵の幅, 高さ, まん中のいちばん上（王冠をのせる所）]
  var K = {
    '北海道': ['hokkaido', 'かに', 358, 288, 57], '青森': ['aomori', 'りんご', 290, 335, 25], '岩手': ['iwate', 'わんこそば', 326, 290, 3], '宮城': ['miyagi', 'ずんだもち', 334, 290, 4],
    '秋田': ['akita', 'きりたんぽ', 317, 327, 3], '山形': ['yamagata', 'さくらんぼ', 324, 333, 3], '福島': ['fukushima', '赤べこ', 294, 370, 42], '茨城': ['ibaraki', 'メロン', 309, 369, 8],
    '栃木': ['tochigi', 'いちご', 317, 374, 3], '群馬': ['gunma', 'だるま', 332, 344, 3], '埼玉': ['saitama', 'ねぎ', 288, 357, 3], '千葉': ['chiba', '落花生', 258, 371, 2],
    '東京': ['tokyo', 'まぐろずし', 356, 280, 3], '神奈川': ['kanagawa', '肉まん', 343, 292, 3], '新潟': ['niigata', 'おにぎり', 342, 313, 3], '富山': ['toyama', 'ほたるいか', 311, 364, 3],
    '石川': ['ishikawa', '金ぱくソフト', 294, 372, 3], '福井': ['fukui', '恐竜', 317, 384, 3], '山梨': ['yamanashi', 'ぶどう', 297, 375, 3], '長野': ['nagano', '雷鳥', 362, 346, 3],
    '岐阜': ['gifu', '鮎', 355, 274, 68], '静岡': ['shizuoka', 'お茶', 302, 279, 3], '愛知': ['aichi', 'えびフライ', 314, 326, 10], '三重': ['mie', '伊勢えび', 352, 345, 64],
    '滋賀': ['shiga', 'たぬき', 367, 376, 2], '京都': ['kyoto', '三色だんご', 181, 369, 2], '大阪': ['osaka', 'たこ焼き', 321, 364, 17], '兵庫': ['hyogo', '玉ねぎ', 317, 349, 3],
    '奈良': ['nara', 'しか', 324, 377, 62], '和歌山': ['wakayama', '梅干し', 319, 326, 3], '鳥取': ['tottori', 'らくだ', 343, 357, 14], '島根': ['shimane', 'しじみ', 324, 334, 3],
    '岡山': ['okayama', 'もも', 305, 316, 26], '広島': ['hiroshima', 'もみじまんじゅう', 326, 326, 3], '山口': ['yamaguchi', 'ふぐ', 358, 315, 3], '徳島': ['tokushima', 'すだち', 329, 328, 5],
    '香川': ['kagawa', 'うどん', 345, 299, 3], '愛媛': ['ehime', 'みかん', 302, 304, 19], '高知': ['kochi', 'かつお', 407, 292, 11], '福岡': ['fukuoka', '明太子', 368, 280, 3],
    '佐賀': ['saga', 'ムツゴロウ', 351, 308, 3], '長崎': ['nagasaki', 'カステラ', 311, 266, 3], '熊本': ['kumamoto', 'すいか', 318, 340, 6], '大分': ['oita', '温泉', 350, 329, 15],
    '宮崎': ['miyazaki', 'マンゴー', 299, 352, 4], '鹿児島': ['kagoshima', 'さつまいも', 311, 337, 3], '沖縄': ['okinawa', 'シーサー', 334, 356, 20]
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
  function rm() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function len(avg) { var c = avg * PX; return c >= 100 ? (c / 100).toFixed(2) + 'm' : Math.round(c) + 'cm'; }   // 60.4個 → 6.04m
  function hm(min) { min = Math.max(6, Math.ceil(min / 6) * 6); var h = Math.floor(min / 60), m = min % 60; return h >= 20 ? h + (m ? 1 : 0) + '時間' : (h ? h + '時間' : '') + (m ? m + '分' : ''); }

  /* 王様1人。s … 名物の大きさ（王様の幅を 820 とした時の1辺。0 なら名物なし） */
  function king(p, s, cls) {
    var k = K[p], X = 376, Y = 78, h = '';
    if (k && s) {
      var f = s / Math.sqrt(k[2] * k[3]), w = k[2] * f, g = k[3] * f, y = Y - g, cw = 118 + s * .1, ch = cw * .55, sw = Math.min(170, w * .42);
      h = '<ellipse cx="' + X + '" cy="' + (Y - 6) + '" rx="' + sw.toFixed(0) + '" ry="26" fill="url(#gkS)"/><g class="hat"><image href="' + DIR + k[0] + '.webp" x="' + (X - w / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + g.toFixed(1) + '"/>' +
        '<image href="' + DIR + 'crown.webp" x="' + (X - cw / 2).toFixed(1) + '" y="' + (y + k[4] * f - ch * .8).toFixed(1) + '" width="' + cw.toFixed(1) + '" height="' + ch.toFixed(1) + '"/></g>';
    } else h = '<image href="' + DIR + 'crown.webp" x="233" y="-87" width="282" height="155"/>';
    var up = k && s ? Math.max(130, Math.round(s * Math.sqrt(k[3] / k[2]) + 60)) : 100;   // 名物の分だけ、上に場所をとる
    return '<svg class="gk ' + (cls || '') + '" viewBox="-68 ' + -up + ' 888 ' + (986 + up) + '" role="img" aria-label="' + esc(p) + 'の王様' + (k && s ? '。頭に' + k[1] : '') + '"><defs><radialGradient id="gkS"><stop offset="0" stop-color="var(--brand)" stop-opacity=".75"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></radialGradient></defs>' +
      '<image href="' + DIR + 'king.webp" x="-68" width="888" height="986"/>' + kata(p) + h + '</svg>';
  }
  var N = Object.keys(K), SP = 22;   // SP … 東西の境目（info で本物に合わせる）。胸の県の形は、東＝赤・西＝青
  function kata(p) { var d = window.KenKata && KenKata[p]; return d ? '<path d="' + d + '" transform="translate(364 742) scale(2.7) translate(-50 -50)" fill="var(--' + (N.indexOf(p) < SP ? 'east' : 'west') + ')" fill-rule="evenodd" stroke="var(--' + (N.indexOf(p) < SP ? 'east' : 'west') + ')" stroke-width=".8" stroke-linejoin="round" opacity=".94"/>' : ''; }
  function size(avg, top) { return Math.round(300 + 330 * (top ? avg / top : 0)); }

  function info(c) {
    var by = {}, me = c.me; if (c.ew && c.ew.split) SP = c.ew.split; c.prefs.forEach(function (p) { by[p.p] = p; });
    var R = c.prefs.filter(function (p) { return p.r; }).sort(function (a, b) { return a.r - b.r || b.n - a.n; }), top = R.length ? R[0].avg : 0, m = by[me.pref], up = null, dn = null;
    if (m && m.r) R.forEach(function (p) { if (p.avg > m.avg) up = p; else if (!dn && p.avg < m.avg) dn = p; });
    return { R: R, top: top, m: m, up: up, dn: dn, me: me, min: c.rules.prefMin, per: c.rules.minPerCrown, h: c.rules.helper || 0 };   // h … どの県にもいる「全国平均の助っ人」の人数（camp.mjs の helper）
  }
  /* 次の県を抜くのに、県のみんなで あと何分か（1人あたりは小数1けたで競うので、0.1個こえるまで） */
  function need(i) { return (i.up.avg - i.m.avg + .1) * (i.m.n + i.h) * i.per; }

  function view(c, o) {
    var i = info(c), me = i.me, m = i.m, k = K[me.pref], h = '';
    if (me.pref === '海外' || !k) h += '<p class="g-goal">海外から参加の人は、個人戦で競います</p>';
    else if (!m || !m.r) {
      h += '<div class="g-race solo"><div class="m">' + king(me.pref, 0) + '</div></div><p class="g-goal">あと<b> 30分</b>の勉強で、' + esc(me.pref) + 'に<br><b>' + k[1] + '</b>が届きます</p><p class="g-mine">いま ' + (m ? m.n : 1) + '人。だれかが30分勉強すると、' + esc(me.pref) + 'も対決に参加します。<br>最初の1人になろう</p>';
    } else if (!i.top) {
      h += '<div class="g-race solo"><div class="m">' + king(me.pref, 300) + '</div></div><p class="g-goal">勉強するほど、<b>' + esc(me.pref) + 'の' + k[1] + '</b>が育ちます</p><p class="g-mine">まだどの県も記録がありません。いちばん最初の1時間が、県を1位にします</p>';
    } else {
      var one = !i.up, r = i.up || i.dn, mine = me.crowns / (m.n + i.h);
      h += '<div class="g-race' + (r ? '' : ' solo') + '"><div class="m">' + king(me.pref, size(m.avg, i.top)) + '</div>' + (r ? '<div class="o">' + king(r.p, size(r.avg, i.top)) + '</div>' : '') + '</div>' +
        '<div class="g-two' + (r ? '' : ' solo') + '"><div class="m"><p><i>' + m.r + '位</i>' + esc(me.pref) + '</p><small>' + k[1] + ' <b>' + len(m.avg) + '</b></small></div>' + (r ? '<div class="o"><p><i>' + r.r + '位</i>' + esc(r.p) + '</p><small>' + K[r.p][1] + ' <b>' + len(r.avg) + '</b></small></div>' : '') + '</div>' +
        (one ? '<p class="g-goal"><b>' + esc(me.pref) + 'の' + k[1] + '</b>が、日本一の大きさです</p>' : '<p class="g-goal">' + esc(me.pref) + 'のみんなで あと<b> 約' + hm(need(i)) + '</b>勉強すると、<span class="t-nw">' + esc(i.up.p) + 'を抜けます</span></p>') +
        '<p class="g-mine">' + (me.crowns ? '<span class="t-nw">このうち、あなたが育てた分は <b>' + len(mine) + '</b></span>' : '<span class="t-nw">あなたの最初の1時間で、' + k[1] + 'が <b>' + len(60 / i.per / (m.n + i.h)) + '</b> 育ちます</span>') + '<br><span class="t-nw">' + m.n + '人で育てています</span></p>';
    }
    if (i.top) {
      var P = i.R.slice(0, 3), cell = function (p, n) { return p ? '<div class="p' + n + '">' + king(p.p, size(p.avg, i.top)) + '<div class="st"><b><i>' + p.r + '位</i>' + esc(p.p) + '</b><small>' + len(p.avg) + '</small></div></div>' : '<div></div>'; };
      h += '<h4 class="g-h">いまの表彰台</h4><div class="g-pod">' + cell(P[1], 2) + cell(P[0], 1) + cell(P[2], 3) + '</div>';
      var row = function (p) { return '<li class="' + (p.p === me.pref ? 'me' : '') + '"><i>' + p.r + '</i><img src="' + DIR + K[p.p][0] + '.webp" alt="" width="40" height="40" loading="lazy"><span class="nm"><b>' + esc(p.p) + '</b><small>' + p.n + '人</small></span><span class="v">' + len(p.avg) + '</span></li>'; };
      var L = i.R.slice(3, 10).map(row).join(''); if (m && m.r > 10) L += '<li class="gap">・・・</li>' + row(m);
      if (L) h += '<ol class="c-rk g-rk">' + L + '</ol>';
      h += '<p class="g-note"><b>1人の県も、大人数の県も、同じ条件です。</b><br>名物の大きさは、1人あたりの' + o.unit + '（1個で10cm）。どの県にも「全国平均の助っ人」が' + i.h + '人いるとして計算するので、人数で得も損もしません</p>';
    }
    return h + (o.map ? '<h4 class="g-h">日本地図で見る</h4>' + o.map : '');
  }

  /* ---------- 順位が上がった時 ---------- */
  function seen(v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('ip_ken') || 'null'); localStorage.setItem('ip_ken', JSON.stringify(v)); } catch (e) { return null; } }
  function rise(c) { var i = info(c), s = seen(), m = i.m; return m && m.r && i.top && m.avg > 0 && s && s.p === m.p && s.r > m.r ? s.r : 0; }
  function keep(c) { var i = info(c), m = i.m; if (m && m.r && i.top) seen({ p: m.p, r: m.r }); }
  /* 都道府県の画面を開いた時に呼ぶ。from … 見本の時の「前の順位」 */
  function after(c, from) { var f = from || rise(c); if (!from) keep(c); if (f) play(c, f); }

  function A(e, k, o) { o.fill = 'both'; if (!o.easing) o.easing = 'ease-out'; return e.animate(k, o); }
  function play(c, from) {
    if (document.querySelector('.gu')) return;
    var i = info(c), m = i.m, k = K[m.p], one = m.r === 1, me = i.me, sz = size(m.avg, i.top), still = rm() || !document.body.animate;
    var P = i.R.filter(function (p) { return p.r > m.r && p.r <= from + 1 && p.p !== m.p; }).sort(function (a, b) { return b.r - a.r; }).slice(-6);   // 抜いた県。多い時は、上の6つだけ
    var el = document.createElement('div'); el.className = 'gu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', m.p + 'が ' + from + '位から ' + m.r + '位に上がりました');
    el.innerHTML = '<div class="gu-in"><div class="gu-gold"></div><div class="gu-gr"></div><div class="gu-rk"><b>' + from + '</b><span>位</span></div><div class="gu-ps"></div><div class="gu-me">' + king(m.p, sz) + '</div>' +
      '<div class="gu-tl">' + esc(m.p) + '<b>' + m.r + '</b>位</div><div class="gu-tx"><p>' + (one ? esc(m.p) + 'の' + k[1] + 'が、日本一の大きさに' : k[1] + 'が ' + len(m.avg) + ' に育ちました') + '</p><small>' + m.n + '人で育てました' + (me.crowns ? '・あなたの分 ' + len(me.crowns / (m.n + i.h)) : '') + '</small></div>' +
      '<button class="gu-go" type="button">' + (one ? 'この1位を守る' : '次の県も抜く') + '</button></div>';
    document.body.appendChild(el); var ov = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    var q = function (s) { return el.querySelector(s); }, T = [], box = q('.gu-in'), man = q('.gu-me'), hat = q('.gu-me .hat'), num = q('.gu-rk b'), ps = q('.gu-ps'), t = 700, s0 = .62, big = one ? 1.42 : 1.12, step = (.96 - s0) / Math.max(1, P.length);
    var at = function (ms, f) { T.push(setTimeout(f, ms)); };
    var close = function () { T.forEach(clearTimeout); el.remove(); document.documentElement.style.overflow = ov; document.removeEventListener('keydown', key); }, key = function (e) { if (e.key === 'Escape') close(); };
    q('.gu-go').onclick = close; document.addEventListener('keydown', key); q('.gu-go').focus({ preventScroll: true });
    var fin = function () {   // 終わりの形
      el.classList.toggle('one', one); q('.gu-rk').style.display = ps.style.display = 'none'; el.querySelectorAll('.gu-ln, .gu-rv').forEach(function (x) { x.remove(); });
      if (still) { if (one) q('.gu-gold').style.transform = 'none'; el.classList.toggle('gold', one); hat.style.transform = 'scale(' + big + ')'; q('.gu-tl').style.opacity = q('.gu-tx').style.opacity = 1; return; }
      if (one) A(q('.gu-gold'), [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 520, easing: 'cubic-bezier(.3,0,.2,1)' });
      at(540, function () { el.classList.toggle('gold', one); });
      A(man, [{ transform: 'none' }, { transform: 'translateY(-34%) scale(1.04)', easing: 'ease-in', offset: .45 }, { transform: 'translateY(3%) scale(1.09, .88)', offset: .72 }, { transform: 'none' }], { duration: 760 });
      A(hat, [{ transform: 'scale(.96)' }, { transform: 'scale(.8)', offset: .3 }, { transform: 'scale(' + big * 1.16 + ')', offset: .62 }, { transform: 'scale(' + big * .94 + ')', offset: .82 }, { transform: 'scale(' + big + ')' }], { duration: 760, delay: 500, easing: 'linear' });
      A(box, [{ transform: 'none' }, { transform: 'translateY(9px)' }, { transform: 'translateY(-5px)' }, { transform: 'none' }], { duration: 240, delay: 545 });
      A(q('.gu-tl'), [{ opacity: 0, transform: 'scale(1.8)' }, { opacity: 1, transform: 'scale(.95)', offset: .6 }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 900 });
      A(q('.gu-tx'), [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: 1250 });
      for (var j = 0, C = ['var(--on-brand)', 'var(--west)', 'var(--east)', one ? 'var(--brand)' : 'var(--yellow)']; j < (one ? 46 : 22); j++) {
        var f = document.createElement('i'); f.className = 'gu-cf'; f.style.left = j * 61 % 100 + '%'; f.style.background = C[j % 4]; box.appendChild(f);
        A(f, [{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (j * 37 % 80 - 40) + 'px, 112vh) rotate(' + j * 97 % 900 + 'deg)', opacity: 1 }], { duration: 1500 + j * 53 % 1100, delay: 700 + j * 29 % 600, easing: 'cubic-bezier(.3,.2,.7,1)' });
      }
      if (navigator.vibrate) at(545, function () { try { navigator.vibrate(one ? [40, 60, 40] : 30); } catch (e) {} });
    };
    if (still) return fin();
    A(man, [{ transform: 'translateX(-190%)' }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.2,.9,.3,1)' }); hat.style.transform = 'scale(' + s0 + ')';
    P.forEach(function (p, n) {
      var D = 620 - n * 45;
      at(t, function () {
        var v = document.createElement('div'); v.className = 'gu-rv'; v.innerHTML = king(p.p, size(p.avg, i.top)); box.insertBefore(v, man);
        A(v, [{ transform: 'translateX(0)' }, { transform: 'translateX(-' + (box.clientWidth + 260) + 'px) rotate(-8deg)' }], { duration: D, easing: 'linear' }).onfinish = function () { v.remove(); };
        A(man, [{ transform: 'none' }, { transform: 'translateY(-7%) rotate(4deg)' }, { transform: 'none' }], { duration: D * .8 });
      });
      at(t + D * .55, function () {
        num.textContent = n === P.length - 1 ? m.r : Math.max(m.r, p.r - 1); ps.textContent = p.p + 'を抜いた！';
        A(num, [{ transform: 'scale(1.5)' }, { transform: 'scale(.94)', offset: .6 }, { transform: 'none' }], { duration: 240 });
        var a = s0 + step * n, z = s0 + step * (n + 1); A(hat, [{ transform: 'scale(' + a + ')' }, { transform: 'scale(' + (z + .13) + ')', offset: .5 }, { transform: 'scale(' + z + ')' }], { duration: 260 });
      });
      t += Math.max(260, 540 - n * 60);
    });
    for (var l = 0, N = Math.ceil(t / 420); l < 12; l++) { var x = document.createElement('i'); x.className = 'gu-ln'; x.style.top = 36 + l * 3.4 + '%'; x.style.width = 70 + l * 37 % 120 + 'px'; box.insertBefore(x, man); A(x, [{ transform: 'translateX(0)' }, { transform: 'translateX(-760px)' }], { duration: 420, delay: 300 + l * 83 % 400, iterations: N, easing: 'linear' }); }
    at(t + 330, fin);
  }

  /* 自習室に出す1行（県の順位と、次の県まで）。押すとランキングの都道府県へ */
  function card(c) {
    var i = info(c), m = i.m, k = K[i.me.pref]; if (!k || !m || !m.r || !i.top) return null; var f = rise(c);
    return { img: DIR + k[0] + '.webp', a: f ? esc(m.p) + 'が ' + f + '位 → ' + m.r + '位に上がった' : esc(m.p) + '・全国 ' + m.r + '位', b: f ? '抜いた瞬間を見る' : i.up ? 'あと約' + hm(need(i)) + 'で、' + esc(i.up.p) + 'を抜ける' : k[1] + 'が日本一の大きさ', up: !!f };
  }
  window.Gotochi = { view: view, after: after, card: card, king: king, K: K };
})();
