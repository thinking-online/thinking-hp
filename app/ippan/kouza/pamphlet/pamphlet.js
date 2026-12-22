/*
 * 電子パンフレット「家勉部 講座案内」（塾長 2026/12/22：大手塾を超える出来で、保護者の方も納得できる物を）
 * - 単元・問題の数・値段は /app/ippan/kouza.js から出す（ここに数字を書かない）。入試の1問の図は kouza-lp.js の B
 * - 中身を変えたら PDF も作り直す：node scripts/pamphlet.mjs（できた PDF も一緒にコミットする）
 * - 書くのは、講座に本当にある物だけ。合格実績・点数の約束・大きな値段は書かない
 */
(function () {
  'use strict';
  var QR = '<svg viewBox="0 0 33 33" role="img" aria-label="講座のページのQRコード" shape-rendering="crispEdges"><path d="M0 0h1v1h-1zM1 0h1v1h-1zM2 0h1v1h-1zM3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM8 0h1v1h-1zM10 0h1v1h-1zM11 0h1v1h-1zM13 0h1v1h-1zM14 0h1v1h-1zM16 0h1v1h-1zM17 0h1v1h-1zM18 0h1v1h-1zM19 0h1v1h-1zM20 0h1v1h-1zM23 0h1v1h-1zM26 0h1v1h-1zM27 0h1v1h-1zM28 0h1v1h-1zM29 0h1v1h-1zM30 0h1v1h-1zM31 0h1v1h-1zM32 0h1v1h-1zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h1v1h-1zM13 1h1v1h-1zM16 1h1v1h-1zM18 1h1v1h-1zM21 1h1v1h-1zM22 1h1v1h-1zM23 1h1v1h-1zM24 1h1v1h-1zM26 1h1v1h-1zM32 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM6 2h1v1h-1zM10 2h1v1h-1zM11 2h1v1h-1zM16 2h1v1h-1zM17 2h1v1h-1zM19 2h1v1h-1zM21 2h1v1h-1zM22 2h1v1h-1zM23 2h1v1h-1zM26 2h1v1h-1zM28 2h1v1h-1zM29 2h1v1h-1zM30 2h1v1h-1zM32 2h1v1h-1zM0 3h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM6 3h1v1h-1zM8 3h1v1h-1zM9 3h1v1h-1zM10 3h1v1h-1zM11 3h1v1h-1zM12 3h1v1h-1zM14 3h1v1h-1zM15 3h1v1h-1zM16 3h1v1h-1zM19 3h1v1h-1zM20 3h1v1h-1zM21 3h1v1h-1zM22 3h1v1h-1zM23 3h1v1h-1zM24 3h1v1h-1zM26 3h1v1h-1zM28 3h1v1h-1zM29 3h1v1h-1zM30 3h1v1h-1zM32 3h1v1h-1zM0 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM6 4h1v1h-1zM9 4h1v1h-1zM10 4h1v1h-1zM11 4h1v1h-1zM12 4h1v1h-1zM14 4h1v1h-1zM20 4h1v1h-1zM21 4h1v1h-1zM23 4h1v1h-1zM26 4h1v1h-1zM28 4h1v1h-1zM29 4h1v1h-1zM30 4h1v1h-1zM32 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM11 5h1v1h-1zM12 5h1v1h-1zM13 5h1v1h-1zM17 5h1v1h-1zM18 5h1v1h-1zM19 5h1v1h-1zM20 5h1v1h-1zM22 5h1v1h-1zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM24 6h1v1h-1zM26 6h1v1h-1zM27 6h1v1h-1zM28 6h1v1h-1zM29 6h1v1h-1zM30 6h1v1h-1zM31 6h1v1h-1zM32 6h1v1h-1zM8 7h1v1h-1zM10 7h1v1h-1zM11 7h1v1h-1zM14 7h1v1h-1zM17 7h1v1h-1zM20 7h1v1h-1zM22 7h1v1h-1zM24 7h1v1h-1zM0 8h1v1h-1zM2 8h1v1h-1zM3 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM17 8h1v1h-1zM18 8h1v1h-1zM19 8h1v1h-1zM21 8h1v1h-1zM23 8h1v1h-1zM26 8h1v1h-1zM29 8h1v1h-1zM31 8h1v1h-1zM32 8h1v1h-1zM1 9h1v1h-1zM2 9h1v1h-1zM3 9h1v1h-1zM4 9h1v1h-1zM5 9h1v1h-1zM10 9h1v1h-1zM14 9h1v1h-1zM16 9h1v1h-1zM18 9h1v1h-1zM19 9h1v1h-1zM20 9h1v1h-1zM21 9h1v1h-1zM23 9h1v1h-1zM26 9h1v1h-1zM27 9h1v1h-1zM29 9h1v1h-1zM30 9h1v1h-1zM31 9h1v1h-1zM32 9h1v1h-1zM1 10h1v1h-1zM4 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1zM10 10h1v1h-1zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM17 10h1v1h-1zM20 10h1v1h-1zM23 10h1v1h-1zM27 10h1v1h-1zM28 10h1v1h-1zM29 10h1v1h-1zM31 10h1v1h-1zM32 10h1v1h-1zM0 11h1v1h-1zM2 11h1v1h-1zM5 11h1v1h-1zM8 11h1v1h-1zM13 11h1v1h-1zM14 11h1v1h-1zM15 11h1v1h-1zM18 11h1v1h-1zM19 11h1v1h-1zM20 11h1v1h-1zM23 11h1v1h-1zM24 11h1v1h-1zM26 11h1v1h-1zM27 11h1v1h-1zM29 11h1v1h-1zM0 12h1v1h-1zM5 12h1v1h-1zM6 12h1v1h-1zM18 12h1v1h-1zM19 12h1v1h-1zM21 12h1v1h-1zM23 12h1v1h-1zM24 12h1v1h-1zM25 12h1v1h-1zM27 12h1v1h-1zM28 12h1v1h-1zM29 12h1v1h-1zM32 12h1v1h-1zM3 13h1v1h-1zM4 13h1v1h-1zM5 13h1v1h-1zM8 13h1v1h-1zM9 13h1v1h-1zM13 13h1v1h-1zM16 13h1v1h-1zM17 13h1v1h-1zM18 13h1v1h-1zM21 13h1v1h-1zM22 13h1v1h-1zM27 13h1v1h-1zM29 13h1v1h-1zM31 13h1v1h-1zM2 14h1v1h-1zM3 14h1v1h-1zM6 14h1v1h-1zM7 14h1v1h-1zM8 14h1v1h-1zM9 14h1v1h-1zM15 14h1v1h-1zM16 14h1v1h-1zM18 14h1v1h-1zM21 14h1v1h-1zM24 14h1v1h-1zM26 14h1v1h-1zM27 14h1v1h-1zM0 15h1v1h-1zM1 15h1v1h-1zM4 15h1v1h-1zM9 15h1v1h-1zM10 15h1v1h-1zM11 15h1v1h-1zM13 15h1v1h-1zM14 15h1v1h-1zM16 15h1v1h-1zM19 15h1v1h-1zM20 15h1v1h-1zM21 15h1v1h-1zM24 15h1v1h-1zM25 15h1v1h-1zM26 15h1v1h-1zM28 15h1v1h-1zM29 15h1v1h-1zM30 15h1v1h-1zM1 16h1v1h-1zM3 16h1v1h-1zM5 16h1v1h-1zM6 16h1v1h-1zM12 16h1v1h-1zM14 16h1v1h-1zM15 16h1v1h-1zM19 16h1v1h-1zM20 16h1v1h-1zM21 16h1v1h-1zM22 16h1v1h-1zM23 16h1v1h-1zM25 16h1v1h-1zM26 16h1v1h-1zM28 16h1v1h-1zM30 16h1v1h-1zM0 17h1v1h-1zM7 17h1v1h-1zM8 17h1v1h-1zM9 17h1v1h-1zM10 17h1v1h-1zM11 17h1v1h-1zM12 17h1v1h-1zM13 17h1v1h-1zM14 17h1v1h-1zM15 17h1v1h-1zM16 17h1v1h-1zM17 17h1v1h-1zM20 17h1v1h-1zM21 17h1v1h-1zM22 17h1v1h-1zM23 17h1v1h-1zM24 17h1v1h-1zM26 17h1v1h-1zM28 17h1v1h-1zM29 17h1v1h-1zM31 17h1v1h-1zM32 17h1v1h-1zM0 18h1v1h-1zM2 18h1v1h-1zM5 18h1v1h-1zM6 18h1v1h-1zM8 18h1v1h-1zM10 18h1v1h-1zM11 18h1v1h-1zM12 18h1v1h-1zM13 18h1v1h-1zM15 18h1v1h-1zM16 18h1v1h-1zM17 18h1v1h-1zM22 18h1v1h-1zM25 18h1v1h-1zM26 18h1v1h-1zM27 18h1v1h-1zM28 18h1v1h-1zM30 18h1v1h-1zM31 18h1v1h-1zM0 19h1v1h-1zM1 19h1v1h-1zM2 19h1v1h-1zM3 19h1v1h-1zM9 19h1v1h-1zM10 19h1v1h-1zM11 19h1v1h-1zM14 19h1v1h-1zM16 19h1v1h-1zM19 19h1v1h-1zM21 19h1v1h-1zM23 19h1v1h-1zM25 19h1v1h-1zM28 19h1v1h-1zM31 19h1v1h-1zM1 20h1v1h-1zM2 20h1v1h-1zM3 20h1v1h-1zM4 20h1v1h-1zM5 20h1v1h-1zM6 20h1v1h-1zM7 20h1v1h-1zM8 20h1v1h-1zM10 20h1v1h-1zM11 20h1v1h-1zM12 20h1v1h-1zM15 20h1v1h-1zM18 20h1v1h-1zM20 20h1v1h-1zM23 20h1v1h-1zM29 20h1v1h-1zM30 20h1v1h-1zM32 20h1v1h-1zM0 21h1v1h-1zM2 21h1v1h-1zM3 21h1v1h-1zM4 21h1v1h-1zM7 21h1v1h-1zM8 21h1v1h-1zM9 21h1v1h-1zM13 21h1v1h-1zM14 21h1v1h-1zM15 21h1v1h-1zM17 21h1v1h-1zM18 21h1v1h-1zM21 21h1v1h-1zM23 21h1v1h-1zM25 21h1v1h-1zM26 21h1v1h-1zM27 21h1v1h-1zM30 21h1v1h-1zM32 21h1v1h-1zM3 22h1v1h-1zM4 22h1v1h-1zM6 22h1v1h-1zM7 22h1v1h-1zM8 22h1v1h-1zM10 22h1v1h-1zM12 22h1v1h-1zM13 22h1v1h-1zM16 22h1v1h-1zM18 22h1v1h-1zM21 22h1v1h-1zM22 22h1v1h-1zM23 22h1v1h-1zM25 22h1v1h-1zM26 22h1v1h-1zM28 22h1v1h-1zM29 22h1v1h-1zM31 22h1v1h-1zM32 22h1v1h-1zM1 23h1v1h-1zM4 23h1v1h-1zM5 23h1v1h-1zM8 23h1v1h-1zM10 23h1v1h-1zM12 23h1v1h-1zM14 23h1v1h-1zM16 23h1v1h-1zM19 23h1v1h-1zM23 23h1v1h-1zM25 23h1v1h-1zM27 23h1v1h-1zM29 23h1v1h-1zM31 23h1v1h-1zM0 24h1v1h-1zM2 24h1v1h-1zM4 24h1v1h-1zM5 24h1v1h-1zM6 24h1v1h-1zM8 24h1v1h-1zM9 24h1v1h-1zM12 24h1v1h-1zM13 24h1v1h-1zM14 24h1v1h-1zM15 24h1v1h-1zM17 24h1v1h-1zM23 24h1v1h-1zM24 24h1v1h-1zM25 24h1v1h-1zM26 24h1v1h-1zM27 24h1v1h-1zM28 24h1v1h-1zM31 24h1v1h-1zM32 24h1v1h-1zM8 25h1v1h-1zM9 25h1v1h-1zM12 25h1v1h-1zM13 25h1v1h-1zM15 25h1v1h-1zM16 25h1v1h-1zM17 25h1v1h-1zM19 25h1v1h-1zM23 25h1v1h-1zM24 25h1v1h-1zM28 25h1v1h-1zM29 25h1v1h-1zM0 26h1v1h-1zM1 26h1v1h-1zM2 26h1v1h-1zM3 26h1v1h-1zM4 26h1v1h-1zM5 26h1v1h-1zM6 26h1v1h-1zM8 26h1v1h-1zM13 26h1v1h-1zM14 26h1v1h-1zM19 26h1v1h-1zM20 26h1v1h-1zM22 26h1v1h-1zM23 26h1v1h-1zM24 26h1v1h-1zM26 26h1v1h-1zM28 26h1v1h-1zM31 26h1v1h-1zM0 27h1v1h-1zM6 27h1v1h-1zM8 27h1v1h-1zM9 27h1v1h-1zM12 27h1v1h-1zM14 27h1v1h-1zM16 27h1v1h-1zM19 27h1v1h-1zM20 27h1v1h-1zM21 27h1v1h-1zM22 27h1v1h-1zM23 27h1v1h-1zM24 27h1v1h-1zM28 27h1v1h-1zM29 27h1v1h-1zM30 27h1v1h-1zM0 28h1v1h-1zM2 28h1v1h-1zM3 28h1v1h-1zM4 28h1v1h-1zM6 28h1v1h-1zM9 28h1v1h-1zM10 28h1v1h-1zM11 28h1v1h-1zM14 28h1v1h-1zM15 28h1v1h-1zM17 28h1v1h-1zM19 28h1v1h-1zM20 28h1v1h-1zM23 28h1v1h-1zM24 28h1v1h-1zM25 28h1v1h-1zM26 28h1v1h-1zM27 28h1v1h-1zM28 28h1v1h-1zM30 28h1v1h-1zM32 28h1v1h-1zM0 29h1v1h-1zM2 29h1v1h-1zM3 29h1v1h-1zM4 29h1v1h-1zM6 29h1v1h-1zM8 29h1v1h-1zM9 29h1v1h-1zM12 29h1v1h-1zM14 29h1v1h-1zM18 29h1v1h-1zM19 29h1v1h-1zM20 29h1v1h-1zM21 29h1v1h-1zM27 29h1v1h-1zM31 29h1v1h-1zM32 29h1v1h-1zM0 30h1v1h-1zM2 30h1v1h-1zM3 30h1v1h-1zM4 30h1v1h-1zM6 30h1v1h-1zM8 30h1v1h-1zM12 30h1v1h-1zM17 30h1v1h-1zM18 30h1v1h-1zM19 30h1v1h-1zM21 30h1v1h-1zM22 30h1v1h-1zM26 30h1v1h-1zM27 30h1v1h-1zM29 30h1v1h-1zM30 30h1v1h-1zM0 31h1v1h-1zM6 31h1v1h-1zM10 31h1v1h-1zM12 31h1v1h-1zM13 31h1v1h-1zM15 31h1v1h-1zM16 31h1v1h-1zM17 31h1v1h-1zM18 31h1v1h-1zM19 31h1v1h-1zM22 31h1v1h-1zM24 31h1v1h-1zM25 31h1v1h-1zM26 31h1v1h-1zM27 31h1v1h-1zM28 31h1v1h-1zM32 31h1v1h-1zM0 32h1v1h-1zM1 32h1v1h-1zM2 32h1v1h-1zM3 32h1v1h-1zM4 32h1v1h-1zM5 32h1v1h-1zM6 32h1v1h-1zM8 32h1v1h-1zM11 32h1v1h-1zM12 32h1v1h-1zM13 32h1v1h-1zM15 32h1v1h-1zM16 32h1v1h-1zM17 32h1v1h-1zM18 32h1v1h-1zM21 32h1v1h-1zM23 32h1v1h-1zM28 32h1v1h-1zM30 32h1v1h-1z" fill="currentColor"/></svg>';   // https://thinking-online.com/app/ippan/kouza/
  var K = window.Kouza, S = '/app/ippan/kouza/shots/', I = '/app/img/', no = 0;
  function all(id) { var c = K.find(id); return c.subs ? c.subs.map(function (x) { return K.find(x.id); }) : [c]; }
  function un(c) { return c.units.reduce(function (n, g) { return n + g[1].length; }, 0); }
  function qn(c) { return c.units.reduce(function (n, g) { return g[1].reduce(function (m, u) { return m + u[1]; }, n); }, 0); }
  function days(c) { return c.group === 'chugaku' ? 15 : Math.ceil(qn(c) / 10); }
  function yen(n) { return n.toLocaleString('ja-JP'); }
  function h2(a) { return '<h2>' + a.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</h2>'; }
  function pg(cls, html, id) { no++; return '<section class="pg ' + cls + '" id="p' + no + '">' + html + (/p-hyo|p-ura/.test(cls) ? '' : '<div class="nb"><span>家勉部　講座案内</span><b>' + no + '</b></div>') + '</section>'; }
  function shot(n, h, marks) { return '<div class="f"><span' + (h ? ' style="height:calc(var(--u) * ' + h + ')"' : '') + '><img src="' + S + n + '.webp" width="600" height="1298" alt="講座の画面"></span>' + marks.map(function (y, i) { return '<i class="n" style="top:calc(var(--u) * ' + y + ')">' + (i + 1) + '</i>'; }).join('') + '</div>'; }
  function notes(L) { return '<ol>' + L.map(function (x, i) { return '<li><i class="n">' + (i + 1) + '</i><div><h3>' + x[0] + '</h3><p>' + x[1] + '</p></div></li>'; }).join('') + '</ol>'; }

  /* 二次関数の小さなグラフ：y = (x−a)² + b を、範囲 0〜2 を光らせて */
  function gr(L, mark) {
    function X(x) { return 62 + x * 34; } function Y(y) { return 92 - y * 20; }
    var h = '<svg viewBox="0 0 190 128" aria-hidden="true">' + (mark ? '<path class="hd" d="M' + X(0) + ' 112H' + X(2) + '"/>' : '') + '<path class="ax" d="M8 112H184M' + X(0) + ' 8V122"/>';
    L.forEach(function (c) { var d = '', i, x, y, on = false; for (i = 0; i <= 80; i++) { x = -1.5 + i * 5 / 80; y = Y((x - c.a) * (x - c.a) + c.b); if (y < 8 || x > 3.5) { on = false; continue; } d += (on ? 'L' : 'M') + X(x).toFixed(1) + ' ' + y.toFixed(1); on = true; } h += '<path class="' + (c.us ? 'us' : 'mn') + '" d="' + d + '"/>'; if (c.p != null) h += '<circle class="pt" cx="' + X(c.p) + '" cy="' + Y((c.p - c.a) * (c.p - c.a) + c.b) + '" r="5.5"/>'; });
    return h + (mark ? '<text x="' + X(0) + '" y="126" text-anchor="middle">0</text><text x="' + X(2) + '" y="126" text-anchor="middle">2</text>' : '') + '</svg>';
  }

  function hi() {   // 13日の進み方（数学1A。単元と問題の数から計算）
    var c = K.find('sugaku1a'), d = days(c), at = 0, U = [];
    c.units.forEach(function (g) { g[1].forEach(function (u) { U.push([u[0], Math.floor(at / 10) + 1, Math.ceil((at + u[1]) / 10)]); at += u[1]; }); });
    var h = '<table><thead><tr><th>単元</th>', k; for (k = 1; k <= d; k++) h += '<th>' + k + '</th>';
    h += '</tr></thead><tbody>' + U.map(function (u) { var r = '<tr><th>' + u[0].replace('（三角比）', '') + '</th>'; for (k = 1; k <= d; k++) r += k >= u[1] && k <= u[2] ? '<td class="' + (k === u[1] ? 's ' : '') + (k === u[2] ? 'e' : '') + '"><i></i></td>' : '<td></td>'; return r + '</tr>'; }).join('');
    h += '<tr><th>今日の復習</th>'; for (k = 1; k <= d; k++) h += k >= 4 ? '<td class="v ' + (k === 4 ? 's ' : '') + (k === d ? 'e' : '') + '"><i></i></td>' : '<td></td>';
    return h + '</tr></tbody></table>';
  }
  function ichiran() {
    var R = [['数学', all('sugaku')], ['理科', all('rika')], ['古典', all('kobun')], ['社会', all('shakai')], ['中学生', all('chugaku')]], u = 0, q = 0, n = 0;
    var t = R.map(function (g) { return g[1].map(function (c, i) { u += un(c); q += qn(c); n++; return '<tr>' + (i ? '' : '<td class="g l" rowspan="' + g[1].length + '">' + g[0] + '</td>') + '<td class="l">' + c.name.replace('講座', '') + (c.words ? '（＋古文単語' + c.words + '語）' : '') + '</td><td><b>' + un(c) + '</b> 単元</td><td><b>' + qn(c) + '</b> 問</td><td><b>' + days(c) + '</b> 日</td></tr>'; }).join(''); }).join('');
    return { n: n, u: u, q: q, t: '<table><thead><tr><th class="l">教科</th><th class="l">講座</th><th>範囲</th><th>問題と解説</th><th>進む目安</th></tr></thead><tbody>' + t + '</tbody></table>' };
  }
  function kyoka(id, art, high, name, head, lead, ok, base, ex) {
    var b = KouzaLP.B[base];
    return pg('p-kyo', '<div class="art" style="--art:calc(var(--u) * ' + high + ')"><img src="' + I + art + '" alt=""><p>' + name + '</p></div>' + h2(head) + '<p class="lead">' + lead + '</p><div class="two"><div class="ok"><h3>できるようになること</h3><ul>' + ok.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>' +
      '<div class="bk"><h3>基礎が、こう組み合わさる</h3><p class="q">' + b[0] + '</p><ul>' + b.slice(1).map(function (x, i) { return '<li><i>' + (i + 1) + '</i><span>' + x[0] + '</span></li>'; }).join('') + '</ul></div></div>' +
      '<div class="li">' + (ex || '') + all(id).map(function (c) { return '<div><b>' + c.name.replace('講座', '') + '</b><small>' + un(c) + '単元・' + qn(c) + '問</small><p>' + (id === 'sugaku' || id === 'kobun' ? c.units.map(function (g) { return g[1].map(function (u) { return u[0].replace(/（.*?）/, ''); }).join('・'); }).join('・') : id === 'chugaku' ? c.units.reduce(function (a, g) { return a.concat(g[1]); }, []).filter(function (u, i) { return i % 11 === 1; }).map(function (u) { return u[0].replace(/^.*?：/, '').replace(/（.*?）/, ''); }).join('・') + ' など' : c.units.map(function (g) { return g[0]; }).join('・')) + '</p></div>'; }).join('') + '</div>');
  }

  var T = ichiran(), p1 = K.find('sugaku1a').price, set = K.find('chuset').price;
  var h = pg('p-hyo', '<img class="e" src="' + I + 'eb2480a91a.webp" alt=""><div class="lg"><img src="' + I + '854d3e1439.webp" alt="家勉部"></div><h1><span>基礎を、</span><span>やり切る。</span></h1><div class="b"><p>わかったつもりを、自分で解けるに変える<br>単元ごとの、1問ずつの講座です。</p><p class="t">講座案内<span>2026 – 2027</span></p></div>');

  h += pg('p-haji', h2(['むずかしい問題で', '手が止まる理由は、', 'むずかしさだけではありません。']) + '<div class="tx"><p>模試で手が止まる。解説を読むと、なるほどと思う。でも、次にまた止まる。</p><p>その時に足りないのは、特別な解き方ではなく、もっと手前の「1つ1つは習ったはずのこと」であることが、よくあります。</p><p>家勉部の講座は、その手前だけを集めました。やさしい1歩目から始めて、理由を確かめ、×だった問題をもう一度解く。それを、全部○になるまで続けます。</p></div>' +
    '<ul class="mk">' + [['入試の1問を、分けてみる', 3], ['1問の中で、起きること', 4], ['忘れる前に、もう一度', 6], ['毎日の進み方', 7], ['講座の一覧', 8], ['教科ごとのご案内', 9], ['保護者の方へ', 14], ['お申込みの前に', 15]].map(function (x) { return '<li><a href="#p' + x[1] + '">' + x[0] + '<b>' + x[1] + '</b></a></li>'; }).join('') + '</ul>');

  h += pg('p-bun', h2(['入試の1問を、', '分けてみる。']) + '<div class="q"><small>たとえば、こんな問題</small><p><span class="m">y</span> ＝ <span class="m">x<sup>2</sup> − <i>2</i>ax + <i>1</i></span>（0≦<span class="m">x</span>≦2）の<br>最小値を求めなさい。</p></div><ol>' +
    [['式を直して、頂点を見つける', '<span class="nw"><span class="m">y</span> ＝ (<span class="m">x − a</span>)<sup>2</sup> ＋ 1 − <span class="m">a<sup>2</sup></span></span><br>だから、頂点は (<span class="m">a</span>, 1 − <span class="m">a<sup>2</sup></span>)。', gr([{ a: 1, b: 0.6, p: 1 }])],
      ['範囲の端と、頂点をくらべる', '頂点が範囲の中にあれば、そこが最小。外にあれば、近い方の端が最小です。', gr([{ a: 1, b: 0.6, p: 1 }], 1)],
      ['場合に分けて、まとめる', '<span class="nw"><span class="m">a</span>＜0 の時は 1、</span><span class="nw">0≦<span class="m">a</span>≦2 の時は 1 − <span class="m">a<sup>2</sup></span>、</span><span class="nw">2＜<span class="m">a</span> の時は 5 − 4<span class="m">a</span>。</span>', gr([{ a: -0.6, b: 0.4, us: 1, p: 0 }, { a: 1, b: 0.4, p: 1 }, { a: 2.6, b: 0.4, us: 1, p: 2 }], 1)]
    ].map(function (x, i) { return '<li><i class="n">' + (i + 1) + '</i><div><h3>' + x[0] + '</h3><p>' + x[1] + '</p></div>' + x[2] + '</li>'; }).join('') + '</ol><p class="ke">1つずつは、どれも基礎。<br>だから、基礎をやり切る意味があります。</p>');

  h += pg('p-gam', h2(['1問の中で、', '起きること。']) + '<div class="g">' + shot('sugaku1a-play', 0, [8, 22.6, 42]) + notes([
    ['やさしい問題から始まる', '教科書の基礎の問題からです。どこから手を付けるかで、迷いません。'],
    ['止まったら、ヒントを1つずつ', 'すぐに答えは見せません。自分で考える所を残しながら、次の1歩だけを出します。むずかしい言葉には、意味が付いています。'],
    ['自分の手で、答えを入れる', '「なんとなく、わかった」で終わらせず、毎回、自分で答えを出します。その場で○×がわかります。']]) + '</div>');
  h += pg('p-gam', h2(['答えの先に、', '理由がある。']) + '<div class="g">' + shot('sugaku1a-ans', 0, [7, 14.8, 49.6]) + notes([
    ['○でも、解説を読む', 'たまたま合った○を、本物の○にするためです。'],
    ['「まず何を見る？」から', '答えの計算より先に、問題のどこを見て、何から考えるかを書いています。次の問題で使えるのは、ここだからです。'],
    ['式は、とばさない', '1行ずつ、なぜそうなるかを付けて進みます。図やグラフは、指で動かして確かめられます。最後に「ここを覚える」を短くまとめます。']]) + '</div>');

  h += pg('p-moi kon', h2(['忘れる前に、', 'もう一度。']) + '<p class="lead">解けた問題も、時間がたてば忘れます。だから講座が、もう一度解く日を決めて、画面に出します。</p><ol class="r">' + [
    ['1日目', '', '○', 'できた', '自分で解けたら、1段目。×なら、できるまでやり直します。', 28, 0], ['3日後', '', '3', '3日後も、できた', '「今日の復習」に、同じ問題がもう一度出ます。', 46, 0], ['7日後', 'その次は', '7', '1週間後も、できた', '忘れていれば、やり直しに戻ります。', 72, 0], ['30日後', 'そして', '30', '1か月後も、できた', 'ここまで来れば、力になったと言えます。', 100, 1]
  ].map(function (x) { return '<li><span class="d">' + (x[1] ? '<small>' + x[1] + '</small>' : '') + x[0] + '</span><span class="c" style="--k:color-mix(in srgb, var(--yellow) ' + x[5] + '%, var(--on-brand))">' + x[2] + '</span><div><h3>' + x[3] + '</h3><p>' + x[4] + '</p></div></li>'; }).join('') + '</ol><p class="memo">段が上がるほど、記録の色が濃くなります。どの単元が、どこまで身についたかを、ひと目で見られます。</p>');

  h += pg('p-hi', h2(['1日10問で、' + days(K.find('sugaku1a')) + '日。']) + '<p class="lead">数学1Aを、1日10問ずつ進めた時の例です。日数は目安で、休んでも、続きから始められます。</p>' + hi() + '<div class="k"><div><h3>はじめに</h3><p>前の日に×だった問題を、やり直します。</p></div><div><h3>つぎに</h3><p>新しい10問へ。解いて、解説を読みます。</p></div><div><h3>おわりに</h3><p>「今日の復習」が出ていたら、もう一度。</p></div></div>');

  h += pg('p-ich kon', h2(['必要な所だけ、選べます。']) + '<div class="s"><div><b>' + T.n + '</b>講座</div><div><b>' + T.u + '</b>単元</div><div><b>' + yen(T.q) + '</b>問</div></div>' + T.t + '<small style="display:block;margin-top:calc(var(--u) * 1.6)">どの問題にも、解説が付きます。目安は1日10問（中学生は30問）の時です。</small>');

  h += kyoka('sugaku', '20ad90c553.webp', 43, '数学', ['読めばわかる、を、', '自分で解ける、に。'], '公式をそのまま使う問題から始めて、入試の1歩目まで。グラフや図形は、指で動かして、しくみから確かめます。', ['問題を見て、最初の一手が出る', 'どの公式を、なぜ使うか言える', '×が残っている所が、わかる'], 'sugaku2bc');
  h += kyoka('rika', '7cfef9fad5.webp', 33.5, '理科', ['用語を覚えて、終わりにしない。'], '力の向き、粒の動き、グラフの変わり方。目に見えないしくみを図で動かし、計算は1行ずつ確かめます。', ['しくみを、図で説明できる', '何を見て、式を選ぶかがわかる', '軸と条件から、グラフを読める'], 'kagakuk');
  h += kyoka('kobun', '963ab58226.webp', 34, '古典', ['単語も、文法も、', '漢文も。'], '本物の古典の文で、どこを見れば読めるかを確かめます。1日1単元なら、15日で最後まで進みます。', ['絵から、単語の意味を思い出せる', '前後の形で、助動詞を見分けられる', '返り点を見て、読む順がわかる'], 'kobun', '<div><b>古文単語</b><small>300語</small><p>1語に1枚の絵と「コアイメージ」。意味がいくつあっても、もとの感覚から思い出せます。くわしい解説と、解説動画つきです。</p></div>');
  h += kyoka('shakai', 'b5e8cc9641.webp', 35, '社会', ['「なんとなく○」を、', '「ここが違う」に。'], 'まぎらわしい文の、どこが誤りかを見ぬく練習です。答えると、誤りの語と正しい語が、文の中に並んで出ます。', ['誤りの語を、見つけられる', '似た物とのちがいを、理由で言える', 'すきま時間に、1問ずつ進められる'], 'shakai');
  h += kyoka('chugaku', '5a2aaabde0.webp', 43, '中学生', ['1日30分、15日で、', '5教科をひと回り。'], 'その日にやる3教科が、開けば決まっています。前半の5問ずつだけでも、その日は達成。やさしい問題から始まります。', ['開けば、今日やる事がわかる', 'どこから考えるかが、わかる', '前の学年の抜けも、うめられる'], 'chugaku');

  h += pg('p-oya', h2(['見守るための、', '数字があります。']) + '<div class="g">' + shot('sugaku1a-home', 0, [13.4, 25, 36.2]) + notes([
    ['完成度', '全体の何％まで身についたか。解いた数ではなく、できるようになった問題で進みます。'],
    ['次にやる所', 'どの単元の、何問目からか。開くたびに、続きがすぐ始まります。'],
    ['今日の復習', '忘れかけたころの問題が、今日は何問あるか。0問にできた日は、しっかり復習できた日です。']]) + '</div><div class="koe"><h3>声のかけ方を、少しだけ変えてみる</h3><table><tr><td>「何点だった？」</td><td>「×は、いくつ減った？」</td></tr><tr><td>「ちゃんとやってる？」</td><td>「いま、どの単元？」</td></tr></table></div>');

  h += pg('p-kim', h2(['お申込みの前に。']) + '<dl>' + [
    ['受講料', '1つの講座につき ' + yen(p1) + '円（税込）。中学生の3学年セットは ' + yen(set) + '円（税込）です。'],
    ['お支払い', '1回だけです。月々の支払いや、自動の更新はありません。'],
    ['見られる期間', '期限はありません。ずっと見られます。'],
    ['使うもの', 'スマートフォンかパソコンと、LINE。問題と解答・解説は、単元ごとに印刷もできます。'],
    ['お試し', '申し込む前に、同じ画面で問題と解説を試せます。登録もカードもいりません。'],
    ['返金', '提供を始めたあとの返品・返金は、お受けしていません。先にお試しください。'],
    ['内容の直し', '「まちがいかも」と思った所は、画面から知らせられます。確かめて、必要な所を直します。']
  ].map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl><div class="no"><h3>この講座に、入っていないもの</h3><p>難問や過去問の演習、個別の質問への回答や添削は入っていません。学校や塾の勉強の、土台を固める物としてお使いください。</p></div>');

  h += pg('p-ura', '<img src="' + I + 'shoukai/tobira.webp" alt=""><div>' + h2(['まずは、', '同じ画面で3問。']) + '<div class="x"><p>読むより、解いてみるのがいちばん早くわかります。登録も、カードもいりません。講座のページから、お試しください。</p><a class="qr" href="https://thinking-online.com/app/ippan/kouza/">' + QR + '</a></div><div class="ft"><img src="' + I + '854d3e1439.webp" alt="家勉部"><span>thinking-online.com/app/ippan/kouza/<br>受付の状況は、講座のページをご覧ください</span></div></div>');

  /* ---- 見せ方 ---- */
  var KYO = { sugaku: [9, '数学のページへ'], rika: [10, '理科のページへ'], kobun: [11, '古典のページへ'], shakai: [12, '社会のページへ'], chugaku: [13, '中学生のページへ'], oya: [14, '保護者の方へのページへ'] };
  var TOC = [[1, '表紙'], [2, 'はじめに'], [3, '入試の1問を、分けてみる'], [4, '1問の中で、起きること'], [6, '忘れる前に、もう一度'], [7, '毎日の進み方'], [8, '講座の一覧'], [9, '数学'], [10, '理科'], [11, '古典'], [12, '社会'], [13, '中学生'], [14, '保護者の方へ'], [15, 'お申込みの前に']];
  var box = null;
  window.Pamphlet = {
    html: h, n: no,
    /* めくって読む。c … 講座の id（その教科のページへの近道を出す）、p … はじめのページ */
    open: function (c, p, more) {
      var k = c && K.find(c), id = c === 'oya' ? 'oya' : k ? k.group || k.id : '', o = { name: '講座案内', n: no, ratio: 118.8 / 84, toc: TOC, start: p || 1, chip: KYO[id], list: '/app/ippan/kouza/pamphlet/?view=list',
        page: function (i) { if (!box) { box = document.createElement('div'); box.innerHTML = h; box = [].slice.call(box.children); } var e = box[i - 1].cloneNode(true); e.removeAttribute('id'); return e; } };
      for (var x in more || {}) o[x] = more[x];
      return Mekuri.open(o);
    }
  };
})();
