// 電子パンフレット（/app/ippan/kouza/pamphlet/）の PDF を作る・確かめる。使い方：node scripts/pamphlet.mjs [写真を置く所]
//   はみ出し（ページの外・下の帯との重なり・横のはみ出し）と、ページの数（16）を調べてから PDF を書き出す。Playwright と Chromium、Google Fonts につながる所で動かす
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), OUT = path.join(ROOT, 'app/ippan/kouza/pamphlet/iebenbu-kouza.pdf'), SHOTS = process.argv[2];
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[p.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); });
await new Promise(k => srv.listen(0, k));
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 780, height: 1103 }, deviceScaleFactor: 1 }), bad = [];
p.on('pageerror', e => bad.push('エラー ' + e.message));
await p.goto('http://localhost:' + srv.address().port + '/app/ippan/kouza/pamphlet/?view=list', { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
if (!(await p.evaluate(() => document.fonts.check('900 40px "Zen Old Mincho"', '基礎') && [...document.fonts].some(f => /Zen Old Mincho/.test(f.family) && f.status === 'loaded')))) bad.push('見出しの字（Zen Old Mincho）が読みこめていない');
const N = await p.locator('.pg').count(); if (N !== 16) bad.push('ページが ' + N + '（16 のはず）');
for (const w of [780, 390]) {
  await p.setViewportSize({ width: w, height: 1103 });
  bad.push(...await p.evaluate(w => { const o = []; document.querySelectorAll('.pg').forEach((g, i) => { const R = g.getBoundingClientRect(), nb = g.querySelector('.nb'), lim = nb ? nb.getBoundingClientRect().top : R.bottom;
    g.querySelectorAll('h1,h2,h3,p,td,th,dd,dt,li,small,b,.f,.memo,.no').forEach(e => { if (nb && nb.contains(e)) return; const z = e.getBoundingClientRect(); if (!z.width) return; const t = (i + 1) + 'ページ（' + w + 'px）：' + (e.textContent || '').trim().slice(0, 16); if (z.bottom > lim - 2) o.push(t + ' が下にはみ出し ' + Math.round(z.bottom - lim)); if (z.right > R.right - R.width * .05 || z.left < R.left) o.push(t + ' が横にはみ出し'); if (e.scrollWidth > e.clientWidth + 2 && !e.matches('.f') && getComputedStyle(e).display !== 'inline' && e.clientWidth) o.push(t + ' の中身が箱より広い'); }); }); if (document.documentElement.scrollWidth > innerWidth) o.push('画面が横にはみ出し ' + w); return o; }, w));
}
// 表紙の小さな絵（講座のページの入口）は、1ページ目の写真を cover.webp（幅420）にした物。表紙を変えたら作り直す
if (SHOTS) { await p.setViewportSize({ width: 780, height: 1103 }); for (let i = 0; i < N; i++) await p.locator('.pg').nth(i).screenshot({ path: path.join(SHOTS, 'pm-' + String(i + 1).padStart(2, '0') + '.png'), style: '.pm-bar{display:none}' }); }
await p.pdf({ path: OUT, preferCSSPageSize: true, printBackground: true, tagged: true, outline: false });
const n = (fs.readFileSync(OUT, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length; if (n !== 16) bad.push('PDF が ' + n + ' ページ');
await b.close(); srv.close();
console.log((fs.statSync(OUT).size / 1048576).toFixed(1) + 'MB・' + n + 'ページ');
if (bad.length) { console.log('直す所：\n - ' + [...new Set(bad)].slice(0, 60).join('\n - ')); process.exit(1); } console.log('パンフレット：OK');
