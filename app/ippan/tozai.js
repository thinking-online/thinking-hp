/*
 * 東西対決の絵（塾長 2026/12/22：東の王様と西の王様が、向かい合って対決しているのがひと目でわかるように）
 *   赤い王様（東日本）と青い王様（西日本）が、メーターの上で大きな鉛筆を交える。勝っている方が踏みこんで、相手を押す。
 * - 使う所：ランキングの「東西」（camp-shell.js）。Tozai.html(東の割合 0〜100) を、メーター（.w-tug-bar）のすぐ上に置く。
 * - 動きは、その画面を開いた時に1回（左右から踏みこむ → 鉛筆がカチン）。数字の読みなおしでは動かさない。その後 2回だけぐっと押し合って、交えた形で止まる。
 * - 動きを減らす設定では、交えた形のまま止まっている。
 * - 絵の元と作り方：docs/chara/tozai-red.png・tozai-blue.png、docs/OUSAMA_CHARA.md の N。
 */
(function () {
  'use strict';
  var E = '/app/img/21332d07c5.webp', W = '/app/img/aefb8e7712.webp';
  function html(eP) {
    var d = Math.abs(eP - 50) < .05 ? 0 : eP - 50, s = d ? (d > 0 ? 1 : -1) * Math.min(6, 2 + Math.abs(d) * .4) : 0;   // 押している幅（画面の 2〜6%）。小さな差でも、どちらが勝っているか見えるように
    return '<div class="tz' + (d > 0 ? ' e' : d < 0 ? ' w' : '') + (document.querySelector('.tz') ? '' : ' go') + '" style="--s:' + s.toFixed(2) + '%" role="img" aria-label="' + (d ? (d > 0 ? '東日本' : '西日本') + 'の王様が押しています' : '東日本と西日本の王様が、互角で押し合っています') + '">' +
      '<div class="tz-in"><i class="tz-k l"><img src="' + E + '" alt="" width="520" height="532"></i><i class="tz-k r"><img src="' + W + '" alt="" width="520" height="532"></i>' +
      '<svg class="tz-hit" viewBox="0 0 60 40" aria-hidden="true"><path d="M30 24V6M17 27 7 13M43 27 53 13"/></svg></div></div>';
  }
  window.Tozai = { html: html };
})();
