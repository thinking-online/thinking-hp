// 図の中身が、図の枠（viewBox）の外へ出ていないか。全科目の unit.json の中の svg を1つずつ描いて、中身の箱とくらべる。使い方：node hamidashi.mjs <out の場所> butsurik kagakuk …（3 をこえたら出す。出た図は、上下の文に重ならないか目で見る。10 までは余白におさまる）
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright'); import fs from 'fs';
const css = fs.readFileSync(new URL('../../../app/ippan/kouza-math.css', import.meta.url), 'utf8');
const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<style>:root{--s-ma:#25c}</style><div id=x style="width:400px"></div>'); await p.addStyleTag({ content: css });
let n = 0, bad = 0;
const S = process.argv[2].replace(/\/?$/, '/');
for (const k of process.argv.slice(3)) for (const i of fs.readdirSync(S + k).filter(x => /^\d+$/.test(x)).sort((a, b) => a - b)) {
  const U = JSON.parse(fs.readFileSync(S + k + '/' + i + '/unit.json')); const L = Array.isArray(U) ? U : U.items || U.q || Object.values(U).find(Array.isArray);
  for (let q = 0; q < L.length; q++) { const sv = new Set(); (function w(o, key) { if (typeof o === 'string') { for (const m of o.match(/<svg[\s\S]*?<\/svg>/g) || []) sv.add(m); } else if (o && typeof o === 'object') for (const z in o) w(o[z], z); })(L[q]);
    const r = await p.evaluate(a => a.map(s => { x.innerHTML = '<div class="km-fig">' + s + '</div>'; const e = x.querySelector('svg'), v = e.viewBox.baseVal; let t = 0, bt = 0, l = 0, rr = 0; const M = e.getScreenCTM().inverse();
      e.querySelectorAll('path,rect,circle,line,ellipse,polygon,text').forEach(g => { if (g.closest('defs,marker,clipPath,pattern,mask') || g.closest('[clip-path]')) return; const c = getComputedStyle(g); if (c.display === 'none' || c.visibility === 'hidden') return; const B = g.getBoundingClientRect(); if (!B.width && !B.height) return; const A = new DOMPoint(B.left, B.top).matrixTransform(M), D = new DOMPoint(B.right, B.bottom).matrixTransform(M);
        t = Math.max(t, v.y - A.y); bt = Math.max(bt, D.y - v.y - v.height); l = Math.max(l, v.x - A.x); rr = Math.max(rr, D.x - v.x - v.width); }); return [t, bt, l, rr].map(z => Math.round(z * 10) / 10).concat(e.getAttribute('aria-label') || ''); }), [...sv]);
    n += r.length; r.forEach(z => { if (z.slice(0, 4).some(y => y > 3)) { bad++; console.log(k, i, '問' + (q + 1), '上' + z[0], '下' + z[1], '左' + z[2], '右' + z[3], String(z[4]).slice(0, 40)); } }); } }
console.log(n + ' 図・はみ出し ' + bad); await b.close();
