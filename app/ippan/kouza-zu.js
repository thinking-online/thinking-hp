/*
  英語の問題の図（グラフ・表・案内の頭書き）。2026/12/28 作（明治 経営の図表問題から）。
  本文の段落の並び m.p の中に { z: {…} } を入れると、画面（kouza-eigo.js）と印刷（scripts/kouza-room/eigo_print.js）の両方で同じ図になる。中身の数はデータだけ（絵は置かない）
  共通：t 題・n 下の注・u 縦軸の単位
    k 'line' 折れ線 / 'bar' 縦の棒 / 'stack' 積み上げ … x: ['2020', …]・s: [['名前', [数, …]], …]・lo / hi / st 目盛りの下・上・きざみ・tot: ['Total 200', …]（積み上げの上の文字）・pc: 1（数の後ろに %）
    k 'barh' 横の棒 … 形は bar と同じ（長い項目名の時）
    k 'pie' 円（いくつでも）… s: [['2015 (total: 4,000 MWh)', [['Heating', 45], …]], …]（% で。並びは本のとおり）
    k 'dots' 散布図 … d: [[x, y, 'P'（印の文字。無くてもよい）], …]・xu 横軸の名前・xlo / xhi / xst・lo / hi / st
    k 'table' 表 … h: [列の名前]・r: [[…], …]
    k 'mail' Eメール・案内の頭書き … h: [['From', '…'], …]
  色は app/ui/thinking-ui.css の --zu1〜--zu7（昼・夜）。★このファイル（公開）に問題の中身を書かない
*/
(function (W) {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(v) { var a = String(Math.round(v * 1000) / 1000).split('.'); return a[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (a[1] ? '.' + a[1] : ''); }
  function wid(t, f) { return String(t).length * f * .58; }   // 文字の幅のおおよそ
  function T(x, y, t, o) { o = o || {}; return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + (o.f || 11) + '"' + (o.a ? ' text-anchor="' + o.a + '"' : '') + ' class="' + (o.c || 'zu-x') + '">' + esc(t) + '</text>'; }
  function fold(t, n) { var o = [''], w = String(t).split(' '); w.forEach(function (x) { var l = o[o.length - 1]; if (l && (l + ' ' + x).length > n) o.push(x); else o[o.length - 1] = l ? l + ' ' + x : x; }); return o; }
  function ticks(z) { var a = [], v; for (v = z.lo || 0; v <= z.hi + 1e-9; v += z.st) a.push(v); return a; }
  function mark(i, x, y) { var c = ' class="zu-m z' + (i + 1) + '"'; return i === 1 ? '<rect x="' + (x - 4) + '" y="' + (y - 4) + '" width="8" height="8"' + c + '/>' : i === 2 ? '<path d="M' + x + ' ' + (y - 5) + 'l5 9h-10z"' + c + '/>' : i === 3 ? '<path d="M' + x + ' ' + (y - 5.5) + 'l5.5 5.5l-5.5 5.5l-5.5 -5.5z"' + c + '/>' : '<circle cx="' + x + '" cy="' + y + '" r="4.2"' + c + '/>'; }
  function svg(w, h, b, t) { return '<svg viewBox="0 0 ' + w + ' ' + h.toFixed(0) + '" role="img" aria-label="' + esc(t) + '">' + b + '</svg>'; }
  function key(s, line) { return s.length < 2 ? '' : '<ul class="zu-k">' + s.map(function (x, i) { return '<li><svg viewBox="0 0 24 12" aria-hidden="true">' + (line ? '<path d="M1 6h22" class="zu-l z' + (i + 1) + '"/>' + mark(i, 12, 6) : '<rect x="6" y="0" width="12" height="12" rx="2" class="zu-f z' + (i + 1) + '"/>') + '</svg><span>' + esc(x[0]) + '</span></li>'; }).join('') + '</ul>'; }

  /* 縦のグラフ（折れ線・棒・積み上げ・散布図）の枠。数の文字は、ほかの文字と重ならない所に置く */
  function plot(z) {
    var F = 11, WD = 344, L = 10 + Math.max.apply(null, ticks(z).map(function (v) { return wid(num(v), F); })), R = z.k === 'stack' ? 16 : 8, top = 24, H = 190, i, b = '', put = [], pc = z.pc ? '%' : '', lo = z.lo || 0, PW = WD - L - R;
    function Y(v) { return top + H - (v - lo) / (z.hi - lo) * H; }
    function free(x, y, w) { return put.every(function (p) { return Math.abs(p[0] - x) >= (p[2] + w) / 2 + 1 || Math.abs(p[1] - y) >= F; }); }
    function lab(x, ys, t, c) { var w = wid(t, F), y = ys.filter(function (y) { return free(x, y, w); })[0]; if (y == null) { y = ys[0]; while (!free(x, y, w) && y > 8) y -= 3; } put.push([x, y, w]); return T(x, y, t, { a: 'middle', c: c || 'zu-v' }); }
    ticks(z).forEach(function (v) { b += '<path d="M' + L + ' ' + Y(v).toFixed(1) + 'H' + (WD - R) + '" class="' + (Math.abs(v - Math.max(lo, 0)) < 1e-9 ? 'zu-0' : 'zu-g') + '"/>' + T(L - 5, Y(v) + 4, num(v), { a: 'end' }); });
    if (z.u) b += T(0, 10, z.u);
    var foot = top + H + 15, ex = 0;
    if (z.k === 'dots') {
      var X = function (v) { return L + 6 + (v - z.xlo) / (z.xhi - z.xlo) * (PW - 12); }, v;
      for (v = z.xlo; v <= z.xhi + 1e-9; v += z.xst) b += T(X(v), foot, num(v), { a: 'middle' });
      z.d.forEach(function (p) { b += '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="4.2" class="zu-m z1"/>'; put.push([X(p[0]), Y(p[1]) + 4, 9]); });
      z.d.forEach(function (p) { if (p[2]) b += lab(X(p[0]), [Y(p[1]) - 7, Y(p[1]) + 16], p[2]); });
      if (z.xu) { b += T(L + PW / 2, foot + 17, z.xu, { a: 'middle' }); ex = 17; }
      return svg(WD, foot + ex + 6, b, z.t);
    }
    var n = z.x.length, gw = PW / n, cx = function (i) { return L + gw * (i + .5); }, lines = z.x.map(function (x) { return fold(x, Math.max(4, Math.floor(gw / (F * .58)))); }), sk = z.x.every(function (x) { return /^\d{4}$/.test(x); }) && gw < 27 || z.x.every(function (x) { return /^\d{1,2}:\d\d$/.test(x); }) && gw < F * 3.2 ? 2 : 1;
    lines.forEach(function (l, i) { if (i % sk) return; l.forEach(function (t, j) { b += T(cx(i), foot + j * 12, t, { a: 'middle' }); }); ex = Math.max(ex, (l.length - 1) * 12); });
    if (z.k === 'line') {
      z.s.forEach(function (s, k) { b += '<path d="' + s[1].map(function (v, i) { return (i ? 'L' : 'M') + cx(i).toFixed(1) + ' ' + Y(v).toFixed(1); }).join('') + '" class="zu-l z' + (k + 1) + '"/>'; });
      z.s.forEach(function (s, k) { s[1].forEach(function (v, i) { b += mark(k, +cx(i).toFixed(1), +Y(v).toFixed(1)); put.push([cx(i), Y(v) + 4, 7]); }); });
      for (i = 0; i < n; i++) z.s.map(function (s) { return s[1][i]; }).sort(function (a, c) { return c - a; }).forEach(function (v, j, a) { var y = Y(v), up = y - 8, dn = y + 17; b += lab(cx(i), j && j === a.length - 1 && dn < top + H - 3 ? [dn, up] : [up, dn], num(v) + pc); });
    } else if (z.k === 'stack') {
      var bw = Math.min(46, gw * .66);
      for (i = 0; i < n; i++) { var y0 = Y(lo), c = 0; z.s.forEach(function (s, k) { var v = s[1][i], y1; if (!v) return; c += v; y1 = Y(lo + c); b += '<rect x="' + (cx(i) - bw / 2).toFixed(1) + '" y="' + (y1 + 1).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, y0 - y1 - 1.5).toFixed(1) + '" class="zu-f z' + (k + 1) + '"/>'; if (y0 - y1 >= 13) b += T(cx(i), (y0 + y1) / 2 + 4.5, num(v) + pc, { a: 'middle', c: 'zu-i z' + (k + 1) }); else b += T(cx(i) + bw / 2 + 2, (y0 + y1) / 2 + 4, num(v) + pc, { c: 'zu-v', f: 10 }); y0 = y1; }); if (z.tot) b += T(cx(i), y0 - 5, z.tot[i], { a: 'middle', c: 'zu-v', f: Math.min(11, gw / (z.tot[i].length * .6)).toFixed(1) }); }
    } else {
      var m = z.s.length, w = Math.min(30, gw * .8 / m), neg = Y(Math.max(lo, 0));
      for (i = 0; i < n; i++) z.s.forEach(function (s, k) { var v = s[1][i], x = cx(i) - w * m / 2 + w * k, y = Y(v), h = Math.abs(neg - y), r = Math.min(3, h / 2); b += '<path d="M' + (x + 1).toFixed(1) + ' ' + neg.toFixed(1) + 'V' + (y + (v < 0 ? -r : r)).toFixed(1) + 'q0 ' + (v < 0 ? r : -r) + ' ' + r + ' ' + (v < 0 ? r : -r) + 'h' + (w - 2 - 2 * r).toFixed(1) + 'q' + r + ' 0 ' + r + ' ' + (v < 0 ? -r : r) + 'V' + neg.toFixed(1) + 'z" class="zu-f z' + (k + 1) + '"/>'; });
      for (i = 0; i < n; i++) z.s.forEach(function (s, k) { var v = s[1][i], x = cx(i) - w * m / 2 + w * (k + .5); b += lab(x, v < 0 ? [Y(v) + 13] : [Y(v) - 4], num(v) + pc); });
    }
    return svg(WD, foot + ex + 6, b, z.t);
  }
  /* 横の棒：項目の名前は棒の上に書く（せまい画面でも切れない） */
  function barh(z) {
    var WD = 344, y = 4, b = '', m = z.s.length, pc = z.pc ? '%' : '', hi = Math.max.apply(null, [].concat.apply([], z.s.map(function (s) { return s[1]; })));
    z.x.forEach(function (x, i) { fold(x, 54).forEach(function (t) { y += 12; b += T(0, y, t, { c: 'zu-v' }); }); y += 5; z.s.forEach(function (s, k) { var v = s[1][i], w = Math.max(2, v / hi * (WD - 46)); b += '<path d="M0 ' + y + 'h' + (w - 3).toFixed(1) + 'q3 0 3 3v7q0 3 -3 3H0z" class="zu-f z' + (k + 1) + '"/>' + T(w + 5, y + 11, num(v) + pc, { c: 'zu-v' }); y += 15; }); y += 9; });
    return svg(WD, y - 4, b + '<path d="M0 2V' + (y - 8) + '" class="zu-0"/>', z.t) + (m ? '' : '');
  }
  /* 円：何の色かと数は、下の表にも書く（色だけで見分けさせない） */
  function pie(z) {
    var names = []; z.s.forEach(function (p) { p[1].forEach(function (x) { if (names.indexOf(x[0]) < 0) names.push(x[0]); }); });
    var g = z.s.map(function (p) {
      var a = -Math.PI / 2, all = p[1].reduce(function (n, x) { return n + x[1]; }, 0), b = '', R = 62, C = 80;
      p[1].forEach(function (x) {
        var k = names.indexOf(x[0]), e = a + x[1] / all * Math.PI * 2, q = (a + e) / 2, f = x[1] / all, t = x[1] + '%';
        b += '<path d="M' + C + ' ' + C + 'L' + (C + R * Math.cos(a)).toFixed(2) + ' ' + (C + R * Math.sin(a)).toFixed(2) + 'A' + R + ' ' + R + ' 0 ' + (f > .5 ? 1 : 0) + ' 1 ' + (C + R * Math.cos(e)).toFixed(2) + ' ' + (C + R * Math.sin(e)).toFixed(2) + 'z" class="zu-f zu-c z' + (k + 1) + '"/>';
        b += f >= .09 ? T(C + R * .64 * Math.cos(q), C + R * .64 * Math.sin(q) + 4.5, t, { a: 'middle', c: 'zu-i z' + (k + 1), f: 12 }) : T(C + (R + 10) * Math.cos(q), C + (R + 10) * Math.sin(q) + 4, t, { a: 'middle', c: 'zu-v', f: 10 }); a = e;
      });
      return '<div><b lang="en">' + esc(p[0]) + '</b>' + svg(160, 160, b, p[0]) + '</div>';
    }).join('');
    return '<div class="zu-p">' + g + '</div><table class="zu-pt"><thead><tr><th></th>' + z.s.map(function (p) { return '<th>' + esc(p[0].replace(/ ?[(（].*$/, '')) + '</th>'; }).join('') + '</tr></thead><tbody>' + names.map(function (n, k) { return '<tr><th><i class="z' + (k + 1) + '"></i>' + esc(n) + '</th>' + z.s.map(function (p) { var x = p[1].filter(function (x) { return x[0] === n; })[0]; return '<td>' + (x ? x[1] + '%' : '—') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  function table(z) { var nu = z.h.map(function (_, i) { return i > 0 && z.r.every(function (r) { return /^[−–\-+$¥£€]?[\d.,]+ ?\S{0,3}$|^[—–-]$/.test(r[i]); }); }); return '<div class="zu-tb"><table><thead><tr>' + z.h.map(function (h, i) { return '<th' + (nu[i] ? ' class="n"' : '') + '>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + z.r.map(function (r) { return '<tr>' + r.map(function (c, i) { return (i ? '<td' : '<th') + (nu[i] ? ' class="n"' : '') + '>' + esc(c) + (i ? '</td>' : '</th>'); }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; }
  function zu(z) {
    if (z.k === 'mail') return '<dl class="zu-h" lang="en">' + z.h.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>';
    var b = z.k === 'table' ? table(z) : z.k === 'pie' ? pie(z) : z.k === 'barh' ? key(z.s) + barh(z) : (z.k === 'dots' ? '' : key(z.s, z.k === 'line')) + plot(z);
    return '<figure class="zu" lang="en">' + (z.t ? '<figcaption>' + esc(z.t) + '</figcaption>' : '') + b + (z.n ? '<p class="zu-n">' + esc(z.n) + '</p>' : '') + '</figure>';
  }
  /* 形。印刷も同じ物を使う（色の名前だけ、印刷の側で値を決める） */
  zu.css = '.zu{margin:0;font-family:inherit}.zu figcaption{font-weight:700;line-height:1.45;margin:0 0 8px;text-align:center}.zu svg{display:block;width:100%;height:auto;overflow:visible}.zu text{font-family:var(--f-num,"Inter","Noto Sans CJK JP",sans-serif)}.zu-x{fill:var(--ink2)}.zu-v{fill:var(--ink);font-weight:600}.zu-g{stroke:var(--hair);stroke-width:1}.zu-0{stroke:var(--ink2);stroke-width:1.2;fill:none}.zu-l{fill:none;stroke-width:2.2;stroke-linejoin:round}.zu-m{stroke:var(--surface);stroke-width:1.4}.zu-c{stroke:var(--surface);stroke-width:2}.zu-i{fill:var(--zu-w);font-weight:700}.zu-i.z2,.zu-i.z3,.zu-i.z4,.zu-i.z5{fill:var(--zu-b)}'
    + [1, 2, 3, 4, 5, 6, 7].map(function (i) { return '.zu-f.z' + i + ',.zu-m.z' + i + '{fill:var(--zu' + i + ')}.zu-l.z' + i + '{stroke:var(--zu' + i + ')}.zu-pt i.z' + i + '{background:var(--zu' + i + ')}'; }).join('')
    + '.zu-l.z2{stroke-dasharray:6 3}.zu-l.z3{stroke-dasharray:2 3}.zu .zu-k{display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:center;margin:0 0 8px;padding:0;list-style:none;font-size:13px;line-height:1.5}.zu-k li{display:flex;align-items:center;gap:6px;margin:0}.zu .zu-k svg{width:24px;height:12px;flex:none}.zu-n{margin:8px 0 0;font-size:12px;line-height:1.6;color:var(--ink2)}.zu-p{display:flex;flex-wrap:wrap;gap:4px 10px;justify-content:center}.zu-p>div{flex:1 1 130px;max-width:200px;text-align:center}.zu-p b{display:block;font-size:12.5px;line-height:1.45}.zu-pt{margin:8px auto 0;border-collapse:collapse;font-size:13px;line-height:1.5}.zu-pt th,.zu-pt td{padding:4px 10px;border-bottom:1px solid var(--hair);text-align:right;white-space:nowrap}.zu-pt tbody th{text-align:left;font-weight:400;white-space:normal}.zu-pt thead th{white-space:normal;vertical-align:bottom}@media(max-width:380px){.zu-pt th,.zu-pt td{padding:4px 6px}}.zu-pt i{display:inline-block;width:11px;height:11px;border-radius:2px;margin-right:7px}.zu-tb{overflow-x:auto}.zu-tb table{border-collapse:collapse;margin:0 auto;font-size:13.5px;line-height:1.5}.zu-tb th,.zu-tb td{padding:6px 9px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}.zu-tb thead th{border-bottom:2px solid var(--ink2);font-weight:700;vertical-align:bottom}.zu-tb tbody th{font-weight:600}.zu-tb .n{text-align:right;font-variant-numeric:tabular-nums}.zu-h{margin:0;padding:10px 0;border:solid var(--line);border-width:1px 0;font-size:14px;line-height:1.6}.zu-h div{display:flex;gap:10px}.zu-h dt{flex:0 0 62px;font-weight:700}.zu-h dd{margin:0;min-width:0;overflow-wrap:anywhere}';
  if (typeof module !== 'undefined' && module.exports) module.exports = zu; else { W.KouzaZu = zu; var st = document.createElement('style'); st.textContent = zu.css; document.head.appendChild(st); }
})(typeof window !== 'undefined' ? window : this);
