const fs = require('fs'), vm = require('vm'), { chromium } = require('playwright'), R = '/workspace/thinking-hp/';
process.chdir(__dirname);
require(R + 'app/ippan/daigaku.js');
const D = globalThis.DAIGAKU.sets;
const HON = vm.runInNewContext('(' + fs.readFileSync(R + 'app/ippan/gakubu.js', 'utf8').match(/var HON = (\{[\s\S]*?\n  \});/)[1] + ')');
const UNI = { '早稲田大学': ['waseda', '#7a1029'], '明治大学': ['meiji', '#3b2468'], '青山学院大学': ['aoyama', '#0b4f3c'] };
const b64 = p => fs.readFileSync(p).toString('base64');
const ff = (n, p, w) => `@font-face{font-family:${n};font-weight:${w};src:url(data:font/ttf;base64,${b64('gf/' + p)})}`;
const FONT = ff('Z', 'zen9.ttf', 900) + ff('Z', 'zen7.ttf', 700) + ff('I', 'inter.ttf', '100 900') + ff('S', 'ofl_sourceserif4_SourceSerif4VF.ttf', '200 900') + ff('U', 'ofl_bizudpgothic_BIZUDPGothic-Regular.ttf', 400) + ff('U', 'ofl_bizudpgothic_BIZUDPGothic-Bold.ttf', 700);
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const info = (id, v) => {
  const s = D.find(x => x.id === id), r = s.rooms.find(x => x.vols.includes(v)), h = HON[id] || {}, full = s.vols[v][1], t = s.vols[v][0], one = r && r.vols.length === 1, q = h.q || [];
  return { s, v, t, h, q, full, name: one ? r.name : full, dep: s.name.slice(s.name.indexOf(' ') + 1),
    share: x => { if (t !== 'd') return 1; const a = Object.values(x[3]).reduce((m, n) => m + n, 0); return (x[3][v] || 0) / a; } };
};
const kiku = c => c.t === 'd' ? c.q.filter(x => c.share(x) > 0).map(x => x[0]) : null;
const name = () => '<div class="nm"><div><span>名前</span></div><div><span>使い始めた日</span><em>月　　　日</em></div></div>';
const foot = '<div class="ft"><b>THINKING</b><span>THINKING が作った問題集です。大学が発行した本ではありません</span></div>';
const kikuT = c => { const k = kiku(c); return `<div class="kk"><span>効く大問</span><b>${k ? k.join('・') : 'すべて'}</b><i>英語 ${c.h.min}分・大問${c.q.length}つのうち</i></div>`; };
const size = (t, a, mm) => Math.min(a, mm / [...t].length * 2.75);   // 1行に入る大きさ（pt）
const P = {
  A: (c, a) => `<div class="bar"></div><div class="uni">${c.s.uni}</div><div class="dep" style="font-size:${size(c.dep, 42, 176)}pt">${c.dep}</div><div class="nit">${esc(c.s.nittei)}</div>
  <div class="vol">Vol.</div><div class="num${a ? ' o' : ''}">${c.v}</div><div class="ka${a ? '' : ' q'}"><b>${a ? '解答・解説' : '問題'}</b></div>
  <div class="ti" style="font-size:${size(c.name, 38, 176)}pt">${esc(c.name)}</div><div class="su">${c.full === c.name ? '' : esc(c.full)}</div>${kikuT(c)}${name()}${foot}`,
  B: (c, a) => `<div class="band"><span>大学・学部別 英語</span><b>${a ? '解答・解説' : '問題'}</b></div><div class="uni">${c.s.uni}</div><div class="dep" style="font-size:${size(c.dep, 38, 118)}pt">${c.dep}</div><div class="nit">${esc(c.s.nittei)}</div>
  <div class="vn"><i>Vol.</i>${c.v}</div><div class="ln"></div><div class="ti" style="font-size:${size(c.name, 34, 176)}pt">${esc(c.name)}</div><div class="su">${c.full === c.name ? '' : esc(c.full)}</div>${kikuT(c)}${name()}<img class="${a ? 'g' : ''}" src="data:image/jpeg;base64,${b64('uni/' + UNI[c.s.uni][0] + (a ? '-g' : '') + '.jpg')}">${a ? '<div class="ov"><b>解答・解説</b></div>' : ''}${foot}`,
  C: (c, a) => `<div class="tabs">${c.s.vols.map((_, i) => `<i class="${i === c.v ? 'on' : ''}">${i}</i>`).join('')}</div><div class="uni">${c.s.uni}</div><div class="dep" style="font-size:${size(c.dep, 40, 150)}pt">${c.dep}</div><div class="nit">${esc(c.s.nittei)}</div>
  <div class="map"><p>本番の英語 ${c.h.min}分</p><div class="mp">${c.q.map(x => `<div class="sg" style="flex:${x[2]} 0 0"><u class="${a ? 'h' : c.t === 'd' ? '' : 'all'}" style="width:${Math.round(c.share(x) * 100)}%"></u><span><b>${x[0]}</b>${esc(x[1])}</span><em>${x[2]}分</em></div>`).join('')}</div><p class="lg"><u class="${a ? 'h' : c.t === 'd' ? '' : 'all'}"></u>この巻で練習する所${c.t === 'd' ? '（幅は模試 第1回の割合）' : ''}</p></div>
  <div class="rt"><div class="ka${a ? '' : ' q'}"><b>${a ? '解答・解説' : '問題'}</b></div><div class="vn"><i>Vol.</i>${c.v}</div><div class="ti" style="font-size:${size(c.name, 32, 80)}pt">${esc(c.name)}</div><div class="su">${c.full === c.name ? '' : esc(c.full)}</div></div>${name()}${foot}`
};
const CSS = `*{box-sizing:border-box;margin:0;padding:0}@page{size:210mm 297mm;margin:0}html{-webkit-print-color-adjust:exact}body{font-family:U;color:#20222a}
.pg{position:relative;width:210mm;height:297mm;background:#fff;overflow:hidden;break-after:page}.pg>*{position:absolute}i,em,u{font-style:normal;text-decoration:none}
.uni,.dep,.ti,.ka b,.band{font-family:Z;font-weight:900;white-space:nowrap;line-height:1}.nit,.su{font-size:9.5pt;line-height:5mm;color:#434753;white-space:nowrap}
.ft{left:16mm;right:16mm;top:278mm;height:7mm;display:flex;justify-content:space-between;align-items:baseline;font-size:7.5pt;color:#5f636f}.ft b{font:800 13pt I;letter-spacing:.14em;color:#20222a}
.nm{left:16mm;width:178mm;display:grid;grid-template-columns:108mm 62mm;gap:8mm}.nm div{height:13mm;border-bottom:.6pt solid #20222a;font-size:8pt;position:relative;color:#434753}.nm em{position:absolute;right:1mm;bottom:1.6mm;font-size:9.5pt}
.kk{left:16mm;height:8mm;display:flex;align-items:baseline;gap:4mm;font-size:9pt;color:#434753;white-space:nowrap}.kk b{font:700 17pt S,Z;color:var(--c)}
.ka{background:var(--c);color:#fff;height:12mm;display:flex;align-items:center;justify-content:center;font-size:17pt;letter-spacing:.06em}.ka.q{background:#fff;color:var(--c);box-shadow:inset 0 0 0 1.2pt var(--c)}
.A .bar{left:16mm;right:16mm;top:14mm;height:3mm;background:var(--c)}.A .uni{left:16mm;top:25mm;font-size:17pt}.A .dep{left:16mm;top:35mm}.A .nit{left:16mm;top:53mm}
.A .vol{left:16mm;top:76mm;font:600 30pt S;color:var(--c);line-height:1}.A .num{right:19mm;top:61mm;height:125mm;font:600 430pt/125mm S;color:var(--c);letter-spacing:-.04em;font-variant-numeric:lining-nums}.A .num.o{color:#fff;-webkit-text-stroke:3pt var(--c);paint-order:stroke fill}
.A .ka{left:16mm;top:172mm;width:50mm}.A .ti{left:16mm;top:198mm}.A .su{left:16mm;top:215mm}.A .kk{left:16mm;top:226mm}.A .nm{top:250mm}
.B .band{left:8mm;right:8mm;top:8mm;height:11mm;background:var(--c);color:#fff;display:flex;justify-content:space-between;align-items:center;padding:0 8mm;font-size:12.5pt;letter-spacing:.06em}
.B .uni{left:16mm;top:32mm;font-size:17pt}.B .dep{left:16mm;top:42mm}.B .nit{left:16mm;top:58mm}.B .vn{right:16mm;top:27mm;font:700 104pt/34mm I;color:var(--c);letter-spacing:-.04em}.vn i{font:600 20pt S;letter-spacing:0;margin-right:2mm}
.B .ln{left:16mm;right:16mm;top:67mm;border-top:.9pt solid var(--c)}.B .ti{left:16mm;top:76mm}.B .su{left:16mm;top:92mm}.B .kk{top:104mm}.B .nm{top:126mm}
.B img{left:8mm;top:160mm;width:194mm;height:109.1mm}.B .ov{left:8mm;top:216mm;width:194mm;height:26mm;background:var(--c);color:#fff;display:flex;align-items:center;justify-content:center}.B .ov b{font:900 40pt Z;letter-spacing:.12em;line-height:1}
.C .tabs{right:5mm;top:20mm;width:8mm}.C .tabs i{display:flex;align-items:center;justify-content:center;height:20mm;margin-bottom:3mm;font:600 10pt I;color:#8a8d97;border:.5pt solid #b9bab6}.C .tabs i.on{background:var(--c);border-color:var(--c);color:#fff;font-size:15pt;font-weight:700}
.C .uni{left:16mm;top:20mm;font-size:17pt}.C .dep{left:16mm;top:31mm}.C .nit{left:16mm;top:49mm}
.C .map{left:16mm;top:66mm;width:78mm;height:176mm;font-size:9pt}.C .map>p{height:7mm;line-height:5mm;color:#434753}.C .mp{height:158mm;display:flex;flex-direction:column;gap:1.4mm}
.sg{position:relative;border:.8pt solid var(--c);display:flex;align-items:center;justify-content:space-between;padding:0 3mm;min-height:7mm}.sg u{position:absolute;left:0;top:0;bottom:0;background:var(--c)}.sg span,.sg em{position:relative;background:#fff;padding:.7mm 1.6mm;line-height:4.6mm;font-size:9pt;white-space:nowrap}.sg b{font:700 13pt S;color:var(--c);margin-right:2mm}
.map u.h{background:repeating-linear-gradient(135deg,var(--c) 0 .5mm,#fff .5mm 1.7mm)}.map u.all{background:color-mix(in srgb,var(--c) 16%,#fff);border-left:2.5mm solid var(--c)}.lg{white-space:nowrap;display:flex;align-items:center;gap:2mm;margin-top:3mm}.lg u{flex:none;width:6mm;height:4mm;background:var(--c)}
.C .rt{left:104mm;top:66mm;width:86mm;height:176mm}.C .rt>*{position:absolute;left:0}.C .ka{width:50mm;top:7mm}.C .vn{top:38mm;font:700 190pt/60mm I;color:var(--c);letter-spacing:-.05em;white-space:nowrap}.C .vn i{position:absolute;top:-13mm;left:0;font:600 24pt/10mm S}.C .ti{top:117mm}.C .su{top:133mm;white-space:normal;width:82mm;word-break:auto-phrase}.C .nm{top:252mm;height:13mm}
`;

module.exports={FONT,info,kiku,esc,b64};