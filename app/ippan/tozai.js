/*
 * 東西対決の絵（塾長 2026/12/22：東の王様と西の王様が、向かい合って対決しているのがひと目でわかるように）
 *   左に青い王様（西日本）・右に赤い王様（東日本）。地図と同じ向き。2人が、メーターの上で大きな鉛筆を交える。勝っている方が踏みこんで、相手を押す。
 * - 使う所：ランキングの「東西」（camp-shell.js）と、冬イベの紹介の「東西対決」（index.html の drawWin）。Tozai.html(東の割合 0〜100) を、メーター（.w-tug-bar）のすぐ上に置く。
 * - 動きは、その画面を開いた時に1回（左右から踏みこむ → 鉛筆がカチン）。数字の読みなおしでは動かさない。その後 2回だけぐっと押し合って、交えた形で止まる。
 * - 動きを減らす設定では、交えた形のまま止まっている。
 * - 絵の元と作り方：docs/chara/tozai-red.png・tozai-blue.png、docs/OUSAMA_CHARA.md の N。
 */
(function () {
  'use strict';
  var E = '/app/img/e195ec4421.webp', W = '/app/img/e5058b3ebd.webp';
  function at(eP) {
    var d = Math.abs(eP - 50) < .05 ? 0 : eP - 50;
    return { c: d > 0 ? ' e' : d < 0 ? ' w' : '',
      s: (d ? (d > 0 ? -1 : 1) * Math.min(6, 2 + Math.abs(d) * .4) : 0).toFixed(2) + '%',   // 押している幅（画面の 2〜6%）。小さな差でも、どちらが勝っているか見えるように
      t: d ? (d > 0 ? '東日本' : '西日本') + 'の王様が押しています' : '西日本と東日本の王様が、互角で押し合っています' };
  }
  function html(eP, wait) {   // wait … 下の方に置く時。見える所まで来たら動く（Tozai.watch を呼ぶ）
    var x = at(eP);
    return '<div class="tz' + x.c + (wait || document.querySelector('.ip-scr.on .tz') ? '' : ' go') + '" style="--s:' + x.s + '" role="img" aria-label="' + x.t + '">' +
      '<div class="tz-in"><i class="tz-k l"><img src="' + W + '" alt="" width="520" height="532"></i><i class="tz-k r"><img src="' + E + '" alt="" width="520" height="532"></i>' +
      '<svg class="tz-hit" viewBox="0 0 60 40" aria-hidden="true"><path d="M30 24V6M17 27 7 13M43 27 53 13"/></svg></div></div>';
  }
  function set(el, eP) { if (!el) return; var x = at(eP), go = el.classList.contains('go'); el.className = 'tz' + x.c + (go ? ' go' : ''); el.style.setProperty('--s', x.s); el.setAttribute('aria-label', x.t); }   // 数字が変わった時（動きはやり直さない）
  function watch(el) {
    if (!el || !window.IntersectionObserver) return;
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); el.classList.add('go'); } }, { threshold: .6 }); io.observe(el);
  }
  window.Tozai = { html: html, set: set, watch: watch };
})();
