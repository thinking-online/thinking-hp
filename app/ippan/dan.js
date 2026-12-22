/*
 * 王冠の塔（個人のランキング。塾長 2026/12/22：王様の絵を活かして、個人のところも、見た時に「もう少しやろう」と思える物に）
 *   集めた王冠が増えるほど、王様の頭に王冠が積み上がる（1段目は王冠1個＝自習6分、15段目は1,600個）。順位の決め方は camp.mjs のまま。見せ方だけ。
 * - 都道府県は出さない（塾長 2026/12/21）。胸の文字は学年だけ。名物・東西の色は使わない
 * - 使う所：ランキングの「個人」（camp-shell.js）と、名前を押した時の詳細（camp-mission.js）。Dan.view(c, o) … 画面の中身、Dan.after(c, from, lv) … 順位が上がっていたら1回だけ演出、Dan.king(王冠の数, 学年) … 王様1人
 * - 演出：前に見た時の順位（端末の ip_dan）より上がっていたら、王冠が空から落ちて積まれ、順位が上がっていく。約3秒で止まる
 */
(function () {
  'use strict';
  var DIR = '/app/img/ken/', AT = [1, 10, 30, 60, 100, 150, 210, 280, 360, 450, 600, 800, 1000, 1300, 1600], ST = 80;   // AT … 何個で何段目か、ST … 1段の高さ（王様の幅を 888 とした時）
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
  function comma(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
  function short(p) { var a = Array.from(p || ''); return a.length > 6 ? a.slice(0, 5).join('') + '…' : a.join(''); }   // 表彰台の名前（長い時は5文字まで）
  function rm() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function dan(n) { var d = 0; while (d < AT.length && n >= AT[d]) d++; return d; }
  function hm(min) { min = Math.max(1, Math.ceil(min)); var h = Math.floor(min / 60), m = min % 60; return (h ? h + '時間' : '') + (m || !h ? m + '分' : ''); }

  /* 王様1人。d … 王冠の段（0 なら、まだ何ものっていない）。塔は、上へ行くほど少しゆれる */
  function svg(d, lv, cls) {
    var up = d ? 110 + (d - 1) * ST : 0, h = '';
    for (var i = 0; i < d; i++) {
      var x = 374 + Math.sin(i * 1.35) * Math.min(26, i * 5), y = -86 - i * ST, r = (Math.sin(i * 1.9 + .6) * Math.min(7, i * 1.3)).toFixed(1);
      h += '<g class="cr" transform="translate(' + x.toFixed(1) + ' ' + (y + 78) + ') rotate(' + r + ')"><image href="' + DIR + 'crown.webp" x="-134" y="-74" width="268" height="147"/></g>';
    }
    return '<svg class="gk dk ' + (cls || '') + '" viewBox="-68 ' + -up + ' 888 ' + (986 + up) + '" role="img" aria-label="王冠' + d + '段の王様"><image href="' + DIR + 'king.webp" x="-68" width="888" height="986"/>' +
      (lv ? '<text class="lv" x="364" y="808" text-anchor="middle">' + esc(lv) + '</text>' : '') + h + '</svg>';
  }
  function king(n, lv, cls) { return svg(dan(n), lv, cls); }
  function face() { return '<svg class="d-face" viewBox="-6 -120 760 760" aria-hidden="true"><image href="' + DIR + 'king.webp" x="-68" width="888" height="986"/><image href="' + DIR + 'crown.webp" x="240" y="-86" width="268" height="147"/></svg>'; }
  function strip(n) { for (var d = dan(n), h = '', i = 0; i < d; i++) h += '<img src="' + DIR + 'crown.webp" alt="" width="18" height="10">'; return '<span class="d-st" aria-label="王冠' + d + '段">' + h + '</span>'; }

  /* 自分・すぐ上の人・すぐ下の人 */
  function info(c) {
    var me = c.me, up = null, dn = null, seen = {};
    c.top.concat(c.near || []).forEach(function (r) {
      if (r.me || !r.crowns) return;
      if (r.crowns > me.crowns) { if (!up || r.crowns < up.crowns) up = r; } else if (!dn || r.crowns > dn.crowns) dn = r;
    });
    return { me: me, up: up, dn: dn, per: c.rules.minPerCrown };
  }
  function next(n) { var d = dan(n); return d < AT.length ? AT[d] - n : 0; }
  /* 次の人を抜くまでの、自習の分。いまの途中の分（6分に足りない分）は引く */
  function need(i) { return (i.up.crowns - i.me.crowns + 1) * i.per - i.me.total % i.per; }

  function view(c, o) {
    var i = info(c), me = i.me, lv = o.lv(me.lv), n = me.crowns, d = dan(n), h = '', r = n ? i.up || i.dn : null, left = next(n);
    h += '<div class="g-race d-race' + (r ? '' : ' solo') + '"><div class="m">' + king(n, lv, 'mine') + '</div>' + (r ? '<div class="o"' + (r.k ? ' data-cmp="' + r.k + '" role="button" tabindex="0"' : '') + '>' + king(r.crowns, o.lv(r.lv)) + '</div>' : '') + '</div>';
    if (!n) h += '<p class="g-goal">最初の<b> ' + i.per + '分</b>で、<br><b>1つ目の王冠</b>がのります</p><p class="g-mine">自習した分だけ、王冠が頭に積み上がっていきます</p>';
    else {
      h += '<div class="g-two' + (r ? '' : ' solo') + '"><div class="m"><p><i>' + comma(me.rank) + '位</i>あなた</p><small>王冠 <b>' + comma(n) + '</b>個・<b>' + d + '</b>段</small></div>' + (r ? '<div class="o"><p><i>' + comma(r.r) + '位</i><span class="d-nm">' + esc(r.pen) + '</span></p><small>王冠 <b>' + comma(r.crowns) + '</b>個</small></div>' : '') + '</div>' +
        (i.up ? '<p class="g-goal">あと 自習<b> ' + hm(need(i)) + '</b>で、<br><span class="d-ov">' + esc(i.up.pen) + '</span>を抜けます</p>' : '<p class="g-goal"><b>全国1位</b>の高さです</p>') +
        (left ? '<p class="g-mine">王冠あと<b> ' + comma(left) + '個</b>で、' + (d + 1) + '段目がのります</p>' : '<p class="g-mine">いちばん上の<b> 15段</b>まで積みました</p>');
    }
    var top = c.top.filter(function (x) { return x.crowns > 0; }), at = function (x) { return x.k ? ' data-cmp="' + x.k + '" role="button" tabindex="0"' : ''; };
    if (!top.length) return h + '<p class="c-empty">まだだれも記録がありません。<br>最初に自習室に入った人が、1位です</p>';
    var cell = function (x, p) { return x ? '<div class="p' + p + (x.me ? ' me' : '') + '"' + at(x) + '>' + king(x.crowns, o.lv(x.lv)) + '<div class="st"><b><i>' + x.r + '位</i></b><span class="d-nm" title="' + esc(x.pen) + '">' + esc(short(x.pen)) + '</span><small>' + o.crown + comma(x.crowns) + '</small></div></div>' : '<div></div>'; };
    h += '<h4 class="g-h">いまの表彰台</h4><div class="g-pod d-pod">' + cell(top[1], 2) + cell(top[0], 1) + cell(top[2], 3) + '</div>';
    var row = function (x) { return '<li class="' + (x.me ? 'me' : '') + (x.crowns ? '' : ' off') + '"' + at(x) + '><i>' + (x.r ? comma(x.r) : '-') + '</i>' + face() + '<span class="d-w"><b>' + esc(x.pen) + '</b><span><small>' + o.lv(x.lv) + '</small>' + strip(x.crowns) + '</span></span><span class="v">' + comma(x.crowns) + '<small>個</small></span></li>'; };
    var L = top.slice(3).map(row).join('');
    if (c.near && c.near.length) L += '<li class="gap">・・・</li>' + c.near.map(row).join('');
    else if (!n) L += '<li class="gap">・・・</li>' + row({ me: true, pen: me.pen, lv: me.lv, crowns: 0 });
    return h + (L ? '<ol class="c-rk d-rk">' + L + '</ol>' : '') + '<p class="c-rk-k">名前を押すと、くわしく見られます ・ 全国 ' + comma(c.n) + '人</p>';
  }

  /* 詳細（名前を押した時）のいちばん上 */
  function card(p, lv, crown) {
    var d = dan(p.crowns), l = next(p.crowns);
    return '<div class="cm-pc d-card"><div class="k1">' + king(p.crowns, lv) + '</div><div class="k2"><span class="rk">' + (p.r ? '全国 <strong>' + comma(p.r) + '</strong>位' : 'まだ記録がありません') + '</span><span class="nm">' + esc(p.pen) + '</span><b>' + comma(p.crowns) + '<small>個の王冠</small></b>' +
      '<span class="sub">' + (d ? '<em>' + d + '段</em>' : '') + (l ? 'あと' + comma(l) + '個で' + (d + 1) + '段' : 'いちばん上') + '</span><span class="sub2">自習 ' + comma(p.study) + '個・ミッション ' + comma(p.bonus) + '個</span></div></div>';
  }

  /* ---------- 順位が上がった時 ---------- */
  function seen(v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('ip_dan') || 'null'); localStorage.setItem('ip_dan', JSON.stringify(v)); } catch (e) { return null; } }
  function after(c, from, lv) {
    var me = c.me, s = from ? { r: from, c: Math.max(0, me.crowns - 24) } : seen();
    if (!me.crowns || !me.rank) return; if (!from) seen({ r: me.rank, c: me.crowns, at: c.start });
    if (s && (from || s.at === c.start) && s.r > me.rank && me.crowns > s.c) play(c, s, lv);
  }
  function A(e, k, o) { o.fill = 'both'; if (!o.easing) o.easing = 'ease-out'; return e.animate(k, o); }
  function play(c, s, lv) {
    if (document.querySelector('.gu')) return;
    var i = info(c), me = c.me, d = dan(me.crowns), d0 = dan(s.c), one = me.rank === 1, still = rm() || !document.body.animate, el = document.createElement('div');
    el.className = 'gu du'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '全国 ' + s.r + '位から ' + me.rank + '位に上がりました');
    var up = 110 + (d - 1) * ST, W = 'min(210px, calc(46vh * ' + (888 / (986 + up)).toFixed(4) + '))';
    el.innerHTML = '<div class="gu-in"><div class="gu-gold"></div><div class="gu-gr"></div><div class="du-t"><span>全国</span><b>' + comma(s.r) + '</b><span>位</span></div><p class="du-n">' + comma(s.r - me.rank) + '人 ぬいた！</p>' +
      '<div class="gu-me du-k" style="width:' + W + ';margin-left:calc(' + W + ' / -2)">' + svg(d, lv ? lv(me.lv) : '', '') + '</div>' +
      '<div class="gu-tx"><p>王冠が ' + comma(me.crowns - s.c) + '個 ふえました</p><small>' + (d > d0 ? d0 + '段 → ' + d + '段に' : 'いま ' + d + '段・あと' + comma(next(me.crowns)) + '個で' + (d + 1) + '段') + '</small></div><button class="gu-go" type="button">' + (one ? 'この1位を守る' : '次の人も抜く') + '</button></div>';
    document.body.appendChild(el); var ov = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    var q = function (x) { return el.querySelector(x); }, T = [], num = q('.du-t b'), box = q('.gu-in'), man = q('.du-k'), cr = el.querySelectorAll('.cr'), F = Math.min(d0, d - 1);
    var at = function (ms, f) { T.push(setTimeout(f, ms)); };
    var close = function () { T.forEach(clearTimeout); el.remove(); document.documentElement.style.overflow = ov; document.removeEventListener('keydown', key); }, key = function (e) { if (e.key === 'Escape') close(); };
    q('.gu-go').onclick = close; document.addEventListener('keydown', key); q('.gu-go').focus({ preventScroll: true });
    if (still) { num.textContent = comma(me.rank); if (one) q('.gu-gold').style.transform = 'none'; el.classList.toggle('gold', one); el.classList.toggle('one', one); q('.du-n').style.opacity = q('.gu-tx').style.opacity = 1; return; }
    // 新しい王冠を、上から1つずつ落とす。多い時は最後の8つだけ（前の段は、はじめからのっている）
    F = Math.max(F, d - 8); var n = d - F, t = 520, H = 1500;
    [].forEach.call(cr, function (g, k) {
      if (k < F) return; var im = g.firstChild; im.style.opacity = 0;
      at(t, function () {
        A(im, [{ transform: 'translateY(-' + H + 'px)', opacity: 1, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'translateY(16px)', opacity: 1, offset: .74 }, { transform: 'translateY(-9px)', opacity: 1, offset: .87 }, { transform: 'none', opacity: 1 }], { duration: 430 });
        A(man, [{ transform: 'none', offset: .7 }, { transform: 'scale(1.045, .955)', offset: .78 }, { transform: 'none' }], { duration: 430 });
        at(318, function () { var m = Math.round(s.r + (me.rank - s.r) * (k - F + 1) / n); num.textContent = comma(m); A(num, [{ transform: 'scale(1.32)' }, { transform: 'none' }], { duration: 220 }); });
      });
      t += n > 4 ? 210 : 300;
    });
    at(t + 330, function () {
      num.textContent = comma(me.rank); if (one) { el.classList.add('one'); A(q('.gu-gold'), [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 520 }); at(500, function () { el.classList.add('gold'); }); }
      A(man, [{ transform: 'none' }, { transform: 'translateY(-12%)' }, { transform: 'scale(1.06, .93)' }, { transform: 'none' }], { duration: 560 });
      A(q('.du-n'), [{ opacity: 0, transform: 'scale(1.7)' }, { opacity: 1, transform: 'scale(.95)', offset: .6 }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 120 });
      A(q('.gu-tx'), [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: 420 });
      for (var j = 0, C = ['var(--on-brand)', 'var(--yellow)', 'var(--on-brand2)']; j < (one ? 42 : 24); j++) {
        var f = document.createElement('i'); f.className = 'gu-cf'; f.style.left = j * 61 % 100 + '%'; f.style.background = C[j % 3]; box.appendChild(f);
        A(f, [{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (j * 37 % 80 - 40) + 'px, 112vh) rotate(' + j * 97 % 900 + 'deg)', opacity: 1 }], { duration: 1500 + j * 53 % 1000, delay: 160 + j * 29 % 500, easing: 'cubic-bezier(.3,.2,.7,1)' });
      }
      if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
    });
  }
  window.Dan = { view: view, after: after, king: king, card: card, face: face, dan: dan };
})();
